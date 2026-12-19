import React, { useMemo, useState } from 'react';
import {
  CalendarArrowUp,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PRIORITIES,
  TASK_CATEGORIES,
  type Priority,
  type Task,
  type TaskCategory,
  type TaskInput,
} from '../../lib/schemas.ts';
import {
  addDaysIso,
  formatDayHeading,
  formatShortDate,
  getTodayIso,
} from '../../lib/dates.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  Field,
  inputClass,
  Modal,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

type TaskTab = 'today' | 'upcoming' | 'overdue' | 'all' | 'completed';
type GroupMode = 'day-category' | 'category' | 'flat';
type SortMode = 'priority' | 'status' | 'title';

interface TasksViewProps {
  tasks: Task[];
  onCreate: (input: TaskInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<TaskInput>) => Promise<void>;
  onBulkUpdate: (
    ids: string[],
    patch: Partial<TaskInput>,
    successMessage: string,
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  createTrigger: number;
}

const PRIORITY_RANK: Record<Priority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

const NO_DATE_KEY = '__NO_DATE__';

const emptyForm = (overrides: Partial<TaskInput> = {}): TaskInput => ({
  title: '',
  category: 'General',
  date: getTodayIso(),
  priority: 'Medium',
  completed: false,
  notes: '',
  ...overrides,
});

export function TasksView({
  tasks,
  onCreate,
  onUpdate,
  onBulkUpdate,
  onDelete,
  createTrigger,
}: TasksViewProps) {
  const today = getTodayIso();
  const tomorrow = addDaysIso(1, today);

  const [tab, setTab] = useState<TaskTab>('all');
  const [groupMode, setGroupMode] = useState<GroupMode>('day-category');
  const [sortMode, setSortMode] = useState<SortMode>('priority');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  const [collapsedDays, setCollapsedDays] = useState<Set<string>>(() => new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());

  // Inline quick-add state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDate, setQuickDate] = useState(today);
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('DSA');
  const [quickPriority, setQuickPriority] = useState<Priority>('Medium');
  const [quickAdding, setQuickAdding] = useState(false);

  // Modal & dialogs
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskInput>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkBusyKey, setBulkBusyKey] = useState<string | null>(null);

  React.useEffect(() => {
    if (createTrigger > 0) {
      setEditingTask(null);
      setForm(
        emptyForm({
          date: tab === 'upcoming' ? tomorrow : today,
          category: categoryFilter !== 'ALL' ? (categoryFilter as TaskCategory) : 'General',
        }),
      );
      setModalOpen(true);
    }
  }, [createTrigger]);

  const sortTasks = React.useCallback(
    (list: Task[]) => {
      return [...list].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortMode === 'priority') {
          const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          if (diff !== 0) return diff;
          return a.title.localeCompare(b.title);
        }
        if (sortMode === 'title') {
          return a.title.localeCompare(b.title);
        }
        // 'status': open first, then date, then priority
        const dateCmp = (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99');
        if (dateCmp !== 0) return dateCmp;
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      });
    },
    [sortMode],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (tab === 'today' && t.date !== today) return false;
      if (tab === 'upcoming' && (!t.date || t.date <= today || t.completed)) return false;
      if (tab === 'overdue' && (!t.date || t.date >= today || t.completed)) return false;
      if (tab === 'completed' && !t.completed) return false;
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (q && !`${t.title} ${t.notes} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, tab, today, categoryFilter, priorityFilter, search]);

  const tabCounts = useMemo(
    () => ({
      today: tasks.filter((t) => t.date === today).length,
      upcoming: tasks.filter((t) => t.date && t.date > today && !t.completed).length,
      overdue: tasks.filter((t) => t.date && t.date < today && !t.completed).length,
      all: tasks.length,
      completed: tasks.filter((t) => t.completed).length,
    }),
    [tasks, today],
  );

  const summary = useMemo(() => {
    const total = filtered.length;
    const done = filtered.filter((t) => t.completed).length;
    const open = total - done;
    const highOpen = filtered.filter((t) => !t.completed && t.priority === 'High').length;
    const overdueOpen = filtered.filter(
      (t) => !t.completed && t.date && t.date < today,
    ).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, open, highOpen, overdueOpen, pct };
  }, [filtered, today]);

  // Day -> Category structured hierarchy
  const dayGroups = useMemo(() => {
    const byDay = new Map<string, Task[]>();
    for (const task of filtered) {
      const key = task.date || NO_DATE_KEY;
      const bucket = byDay.get(key);
      if (bucket) bucket.push(task);
      else byDay.set(key, [task]);
    }

    const sortedDayKeys = Array.from(byDay.keys()).sort((a, b) => {
      if (a === NO_DATE_KEY) return 1;
      if (b === NO_DATE_KEY) return -1;
      return a.localeCompare(b);
    });

    return sortedDayKeys.map((dayKey) => {
      const dayTasks = byDay.get(dayKey) ?? [];
      const byCategory = new Map<TaskCategory, Task[]>();
      for (const task of dayTasks) {
        const list = byCategory.get(task.category);
        if (list) list.push(task);
        else byCategory.set(task.category, [task]);
      }

      const categories = TASK_CATEGORIES.filter((cat) => byCategory.has(cat)).map((cat) => {
        const items = sortTasks(byCategory.get(cat) ?? []);
        const doneCount = items.filter((t) => t.completed).length;
        return {
          category: cat,
          items,
          doneCount,
          totalCount: items.length,
          openIds: items.filter((t) => !t.completed).map((t) => t.id),
        };
      });

      const doneCount = dayTasks.filter((t) => t.completed).length;
      const openIds = dayTasks.filter((t) => !t.completed).map((t) => t.id);
      const isOverdueDay = dayKey !== NO_DATE_KEY && dayKey < today && openIds.length > 0;

      return {
        dayKey,
        dateValue: dayKey === NO_DATE_KEY ? '' : dayKey,
        label: dayKey === NO_DATE_KEY ? 'No Date' : formatDayHeading(dayKey),
        categories,
        doneCount,
        totalCount: dayTasks.length,
        pct: dayTasks.length > 0 ? Math.round((doneCount / dayTasks.length) * 100) : 0,
        openIds,
        isOverdueDay,
      };
    });
  }, [filtered, sortTasks, today]);

  // Pure Category structure
  const categoryGroups = useMemo(() => {
    const byCategory = new Map<TaskCategory, Task[]>();
    for (const task of filtered) {
      const list = byCategory.get(task.category);
      if (list) list.push(task);
      else byCategory.set(task.category, [task]);
    }
    return TASK_CATEGORIES.filter((cat) => byCategory.has(cat)).map((cat) => {
      const items = [...(byCategory.get(cat) ?? [])].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const dCmp = (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99');
        if (dCmp !== 0) return dCmp;
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      });
      const doneCount = items.filter((t) => t.completed).length;
      const openIds = items.filter((t) => !t.completed).map((t) => t.id);
      return {
        category: cat,
        items,
        doneCount,
        totalCount: items.length,
        pct: items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0,
        openIds,
      };
    });
  }, [filtered]);

  const flatList = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const dateCmp = (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99');
      if (sortMode === 'status' && dateCmp !== 0) return dateCmp;
      if (sortMode === 'priority') {
        const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (pDiff !== 0) return pDiff;
        return dateCmp;
      }
      if (sortMode === 'title') return a.title.localeCompare(b.title);
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    });
  }, [filtered, sortMode]);

  function openCreateWith(overrides: Partial<TaskInput> = {}) {
    setEditingTask(null);
    setForm(
      emptyForm({
        date: overrides.date !== undefined ? overrides.date : tab === 'upcoming' ? tomorrow : today,
        category:
          overrides.category ??
          (categoryFilter !== 'ALL' ? (categoryFilter as TaskCategory) : 'General'),
        ...overrides,
      }),
    );
    setModalOpen(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setForm({
      title: task.title,
      category: task.category,
      date: task.date,
      priority: task.priority,
      completed: task.completed,
      notes: task.notes,
    });
    setModalOpen(true);
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    setQuickAdding(true);
    try {
      await onCreate({
        title: trimmed,
        category: quickCategory,
        date: quickDate,
        priority: quickPriority,
        completed: false,
        notes: '',
      });
      setQuickTitle('');
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setQuickAdding(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      if (editingTask) {
        await onUpdate(editingTask.id, form);
      } else {
        await onCreate(form);
      }
      setModalOpen(false);
    } catch {
      // Keep modal open so user preserves typed input
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setDeleting(false);
    }
  }

  async function handleBulk(
    key: string,
    ids: string[],
    patch: Partial<TaskInput>,
    message: string,
  ) {
    if (ids.length === 0) return;
    setBulkBusyKey(key);
    try {
      await onBulkUpdate(ids, patch, message);
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setBulkBusyKey(null);
    }
  }

  function toggleDay(dayKey: string) {
    setCollapsedDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayKey)) next.delete(dayKey);
      else next.add(dayKey);
      return next;
    });
  }

  function toggleGroup(groupKey: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }

  const allCollapsed =
    groupMode === 'day-category'
      ? dayGroups.length > 0 && dayGroups.every((d) => collapsedDays.has(d.dayKey))
      : groupMode === 'category'
        ? categoryGroups.length > 0 && categoryGroups.every((c) => collapsedGroups.has(c.category))
        : false;

  function handleToggleExpandAll() {
    if (groupMode === 'day-category') {
      if (allCollapsed) setCollapsedDays(new Set());
      else setCollapsedDays(new Set(dayGroups.map((d) => d.dayKey)));
    } else if (groupMode === 'category') {
      if (allCollapsed) setCollapsedGroups(new Set());
      else setCollapsedGroups(new Set(categoryGroups.map((c) => c.category)));
    }
  }

  const priorityTone = (p: Priority) =>
    p === 'High'
      ? 'text-rose-600 dark:text-rose-400 font-medium'
      : p === 'Medium'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-slate-500 dark:text-slate-400';

  const renderTaskRow = (task: Task, opts: { showCategory?: boolean; showDate?: boolean }) => {
    const overdue = Boolean(task.date && task.date < today && !task.completed);
    const moveTarget = task.date === today ? tomorrow : today;
    const moveLabel = task.date === today ? 'Move to Tomorrow' : 'Move to Today';

    return (
      <div
        key={task.id}
        className="group flex items-start gap-3 px-4 py-2.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
      >
        <button
          type="button"
          onClick={() =>
            void onUpdate(task.id, { completed: !task.completed }).catch(() => undefined)
          }
          aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            task.completed
              ? 'bg-emerald-600 border-emerald-600 text-white'
              : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
          }`}
        >
          {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={`text-sm leading-snug ${
              task.completed
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {task.title}
          </p>
          {task.notes && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
              {task.notes}
            </p>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className={priorityTone(task.priority)}>{task.priority}</span>
            {opts.showCategory && (
              <>
                <span aria-hidden="true">·</span>
                <span>{task.category}</span>
              </>
            )}
            {opts.showDate && task.date && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono ${
                    overdue ? 'text-rose-600 dark:text-rose-400 font-medium' : ''
                  }`}
                >
                  {overdue
                    ? `Overdue (${formatShortDate(task.date)})`
                    : formatShortDate(task.date)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {!task.completed && (
            <button
              type="button"
              onClick={() => void onUpdate(task.id, { date: moveTarget }).catch(() => undefined)}
              title={moveLabel}
              aria-label={moveLabel}
              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <CalendarArrowUp className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              openCreateWith({
                title: `${task.title} (copy)`,
                category: task.category,
                date: task.date || today,
                priority: task.priority,
                completed: false,
                notes: task.notes,
              })
            }
            title="Duplicate task"
            aria-label="Duplicate task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(task)}
            title="Edit task"
            aria-label="Edit task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(task)}
            title="Delete task"
            aria-label="Delete task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Compact inline quick-add bar */}
      <form
        onSubmit={handleQuickAdd}
        className={`${surfaceClass} p-3 flex flex-col lg:flex-row lg:items-center gap-2`}
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Quick-add task and press Enter..."
          className={`${inputClass} flex-1`}
          disabled={quickAdding}
        />
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <input
            type="date"
            value={quickDate}
            onChange={(e) => setQuickDate(e.target.value)}
            aria-label="Task date"
            className={`${inputClass} font-mono w-full sm:w-[148px]`}
            disabled={quickAdding}
          />
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as TaskCategory)}
            aria-label="Task category"
            className={`${selectClass} flex-1 sm:flex-none`}
            disabled={quickAdding}
          >
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as Priority)}
            aria-label="Task priority"
            className={`${selectClass} flex-1 sm:flex-none`}
            disabled={quickAdding}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={quickAdding || !quickTitle.trim()}
            className={btnPrimaryClass}
          >
            <Plus className="w-4 h-4" />
            {quickAdding ? 'Adding...' : 'Add'}
          </button>
        </div>
      </form>

      {/* Tabs + Grouping switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#18202c] self-start overflow-x-auto max-w-full">
          {(
            [
              ['all', 'All'],
              ['today', 'Today'],
              ['upcoming', 'Upcoming'],
              ['overdue', 'Overdue'],
              ['completed', 'Completed'],
            ] as Array<[TaskTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === key
                  ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}{' '}
              <span
                className={`ml-1 tabular-nums ${
                  key === 'overdue' && tabCounts.overdue > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                {tabCounts[key]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#18202c]">
            {(
              [
                ['day-category', 'Day & Category'],
                ['category', 'Category'],
                ['flat', 'List'],
              ] as Array<[GroupMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setGroupMode(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  groupMode === mode
                    ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {groupMode !== 'flat' && (
            <button
              type="button"
              onClick={handleToggleExpandAll}
              className={`${btnSecondaryClass} py-1.5 px-3 text-xs`}
            >
              {allCollapsed ? 'Expand all' : 'Collapse all'}
            </button>
          )}
        </div>
      </div>

      {/* Filters + Compact Progress Summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {summary.done} / {summary.total} done ({summary.pct}%)
          </span>
          <div className="w-24 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-transform origin-left duration-300"
              style={{ width: `${summary.pct}%` }}
            />
          </div>
          <span aria-hidden="true">·</span>
          <span>{summary.open} remaining</span>
          {summary.highOpen > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {summary.highOpen} high priority
              </span>
            </>
          )}
          {summary.overdueOpen > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                {summary.overdueOpen} overdue
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-48 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className={`${inputClass} pl-8 py-1.5`}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`${selectClass} py-1.5 text-xs`}
            aria-label="Filter by category"
          >
            <option value="ALL">All Categories</option>
            {TASK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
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
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className={`${selectClass} py-1.5 text-xs`}
            aria-label="Sort tasks"
          >
            <option value="priority">Sort: Priority</option>
            <option value="status">Sort: Date</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No tasks match this view"
          description="Use the quick-add bar above to plan your day, or adjust your active filters."
          action={
            <button type="button" onClick={() => openCreateWith()} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              New Task
            </button>
          }
        />
      ) : groupMode === 'day-category' ? (
        <div className="space-y-4">
          {dayGroups.map((day) => {
            const isCollapsed = collapsedDays.has(day.dayKey);
            const dayBulkKey = `day-${day.dayKey}`;
            const dayBusy = bulkBusyKey === dayBulkKey;

            return (
              <section key={day.dayKey} className={`${surfaceClass} overflow-hidden`}>
                {/* Day Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f141c]/60">
                  <button
                    type="button"
                    onClick={() => toggleDay(day.dayKey)}
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <h2
                      className={`text-sm font-semibold truncate ${
                        day.isOverdueDay
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {day.label}
                    </h2>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {day.doneCount}/{day.totalCount}
                    </span>
                    <div className="hidden sm:block w-16 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden ml-1 shrink-0">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-transform origin-left duration-300"
                        style={{ width: `${day.pct}%` }}
                      />
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {day.isOverdueDay && (
                      <button
                        type="button"
                        disabled={dayBusy}
                        onClick={() =>
                          void handleBulk(
                            `${dayBulkKey}-move`,
                            day.openIds,
                            { date: today },
                            `Moved ${day.openIds.length} overdue task${day.openIds.length === 1 ? '' : 's'} to today.`,
                          )
                        }
                        className="px-2.5 py-1 rounded-md text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        Move to Today
                      </button>
                    )}
                    {day.openIds.length > 0 && (
                      <button
                        type="button"
                        disabled={dayBusy}
                        onClick={() =>
                          void handleBulk(
                            dayBulkKey,
                            day.openIds,
                            { completed: true },
                            `Marked ${day.openIds.length} task${day.openIds.length === 1 ? '' : 's'} complete.`,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Done all
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openCreateWith({ date: day.dateValue })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                {/* Category Sub-Groups inside the Day */}
                {!isCollapsed && (
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {day.categories.map((cat) => {
                      const catBulkKey = `${day.dayKey}-${cat.category}`;
                      return (
                        <div key={cat.category}>
                          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-slate-50/40 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/70">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {cat.category}
                              </span>
                              <span className="font-mono text-slate-400 tabular-nums">
                                {cat.doneCount}/{cat.totalCount}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {cat.openIds.length > 1 && (
                                <button
                                  type="button"
                                  disabled={bulkBusyKey === catBulkKey}
                                  onClick={() =>
                                    void handleBulk(
                                      catBulkKey,
                                      cat.openIds,
                                      { completed: true },
                                      `Completed ${cat.openIds.length} ${cat.category} tasks.`,
                                    )
                                  }
                                  className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  Complete all
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  openCreateWith({
                                    date: day.dateValue,
                                    category: cat.category,
                                  })
                                }
                                aria-label={`Add ${cat.category} task on ${day.label}`}
                                title={`Add ${cat.category} task`}
                                className="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                            {cat.items.map((task) =>
                              renderTaskRow(task, { showCategory: false, showDate: false }),
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : groupMode === 'category' ? (
        <div className="space-y-4">
          {categoryGroups.map((cat) => {
            const isCollapsed = collapsedGroups.has(cat.category);
            return (
              <section key={cat.category} className={`${surfaceClass} overflow-hidden`}>
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f141c]/60">
                  <button
                    type="button"
                    onClick={() => toggleGroup(cat.category)}
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {cat.category}
                    </h2>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {cat.doneCount}/{cat.totalCount}
                    </span>
                    <div className="hidden sm:block w-16 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden ml-1 shrink-0">
                      <div
                        className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-transform origin-left duration-300"
                        style={{ width: `${cat.pct}%` }}
                      />
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {cat.openIds.length > 0 && (
                      <button
                        type="button"
                        disabled={bulkBusyKey === `cat-${cat.category}`}
                        onClick={() =>
                          void handleBulk(
                            `cat-${cat.category}`,
                            cat.openIds,
                            { completed: true },
                            `Completed ${cat.openIds.length} ${cat.category} tasks.`,
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Done all
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openCreateWith({ category: cat.category })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
                {!isCollapsed && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {cat.items.map((task) =>
                      renderTaskRow(task, { showCategory: false, showDate: true }),
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className={`${surfaceClass} divide-y divide-slate-100 dark:divide-slate-800/80`}>
          {flatList.map((task) =>
            renderTaskRow(task, { showCategory: true, showDate: true }),
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'New Task'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Title" required>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Revise Dynamic Programming on Trees"
              className={inputClass}
              autoFocus
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as TaskCategory })
                }
                className={`${selectClass} w-full`}
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Priority">
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                className={`${selectClass} w-full`}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Due Date">
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional checklist or links..."
              className={inputClass}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.completed}
              onChange={(e) => setForm({ ...form, completed: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Mark as completed
          </label>
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={btnSecondaryClass}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass} disabled={saving}>
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete task"
        message={`Delete "${deleteTarget?.title ?? ''}" from your Telegram database? This cannot be undone.`}
        busy={deleting}
      />
    </div>
  );
}
