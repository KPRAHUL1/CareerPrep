import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Plus,
  Sparkles,
  CalendarClock,
  Settings2,
} from 'lucide-react';
import {
  PRIORITIES,
  TASK_CATEGORIES,
  type DatabaseData,
  type Priority,
  type Task,
  type TaskCategory,
  type TaskInput,
  type TelegramStatus,
} from '../../lib/schemas.ts';
import {
  diffDaysFromToday,
  formatCountdownLabel,
  formatShortDate,
  getTodayIso,
} from '../../lib/dates.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  inputClass,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'prep-sheet'
  | 'dsa'
  | 'interview'
  | 'resume-prep'
  | 'roadmaps'
  | 'jobs'
  | 'hackathons'
  | 'sites'
  | 'import';

interface DashboardViewProps {
  data: DatabaseData;
  status: TelegramStatus | null;
  onNavigate: (section: NavSection) => void;
  onCreateTask: (input: TaskInput) => Promise<void>;
  onToggleTask: (task: Task) => Promise<void>;
  onOpenSetup: () => void;
  onSeed: () => Promise<void>;
  seeding: boolean;
}

export function DashboardView({
  data,
  status,
  onNavigate,
  onCreateTask,
  onToggleTask,
  onOpenSetup,
  onSeed,
  seeding,
}: DashboardViewProps) {
  const today = getTodayIso();
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('General');
  const [quickPriority, setQuickPriority] = useState<Priority>('Medium');
  const [adding, setAdding] = useState(false);

  const metrics = useMemo(() => {
    const todayTasks = data.tasks.filter((t) => t.date === today);
    const todayDone = todayTasks.filter((t) => t.completed).length;

    const dsaTotal = data.dsa.length;
    const dsaSolved = data.dsa.filter((p) => p.status === 'Solved').length;
    const dsaPct = dsaTotal > 0 ? Math.round((dsaSolved / dsaTotal) * 100) : 0;

    const activeJobs = data.jobs.filter((j) =>
      ['Applied', 'OA', 'Interview'].includes(j.status),
    ).length;

    const activeHackathons = data.hackathons.filter((h) =>
      ['In Progress', 'Submitted', 'Won / Finalist'].includes(h.submissionStatus),
    ).length;

    return {
      todayTasks,
      todayDone,
      dsaTotal,
      dsaSolved,
      dsaPct,
      activeJobs,
      totalJobs: data.jobs.length,
      activeHackathons,
      totalHackathons: data.hackathons.length,
    };
  }, [data, today]);

  const upcomingDeadlines = useMemo(() => {
    type DeadlineItem = {
      id: string;
      kind: 'Job Follow-up' | 'Hackathon';
      title: string;
      subtitle: string;
      date: string;
      daysLeft: number;
      target: NavSection;
    };
    const items: DeadlineItem[] = [];

    for (const job of data.jobs) {
      if (!job.followUpDate || job.status === 'Rejected' || job.status === 'Offer') continue;
      const days = diffDaysFromToday(job.followUpDate);
      if (days !== null && days <= 7) {
        items.push({
          id: `job-${job.id}`,
          kind: 'Job Follow-up',
          title: job.company,
          subtitle: `${job.role} · ${job.status}`,
          date: job.followUpDate,
          daysLeft: days,
          target: 'jobs',
        });
      }
    }

    for (const hack of data.hackathons) {
      if (!hack.registrationDeadline || hack.submissionStatus === 'Withdrawn') continue;
      const days = diffDaysFromToday(hack.registrationDeadline);
      if (days !== null && days >= -1 && days <= 7) {
        items.push({
          id: `hack-${hack.id}`,
          kind: 'Hackathon',
          title: hack.name,
          subtitle: `${hack.platform} · ${hack.submissionStatus}`,
          date: hack.registrationDeadline,
          daysLeft: days,
          target: 'hackathons',
        });
      }
    }

    return items.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [data.jobs, data.hackathons]);

  const isEmpty =
    data.tasks.length === 0 &&
    data.dsa.length === 0 &&
    data.interview.length === 0 &&
    data.jobs.length === 0 &&
    data.hackathons.length === 0;

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      await onCreateTask({
        title: trimmed,
        category: quickCategory,
        date: today,
        priority: quickPriority,
        completed: false,
        notes: '',
      });
      setQuickTitle('');
    } catch {
      // Handled via parent toast & login modal
    } finally {
      setAdding(false);
    }
  }

  const priorityTone = (p: Priority) => {
    if (p === 'High') return 'text-rose-600 dark:text-rose-400';
    if (p === 'Medium') return 'text-amber-600 dark:text-amber-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  return (
    <div className="space-y-6">
      {status && !status.configured && (
        <div className={`${surfaceClass} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Connect your private Telegram Channel
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Add <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">TELEGRAM_BOT_TOKEN</code> and{' '}
              <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">TELEGRAM_CHAT_ID</code>{' '}
              in your Secrets / environment variables to enable persistent <code className="font-mono text-xs">db.json</code> storage.
            </p>
          </div>
          <button type="button" onClick={onOpenSetup} className={btnPrimaryClass}>
            <Settings2 className="w-4 h-4" />
            Setup Guide
          </button>
        </div>
      )}

      {status?.configured && status.connected && isEmpty && (
        <div className={`${surfaceClass} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Your Telegram database is ready
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Load a clean set of starter records across all 5 modules or start creating entries from scratch.
            </p>
          </div>
          <button type="button" onClick={onSeed} disabled={seeding} className={btnPrimaryClass}>
            <Sparkles className="w-4 h-4" />
            {seeding ? 'Populating...' : 'Load Starter Data'}
          </button>
        </div>
      )}

      {/* Full-width 4-column KPI summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className={`${surfaceClass} p-5 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer`}
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Tasks
          </p>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {metrics.todayDone}
            </span>
            <span className="text-sm text-slate-400 dark:text-slate-500">
              / {metrics.todayTasks.length} done
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.tasks.length} total tasks tracked
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dsa')}
          className={`${surfaceClass} p-5 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer`}
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            DSA Problems Solved
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2 tabular-nums">
            <div>
              <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {metrics.dsaSolved}
              </span>
              <span className="ml-1.5 text-sm text-slate-400 dark:text-slate-500">
                / {metrics.dsaTotal}
              </span>
            </div>
            <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
              {metrics.dsaPct}%
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-transform origin-left duration-300"
              style={{ width: `${metrics.dsaPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('jobs')}
          className={`${surfaceClass} p-5 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer`}
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Job Applications
          </p>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {metrics.activeJobs}
            </span>
            <span className="text-sm text-slate-400 dark:text-slate-500">
              in pipeline
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Applied, OA &amp; Interview · {metrics.totalJobs} total
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('hackathons')}
          className={`${surfaceClass} p-5 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer`}
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hackathons Active
          </p>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {metrics.activeHackathons}
            </span>
            <span className="text-sm text-slate-400 dark:text-slate-500">
              active / submitted
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.totalHackathons} events tracked
          </p>
        </button>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Today's Focus */}
        <section className={`${surfaceClass} lg:col-span-7 flex flex-col`}>
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Today&apos;s Focus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatShortDate(today)} · {metrics.todayDone} of {metrics.todayTasks.length} completed
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All tasks
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <form
            onSubmit={handleQuickAdd}
            className="flex flex-col sm:flex-row gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f141c]/60"
          >
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Quick-add a task for today..."
              className={inputClass}
              disabled={!status?.connected || adding}
            />
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value as TaskCategory)}
                className={selectClass}
                aria-label="Task category"
                disabled={!status?.connected || adding}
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
                className={selectClass}
                aria-label="Task priority"
                disabled={!status?.connected || adding}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!status?.connected || adding || !quickTitle.trim()}
                className={btnPrimaryClass}
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </form>

          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
            {metrics.todayTasks.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No tasks scheduled for today.
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Use the input above to plan your next study or career block.
                </p>
              </div>
            ) : (
              metrics.todayTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => void onToggleTask(task).catch(() => undefined)}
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
                      className={`text-sm ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                      <span>{task.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={priorityTone(task.priority)}>{task.priority}</span>
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Upcoming Deadlines (Next 7 days) */}
        <section className={`${surfaceClass} lg:col-span-5 flex flex-col`}>
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-slate-400" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Upcoming Deadlines
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Next 7 days · Jobs &amp; Hackathons
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
            {upcomingDeadlines.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No deadlines in the next 7 days.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('jobs')}
                    className={btnSecondaryClass}
                  >
                    Open Jobs
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('hackathons')}
                    className={btnSecondaryClass}
                  >
                    Open Hackathons
                  </button>
                </div>
              </div>
            ) : (
              upcomingDeadlines.map((item) => {
                const cd = formatCountdownLabel(item.daysLeft);
                const toneClass =
                  cd.tone === 'overdue'
                    ? 'text-rose-600 dark:text-rose-400'
                    : cd.tone === 'soon'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.kind} · {item.subtitle}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className={`text-xs font-medium ${toneClass}`}>{cd.label}</p>
                        <p className="mt-0.5 text-[11px] font-mono text-slate-400">
                          {formatShortDate(item.date)}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
