import React, { useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Search, Trash2, FileText } from 'lucide-react';
import {
  DSA_DIFFICULTIES,
  DSA_PATTERNS,
  DSA_PLATFORMS,
  DSA_STATUSES,
  toSafeHref,
  type CodingProblem,
  type CodingProblemInput,
  type DsaDifficulty,
  type DsaPattern,
  type DsaPlatform,
  type DsaStatus,
} from '../../lib/schemas.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Field,
  inputClass,
  MarkdownViewer,
  Modal,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

interface DsaViewProps {
  problems: CodingProblem[];
  onCreate: (input: CodingProblemInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<CodingProblemInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  createTrigger: number;
}

const emptyForm = (): CodingProblemInput => ({
  title: '',
  pattern: 'Arrays',
  platform: 'LeetCode',
  difficulty: 'Medium',
  status: 'Todo',
  link: '',
  timeComplexity: '',
  spaceComplexity: '',
  notes: '',
});

export function DsaView({ problems, onCreate, onUpdate, onDelete, createTrigger }: DsaViewProps) {
  const [search, setSearch] = useState('');
  const [patternFilter, setPatternFilter] = useState('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [platformFilter, setPlatformFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CodingProblem | null>(null);
  const [form, setForm] = useState<CodingProblemInput>(emptyForm());
  const [saving, setSaving] = useState(false);

  const [drawerProblem, setDrawerProblem] = useState<CodingProblem | null>(null);
  const [drawerMode, setDrawerMode] = useState<'preview' | 'edit'>('preview');
  const [drawerNotes, setDrawerNotes] = useState('');
  const [drawerTime, setDrawerTime] = useState('');
  const [drawerSpace, setDrawerSpace] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CodingProblem | null>(null);
  const [deleting, setDeleting] = useState(false);

  React.useEffect(() => {
    if (createTrigger > 0) {
      setEditing(null);
      setForm(emptyForm());
      setModalOpen(true);
    }
  }, [createTrigger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problems.filter((p) => {
      if (patternFilter !== 'ALL' && p.pattern !== patternFilter) return false;
      if (difficultyFilter !== 'ALL' && p.difficulty !== difficultyFilter) return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (platformFilter !== 'ALL' && p.platform !== platformFilter) return false;
      if (q && !`${p.title} ${p.pattern} ${p.notes}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [problems, search, patternFilter, difficultyFilter, statusFilter, platformFilter]);

  const solvedCount = problems.filter((p) => p.status === 'Solved').length;

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  }

  function openEdit(problem: CodingProblem) {
    setEditing(problem);
    setForm({
      title: problem.title,
      pattern: problem.pattern,
      platform: problem.platform,
      difficulty: problem.difficulty,
      status: problem.status,
      link: problem.link,
      timeComplexity: problem.timeComplexity,
      spaceComplexity: problem.spaceComplexity,
      notes: problem.notes,
    });
    setModalOpen(true);
  }

  function openNotesDrawer(problem: CodingProblem) {
    setDrawerProblem(problem);
    setDrawerNotes(problem.notes);
    setDrawerTime(problem.timeComplexity);
    setDrawerSpace(problem.spaceComplexity);
    setDrawerMode(problem.notes.trim() ? 'preview' : 'edit');
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await onUpdate(editing.id, form);
      } else {
        await onCreate(form);
      }
      setModalOpen(false);
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveNotes() {
    if (!drawerProblem) return;
    setSavingNotes(true);
    try {
      await onUpdate(drawerProblem.id, {
        notes: drawerNotes,
        timeComplexity: drawerTime,
        spaceComplexity: drawerSpace,
      });
      setDrawerProblem({
        ...drawerProblem,
        notes: drawerNotes,
        timeComplexity: drawerTime,
        spaceComplexity: drawerSpace,
      });
      setDrawerMode('preview');
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      if (drawerProblem?.id === deleteTarget.id) setDrawerProblem(null);
      setDeleteTarget(null);
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setDeleting(false);
    }
  }

  const difficultyTone = (d: DsaDifficulty) =>
    d === 'Easy'
      ? 'text-emerald-600 dark:text-emerald-400'
      : d === 'Medium'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400';

  const statusTone = (s: DsaStatus) =>
    s === 'Solved'
      ? 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30'
      : s === 'Revisit'
        ? 'text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30'
        : s === 'Attempted'
          ? 'text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/30'
          : 'text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f141c]';

  return (
    <div className="space-y-5">
      {/* Multi-filter bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
          {solvedCount} / {problems.length} solved · showing {filtered.length}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problem..."
              className={`${inputClass} pl-8 py-1.5`}
            />
          </div>
          <select
            value={patternFilter}
            onChange={(e) => setPatternFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by pattern"
          >
            <option value="ALL">All Patterns</option>
            {DSA_PATTERNS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by difficulty"
          >
            <option value="ALL">All Difficulties</option>
            {DSA_DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            {DSA_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by platform"
          >
            <option value="ALL">All Platforms</option>
            {DSA_PLATFORMS.map((pl) => (
              <option key={pl} value={pl}>
                {pl}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Dense Coding Sheet Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No coding problems found"
          description="Add your first DSA problem to track patterns, complexity, and Markdown approach notes."
          action={
            <button type="button" onClick={openCreate} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Add Problem
            </button>
          }
        />
      ) : (
        <div className={`${surfaceClass} overflow-x-auto`}>
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Problem</th>
                <th className="py-2.5 px-3">Pattern</th>
                <th className="py-2.5 px-3">Difficulty</th>
                <th className="py-2.5 px-3">Complexity</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.map((problem) => {
                const safeHref = toSafeHref(problem.link);
                return (
                  <tr
                    key={problem.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => openNotesDrawer(problem)}
                        className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                      >
                        {problem.title}
                      </button>
                      <div className="mt-0.5 text-xs text-slate-400 flex items-center gap-1.5">
                        <span>{problem.platform}</span>
                        {problem.notes.trim() && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => openNotesDrawer(problem)}
                              className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              Notes
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {problem.pattern}
                    </td>
                    <td className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap ${difficultyTone(problem.difficulty)}`}>
                      {problem.difficulty}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {problem.timeComplexity || problem.spaceComplexity
                        ? `${problem.timeComplexity || '—'} / ${problem.spaceComplexity || '—'}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={problem.status}
                        onChange={(e) =>
                          void onUpdate(problem.id, { status: e.target.value as DsaStatus }).catch(
                            () => undefined,
                          )
                        }
                        aria-label={`Status for ${problem.title}`}
                        className={`rounded-md border px-2 py-1 text-xs font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${statusTone(problem.status)}`}
                      >
                        {DSA_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {safeHref && (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open problem link"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(problem)}
                          aria-label="Edit problem"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(problem)}
                          aria-label="Delete problem"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Markdown Notes Slide-Over Drawer */}
      <Drawer
        open={Boolean(drawerProblem)}
        onClose={() => setDrawerProblem(null)}
        title={drawerProblem?.title ?? 'Problem Notes'}
        subtitle={
          drawerProblem
            ? `${drawerProblem.pattern} · ${drawerProblem.difficulty} · ${drawerProblem.platform}`
            : undefined
        }
      >
        {drawerProblem && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#18202c]">
                <button
                  type="button"
                  onClick={() => setDrawerMode('preview')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    drawerMode === 'preview'
                      ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerMode('edit')}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    drawerMode === 'edit'
                      ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Edit Markdown
                </button>
              </div>
              {toSafeHref(drawerProblem.link) && (
                <a
                  href={toSafeHref(drawerProblem.link)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Open on {drawerProblem.platform}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {drawerMode === 'edit' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Time Complexity">
                    <input
                      type="text"
                      value={drawerTime}
                      onChange={(e) => setDrawerTime(e.target.value)}
                      placeholder="e.g., O(n log n)"
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                  <Field label="Space Complexity">
                    <input
                      type="text"
                      value={drawerSpace}
                      onChange={(e) => setDrawerSpace(e.target.value)}
                      placeholder="e.g., O(n)"
                      className={`${inputClass} font-mono`}
                    />
                  </Field>
                </div>
                <Field label="Notes (Markdown supported)">
                  <textarea
                    rows={15}
                    value={drawerNotes}
                    onChange={(e) => setDrawerNotes(e.target.value)}
                    placeholder="Write your intuition, code snippet using ```ts ... ```, and edge cases..."
                    className={`${inputClass} font-mono text-xs leading-relaxed`}
                  />
                </Field>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerMode('preview')}
                    className={btnSecondaryClass}
                    disabled={savingNotes}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className={btnPrimaryClass}
                    disabled={savingNotes}
                  >
                    {savingNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-6 text-xs text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 pb-3 font-mono tabular-nums">
                  <span>Time: {drawerTime || '—'}</span>
                  <span>Space: {drawerSpace || '—'}</span>
                </div>
                <MarkdownViewer content={drawerNotes} />
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Create / Edit Problem Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Coding Problem' : 'Add Coding Problem'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          <Field label="Problem Title" required>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Trapping Rain Water"
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Pattern">
              <select
                value={form.pattern}
                onChange={(e) => setForm({ ...form, pattern: e.target.value as DsaPattern })}
                className={`${selectClass} w-full`}
              >
                {DSA_PATTERNS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Platform">
              <select
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value as DsaPlatform })}
                className={`${selectClass} w-full`}
              >
                {DSA_PLATFORMS.map((pl) => (
                  <option key={pl} value={pl}>
                    {pl}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Difficulty">
              <select
                value={form.difficulty}
                onChange={(e) =>
                  setForm({ ...form, difficulty: e.target.value as DsaDifficulty })
                }
                className={`${selectClass} w-full`}
              >
                {DSA_DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as DsaStatus })}
                className={`${selectClass} w-full`}
              >
                {DSA_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Problem URL">
              <input
                type="url"
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="https://leetcode.com/..."
                className={inputClass}
              />
            </Field>
            <Field label="Time Complexity">
              <input
                type="text"
                value={form.timeComplexity}
                onChange={(e) => setForm({ ...form, timeComplexity: e.target.value })}
                placeholder="O(n)"
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Space Complexity">
              <input
                type="text"
                value={form.spaceComplexity}
                onChange={(e) => setForm({ ...form, spaceComplexity: e.target.value })}
                placeholder="O(1)"
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
          <Field label="Notes (Markdown)">
            <textarea
              rows={5}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Key insight, edge cases, and code snippets..."
              className={`${inputClass} font-mono text-xs`}
            />
          </Field>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={btnSecondaryClass}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className={btnPrimaryClass} disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Problem'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete problem"
        message={`Remove "${deleteTarget?.title ?? ''}" from your DSA sheet?`}
        busy={deleting}
      />
    </div>
  );
}
