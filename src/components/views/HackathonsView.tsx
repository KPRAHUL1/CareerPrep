import React, { useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  DEPLOYMENT_STATUSES,
  HACKATHON_PLATFORMS,
  PRIORITIES,
  SUBMISSION_STATUSES,
  toSafeHref,
  type DeploymentStatus,
  type Hackathon,
  type HackathonInput,
  type HackathonPlatform,
  type Priority,
  type SubmissionStatus,
} from '../../lib/schemas.ts';
import { diffDaysFromToday, formatCountdownLabel, formatShortDate } from '../../lib/dates.ts';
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

interface HackathonsViewProps {
  hackathons: Hackathon[];
  onCreate: (input: HackathonInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<HackathonInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  createTrigger: number;
}

const emptyForm = (): HackathonInput => ({
  name: '',
  platform: 'Unstop',
  track: '',
  teamName: '',
  registrationDeadline: '',
  eventDates: '',
  frontendStack: '',
  backendStack: '',
  databaseInfra: '',
  priority: 'Medium',
  deploymentStatus: 'Not Started',
  submissionStatus: 'Planning',
  repoLink: '',
  liveLink: '',
  notes: '',
});

const QUICK_IMPORT_HACKATHONS: HackathonInput[] = [
  {
    name: 'Future AGI Hacks',
    platform: 'Geek Room',
    track: 'AI Agents (Simulate, Evaluate, Guard, Observe, Optimize)',
    teamName: '',
    registrationDeadline: '2027-01-07',
    eventDates: 'Dec 15, 2026 – Jan 16, 2027',
    frontendStack: '',
    backendStack: '',
    databaseInfra: '',
    priority: 'High',
    deploymentStatus: 'Not Started',
    submissionStatus: 'In Progress',
    repoLink: '',
    liveLink: 'https://spaces.geekroom.co.in/dashboard/future-agi-hacks',
    notes:
      'by Geek Room × Future AGI (Online · Global). Tagline: "AI agents hallucinate. Build ones that don\'t." Registration confirmed ("You\'re in"). Registration ends Dec 31, 2026. Current round 1 of 1: Build phase (Dec 15 – Jan 7, 2027). 0 of 1 required form submitted — submit Project submission to be eligible.',
  },
  {
    name: 'Graft Hacks',
    platform: 'Geek Room',
    track: 'Build AI Agents · Polyglot Apps · Zero Glue Code',
    teamName: '',
    registrationDeadline: '2027-01-31',
    eventDates: 'Jan 15, 2027 – Feb 27, 2027',
    frontendStack: '',
    backendStack: '',
    databaseInfra: '',
    priority: 'Medium',
    deploymentStatus: 'Not Started',
    submissionStatus: 'Planning',
    repoLink: '',
    liveLink: 'https://spaces.geekroom.co.in/',
    notes:
      'by Geek Room × Graftcode (Online · Global). Tagline: "Stop wiring code. Start building ideas." Registration confirmed ("You\'re in"). Registration ends Jan 15, 2027. Current round 1 of 1: Build phase (Jan 15 – Jan 31, 2027). 0 of 1 required form submitted.',
  },
  {
    name: 'Sarvam AI Year-End Hackathon',
    platform: 'Other',
    track: 'Sarvam AI Products (Solo or team, max 4)',
    teamName: '',
    registrationDeadline: '2026-12-30',
    eventDates: 'Dec 25 – Dec 30, 2026',
    frontendStack: '',
    backendStack: '',
    databaseInfra: '',
    priority: 'High',
    deploymentStatus: 'Not Started',
    submissionStatus: 'Planning',
    repoLink: '',
    liveLink: 'https://www.sarvam.ai/year-end-hackathon#leaderboard',
    notes:
      '5-day online hackathon by Sarvam AI (Dec 25 – Dec 30, 2026). Open to all, solo or team up to 4. Tagline: "Build. Experiment. Ship." Build using Sarvam AI products for mystery rewards & prizes. Kickoff Dec 25, 2026 (register & join Discord from the hackathon page).',
  },
];

export function HackathonsView({
  hackathons,
  onCreate,
  onUpdate,
  onDelete,
  createTrigger,
}: HackathonsViewProps) {
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [submissionFilter, setSubmissionFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Hackathon | null>(null);
  const [form, setForm] = useState<HackathonInput>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Hackathon | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importingName, setImportingName] = useState<string | null>(null);

  const missingQuickImports = useMemo(() => {
    const existingNames = new Set(hackathons.map((h) => h.name.trim().toLowerCase()));
    return QUICK_IMPORT_HACKATHONS.filter(
      (item) => !existingNames.has(item.name.trim().toLowerCase()),
    );
  }, [hackathons]);

  async function handleQuickImport(items: HackathonInput[], key: string) {
    setImportingName(key);
    try {
      for (const item of items) {
        await onCreate(item);
      }
    } catch {
      // Handled via parent toast
    } finally {
      setImportingName(null);
    }
  }

  React.useEffect(() => {
    if (createTrigger > 0) {
      setEditing(null);
      setForm(emptyForm());
      setModalOpen(true);
    }
  }, [createTrigger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hackathons
      .filter((h) => {
        if (platformFilter !== 'ALL' && h.platform !== platformFilter) return false;
        if (submissionFilter !== 'ALL' && h.submissionStatus !== submissionFilter) return false;
        if (priorityFilter !== 'ALL' && h.priority !== priorityFilter) return false;
        if (
          q &&
          !`${h.name} ${h.track} ${h.teamName} ${h.frontendStack} ${h.backendStack} ${h.notes}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        (a.registrationDeadline || '9999-99-99').localeCompare(
          b.registrationDeadline || '9999-99-99',
        ),
      );
  }, [hackathons, search, platformFilter, submissionFilter, priorityFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  }

  function openEdit(hack: Hackathon) {
    setEditing(hack);
    setForm({
      name: hack.name,
      platform: hack.platform,
      track: hack.track,
      teamName: hack.teamName,
      registrationDeadline: hack.registrationDeadline,
      eventDates: hack.eventDates,
      frontendStack: hack.frontendStack,
      backendStack: hack.backendStack,
      databaseInfra: hack.databaseInfra,
      priority: hack.priority,
      deploymentStatus: hack.deploymentStatus,
      submissionStatus: hack.submissionStatus,
      repoLink: hack.repoLink,
      liveLink: hack.liveLink,
      notes: hack.notes,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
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

  const priorityTone = (p: Priority) =>
    p === 'High'
      ? 'text-rose-600 dark:text-rose-400'
      : p === 'Medium'
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="space-y-5">
      {missingQuickImports.length > 0 && (
        <div
          className={`${surfaceClass} p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/20`}
        >
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ready to save from your screenshots ({missingQuickImports.length})
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {missingQuickImports.map((h) => `${h.name} (${h.eventDates})`).join(' · ')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {missingQuickImports.map((item) => (
              <button
                key={item.name}
                type="button"
                disabled={importingName !== null}
                onClick={() => void handleQuickImport([item], item.name)}
                className={`${btnSecondaryClass} py-1.5 text-xs`}
              >
                <Plus className="w-3.5 h-3.5" />
                {importingName === item.name ? 'Saving...' : item.name}
              </button>
            ))}
            {missingQuickImports.length > 1 && (
              <button
                type="button"
                disabled={importingName !== null}
                onClick={() => void handleQuickImport(missingQuickImports, '__ALL__')}
                className={`${btnPrimaryClass} py-1.5 text-xs`}
              >
                <Plus className="w-3.5 h-3.5" />
                {importingName === '__ALL__'
                  ? 'Saving All...'
                  : `Save All (${missingQuickImports.length})`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
          {filtered.length} of {hackathons.length} hackathons
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, track, stack..."
              className={`${inputClass} pl-8 py-1.5`}
            />
          </div>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by platform"
          >
            <option value="ALL">All Platforms</option>
            {HACKATHON_PLATFORMS.map((pl) => (
              <option key={pl} value={pl}>
                {pl}
              </option>
            ))}
          </select>
          <select
            value={submissionFilter}
            onChange={(e) => setSubmissionFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by submission status"
          >
            <option value="ALL">All Submissions</option>
            {SUBMISSION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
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
      </div>

      {/* Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No hackathons tracked"
          description="Log upcoming hackathons with live registration countdowns, team stacks, and deployment statuses."
          action={
            <button type="button" onClick={openCreate} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Add Hackathon
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((hack) => {
            const days = diffDaysFromToday(hack.registrationDeadline);
            const cd = formatCountdownLabel(days);
            const countdownClass =
              cd.tone === 'overdue'
                ? 'text-rose-600 dark:text-rose-400'
                : cd.tone === 'soon'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-600 dark:text-slate-300';
            const stackParts = [hack.frontendStack, hack.backendStack, hack.databaseInfra].filter(
              Boolean,
            );
            const repoHref = toSafeHref(hack.repoLink);
            const liveHref = toSafeHref(hack.liveLink);

            return (
              <article key={hack.id} className={`${surfaceClass} p-5 flex flex-col gap-4`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {hack.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>{hack.platform}</span>
                      {hack.track && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{hack.track}</span>
                        </>
                      )}
                      {hack.teamName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Team {hack.teamName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${priorityTone(hack.priority)}`}>
                        {hack.priority} priority
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(hack)}
                      aria-label="Edit hackathon"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(hack)}
                      aria-label="Delete hackathon"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums border-y border-slate-100 dark:border-slate-800/80 py-2.5">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Registration: </span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {hack.registrationDeadline ? formatShortDate(hack.registrationDeadline) : '—'}
                    </span>
                    {hack.eventDates && (
                      <span className="text-slate-400 ml-2">({hack.eventDates})</span>
                    )}
                  </div>
                  <span className={`font-medium font-mono ${countdownClass}`}>{cd.label}</span>
                </div>

                {stackParts.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="text-slate-400 mr-1.5">Stack:</span>
                    {stackParts.join(' · ')}
                  </p>
                )}

                {hack.notes && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {hack.notes}
                  </p>
                )}

                <div className="mt-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 space-y-1">
                    <span>Deployment</span>
                    <select
                      value={hack.deploymentStatus}
                      onChange={(e) =>
                        void onUpdate(hack.id, {
                          deploymentStatus: e.target.value as DeploymentStatus,
                        }).catch(() => undefined)
                      }
                      className={`${selectClass} w-full py-1.5 text-xs`}
                    >
                      {DEPLOYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 space-y-1">
                    <span>Submission</span>
                    <select
                      value={hack.submissionStatus}
                      onChange={(e) =>
                        void onUpdate(hack.id, {
                          submissionStatus: e.target.value as SubmissionStatus,
                        }).catch(() => undefined)
                      }
                      className={`${selectClass} w-full py-1.5 text-xs`}
                    >
                      {SUBMISSION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {(repoHref || liveHref) && (
                  <div className="flex items-center gap-4 text-xs pt-1">
                    {repoHref && (
                      <a
                        href={repoHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Repository
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {liveHref && (
                      <a
                        href={liveHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Live Demo
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Hackathon' : 'Add Hackathon'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Hackathon Name" required>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Smart India Hackathon"
                className={inputClass}
              />
            </Field>
            <Field label="Platform">
              <select
                value={form.platform}
                onChange={(e) =>
                  setForm({ ...form, platform: e.target.value as HackathonPlatform })
                }
                className={`${selectClass} w-full`}
              >
                {HACKATHON_PLATFORMS.map((pl) => (
                  <option key={pl} value={pl}>
                    {pl}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Track">
              <input
                type="text"
                value={form.track}
                onChange={(e) => setForm({ ...form, track: e.target.value })}
                placeholder="AI / Web3 / Open"
                className={inputClass}
              />
            </Field>
            <Field label="Team Name">
              <input
                type="text"
                value={form.teamName}
                onChange={(e) => setForm({ ...form, teamName: e.target.value })}
                placeholder="e.g., NightShift"
                className={inputClass}
              />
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
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Registration Deadline">
              <input
                type="date"
                value={form.registrationDeadline}
                onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Event Dates">
              <input
                type="text"
                value={form.eventDates}
                onChange={(e) => setForm({ ...form, eventDates: e.target.value })}
                placeholder="e.g., Jan 18 – Jan 20"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Frontend Stack">
              <input
                type="text"
                value={form.frontendStack}
                onChange={(e) => setForm({ ...form, frontendStack: e.target.value })}
                placeholder="React, Tailwind"
                className={inputClass}
              />
            </Field>
            <Field label="Backend Stack">
              <input
                type="text"
                value={form.backendStack}
                onChange={(e) => setForm({ ...form, backendStack: e.target.value })}
                placeholder="Node, Express"
                className={inputClass}
              />
            </Field>
            <Field label="Database / Infra">
              <input
                type="text"
                value={form.databaseInfra}
                onChange={(e) => setForm({ ...form, databaseInfra: e.target.value })}
                placeholder="Telegram / Vercel"
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Deployment Status">
              <select
                value={form.deploymentStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    deploymentStatus: e.target.value as DeploymentStatus,
                  })
                }
                className={`${selectClass} w-full`}
              >
                {DEPLOYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Submission Status">
              <select
                value={form.submissionStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    submissionStatus: e.target.value as SubmissionStatus,
                  })
                }
                className={`${selectClass} w-full`}
              >
                {SUBMISSION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Repository Link">
              <input
                type="url"
                value={form.repoLink}
                onChange={(e) => setForm({ ...form, repoLink: e.target.value })}
                placeholder="https://github.com/..."
                className={inputClass}
              />
            </Field>
            <Field label="Live Link">
              <input
                type="url"
                value={form.liveLink}
                onChange={(e) => setForm({ ...form, liveLink: e.target.value })}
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
              placeholder="Pitch idea, mentor feedback, or submission checklist..."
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Hackathon'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete hackathon"
        message={`Remove "${deleteTarget?.name ?? ''}" from your hackathon tracker?`}
        busy={deleting}
      />
    </div>
  );
}
