import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  JOB_STATUSES,
  toSafeHref,
  WORK_MODES,
  type JobApplication,
  type JobApplicationInput,
  type JobStatus,
  type WorkMode,
} from '../../lib/schemas.ts';
import { formatShortDate, getTodayIso } from '../../lib/dates.ts';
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

interface JobsViewProps {
  jobs: JobApplication[];
  onCreate: (input: JobApplicationInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<JobApplicationInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  createTrigger: number;
}

const emptyForm = (): JobApplicationInput => ({
  company: '',
  role: '',
  location: '',
  workMode: 'Remote',
  status: 'Wishlist',
  appliedDate: getTodayIso(),
  followUpDate: '',
  contactPerson: '',
  jobUrl: '',
  salaryRange: '',
  notes: '',
});

export function JobsView({ jobs, onCreate, onUpdate, onDelete, createTrigger }: JobsViewProps) {
  const today = getTodayIso();
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dragJobId, setDragJobId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<JobStatus | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JobApplication | null>(null);
  const [form, setForm] = useState<JobApplicationInput>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<JobApplication | null>(null);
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
    return jobs.filter((job) => {
      if (statusFilter !== 'ALL' && job.status !== statusFilter) return false;
      if (
        q &&
        !`${job.company} ${job.role} ${job.location} ${job.contactPerson} ${job.notes}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, search, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  }

  function openEdit(job: JobApplication) {
    setEditing(job);
    setForm({
      company: job.company,
      role: job.role,
      location: job.location,
      workMode: job.workMode,
      status: job.status,
      appliedDate: job.appliedDate,
      followUpDate: job.followUpDate,
      contactPerson: job.contactPerson,
      jobUrl: job.jobUrl,
      salaryRange: job.salaryRange,
      notes: job.notes,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) return;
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

  const isOverdue = (job: JobApplication) =>
    Boolean(
      job.followUpDate &&
        job.followUpDate < today &&
        job.status !== 'Rejected' &&
        job.status !== 'Offer',
    );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#18202c] self-start">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Kanban
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company or role..."
              className={`${inputClass} pl-8 py-1.5`}
            />
          </div>
          {viewMode === 'table' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${selectClass} py-1.5`}
              aria-label="Filter by stage"
            >
              <option value="ALL">All Stages</option>
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No job applications yet"
          description="Track every application from Wishlist through Offer, with follow-up reminders and Kanban stage views."
          action={
            <button type="button" onClick={openCreate} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Add Application
            </button>
          }
        />
      ) : viewMode === 'table' ? (
        <div className={`${surfaceClass} overflow-x-auto`}>
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Company &amp; Role</th>
                <th className="py-2.5 px-3">Location</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Applied</th>
                <th className="py-2.5 px-3">Follow-up</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filtered.map((job) => {
                const overdue = isOverdue(job);
                const safeHref = toSafeHref(job.jobUrl);
                return (
                  <tr
                    key={job.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {job.company}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {job.role}
                        {job.salaryRange ? ` · ${job.salaryRange}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {job.location || '—'} · {job.workMode}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={job.status}
                        onChange={(e) =>
                          void onUpdate(job.id, { status: e.target.value as JobStatus }).catch(
                            () => undefined,
                          )
                        }
                        aria-label={`Status for ${job.company}`}
                        className={`${selectClass} py-1 text-xs`}
                      >
                        {JOB_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatShortDate(job.appliedDate)}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums whitespace-nowrap">
                      {job.followUpDate ? (
                        <span
                          className={
                            overdue
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {overdue
                            ? `Overdue · ${formatShortDate(job.followUpDate)}`
                            : formatShortDate(job.followUpDate)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {safeHref && (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open job posting"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(job)}
                          aria-label="Edit job"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(job)}
                          aria-label="Delete job"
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
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-flow-col auto-cols-[268px] gap-4">
            {JOB_STATUSES.map((stage) => {
              const stageJobs = filtered.filter((j) => j.status === stage);
              const isDropTarget = dragOverStage === stage;
              return (
                <section
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverStage(stage);
                  }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragOverStage(null);
                    if (!dragJobId) return;
                    const job = jobs.find((j) => j.id === dragJobId);
                    setDragJobId(null);
                    if (job && job.status !== stage) {
                      await onUpdate(job.id, { status: stage }).catch(() => undefined);
                    }
                  }}
                  className={`rounded-xl border p-3 transition-colors min-h-[320px] flex flex-col gap-2.5 ${
                    isDropTarget
                      ? 'border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f141c]/60'
                  }`}
                >
                  <div className="flex items-center justify-between px-1 pb-1">
                    <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {stage}
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {stageJobs.length}
                    </span>
                  </div>

                  {stageJobs.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-slate-400">
                      Drop application here
                    </p>
                  ) : (
                    stageJobs.map((job) => {
                      const overdue = isOverdue(job);
                      return (
                        <div
                          key={job.id}
                          draggable
                          onDragStart={() => setDragJobId(job.id)}
                          onDragEnd={() => {
                            setDragJobId(null);
                            setDragOverStage(null);
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] p-3.5 cursor-grab active:cursor-grabbing space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {job.company}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {job.role}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEdit(job)}
                              aria-label="Edit job"
                              className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {job.workMode}
                            {job.followUpDate
                              ? ` · Follow-up ${formatShortDate(job.followUpDate)}`
                              : ''}
                          </p>
                          {overdue && (
                            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              Overdue follow-up
                            </p>
                          )}

                          <select
                            value={job.status}
                            onChange={(e) =>
                              void onUpdate(job.id, { status: e.target.value as JobStatus }).catch(
                                () => undefined,
                              )
                            }
                            aria-label={`Move ${job.company}`}
                            className={`${selectClass} w-full py-1 text-xs`}
                          >
                            {JOB_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                Move to {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Job Application' : 'Add Job Application'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Company" required>
              <input
                type="text"
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="e.g., Linear"
                className={inputClass}
              />
            </Field>
            <Field label="Role" required>
              <input
                type="text"
                required
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="e.g., Full-Stack Engineer"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Location">
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Bengaluru / Remote"
                className={inputClass}
              />
            </Field>
            <Field label="Work Mode">
              <select
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value as WorkMode })}
                className={`${selectClass} w-full`}
              >
                {WORK_MODES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}
                className={`${selectClass} w-full`}
              >
                {JOB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Applied Date">
              <input
                type="date"
                value={form.appliedDate}
                onChange={(e) => setForm({ ...form, appliedDate: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Follow-up Date">
              <input
                type="date"
                value={form.followUpDate}
                onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Salary Range">
              <input
                type="text"
                value={form.salaryRange}
                onChange={(e) => setForm({ ...form, salaryRange: e.target.value })}
                placeholder="e.g., 18–24 LPA"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Contact Person">
              <input
                type="text"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                placeholder="Recruiter or referral name"
                className={inputClass}
              />
            </Field>
            <Field label="Job URL">
              <input
                type="url"
                value={form.jobUrl}
                onChange={(e) => setForm({ ...form, jobUrl: e.target.value })}
                placeholder="https://..."
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Notes">
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Interview rounds, referral context, or feedback..."
              className={inputClass}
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Application'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete job application"
        message={`Delete your ${deleteTarget?.company ?? ''} (${deleteTarget?.role ?? ''}) application?`}
        busy={deleting}
      />
    </div>
  );
}
