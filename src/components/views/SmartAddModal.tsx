import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  Loader2,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import {
  analyzeSmartAdd,
  ApiError,
  type SmartAddDraftItem,
  type SmartAddTarget,
} from '../../lib/api.ts';
import { getTodayIso } from '../../lib/dates.ts';
import {
  DEPLOYMENT_STATUSES,
  DSA_DIFFICULTIES,
  DSA_PATTERNS,
  DSA_PLATFORMS,
  DSA_STATUSES,
  HACKATHON_PLATFORMS,
  INTERVIEW_TOPICS,
  JOB_STATUSES,
  PRIORITIES,
  SUBMISSION_STATUSES,
  TASK_CATEGORIES,
  WORK_MODES,
  type EntityKey,
} from '../../lib/schemas.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  Field,
  inputClass,
  MarkdownViewer,
  Modal,
  selectClass,
} from '../ui/Primitives.tsx';

interface SmartAddModalProps {
  open: boolean;
  onClose: () => void;
  defaultTarget: SmartAddTarget;
  connected: boolean;
  onCommit: (
    items: Array<{ entity: EntityKey; data: Record<string, unknown> }>,
  ) => Promise<void>;
  onAuthError?: () => void;
}

interface DraftState extends SmartAddDraftItem {
  localId: string;
  selected: boolean;
  previewMarkdown: boolean;
}

const TARGET_OPTIONS: Array<{ id: SmartAddTarget; label: string }> = [
  { id: 'auto', label: 'Auto-detect' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'dsa', label: 'DSA Sheet' },
  { id: 'interview', label: 'Interview Q&A' },
  { id: 'jobs', label: 'Jobs' },
  { id: 'hackathons', label: 'Hackathons' },
];

const ENTITY_LABELS: Record<EntityKey, string> = {
  tasks: 'Task',
  dsa: 'DSA Problem',
  interview: 'Interview Q&A',
  jobs: 'Job Application',
  hackathons: 'Hackathon',
};

const ENTITY_BADGE_STYLES: Record<EntityKey, string> = {
  tasks: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  dsa: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  interview: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  jobs: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  hackathons: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
};

const PLACEHOLDERS: Record<SmartAddTarget, string> = {
  auto: 'Example: Tomorrow high priority finish System Design notes for rate limiter. Also add LeetCode 146 LRU Cache (Medium, HashMap + DLL, solved).',
  tasks:
    'Example: Tomorrow high priority revise Graph BFS/DFS for 2 hours, and next Monday send follow-up emails to recruiters.',
  dsa: 'Example: LeetCode 56 Merge Intervals, medium, solved using sorting by start time. Include edge cases and complexity notes.',
  interview:
    'Example: React useEffect vs useLayoutEffect — when to use each, confidence 3/5, tag hooks and rendering.',
  jobs: 'Example: Applied today to Stripe for Software Engineer Intern (Remote). Follow up in 7 days.',
  hackathons:
    'Example: HackIndia 2026 on Unstop, AI Agents track, deadline in 10 days, React + Express stack, planning phase.',
};

const QUICK_EXAMPLES: Array<{ label: string; target: SmartAddTarget; text: string }> = [
  {
    label: 'Daily tasks',
    target: 'tasks',
    text: 'Tomorrow high priority solve 3 sliding window problems and revise OS deadlocks for GATE. Also low priority clean up GitHub README this weekend.',
  },
  {
    label: 'DSA problem',
    target: 'dsa',
    text: 'Add LRU Cache from LeetCode (Medium, Solved). Use HashMap + Doubly Linked List. Write concise approach, edge cases, and complexity notes.',
  },
  {
    label: 'Interview Q&A',
    target: 'interview',
    text: 'Explain closures and lexical scope in JavaScript with a practical example. Confidence 4/5, tags closures, scope, functions.',
  },
  {
    label: 'Mixed batch',
    target: 'auto',
    text: 'Tomorrow high priority practice mock behavioral interview. Also add Two Sum (LeetCode, Easy, Hashing, Solved) and track my application to Vercel for Frontend Engineer (Remote, Applied today).',
  },
];

function str(val: unknown): string {
  return typeof val === 'string' ? val : val == null ? '' : String(val);
}

export function SmartAddModal({
  open,
  onClose,
  defaultTarget,
  connected,
  onCommit,
  onAuthError,
}: SmartAddModalProps) {
  const [target, setTarget] = useState<SmartAddTarget>(defaultTarget);
  const [input, setInput] = useState('');
  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftState[]>([]);

  useEffect(() => {
    if (open) {
      setTarget(defaultTarget);
      setError(null);
    }
  }, [open, defaultTarget]);

  const selectedCount = useMemo(
    () => drafts.filter((d) => d.selected).length,
    [drafts],
  );

  const resetAll = () => {
    setInput('');
    setDrafts([]);
    setStep('input');
    setError(null);
  };

  const handleClose = () => {
    if (analyzing || saving) return;
    onClose();
  };

  const handleAnalyze = async () => {
    const trimmed = input.trim();
    if (trimmed.length < 3) {
      setError('Enter at least a short phrase describing what you want to add.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const res = await analyzeSmartAdd({
        text: trimmed,
        target,
        todayIso: getTodayIso(),
      });
      const nextDrafts: DraftState[] = res.items.map((item, idx) => ({
        ...item,
        localId: `${Date.now()}-${idx}`,
        selected: true,
        previewMarkdown: item.entity === 'dsa' || item.entity === 'interview',
      }));
      setDrafts(nextDrafts);
      setStep('preview');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthError?.();
        setError('Please sign in first, then click Analyze again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to analyze input.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const updateDraftField = (localId: string, field: string, value: unknown) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.localId === localId ? { ...d, data: { ...d.data, [field]: value } } : d,
      ),
    );
  };

  const toggleDraftSelected = (localId: string) => {
    setDrafts((prev) =>
      prev.map((d) => (d.localId === localId ? { ...d, selected: !d.selected } : d)),
    );
  };

  const toggleDraftPreview = (localId: string) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.localId === localId ? { ...d, previewMarkdown: !d.previewMarkdown } : d,
      ),
    );
  };

  const removeDraft = (localId: string) => {
    setDrafts((prev) => prev.filter((d) => d.localId !== localId));
  };

  const handleSave = async () => {
    const selected = drafts.filter((d) => d.selected);
    if (selected.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      await onCommit(selected.map((d) => ({ entity: d.entity, data: d.data })));
      resetAll();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Please sign in and click Save again — your analyzed entries are still here.');
      } else {
        setError(err instanceof Error ? err.message : 'Failed to save entries.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Smart Add"
      description="Describe one or more items in plain English — review the structured fields before saving."
      maxWidth="max-w-3xl"
    >
      {step === 'input' ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Target module
            </p>
            <div className="flex flex-wrap gap-1.5">
              {TARGET_OPTIONS.map((opt) => {
                const active = target === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTarget(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 border-indigo-600 text-white dark:bg-indigo-500 dark:border-indigo-500'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f141c] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="Paste notes or describe what to add" required hint="Ctrl/⌘ + Enter to analyze">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !analyzing) {
                  e.preventDefault();
                  void handleAnalyze();
                }
              }}
              rows={6}
              maxLength={8000}
              placeholder={PLACEHOLDERS[target]}
              className={`${inputClass} resize-y leading-relaxed`}
              autoFocus
            />
          </Field>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            <span className="text-slate-400 dark:text-slate-500">Try example:</span>
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setTarget(ex.target);
                  setInput(ex.text);
                  setError(null);
                }}
                className="text-indigo-600 dark:text-indigo-400 hover:underline underline-offset-2 cursor-pointer"
              >
                {ex.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {input.length.toLocaleString()} / 8,000 chars
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleClose} className={btnSecondaryClass}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleAnalyze()}
                disabled={analyzing || input.trim().length < 3}
                className={btnPrimaryClass}
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Analyze &amp; Preview
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Extracted {drafts.length} {drafts.length === 1 ? 'entry' : 'entries'} ·{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {selectedCount} selected to save
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                setStep('input');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Edit prompt
            </button>
          </div>

          {drafts.length === 0 ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-8 text-center text-sm text-slate-500">
              All draft entries were removed. Go back to analyze new text.
            </div>
          ) : (
            <div className="space-y-3">
              {drafts.map((draft) => (
                <div
                  key={draft.localId}
                  className={`rounded-xl border transition-colors p-4 space-y-3 ${
                    draft.selected
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-[#0f141c]/70'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/30 dark:bg-[#0f141c]/30 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleDraftSelected(draft.localId)}
                        className="text-indigo-600 dark:text-indigo-400 shrink-0 cursor-pointer"
                        aria-label={draft.selected ? 'Deselect entry' : 'Select entry'}
                      >
                        {draft.selected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 ${ENTITY_BADGE_STYLES[draft.entity]}`}
                      >
                        {ENTITY_LABELS[draft.entity]}
                      </span>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                        {draft.summary}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDraft(draft.localId)}
                      aria-label="Remove entry"
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {draft.entity === 'tasks' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-3">
                        <Field label="Title">
                          <input
                            className={inputClass}
                            value={str(draft.data.title)}
                            onChange={(e) => updateDraftField(draft.localId, 'title', e.target.value)}
                          />
                        </Field>
                      </div>
                      <Field label="Category">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.category)}
                          onChange={(e) => updateDraftField(draft.localId, 'category', e.target.value)}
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
                          className={`${selectClass} w-full`}
                          value={str(draft.data.priority)}
                          onChange={(e) => updateDraftField(draft.localId, 'priority', e.target.value)}
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Date">
                        <input
                          type="date"
                          className={inputClass}
                          value={str(draft.data.date)}
                          onChange={(e) => updateDraftField(draft.localId, 'date', e.target.value)}
                        />
                      </Field>
                      <div className="sm:col-span-3">
                        <Field label="Notes">
                          <textarea
                            rows={2}
                            className={inputClass}
                            value={str(draft.data.notes)}
                            onChange={(e) => updateDraftField(draft.localId, 'notes', e.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  )}

                  {draft.entity === 'dsa' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-3">
                        <Field label="Problem Title">
                          <input
                            className={inputClass}
                            value={str(draft.data.title)}
                            onChange={(e) => updateDraftField(draft.localId, 'title', e.target.value)}
                          />
                        </Field>
                      </div>
                      <Field label="Pattern">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.pattern)}
                          onChange={(e) => updateDraftField(draft.localId, 'pattern', e.target.value)}
                        >
                          {DSA_PATTERNS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Difficulty">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.difficulty)}
                          onChange={(e) => updateDraftField(draft.localId, 'difficulty', e.target.value)}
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
                          className={`${selectClass} w-full`}
                          value={str(draft.data.status)}
                          onChange={(e) => updateDraftField(draft.localId, 'status', e.target.value)}
                        >
                          {DSA_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Platform">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.platform)}
                          onChange={(e) => updateDraftField(draft.localId, 'platform', e.target.value)}
                        >
                          {DSA_PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Time Complexity">
                        <input
                          className={`${inputClass} font-mono text-xs`}
                          value={str(draft.data.timeComplexity)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'timeComplexity', e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Space Complexity">
                        <input
                          className={`${inputClass} font-mono text-xs`}
                          value={str(draft.data.spaceComplexity)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'spaceComplexity', e.target.value)
                          }
                        />
                      </Field>
                      <div className="sm:col-span-3">
                        <Field label="Problem Link">
                          <input
                            className={inputClass}
                            value={str(draft.data.link)}
                            onChange={(e) => updateDraftField(draft.localId, 'link', e.target.value)}
                            placeholder="https://..."
                          />
                        </Field>
                      </div>
                      <div className="sm:col-span-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            Solution Notes (Markdown)
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDraftPreview(draft.localId)}
                            className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            {draft.previewMarkdown ? 'Edit Markdown' : 'Preview Markdown'}
                          </button>
                        </div>
                        {draft.previewMarkdown ? (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] p-3 max-h-56 overflow-y-auto">
                            <MarkdownViewer content={str(draft.data.notes)} />
                          </div>
                        ) : (
                          <textarea
                            rows={5}
                            className={`${inputClass} font-mono text-xs`}
                            value={str(draft.data.notes)}
                            onChange={(e) => updateDraftField(draft.localId, 'notes', e.target.value)}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {draft.entity === 'interview' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-3">
                        <Field label="Question">
                          <input
                            className={inputClass}
                            value={str(draft.data.question)}
                            onChange={(e) =>
                              updateDraftField(draft.localId, 'question', e.target.value)
                            }
                          />
                        </Field>
                      </div>
                      <Field label="Topic">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.topic)}
                          onChange={(e) => updateDraftField(draft.localId, 'topic', e.target.value)}
                        >
                          {INTERVIEW_TOPICS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Confidence (1–5)">
                        <select
                          className={`${selectClass} w-full`}
                          value={Number(draft.data.confidence) || 3}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'confidence', Number(e.target.value))
                          }
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n} / 5
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Tags">
                        <input
                          className={inputClass}
                          value={str(draft.data.tags)}
                          onChange={(e) => updateDraftField(draft.localId, 'tags', e.target.value)}
                          placeholder="hooks, closures"
                        />
                      </Field>
                      <div className="sm:col-span-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            Answer (Markdown)
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleDraftPreview(draft.localId)}
                            className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                          >
                            {draft.previewMarkdown ? 'Edit Markdown' : 'Preview Markdown'}
                          </button>
                        </div>
                        {draft.previewMarkdown ? (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121821] p-3 max-h-56 overflow-y-auto">
                            <MarkdownViewer content={str(draft.data.answer)} />
                          </div>
                        ) : (
                          <textarea
                            rows={5}
                            className={`${inputClass} font-mono text-xs`}
                            value={str(draft.data.answer)}
                            onChange={(e) => updateDraftField(draft.localId, 'answer', e.target.value)}
                          />
                        )}
                      </div>
                    </div>
                  )}

                  {draft.entity === 'jobs' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Field label="Company">
                        <input
                          className={inputClass}
                          value={str(draft.data.company)}
                          onChange={(e) => updateDraftField(draft.localId, 'company', e.target.value)}
                        />
                      </Field>
                      <Field label="Role">
                        <input
                          className={inputClass}
                          value={str(draft.data.role)}
                          onChange={(e) => updateDraftField(draft.localId, 'role', e.target.value)}
                        />
                      </Field>
                      <Field label="Status">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.status)}
                          onChange={(e) => updateDraftField(draft.localId, 'status', e.target.value)}
                        >
                          {JOB_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Work Mode">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.workMode)}
                          onChange={(e) => updateDraftField(draft.localId, 'workMode', e.target.value)}
                        >
                          {WORK_MODES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Applied Date">
                        <input
                          type="date"
                          className={inputClass}
                          value={str(draft.data.appliedDate)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'appliedDate', e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Follow-up Date">
                        <input
                          type="date"
                          className={inputClass}
                          value={str(draft.data.followUpDate)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'followUpDate', e.target.value)
                          }
                        />
                      </Field>
                      <div className="sm:col-span-2">
                        <Field label="Location">
                          <input
                            className={inputClass}
                            value={str(draft.data.location)}
                            onChange={(e) =>
                              updateDraftField(draft.localId, 'location', e.target.value)
                            }
                          />
                        </Field>
                      </div>
                      <Field label="Salary Range">
                        <input
                          className={inputClass}
                          value={str(draft.data.salaryRange)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'salaryRange', e.target.value)
                          }
                        />
                      </Field>
                      <div className="sm:col-span-3">
                        <Field label="Notes">
                          <textarea
                            rows={2}
                            className={inputClass}
                            value={str(draft.data.notes)}
                            onChange={(e) => updateDraftField(draft.localId, 'notes', e.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  )}

                  {draft.entity === 'hackathons' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <Field label="Hackathon Name">
                          <input
                            className={inputClass}
                            value={str(draft.data.name)}
                            onChange={(e) => updateDraftField(draft.localId, 'name', e.target.value)}
                          />
                        </Field>
                      </div>
                      <Field label="Platform">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.platform)}
                          onChange={(e) => updateDraftField(draft.localId, 'platform', e.target.value)}
                        >
                          {HACKATHON_PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Track">
                        <input
                          className={inputClass}
                          value={str(draft.data.track)}
                          onChange={(e) => updateDraftField(draft.localId, 'track', e.target.value)}
                        />
                      </Field>
                      <Field label="Deadline">
                        <input
                          type="date"
                          className={inputClass}
                          value={str(draft.data.registrationDeadline)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'registrationDeadline', e.target.value)
                          }
                        />
                      </Field>
                      <Field label="Priority">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.priority)}
                          onChange={(e) => updateDraftField(draft.localId, 'priority', e.target.value)}
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Submission">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.submissionStatus)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'submissionStatus', e.target.value)
                          }
                        >
                          {SUBMISSION_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Deployment">
                        <select
                          className={`${selectClass} w-full`}
                          value={str(draft.data.deploymentStatus)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'deploymentStatus', e.target.value)
                          }
                        >
                          {DEPLOYMENT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Frontend Stack">
                        <input
                          className={inputClass}
                          value={str(draft.data.frontendStack)}
                          onChange={(e) =>
                            updateDraftField(draft.localId, 'frontendStack', e.target.value)
                          }
                        />
                      </Field>
                      <div className="sm:col-span-3">
                        <Field label="Notes">
                          <textarea
                            rows={2}
                            className={inputClass}
                            value={str(draft.data.notes)}
                            onChange={(e) => updateDraftField(draft.localId, 'notes', e.target.value)}
                          />
                        </Field>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!connected && (
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3.5 py-2">
              Connect Telegram storage in Telegram Setup to save these entries.
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setStep('input');
                setError(null);
              }}
              className={btnSecondaryClass}
              disabled={saving}
            >
              Back
            </button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleClose} className={btnSecondaryClass} disabled={saving}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || selectedCount === 0 || !connected}
                className={btnPrimaryClass}
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  `Save ${selectedCount} ${selectedCount === 1 ? 'Item' : 'Items'}`
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
