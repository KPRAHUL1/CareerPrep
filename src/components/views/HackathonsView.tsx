import React, { useMemo, useState } from 'react';
import { ExternalLink, LayoutGrid, ListOrdered, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  const [deploymentFilter, setDeploymentFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [quickView, setQuickView] = useState<'all' | 'active' | 'soon' | 'deployed' | 'submitted'>('all');
  const [sortMode, setSortMode] = useState<'smart' | 'deadline' | 'start' | 'priority' | 'status' | 'deployment'>('smart');
  const [groupMode, setGroupMode] = useState<'status' | 'flat'>('status');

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

  const PRIORITY_RANK: Record<Priority, number> = {
    High: 0,
    Medium: 1,
    Low: 2,
  };

  const DEPLOY_RANK: Record<DeploymentStatus, number> = {
    Deployed: 0,
    'In Progress': 1,
    'Not Started': 2,
  };

  const SUBMISSION_RANK: Record<SubmissionStatus, number> = {
    'In Progress': 0,
    Planning: 1,
    Submitted: 2,
    'Won / Finalist': 3,
    Withdrawn: 4,
  };

  const isCompletedSubmission = (s: SubmissionStatus) =>
    s === 'Submitted' || s === 'Won / Finalist' || s === 'Withdrawn';

  // Parse starting date timestamp from free-text eventDates like "Dec 15, 2026 – Jan 16, 2027"
  // or "Dec 25 – Dec 30, 2026" or "Jan 12 – Jan 14" (falls back to registrationDeadline).
  const parseStartTimestamp = (hack: Hackathon): number => {
    const raw = (hack.eventDates ?? '').trim();
    if (raw) {
      const startPart = raw.split(/[–—-]/)[0]?.trim() ?? '';
      const yearMatch = /\b(20\d{2})\b/.exec(raw);
      const fallbackYear =
        yearMatch?.[1] ??
        (hack.registrationDeadline ? hack.registrationDeadline.slice(0, 4) : String(new Date().getFullYear()));
      if (startPart) {
        const candidate = /\b20\d{2}\b/.test(startPart)
          ? startPart
          : `${startPart}, ${fallbackYear}`;
        const parsed = Date.parse(candidate);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    if (hack.registrationDeadline) {
      const parsed = Date.parse(`${hack.registrationDeadline}T00:00:00`);
      if (Number.isFinite(parsed)) return parsed;
    }
    return Number.POSITIVE_INFINITY;
  };

  // Returns sortable rank for "days left" so upcoming soonest deadlines come first,
  // overdue active items after, and undated last.
  const getDeadlineSortValue = (hack: Hackathon): number => {
    const d = diffDaysFromToday(hack.registrationDeadline);
    if (d === null) return 999_999;
    if (d >= 0) return d;
    return 100_000 + Math.abs(d);
  };

  const summary = useMemo(() => {
    let active = 0;
    let soon = 0;
    let deployed = 0;
    let submitted = 0;
    for (const h of hackathons) {
      const done = isCompletedSubmission(h.submissionStatus);
      if (!done) {
        active += 1;
        const d = diffDaysFromToday(h.registrationDeadline);
        if (d !== null && d >= 0 && d <= 7) soon += 1;
      }
      if (h.deploymentStatus === 'Deployed') deployed += 1;
      if (h.submissionStatus === 'Submitted' || h.submissionStatus === 'Won / Finalist') {
        submitted += 1;
      }
    }
    return { total: hackathons.length, active, soon, deployed, submitted };
  }, [hackathons]);

  const compareHackathons = (a: Hackathon, b: Hackathon): number => {
    if (sortMode === 'deadline') {
      const diff = getDeadlineSortValue(a) - getDeadlineSortValue(b);
      if (diff !== 0) return diff;
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    }
    if (sortMode === 'start') {
      const diff = parseStartTimestamp(a) - parseStartTimestamp(b);
      if (diff !== 0) return diff;
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    }
    if (sortMode === 'priority') {
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      return getDeadlineSortValue(a) - getDeadlineSortValue(b);
    }
    if (sortMode === 'deployment') {
      const dDiff = DEPLOY_RANK[a.deploymentStatus] - DEPLOY_RANK[b.deploymentStatus];
      if (dDiff !== 0) return dDiff;
      const sDiff = SUBMISSION_RANK[a.submissionStatus] - SUBMISSION_RANK[b.submissionStatus];
      if (sDiff !== 0) return sDiff;
      return getDeadlineSortValue(a) - getDeadlineSortValue(b);
    }
    if (sortMode === 'status') {
      const sDiff = SUBMISSION_RANK[a.submissionStatus] - SUBMISSION_RANK[b.submissionStatus];
      if (sDiff !== 0) return sDiff;
      const dDiff = DEPLOY_RANK[a.deploymentStatus] - DEPLOY_RANK[b.deploymentStatus];
      if (dDiff !== 0) return dDiff;
      return getDeadlineSortValue(a) - getDeadlineSortValue(b);
    }
    // 'smart' default: active before finished -> priority -> soonest days left -> deployment progress
    const aDone = isCompletedSubmission(a.submissionStatus) ? 1 : 0;
    const bDone = isCompletedSubmission(b.submissionStatus) ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (pDiff !== 0) return pDiff;
    const dlDiff = getDeadlineSortValue(a) - getDeadlineSortValue(b);
    if (dlDiff !== 0) return dlDiff;
    return DEPLOY_RANK[a.deploymentStatus] - DEPLOY_RANK[b.deploymentStatus];
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hackathons
      .filter((h) => {
        if (quickView === 'active' && isCompletedSubmission(h.submissionStatus)) return false;
        if (quickView === 'soon') {
          if (isCompletedSubmission(h.submissionStatus)) return false;
          const d = diffDaysFromToday(h.registrationDeadline);
          if (d === null || d < 0 || d > 7) return false;
        }
        if (quickView === 'deployed' && h.deploymentStatus !== 'Deployed') return false;
        if (
          quickView === 'submitted' &&
          h.submissionStatus !== 'Submitted' &&
          h.submissionStatus !== 'Won / Finalist'
        ) {
          return false;
        }
        if (platformFilter !== 'ALL' && h.platform !== platformFilter) return false;
        if (submissionFilter !== 'ALL' && h.submissionStatus !== submissionFilter) return false;
        if (deploymentFilter !== 'ALL' && h.deploymentStatus !== deploymentFilter) return false;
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
      .sort(compareHackathons);
  }, [
    hackathons,
    search,
    platformFilter,
    submissionFilter,
    deploymentFilter,
    priorityFilter,
    quickView,
    sortMode,
  ]);

  const statusGroups = useMemo(() => {
    const active: Hackathon[] = [];
    const deployedReady: Hackathon[] = [];
    const submitted: Hackathon[] = [];
    const withdrawn: Hackathon[] = [];

    for (const h of filtered) {
      if (h.submissionStatus === 'Withdrawn') {
        withdrawn.push(h);
      } else if (
        h.submissionStatus === 'Submitted' ||
        h.submissionStatus === 'Won / Finalist'
      ) {
        submitted.push(h);
      } else if (h.deploymentStatus === 'Deployed') {
        deployedReady.push(h);
      } else {
        active.push(h);
      }
    }

    return [
      {
        id: 'deployed-ready',
        title: 'Deployed & Ready to Submit',
        subtitle: 'App deployed — finish your submission form before the deadline.',
        items: deployedReady,
      },
      {
        id: 'active',
        title: 'Active & Upcoming',
        subtitle: 'Ordered by priority, days left, and starting date.',
        items: active,
      },
      {
        id: 'submitted',
        title: 'Submitted & Won',
        subtitle: 'Completed hackathon submissions.',
        items: submitted,
      },
      {
        id: 'withdrawn',
        title: 'Withdrawn',
        subtitle: 'Archived hackathons you skipped.',
        items: withdrawn,
      },
    ].filter((g) => g.items.length > 0);
  }, [filtered]);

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

      {/* Clickable Status Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {(
          [
            { id: 'all', label: 'All Hackathons', count: summary.total, tone: 'text-slate-900 dark:text-slate-100' },
            { id: 'active', label: 'Active', count: summary.active, tone: 'text-indigo-600 dark:text-indigo-400' },
            { id: 'soon', label: 'Due ≤ 7 Days', count: summary.soon, tone: 'text-rose-600 dark:text-rose-400' },
            { id: 'deployed', label: 'Deployed', count: summary.deployed, tone: 'text-sky-600 dark:text-sky-400' },
            { id: 'submitted', label: 'Submitted / Won', count: summary.submitted, tone: 'text-emerald-600 dark:text-emerald-400' },
          ] as const
        ).map((card) => {
          const active = quickView === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setQuickView(active && card.id !== 'all' ? 'all' : card.id)}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
              <p className={`mt-1 text-xl font-bold font-mono tabular-nums ${card.tone}`}>
                {card.count}
              </p>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className={`${surfaceClass} p-4 space-y-3`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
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
              className={`${selectClass} py-1.5 text-xs`}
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
              value={deploymentFilter}
              onChange={(e) => setDeploymentFilter(e.target.value)}
              className={`${selectClass} py-1.5 text-xs`}
              aria-label="Filter by deployment status"
            >
              <option value="ALL">All Deployments</option>
              {DEPLOYMENT_STATUSES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={submissionFilter}
              onChange={(e) => setSubmissionFilter(e.target.value)}
              className={`${selectClass} py-1.5 text-xs`}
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
            <select
              value={sortMode}
              onChange={(e) =>
                setSortMode(
                  e.target.value as
                    | 'smart'
                    | 'deadline'
                    | 'start'
                    | 'priority'
                    | 'status'
                    | 'deployment',
                )
              }
              className={`${selectClass} py-1.5 text-xs`}
              aria-label="Sort hackathons"
            >
              <option value="smart">Order: Priority &amp; Days Left</option>
              <option value="deadline">Order: Days Left (Soonest)</option>
              <option value="start">Order: Starting Day (Earliest)</option>
              <option value="priority">Order: Priority (High → Low)</option>
              <option value="deployment">Order: Deployed First</option>
              <option value="status">Order: Submission Status</option>
            </select>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c]">
              <button
                type="button"
                onClick={() => setGroupMode('status')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  groupMode === 'status'
                    ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                By Status
              </button>
              <button
                type="button"
                onClick={() => setGroupMode('flat')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  groupMode === 'flat'
                    ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                All
              </button>
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Showing {filtered.length} of {hackathons.length} hackathons
        </p>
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
        (() => {
          const renderCard = (hack: Hackathon, orderNum: number) => {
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
            const isSubmitted =
              hack.submissionStatus === 'Submitted' || hack.submissionStatus === 'Won / Finalist';
            const isDeployed = hack.deploymentStatus === 'Deployed';
            const startTs = parseStartTimestamp(hack);
            const startsSoonDays =
              Number.isFinite(startTs) && hack.eventDates
                ? Math.ceil((startTs - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
                : null;
            const startLabel =
              startsSoonDays === null
                ? null
                : startsSoonDays > 0
                  ? `Starts in ${startsSoonDays}d`
                  : startsSoonDays === 0
                    ? 'Starts today'
                    : 'Ongoing';

            return (
              <article
                key={hack.id}
                className={`${surfaceClass} p-5 flex flex-col gap-4 transition-colors ${
                  isSubmitted
                    ? 'border-emerald-300/70 dark:border-emerald-800/70'
                    : isDeployed
                      ? 'border-sky-300/80 dark:border-sky-800/70'
                      : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-2.5">
                    <span className="mt-0.5 w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums flex items-center justify-center shrink-0">
                      {orderNum}
                    </span>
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
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-slate-500 dark:text-slate-400">Deadline:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {hack.registrationDeadline ? formatShortDate(hack.registrationDeadline) : '—'}
                    </span>
                    {hack.eventDates && (
                      <span className="text-slate-400">({hack.eventDates})</span>
                    )}
                    {startLabel && !isCompletedSubmission(hack.submissionStatus) && (
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        · {startLabel}
                      </span>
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
                      className={`${selectClass} w-full py-1.5 text-xs ${
                        isDeployed ? 'text-sky-700 dark:text-sky-300 font-medium' : ''
                      }`}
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
                      className={`${selectClass} w-full py-1.5 text-xs ${
                        isSubmitted ? 'text-emerald-700 dark:text-emerald-300 font-medium' : ''
                      }`}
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
                        Open Link
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          };

          if (groupMode === 'flat') {
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filtered.map((hack, idx) => renderCard(hack, idx + 1))}
              </div>
            );
          }

          return (
            <div className="space-y-6">
              {statusGroups.map((group) => (
                <section key={group.id} className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {group.title}{' '}
                        <span className="font-mono text-xs font-normal text-slate-400 dark:text-slate-500 tabular-nums">
                          ({group.items.length})
                        </span>
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {group.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {group.items.map((hack, idx) => renderCard(hack, idx + 1))}
                  </div>
                </section>
              ))}
            </div>
          );
        })()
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
