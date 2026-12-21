import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  List,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  PREP_SHEET_CATEGORIES,
  PREP_SHEET_STATUSES,
  PRIORITIES,
  type PrepSheetEntry,
  type PrepSheetEntryInput,
  type PrepSheetStatus,
  type Priority,
} from '../../lib/schemas.ts';
import { formatShortDate, getTodayIso } from '../../lib/dates.ts';
import { INITIAL_PREP_SHEET_ROWS, parsePrepSheetCsv } from '../../lib/prep-sheet-seed.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  Field,
  inputClass,
  Modal,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

interface PrepSheetViewProps {
  rows: PrepSheetEntry[];
  connected: boolean;
  onCreate: (input: PrepSheetEntryInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<PrepSheetEntryInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onBulkImport: (rows: PrepSheetEntryInput[], mode: 'append' | 'replace') => Promise<void>;
  onBulkUpdate: (
    ids: string[],
    patch: Partial<PrepSheetEntryInput>,
    successMessage: string,
  ) => Promise<void>;
  onBulkDelete: (ids: string[], successMessage: string) => Promise<void>;
  createTrigger: number;
}

interface DayGroup {
  groupKey: string;
  dayLabel: string;
  date: string;
  entries: PrepSheetEntry[];
  doneCount: number;
  pct: number;
  categoryCount: number;
  openIds: string[];
}

const DEFAULT_DAY_TEMPLATE = [
  'DSA',
  'Backend / DB',
  'Github',
  'Interview Prep',
  'Blog Post',
];

function csvEscape(value: string | boolean): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function suggestNextDayLabel(existingLabels: string[]): string {
  let maxNum = 0;
  for (const label of existingLabels) {
    const match = /^TD-(\d+)$/i.exec(label.trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `TD-${maxNum + 1}`;
}

function suggestNextDate(existingDates: string[]): string {
  const valid = existingDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const latest = valid[valid.length - 1];
  if (!latest) return getTodayIso();
  const [y, m, d] = latest.split('-').map(Number);
  const dt = new Date(y!, m! - 1, d!);
  dt.setDate(dt.getDate() + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate(),
  ).padStart(2, '0')}`;
}

const statusStyles = (status: PrepSheetStatus) => {
  if (status === 'Done') {
    return 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-800/70';
  }
  if (status === 'In Progress') {
    return 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-800/70';
  }
  return 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700';
};

const priorityTextClass = (priority: Priority) => {
  if (priority === 'High') return 'text-rose-600 dark:text-rose-400 font-medium';
  if (priority === 'Medium') return 'text-amber-600 dark:text-amber-400 font-medium';
  return 'text-slate-500 dark:text-slate-400';
};

const emptyRowForm = (overrides: Partial<PrepSheetEntryInput> = {}): PrepSheetEntryInput => ({
  dayLabel: 'TD-1',
  date: getTodayIso(),
  category: 'DSA',
  task: '',
  priority: 'High',
  status: 'To Do',
  done: false,
  notes: '',
  ...overrides,
});

export function PrepSheetView({
  rows,
  connected,
  onCreate,
  onUpdate,
  onDelete,
  onBulkImport,
  onBulkUpdate,
  onBulkDelete,
  createTrigger,
}: PrepSheetViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastTriggerRef = useRef(createTrigger);

  const [viewMode, setViewMode] = useState<'days' | 'table'>('days');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [collapsedDays, setCollapsedDays] = useState<Set<string>>(() => new Set());

  // Inline cell editing
  const [editingCell, setEditingCell] = useState<{
    id: string;
    field: 'task' | 'notes';
    value: string;
  } | null>(null);

  // Add/Edit Row Modal
  const [rowModalOpen, setRowModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<PrepSheetEntry | null>(null);
  const [rowForm, setRowForm] = useState<PrepSheetEntryInput>(emptyRowForm());
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [savingRow, setSavingRow] = useState(false);

  // Add Day Modal
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [newDayLabel, setNewDayLabel] = useState('TD-1');
  const [newDayDate, setNewDayDate] = useState(getTodayIso());
  const [newDayMode, setNewDayMode] = useState<'template' | 'copy-last' | 'single'>('template');
  const [addingDay, setAddingDay] = useState(false);

  // Edit Day Header Modal
  const [editDayGroup, setEditDayGroup] = useState<DayGroup | null>(null);
  const [editDayLabel, setEditDayLabel] = useState('');
  const [editDayDate, setEditDayDate] = useState('');
  const [savingDayMeta, setSavingDayMeta] = useState(false);

  // Delete Confirmations
  const [deleteRowTarget, setDeleteRowTarget] = useState<PrepSheetEntry | null>(null);
  const [deleteDayTarget, setDeleteDayTarget] = useState<DayGroup | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Import state
  const [importing, setImporting] = useState(false);
  const [csvPreviewRows, setCsvPreviewRows] = useState<PrepSheetEntryInput[] | null>(null);
  const [csvFileName, setCsvFileName] = useState('');

  // Dynamic category list (presets + any custom categories already in data)
  const allCategories = useMemo(() => {
    const set = new Set<string>(PREP_SHEET_CATEGORIES);
    for (const r of rows) {
      if (r.category.trim()) set.add(r.category.trim());
    }
    return Array.from(set);
  }, [rows]);

  // Open Create Row modal when header CTA is clicked
  React.useEffect(() => {
    if (createTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = createTrigger;
      const latestDay = dayGroups[0];
      openCreateRowModal({
        dayLabel: latestDay?.dayLabel ?? suggestNextDayLabel(rows.map((r) => r.dayLabel)),
        date: latestDay?.date ?? getTodayIso(),
      });
    }
  });

  // Live summary metrics matching the Google Sheet KPI dashboard
  const summary = useMemo(() => {
    const total = rows.length;
    const completed = rows.filter((r) => r.status === 'Done' || r.done).length;
    const inProgress = rows.filter((r) => r.status === 'In Progress').length;
    const todo = rows.filter((r) => r.status === 'To Do').length;
    const highOpen = rows.filter(
      (r) => r.priority === 'High' && r.status !== 'Done' && !r.done,
    ).length;
    const pct = total > 0 ? ((completed / total) * 100).toFixed(1) : '0.0';
    return { total, completed, inProgress, todo, highOpen, pct };
  }, [rows]);

  // Filtered entries
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) return false;
      if (
        q &&
        !`${r.dayLabel} ${r.date} ${r.category} ${r.task} ${r.notes}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, search, categoryFilter, statusFilter, priorityFilter]);

  // Grouped by Day (newest date first for immediate access to current day)
  const dayGroups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, PrepSheetEntry[]>();
    for (const entry of filteredRows) {
      const key = `${entry.date || 'no-date'}__${entry.dayLabel}`;
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    const groups: DayGroup[] = Array.from(map.entries()).map(([groupKey, entries]) => {
      const first = entries[0]!;
      const doneCount = entries.filter((e) => e.status === 'Done' || e.done).length;
      const categoryCount = new Set(entries.map((e) => e.category)).size;
      const openIds = entries.filter((e) => e.status !== 'Done' || !e.done).map((e) => e.id);
      return {
        groupKey,
        dayLabel: first.dayLabel,
        date: first.date,
        entries,
        doneCount,
        pct: entries.length > 0 ? Math.round((doneCount / entries.length) * 100) : 0,
        categoryCount,
        openIds,
      };
    });
    // Sort by date descending, then label descending
    groups.sort((a, b) => {
      const dCmp = (b.date || '').localeCompare(a.date || '');
      if (dCmp !== 0) return dCmp;
      return b.dayLabel.localeCompare(a.dayLabel, undefined, { numeric: true });
    });
    return groups;
  }, [filteredRows]);

  function openCreateRowModal(overrides: Partial<PrepSheetEntryInput> = {}) {
    setEditingRow(null);
    setUseCustomCategory(false);
    setCustomCategoryInput('');
    setRowForm(emptyRowForm(overrides));
    setRowModalOpen(true);
  }

  function openEditRowModal(entry: PrepSheetEntry) {
    setEditingRow(entry);
    const isPreset = PREP_SHEET_CATEGORIES.includes(entry.category as never);
    setUseCustomCategory(!isPreset);
    setCustomCategoryInput(isPreset ? '' : entry.category);
    setRowForm({
      dayLabel: entry.dayLabel,
      date: entry.date,
      category: entry.category,
      task: entry.task,
      priority: entry.priority,
      status: entry.status,
      done: entry.done,
      notes: entry.notes,
    });
    setRowModalOpen(true);
  }

  function openAddDayModal() {
    setNewDayLabel(suggestNextDayLabel(rows.map((r) => r.dayLabel)));
    setNewDayDate(suggestNextDate(rows.map((r) => r.date)));
    setNewDayMode(rows.length > 0 ? 'copy-last' : 'template');
    setDayModalOpen(true);
  }

  function openEditDayModal(group: DayGroup) {
    setEditDayGroup(group);
    setEditDayLabel(group.dayLabel);
    setEditDayDate(group.date);
  }

  async function handleSaveRow(e: React.FormEvent) {
    e.preventDefault();
    const category = useCustomCategory ? customCategoryInput.trim() : rowForm.category.trim();
    if (!category || !rowForm.dayLabel.trim()) return;
    setSavingRow(true);
    try {
      const payload: PrepSheetEntryInput = {
        ...rowForm,
        dayLabel: rowForm.dayLabel.trim(),
        category,
        task: rowForm.task.trim(),
      };
      if (editingRow) {
        await onUpdate(editingRow.id, payload);
      } else {
        await onCreate(payload);
      }
      setRowModalOpen(false);
    } catch {
      // Handled via parent toast
    } finally {
      setSavingRow(false);
    }
  }

  async function handleAddDay(e: React.FormEvent) {
    e.preventDefault();
    const label = newDayLabel.trim();
    if (!label) return;
    setAddingDay(true);
    try {
      let categories: Array<{ category: string; priority: Priority }> = [];
      if (newDayMode === 'copy-last' && rows.length > 0) {
        // Find most recent day's categories
        const sorted = [...rows].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        const latestDate = sorted[0]!.date;
        const latestLabel = sorted[0]!.dayLabel;
        const latestRows = rows.filter(
          (r) => r.date === latestDate && r.dayLabel === latestLabel,
        );
        categories = latestRows.map((r) => ({ category: r.category, priority: r.priority }));
      } else if (newDayMode === 'single') {
        categories = [{ category: 'DSA', priority: 'High' }];
      } else {
        categories = DEFAULT_DAY_TEMPLATE.map((category) => ({
          category,
          priority: 'High' as Priority,
        }));
      }
      const newRows: PrepSheetEntryInput[] = categories.map((item) => ({
        dayLabel: label,
        date: newDayDate,
        category: item.category,
        task: '',
        priority: item.priority,
        status: 'To Do',
        done: false,
        notes: '',
      }));
      await onBulkImport(newRows, 'append');
      setDayModalOpen(false);
    } catch {
      // Handled via parent toast
    } finally {
      setAddingDay(false);
    }
  }

  async function handleSaveDayMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!editDayGroup || !editDayLabel.trim()) return;
    setSavingDayMeta(true);
    try {
      await onBulkUpdate(
        editDayGroup.entries.map((entry) => entry.id),
        { dayLabel: editDayLabel.trim(), date: editDayDate },
        `Updated ${editDayLabel.trim()}.`,
      );
      setEditDayGroup(null);
    } catch {
      // Handled via parent toast
    } finally {
      setSavingDayMeta(false);
    }
  }

  async function handleDuplicateDay(group: DayGroup) {
    const nextLabel = suggestNextDayLabel(rows.map((r) => r.dayLabel));
    const nextDate = suggestNextDate([group.date, ...rows.map((r) => r.date)]);
    const cloned: PrepSheetEntryInput[] = group.entries.map((entry) => ({
      dayLabel: nextLabel,
      date: nextDate,
      category: entry.category,
      task: '',
      priority: entry.priority,
      status: 'To Do',
      done: false,
      notes: '',
    }));
    await onBulkImport(cloned, 'append');
  }

  async function handleCommitInlineCell() {
    if (!editingCell) return;
    const { id, field, value } = editingCell;
    const original = rows.find((r) => r.id === id);
    setEditingCell(null);
    if (!original) return;
    const trimmed = field === 'task' ? value.trim() : value;
    if (original[field] === trimmed) return;
    await onUpdate(id, { [field]: trimmed }).catch(() => undefined);
  }

  async function handleToggleDone(entry: PrepSheetEntry) {
    const nextDone = !entry.done;
    const nextStatus: PrepSheetStatus = nextDone
      ? 'Done'
      : entry.status === 'Done'
        ? 'In Progress'
        : entry.status;
    await onUpdate(entry.id, { done: nextDone, status: nextStatus }).catch(() => undefined);
  }

  async function handleStatusChange(entry: PrepSheetEntry, status: PrepSheetStatus) {
    const nextDone = status === 'Done' ? true : entry.status === 'Done' ? false : entry.done;
    await onUpdate(entry.id, { status, done: nextDone }).catch(() => undefined);
  }

  async function handleImportAttachedSheet(mode: 'append' | 'replace') {
    setImporting(true);
    try {
      await onBulkImport(INITIAL_PREP_SHEET_ROWS, mode);
    } catch {
      // Handled via parent toast
    } finally {
      setImporting(false);
    }
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parsePrepSheetCsv(text);
      setCsvPreviewRows(parsed);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleConfirmCsvImport(mode: 'append' | 'replace') {
    if (!csvPreviewRows || csvPreviewRows.length === 0) return;
    setImporting(true);
    try {
      await onBulkImport(csvPreviewRows, mode);
      setCsvPreviewRows(null);
      setCsvFileName('');
    } catch {
      // Handled via parent toast
    } finally {
      setImporting(false);
    }
  }

  function handleExportCsv() {
    const header = ['Day', 'Date', 'Category', 'Task', 'Priority', 'Status', 'Done', 'Notes'];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          csvEscape(r.dayLabel),
          csvEscape(r.date),
          csvEscape(r.category),
          csvEscape(r.task),
          csvEscape(r.priority),
          csvEscape(r.status),
          csvEscape(r.done ? 'TRUE' : 'FALSE'),
          csvEscape(r.notes),
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prep-sheet-${getTodayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function toggleDay(groupKey: string) {
    setCollapsedDays((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }

  async function handleConfirmDeleteRow() {
    if (!deleteRowTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteRowTarget.id);
      setDeleteRowTarget(null);
    } catch {
      // Handled via parent toast
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmDeleteDay() {
    if (!deleteDayTarget) return;
    setDeleting(true);
    try {
      await onBulkDelete(
        deleteDayTarget.entries.map((e) => e.id),
        `Deleted ${deleteDayTarget.dayLabel} (${deleteDayTarget.entries.length} rows).`,
      );
      setDeleteDayTarget(null);
    } catch {
      // Handled via parent toast
    } finally {
      setDeleting(false);
    }
  }

  const renderInlineRow = (entry: PrepSheetEntry, showDayCols: boolean) => {
    const isTaskEditing = editingCell?.id === entry.id && editingCell.field === 'task';
    const isNotesEditing = editingCell?.id === entry.id && editingCell.field === 'notes';

    return (
      <tr
        key={entry.id}
        className={`group border-b border-slate-100 dark:border-slate-800/70 last:border-b-0 transition-colors ${
          entry.done
            ? 'bg-emerald-50/20 dark:bg-emerald-950/10'
            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
        }`}
      >
        {/* Checkbox */}
        <td className="py-2.5 pl-4 pr-2 w-10 align-middle">
          <button
            type="button"
            disabled={!connected}
            onClick={() => void handleToggleDone(entry)}
            aria-label={entry.done ? 'Mark incomplete' : 'Mark complete'}
            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
              entry.done
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
            }`}
          >
            {entry.done && <Check className="w-3 h-3 stroke-[3]" />}
          </button>
        </td>

        {showDayCols && (
          <>
            <td className="py-2.5 px-2 whitespace-nowrap text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
              {entry.dayLabel}
            </td>
            <td className="py-2.5 px-2 whitespace-nowrap text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {entry.date ? formatShortDate(entry.date) : '—'}
            </td>
          </>
        )}

        {/* Category inline select */}
        <td className="py-2 px-2 w-44 align-middle">
          <select
            value={entry.category}
            disabled={!connected}
            onChange={(e) =>
              void onUpdate(entry.id, { category: e.target.value }).catch(() => undefined)
            }
            aria-label="Category"
            className="w-full rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-500 bg-transparent px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-[#0f141c] focus:outline-none cursor-pointer"
          >
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </td>

        {/* Task / Problem inline editable cell */}
        <td className="py-2 px-2 min-w-[220px] align-middle">
          {isTaskEditing ? (
            <input
              type="text"
              autoFocus
              value={editingCell.value}
              onChange={(e) =>
                setEditingCell({ ...editingCell, value: e.target.value })
              }
              onBlur={() => void handleCommitInlineCell()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCommitInlineCell();
                if (e.key === 'Escape') setEditingCell(null);
              }}
              className={`${inputClass} py-1 px-2 text-xs`}
              placeholder="Enter task or problem..."
            />
          ) : (
            <button
              type="button"
              disabled={!connected}
              onClick={() =>
                setEditingCell({ id: entry.id, field: 'task', value: entry.task })
              }
              className={`w-full text-left rounded-md px-2 py-1 text-xs hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors cursor-text disabled:cursor-default ${
                entry.task
                  ? entry.done
                    ? 'line-through text-slate-400 dark:text-slate-500'
                    : 'text-slate-900 dark:text-slate-100'
                  : 'text-slate-400 dark:text-slate-500 italic'
              }`}
            >
              {entry.task || 'Click to add task...'}
            </button>
          )}
        </td>

        {/* Priority inline select */}
        <td className="py-2 px-2 w-28 align-middle">
          <select
            value={entry.priority}
            disabled={!connected}
            onChange={(e) =>
              void onUpdate(entry.id, { priority: e.target.value as Priority }).catch(
                () => undefined,
              )
            }
            aria-label="Priority"
            className={`w-full rounded-md border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-indigo-500 bg-transparent px-2 py-1 text-xs focus:bg-white dark:focus:bg-[#0f141c] focus:outline-none cursor-pointer ${priorityTextClass(
              entry.priority,
            )}`}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p} className="text-slate-900 dark:text-slate-100">
                {p}
              </option>
            ))}
          </select>
        </td>

        {/* Status inline select */}
        <td className="py-2 px-2 w-32 align-middle">
          <select
            value={entry.status}
            disabled={!connected}
            onChange={(e) =>
              void handleStatusChange(entry, e.target.value as PrepSheetStatus)
            }
            aria-label="Status"
            className={`w-full rounded-md border px-2 py-1 text-[11px] font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer ${statusStyles(
              entry.status,
            )}`}
          >
            {PREP_SHEET_STATUSES.map((s) => (
              <option key={s} value={s} className="bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100">
                {s}
              </option>
            ))}
          </select>
        </td>

        {/* Notes / Approach inline editable cell */}
        <td className="py-2 px-2 min-w-[200px] align-middle">
          {isNotesEditing ? (
            <input
              type="text"
              autoFocus
              value={editingCell.value}
              onChange={(e) =>
                setEditingCell({ ...editingCell, value: e.target.value })
              }
              onBlur={() => void handleCommitInlineCell()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCommitInlineCell();
                if (e.key === 'Escape') setEditingCell(null);
              }}
              className={`${inputClass} py-1 px-2 text-xs`}
              placeholder="Approach or formula..."
            />
          ) : (
            <button
              type="button"
              disabled={!connected}
              onClick={() =>
                setEditingCell({ id: entry.id, field: 'notes', value: entry.notes })
              }
              className={`w-full text-left rounded-md px-2 py-1 text-xs line-clamp-2 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors cursor-text disabled:cursor-default ${
                entry.notes
                  ? 'text-slate-600 dark:text-slate-300'
                  : 'text-slate-400 dark:text-slate-500 italic'
              }`}
            >
              {entry.notes || 'Add notes...'}
            </button>
          )}
        </td>

        {/* Actions */}
        <td className="py-2 pl-2 pr-4 w-24 whitespace-nowrap text-right align-middle">
          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              disabled={!connected}
              onClick={() => openEditRowModal(entry)}
              title="Edit row"
              aria-label="Edit row"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={() => setDeleteRowTarget(entry)}
              title="Delete row"
              aria-label="Delete row"
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* KPI Dashboard mirroring the Google Sheet summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`${surfaceClass} p-4`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Tasks
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {summary.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {dayGroups.length} day{dayGroups.length === 1 ? '' : 's'} shown
          </p>
        </div>

        <div className={`${surfaceClass} p-4`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Completed
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {summary.completed}
            </p>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ({summary.pct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
              style={{ width: `${summary.pct}%` }}
            />
          </div>
        </div>

        <div className={`${surfaceClass} p-4`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            High Priority Open
          </p>
          <p
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              summary.highOpen > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {summary.highOpen}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {summary.highOpen > 0 ? 'Requires focus' : 'All high-priority done'}
          </p>
        </div>

        <div className={`${surfaceClass} p-4`}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Queue
          </p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {summary.inProgress + summary.todo}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            In Progress: {summary.inProgress} · To Do: {summary.todo}
          </p>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className={`${surfaceClass} p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search day, task, notes..."
              className={`${inputClass} pl-9 py-1.5`}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`${selectClass} py-1.5 text-xs`}
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${selectClass} py-1.5 text-xs`}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            {PREP_SHEET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className={`${selectClass} py-1.5 text-xs`}
            aria-label="Filter by priority"
          >
            <option value="ALL">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c]">
            <button
              type="button"
              onClick={() => setViewMode('days')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                viewMode === 'days'
                  ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              By Day
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Flat Table
            </button>
          </div>
          <button
            type="button"
            disabled={!connected}
            onClick={() => fileInputRef.current?.click()}
            className={`${btnSecondaryClass} py-1.5 text-xs`}
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className={`${btnSecondaryClass} py-1.5 text-xs`}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            disabled={!connected}
            onClick={openAddDayModal}
            className={`${btnPrimaryClass} py-1.5 text-xs`}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Day
          </button>
        </div>
      </div>

      {/* Empty State with One-Click Attached Sheet Import */}
      {rows.length === 0 ? (
        <div className={`${surfaceClass} p-10 text-center space-y-4`}>
          <div className="mx-auto w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Your Full-Stack MERN &amp; DSA Prep Sheet is Ready
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Import your attached 14-day sheet (Dec 8 – Dec 21, 2026 · 67 rows with DSA problems,
              Blog Posts, React/Next.js, Backend/DB, GitHub &amp; Interview Prep) into Telegram to
              edit every cell, update statuses, add new days, and delete rows right here.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={!connected || importing}
              onClick={() => void handleImportAttachedSheet('append')}
              className={btnPrimaryClass}
            >
              <FileSpreadsheet className="w-4 h-4" />
              {importing ? 'Importing Sheet...' : 'Load My Sheet (14 Days · 67 Rows)'}
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={() => fileInputRef.current?.click()}
              className={btnSecondaryClass}
            >
              <Upload className="w-4 h-4" />
              Upload CSV
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={openAddDayModal}
              className={btnSecondaryClass}
            >
              <Plus className="w-4 h-4" />
              Start Blank Day
            </button>
          </div>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className={`${surfaceClass} p-10 text-center space-y-2`}>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No matching rows
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Clear your search or change your active filters.
          </p>
        </div>
      ) : viewMode === 'days' ? (
        <div className="space-y-4">
          {dayGroups.map((group) => {
            const isCollapsed = collapsedDays.has(group.groupKey);
            return (
              <section key={group.groupKey} className={`${surfaceClass} overflow-hidden`}>
                {/* Day Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f141c]/60">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleDay(group.groupKey)}
                      className="flex items-center gap-2 text-left cursor-pointer"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                        {group.dayLabel}
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {group.date ? formatShortDate(group.date) : 'No date'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={() => openEditDayModal(group)}
                      title="Edit day label or date"
                      aria-label={`Edit ${group.dayLabel}`}
                      className="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500">
                      · {group.categoryCount} categor{group.categoryCount === 1 ? 'y' : 'ies'}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 font-medium">
                      {group.doneCount}/{group.entries.length} ({group.pct}%)
                    </span>
                    <div className="hidden md:block w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                        style={{ width: `${group.pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 shrink-0">
                    {group.openIds.length > 0 && (
                      <button
                        type="button"
                        disabled={!connected}
                        onClick={() =>
                          void onBulkUpdate(
                            group.openIds,
                            { status: 'Done', done: true },
                            `Marked ${group.dayLabel} complete.`,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Done all
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={() =>
                        openCreateRowModal({
                          dayLabel: group.dayLabel,
                          date: group.date,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Row
                    </button>
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={() => void handleDuplicateDay(group)}
                      title="Duplicate this day's categories for the next day"
                      aria-label={`Duplicate ${group.dayLabel}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!connected}
                      onClick={() => setDeleteDayTarget(group)}
                      title="Delete entire day"
                      aria-label={`Delete ${group.dayLabel}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Editable Spreadsheet Table */}
                {!isCollapsed && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          <th className="py-2 pl-4 pr-2 w-10">Done</th>
                          <th className="py-2 px-2 w-44">Category</th>
                          <th className="py-2 px-2">Task / Problem</th>
                          <th className="py-2 px-2 w-28">Priority</th>
                          <th className="py-2 px-2 w-32">Status</th>
                          <th className="py-2 px-2">Notes / Approach</th>
                          <th className="py-2 pl-2 pr-4 text-right w-24">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.entries.map((entry) => renderInlineRow(entry, false))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className={`${surfaceClass} overflow-x-auto`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0f141c]/60">
                <th className="py-2.5 pl-4 pr-2 w-10">Done</th>
                <th className="py-2.5 px-2">Day</th>
                <th className="py-2.5 px-2">Date</th>
                <th className="py-2.5 px-2 w-44">Category</th>
                <th className="py-2.5 px-2">Task / Problem</th>
                <th className="py-2.5 px-2 w-28">Priority</th>
                <th className="py-2.5 px-2 w-32">Status</th>
                <th className="py-2.5 px-2">Notes / Approach</th>
                <th className="py-2.5 pl-2 pr-4 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...filteredRows]
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                .map((entry) => renderInlineRow(entry, true))}
            </tbody>
          </table>
        </div>
      )}

      {/* Subtle footer helper when sheet already has rows */}
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500 px-1">
          <span>
            Click any Task or Notes cell to edit inline, press Enter to save.
          </span>
          <button
            type="button"
            disabled={!connected || importing}
            onClick={() => void handleImportAttachedSheet('replace')}
            className="text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline cursor-pointer disabled:opacity-50"
          >
            Reset to original attached sheet
          </button>
        </div>
      )}

      {/* Add / Edit Row Modal */}
      <Modal
        open={rowModalOpen}
        onClose={() => setRowModalOpen(false)}
        title={editingRow ? 'Edit Sheet Row' : 'Add Sheet Row'}
      >
        <form onSubmit={handleSaveRow} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Day Label" required>
              <input
                type="text"
                required
                value={rowForm.dayLabel}
                onChange={(e) => setRowForm({ ...rowForm, dayLabel: e.target.value })}
                placeholder="TD-1"
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                value={rowForm.date}
                onChange={(e) => setRowForm({ ...rowForm, date: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <Field label="Category" required>
            {useCustomCategory ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  placeholder="e.g., System Design"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setUseCustomCategory(false)}
                  className={`${btnSecondaryClass} shrink-0`}
                >
                  Presets
                </button>
              </div>
            ) : (
              <select
                value={rowForm.category}
                onChange={(e) => {
                  if (e.target.value === '__CUSTOM__') {
                    setUseCustomCategory(true);
                  } else {
                    setRowForm({ ...rowForm, category: e.target.value });
                  }
                }}
                className={`${selectClass} w-full`}
              >
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__CUSTOM__">+ Custom Category...</option>
              </select>
            )}
          </Field>

          <Field label="Task / Problem">
            <input
              type="text"
              value={rowForm.task}
              onChange={(e) => setRowForm({ ...rowForm, task: e.target.value })}
              placeholder="e.g., Rotate matrix 90 degrees"
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Priority">
              <select
                value={rowForm.priority}
                onChange={(e) =>
                  setRowForm({ ...rowForm, priority: e.target.value as Priority })
                }
                className={`${selectClass} w-full`}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={rowForm.status}
                onChange={(e) => {
                  const status = e.target.value as PrepSheetStatus;
                  setRowForm({
                    ...rowForm,
                    status,
                    done: status === 'Done' ? true : rowForm.done,
                  });
                }}
                className={`${selectClass} w-full`}
              >
                {PREP_SHEET_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Notes / Approach">
            <textarea
              rows={3}
              value={rowForm.notes}
              onChange={(e) => setRowForm({ ...rowForm, notes: e.target.value })}
              placeholder="Key formula, approach, links, or reminder..."
              className={inputClass}
            />
          </Field>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rowForm.done}
              onChange={(e) => setRowForm({ ...rowForm, done: e.target.checked })}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Checked as Done
          </label>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRowModalOpen(false)}
              className={btnSecondaryClass}
              disabled={savingRow}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass} disabled={savingRow}>
              {savingRow ? 'Saving...' : editingRow ? 'Save Changes' : 'Add Row'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Day Modal */}
      <Modal
        open={dayModalOpen}
        onClose={() => setDayModalOpen(false)}
        title="Add New Day"
      >
        <form onSubmit={handleAddDay} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Day Label" required>
              <input
                type="text"
                required
                value={newDayLabel}
                onChange={(e) => setNewDayLabel(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                value={newDayDate}
                onChange={(e) => setNewDayDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <Field label="Starting Rows">
            <select
              value={newDayMode}
              onChange={(e) =>
                setNewDayMode(e.target.value as 'template' | 'copy-last' | 'single')
              }
              className={`${selectClass} w-full`}
            >
              {rows.length > 0 && (
                <option value="copy-last">Copy categories from latest day</option>
              )}
              <option value="template">
                Default routine (DSA, Backend / DB, Github, Interview Prep, Blog Post)
              </option>
              <option value="single">Single blank DSA row</option>
            </select>
          </Field>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDayModalOpen(false)}
              className={btnSecondaryClass}
              disabled={addingDay}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass} disabled={addingDay}>
              {addingDay ? 'Adding...' : 'Create Day'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Day Header Modal */}
      <Modal
        open={Boolean(editDayGroup)}
        onClose={() => setEditDayGroup(null)}
        title="Edit Day Label & Date"
      >
        <form onSubmit={handleSaveDayMeta} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Day Label" required>
              <input
                type="text"
                required
                value={editDayLabel}
                onChange={(e) => setEditDayLabel(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                value={editDayDate}
                onChange={(e) => setEditDayDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Updates all {editDayGroup?.entries.length ?? 0} rows in this day block at once.
          </p>
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditDayGroup(null)}
              className={btnSecondaryClass}
              disabled={savingDayMeta}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass} disabled={savingDayMeta}>
              {savingDayMeta ? 'Saving...' : 'Save Day'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Preview & Confirm Modal */}
      <Modal
        open={csvPreviewRows !== null}
        onClose={() => setCsvPreviewRows(null)}
        title="Import Prep Sheet CSV"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Found <strong className="font-mono">{csvPreviewRows?.length ?? 0}</strong> rows in{' '}
            <span className="font-mono text-xs">{csvFileName}</span>.
          </p>
          {csvPreviewRows && csvPreviewRows.length === 0 ? (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              No valid rows detected. Make sure your CSV follows your Google Sheet or exported Prep
              Sheet format.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {(csvPreviewRows ?? []).slice(0, 12).map((r, i) => (
                <div key={i} className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="truncate text-slate-800 dark:text-slate-200">
                    <span className="font-mono text-slate-400 mr-1.5">{r.dayLabel}</span>
                    <span className="font-medium">{r.category}</span>
                    {r.task ? ` — ${r.task}` : ''}
                  </span>
                  <span className="text-slate-400 shrink-0">{r.status}</span>
                </div>
              ))}
              {(csvPreviewRows?.length ?? 0) > 12 && (
                <div className="px-3 py-1.5 text-center text-slate-400">
                  + {(csvPreviewRows?.length ?? 0) - 12} more rows
                </div>
              )}
            </div>
          )}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCsvPreviewRows(null)}
              className={btnSecondaryClass}
              disabled={importing}
            >
              Cancel
            </button>
            {csvPreviewRows && csvPreviewRows.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleConfirmCsvImport('append')}
                  className={btnSecondaryClass}
                >
                  Append Rows
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleConfirmCsvImport('replace')}
                  className={btnPrimaryClass}
                >
                  {importing ? 'Importing...' : 'Replace Sheet'}
                </button>
              </>
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Row Dialog */}
      <ConfirmDialog
        open={Boolean(deleteRowTarget)}
        onClose={() => setDeleteRowTarget(null)}
        onConfirm={handleConfirmDeleteRow}
        title="Delete row"
        message={`Delete "${deleteRowTarget?.task || deleteRowTarget?.category || 'this row'}" from ${
          deleteRowTarget?.dayLabel ?? ''
        }? This cannot be undone.`}
        busy={deleting}
      />

      {/* Delete Day Dialog */}
      <ConfirmDialog
        open={Boolean(deleteDayTarget)}
        onClose={() => setDeleteDayTarget(null)}
        onConfirm={handleConfirmDeleteDay}
        title={`Delete ${deleteDayTarget?.dayLabel ?? 'day'}`}
        message={`Delete all ${deleteDayTarget?.entries.length ?? 0} rows in ${
          deleteDayTarget?.dayLabel ?? ''
        } (${deleteDayTarget?.date || 'no date'})? This cannot be undone.`}
        busy={deleting}
      />
    </div>
  );
}
