import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  INTERVIEW_TOPICS,
  type InterviewQuestion,
  type InterviewQuestionInput,
  type InterviewTopic,
} from '../../lib/schemas.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  EmptyState,
  Field,
  inputClass,
  MarkdownViewer,
  Modal,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

interface InterviewViewProps {
  questions: InterviewQuestion[];
  onCreate: (input: InterviewQuestionInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<InterviewQuestionInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  createTrigger: number;
}

const emptyForm = (): InterviewQuestionInput => ({
  topic: 'JavaScript',
  question: '',
  answer: '',
  confidence: 3,
  tags: '',
  revisit: false,
});

export function InterviewView({
  questions,
  onCreate,
  onUpdate,
  onDelete,
  createTrigger,
}: InterviewViewProps) {
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [confidenceFilter, setConfidenceFilter] = useState('ALL');
  const [revisitOnly, setRevisitOnly] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InterviewQuestion | null>(null);
  const [form, setForm] = useState<InterviewQuestionInput>(emptyForm());
  const [formPreview, setFormPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InterviewQuestion | null>(null);
  const [deleting, setDeleting] = useState(false);

  React.useEffect(() => {
    if (createTrigger > 0) {
      setEditing(null);
      setForm(emptyForm());
      setFormPreview(false);
      setModalOpen(true);
    }
  }, [createTrigger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (topicFilter !== 'ALL' && item.topic !== topicFilter) return false;
      if (confidenceFilter !== 'ALL' && String(item.confidence) !== confidenceFilter) return false;
      if (revisitOnly && !item.revisit) return false;
      if (
        q &&
        !`${item.question} ${item.answer} ${item.tags} ${item.topic}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [questions, search, topicFilter, confidenceFilter, revisitOnly]);

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm());
    setFormPreview(false);
    setModalOpen(true);
  }

  function openEdit(item: InterviewQuestion) {
    setEditing(item);
    setForm({
      topic: item.topic,
      question: item.question,
      answer: item.answer,
      confidence: item.confidence,
      tags: item.tags,
      revisit: item.revisit,
    });
    setFormPreview(false);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.question.trim()) return;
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

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#18202c]">
            <button
              type="button"
              onClick={() => setPracticeMode(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                !practiceMode
                  ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Accordion
            </button>
            <button
              type="button"
              onClick={() => {
                setPracticeMode(true);
                setExpandedIds(new Set());
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                practiceMode
                  ? 'bg-white dark:bg-[#0f141c] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Flashcards
            </button>
          </div>
          <button
            type="button"
            onClick={() => setRevisitOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              revisitOnly
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            Revisit only
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search keyword or tag..."
              className={`${inputClass} pl-8 py-1.5`}
            />
          </div>
          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by topic"
          >
            <option value="ALL">All Topics</option>
            {INTERVIEW_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={confidenceFilter}
            onChange={(e) => setConfidenceFilter(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by confidence"
          >
            <option value="ALL">Any Confidence</option>
            {[1, 2, 3, 4, 5].map((lvl) => (
              <option key={lvl} value={String(lvl)}>
                Level {lvl}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cards / Accordion list */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No interview questions found"
          description="Save Q&A flashcards with Markdown code blocks and rate your confidence as you revise."
          action={
            <button type="button" onClick={openCreate} className={btnPrimaryClass}>
              <Plus className="w-4 h-4" />
              Add Question
            </button>
          }
        />
      ) : (
        <div className={practiceMode ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
          {filtered.map((item) => {
            const isOpen = expandedIds.has(item.id);
            return (
              <article key={item.id} className={`${surfaceClass} flex flex-col`}>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-indigo-600 dark:text-indigo-400">
                          {item.topic}
                        </span>
                        {item.tags && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.tags}</span>
                          </>
                        )}
                        {item.revisit && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Revisit
                            </span>
                          </>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(item.id)}
                        className="mt-1.5 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                      >
                        {item.question}
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdate(item.id, { revisit: !item.revisit }).catch(() => undefined)
                        }
                        aria-label="Toggle revisit bookmark"
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          item.revisit
                            ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
                            : 'text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${item.revisit ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label="Edit question"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label="Delete question"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Confidence selector + Reveal toggle */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1" role="group" aria-label="Confidence rating">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            void onUpdate(item.id, { confidence: lvl }).catch(() => undefined)
                          }
                          aria-label={`Set confidence to ${lvl} out of 5`}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 transition-colors ${
                              lvl <= item.confidence
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-1.5 text-xs text-slate-400 tabular-nums font-mono">
                        {item.confidence}/5
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpanded(item.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {practiceMode ? (
                        isOpen ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Hide answer
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Reveal answer
                          </>
                        )
                      ) : isOpen ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          Collapse
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          Show answer
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-[#0f141c]/50 rounded-b-xl">
                    <MarkdownViewer content={item.answer} />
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
        title={editing ? 'Edit Interview Question' : 'Add Interview Question'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Topic">
              <select
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value as InterviewTopic })}
                className={`${selectClass} w-full`}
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
                value={form.confidence}
                onChange={(e) => setForm({ ...form, confidence: Number(e.target.value) })}
                className={`${selectClass} w-full tabular-nums`}
              >
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl} / 5
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tags" hint="Comma-separated">
              <input
                type="text"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="hooks, perf"
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Question" required>
            <textarea
              rows={2}
              required
              value={form.question}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
              placeholder="e.g., How does React reconcile list items using keys?"
              className={inputClass}
            />
          </Field>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Answer (Markdown)
              </span>
              <button
                type="button"
                onClick={() => setFormPreview((v) => !v)}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {formPreview ? 'Edit' : 'Preview'}
              </button>
            </div>
            {formPreview ? (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f141c] p-3 min-h-[160px]">
                <MarkdownViewer content={form.answer} />
              </div>
            ) : (
              <textarea
                rows={7}
                value={form.answer}
                onChange={(e) => setForm({ ...form, answer: e.target.value })}
                placeholder="Explain clearly and add fenced code blocks if helpful..."
                className={`${inputClass} font-mono text-xs`}
              />
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.revisit}
              onChange={(e) => setForm({ ...form, revisit: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Flag for revisit
          </label>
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Question'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete question"
        message={`Delete "${deleteTarget?.question ?? ''}" from your interview bank?`}
        busy={deleting}
      />
    </div>
  );
}
