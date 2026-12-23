import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  RESUME_FILES,
  RESUME_PREP_BANK,
  RESUME_PREP_SECTIONS,
  type ResumePrepDifficulty,
  type ResumePrepSectionId,
} from '../../lib/resume-prep-bank.ts';
import type {
  ResumePrepItem,
  ResumePrepItemInput,
  ResumePrepStatus,
} from '../../lib/schemas.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  Drawer,
  Field,
  inputClass,
  MarkdownViewer,
  Modal,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

interface ResumePrepViewProps {
  items: ResumePrepItem[];
  connected: boolean;
  onUpsert: (input: ResumePrepItemInput) => Promise<void>;
  onReorder: (items: ResumePrepItemInput[]) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onReset: (includeCustom: boolean) => Promise<void>;
  onRestoreHidden: () => Promise<void>;
  createTrigger: number;
}

interface ResolvedQuestion {
  key: string;
  sectionId: ResumePrepSectionId | string;
  topic: string;
  difficulty: ResumePrepDifficulty;
  resumeRef: string;
  question: string;
  likelyFollowUp: string;
  answerDraft: string;
  notes: string;
  status: ResumePrepStatus;
  confidence: number;
  isCustom: boolean;
  hidden: boolean;
  itemId?: string;
  kind: 'qa' | 'lab';
  stage?: number;
  sortOrder?: number;
  defaultIndex: number;
}

const STATUS_META: Record<
  ResumePrepStatus,
  { label: string; buttonClass: string }
> = {
  todo: {
    label: 'To Practice',
    buttonClass:
      'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0f141c]',
  },
  practicing: {
    label: 'Practicing',
    buttonClass:
      'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400',
  },
  ready: {
    label: 'Ready',
    buttonClass:
      'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500',
  },
};

const DIFFICULTY_TEXT: Record<ResumePrepDifficulty, string> = {
  Core: 'text-slate-600 dark:text-slate-400',
  'Deep Dive': 'text-indigo-600 dark:text-indigo-400',
  Trap: 'text-amber-700 dark:text-amber-400',
};

export function ResumePrepView({
  items,
  connected,
  onUpsert,
  onReorder,
  onDelete,
  onReset,
  onRestoreHidden,
  createTrigger,
}: ResumePrepViewProps) {
  const [activeSection, setActiveSection] = useState<'all' | ResumePrepSectionId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ResumePrepStatus>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | ResumePrepDifficulty>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'qa' | 'lab'>('all');
  const [search, setSearch] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [quizMode, setQuizMode] = useState(true);

  // Resume viewer modal
  const [resumeOpen, setResumeOpen] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState<(typeof RESUME_FILES)[number]['id']>('swe');

  // Reset & Delete confirmation
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ResolvedQuestion | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);
  const [restoringHidden, setRestoringHidden] = useState(false);

  // Slide-over Edit / My Answer Drawer
  const [editing, setEditing] = useState<ResolvedQuestion | null>(null);
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftSectionId, setDraftSectionId] = useState<string>('experience');
  const [draftTopic, setDraftTopic] = useState('');
  const [draftDifficulty, setDraftDifficulty] = useState<ResumePrepDifficulty>('Core');
  const [draftResumeRef, setDraftResumeRef] = useState('');
  const [draftFollowUp, setDraftFollowUp] = useState('');
  const [draftStatus, setDraftStatus] = useState<ResumePrepStatus>('todo');
  const [draftConfidence, setDraftConfidence] = useState(3);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftOrder, setDraftOrder] = useState<string>('');
  const [answerTab, setAnswerTab] = useState<'write' | 'preview'>('preview');
  const [savingEdit, setSavingEdit] = useState(false);

  // Inline Q# order editor
  const [editingOrderKey, setEditingOrderKey] = useState<string | null>(null);
  const [orderInputValue, setOrderInputValue] = useState('');
  const [reordering, setReordering] = useState(false);

  // Add Custom Question Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newSectionId, setNewSectionId] = useState<ResumePrepSectionId>('experience');
  const [newTopic, setNewTopic] = useState('');
  const [newDifficulty, setNewDifficulty] = useState<ResumePrepDifficulty>('Core');
  const [newResumeRef, setNewResumeRef] = useState('');
  const [newQuestion, setNewQuestion] = useState('');
  const [newFollowUp, setNewFollowUp] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [adding, setAdding] = useState(false);

  const lastTriggerRef = useRef(createTrigger);

  if (createTrigger !== lastTriggerRef.current) {
    lastTriggerRef.current = createTrigger;
    queueMicrotask(() => {
      setNewSectionId(activeSection === 'all' ? 'experience' : activeSection);
      setNewTopic('');
      setNewDifficulty('Core');
      setNewResumeRef('');
      setNewQuestion('');
      setNewFollowUp('');
      setNewAnswer('');
      setNewNotes('');
      setAddOpen(true);
    });
  }

  const hiddenCount = useMemo(
    () => items.filter((item) => item.hidden && !item.isCustom).length,
    [items],
  );

  const allQuestions = useMemo<ResolvedQuestion[]>(() => {
    const savedMap = new Map<string, ResumePrepItem>();
    const customList: ResolvedQuestion[] = [];

    const curatedCount = RESUME_PREP_BANK.length;
    for (const item of items) {
      if (item.isCustom) {
        if (!item.hidden) {
          customList.push({
            key: item.questionKey,
            sectionId: item.sectionId,
            topic: item.topic,
            difficulty: item.difficulty,
            resumeRef: item.resumeRef,
            question: item.question,
            likelyFollowUp: item.likelyFollowUp,
            answerDraft: item.answerDraft,
            notes: item.notes,
            status: item.status,
            confidence: item.confidence,
            isCustom: true,
            hidden: false,
            itemId: item.id,
            kind: item.resumeRef.toLowerCase().includes('lab') ? 'lab' : 'qa',
            sortOrder: item.sortOrder,
            defaultIndex: curatedCount + customList.length,
          });
        }
      } else {
        savedMap.set(item.questionKey, item);
      }
    }

    const curated = RESUME_PREP_BANK.map((q, idx): ResolvedQuestion => {
      const saved = savedMap.get(q.key);
      return {
        key: q.key,
        sectionId: saved?.sectionId ?? q.sectionId,
        topic: saved?.topic ?? q.topic,
        difficulty: saved?.difficulty ?? q.difficulty,
        resumeRef: saved?.resumeRef ?? q.resumeRef,
        question: saved?.question ?? q.question,
        likelyFollowUp: saved?.likelyFollowUp ?? q.likelyFollowUp,
        answerDraft: saved?.answerDraft || q.modelAnswer,
        notes: saved?.notes ?? '',
        status: saved?.status ?? 'todo',
        confidence: saved?.confidence ?? 3,
        isCustom: false,
        hidden: saved?.hidden ?? false,
        itemId: saved?.id,
        kind: q.kind ?? 'qa',
        stage: q.stage,
        sortOrder: saved?.sortOrder,
        defaultIndex: idx,
      };
    }).filter((q) => !q.hidden);

    // Sort globally by section sortOrder (undefined falls back cleanly to defaultIndex)
    return [...curated, ...customList].sort((a, b) => {
      const aOrder = a.sortOrder ?? 1000 + a.defaultIndex;
      const bOrder = b.sortOrder ?? 1000 + b.defaultIndex;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.defaultIndex - b.defaultIndex;
    });
  }, [items]);

  const stats = useMemo(() => {
    let ready = 0;
    let practicing = 0;
    let todo = 0;
    let trapCount = 0;
    let labCount = 0;
    for (const q of allQuestions) {
      if (q.status === 'ready') ready += 1;
      else if (q.status === 'practicing') practicing += 1;
      else todo += 1;
      if (q.difficulty === 'Trap') trapCount += 1;
      if (q.kind === 'lab') labCount += 1;
    }
    const total = allQuestions.length;
    const pct = total > 0 ? Math.round((ready / total) * 100) : 0;
    return { total, ready, practicing, todo, trapCount, labCount, pct };
  }, [allQuestions]);

  const sectionCounts = useMemo(() => {
    const map = new Map<string, { total: number; ready: number; practicing: number }>();
    for (const sec of RESUME_PREP_SECTIONS) {
      map.set(sec.id, { total: 0, ready: 0, practicing: 0 });
    }
    for (const q of allQuestions) {
      const entry = map.get(q.sectionId) ?? { total: 0, ready: 0, practicing: 0 };
      entry.total += 1;
      if (q.status === 'ready') entry.ready += 1;
      else if (q.status === 'practicing') entry.practicing += 1;
      map.set(q.sectionId, entry);
    }
    return map;
  }, [allQuestions]);

  const query = search.trim().toLowerCase();

  const filteredQuestions = useMemo(() => {
    return allQuestions.filter((q) => {
      if (activeSection !== 'all' && q.sectionId !== activeSection) return false;
      if (statusFilter !== 'all' && q.status !== statusFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      if (typeFilter !== 'all' && q.kind !== typeFilter) return false;
      if (query) {
        const hay = `${q.question} ${q.topic} ${q.resumeRef} ${q.likelyFollowUp} ${q.answerDraft} ${q.notes}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [allQuestions, activeSection, statusFilter, difficultyFilter, typeFilter, query]);

  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(() => new Set());

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  };

  // Group filtered questions in exact RESUME_PREP_SECTIONS order so each section/topic
  // numbers its questions cleanly as 1, 2, 3...
  const groupedSections = useMemo(() => {
    const bySection = new Map<string, ResolvedQuestion[]>();
    for (const q of filteredQuestions) {
      const bucket = bySection.get(q.sectionId);
      if (bucket) bucket.push(q);
      else bySection.set(q.sectionId, [q]);
    }

    const ordered: Array<{
      id: string;
      orderNumber: number;
      label: string;
      shortLabel: string;
      subtitle: string;
      questions: ResolvedQuestion[];
      readyCount: number;
    }> = [];

    RESUME_PREP_SECTIONS.forEach((sec, idx) => {
      const list = bySection.get(sec.id);
      if (list && list.length > 0) {
        ordered.push({
          id: sec.id,
          orderNumber: idx + 1,
          label: sec.label,
          shortLabel: sec.shortLabel,
          subtitle: sec.subtitle,
          questions: list,
          readyCount: list.filter((item) => item.status === 'ready').length,
        });
        bySection.delete(sec.id);
      }
    });

    // Include any custom/legacy section IDs cleanly at the end
    let extraIndex = RESUME_PREP_SECTIONS.length;
    for (const [id, list] of bySection.entries()) {
      extraIndex += 1;
      ordered.push({
        id,
        orderNumber: extraIndex,
        label: id,
        shortLabel: id,
        subtitle: 'Custom questions',
        questions: list,
        readyCount: list.filter((item) => item.status === 'ready').length,
      });
    }

    return ordered;
  }, [filteredQuestions]);

  const activeResume =
    RESUME_FILES.find((r) => r.id === selectedResumeId) ?? RESUME_FILES[0];

  const isExpanded = (key: string): boolean => {
    if (key in expandedKeys) return Boolean(expandedKeys[key]);
    return !quizMode;
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({
      ...prev,
      [key]: !isExpanded(key),
    }));
  };

  const handleToggleQuizMode = () => {
    const next = !quizMode;
    setQuizMode(next);
    setExpandedKeys({});
  };

  const handleQuickStatusToggle = async (q: ResolvedQuestion) => {
    const nextStatus: ResumePrepStatus = q.status === 'ready' ? 'todo' : 'ready';
    try {
      await onUpsert({
        questionKey: q.key,
        sectionId: q.sectionId,
        topic: q.topic,
        difficulty: q.difficulty,
        resumeRef: q.resumeRef,
        question: q.question,
        likelyFollowUp: q.likelyFollowUp,
        answerDraft: q.answerDraft,
        notes: q.notes,
        status: nextStatus,
        confidence: nextStatus === 'ready' ? Math.max(q.confidence, 4) : q.confidence,
        isCustom: q.isCustom,
        hidden: q.hidden,
      });
    } catch {
      // Handled upstream
    }
  };

  const handleSetStatus = async (q: ResolvedQuestion, nextStatus: ResumePrepStatus) => {
    try {
      await onUpsert({
        questionKey: q.key,
        sectionId: q.sectionId,
        topic: q.topic,
        difficulty: q.difficulty,
        resumeRef: q.resumeRef,
        question: q.question,
        likelyFollowUp: q.likelyFollowUp,
        answerDraft: q.answerDraft,
        notes: q.notes,
        status: nextStatus,
        confidence: nextStatus === 'ready' ? Math.max(q.confidence, 4) : q.confidence,
        isCustom: q.isCustom,
        hidden: q.hidden,
      });
    } catch {
      // Handled upstream
    }
  };

  const toUpsertPayload = (
    q: ResolvedQuestion,
    overrides: Partial<ResumePrepItemInput> = {},
  ): ResumePrepItemInput => ({
    questionKey: q.key,
    sectionId: q.sectionId,
    topic: q.topic,
    difficulty: q.difficulty,
    resumeRef: q.resumeRef,
    question: q.question,
    likelyFollowUp: q.likelyFollowUp,
    answerDraft: q.answerDraft,
    notes: q.notes,
    status: q.status,
    confidence: q.confidence,
    isCustom: q.isCustom,
    hidden: q.hidden,
    sortOrder: q.sortOrder,
    ...overrides,
  });

  const getFullSectionQuestions = (sectionId: string): ResolvedQuestion[] =>
    allQuestions
      .filter((item) => item.sectionId === sectionId)
      .sort((a, b) => {
        const aOrder = a.sortOrder ?? 1000 + a.defaultIndex;
        const bOrder = b.sortOrder ?? 1000 + b.defaultIndex;
        if (aOrder !== bOrder) return aOrder - bOrder;
        return a.defaultIndex - b.defaultIndex;
      });

  const handleMoveQuestionToPosition = async (
    q: ResolvedQuestion,
    targetPosition1Based: number,
  ) => {
    if (!connected || reordering) return;
    const sectionList = getFullSectionQuestions(q.sectionId);
    const currentIdx = sectionList.findIndex((item) => item.key === q.key);
    if (currentIdx === -1) return;

    const clampedIdx = Math.max(
      0,
      Math.min(sectionList.length - 1, targetPosition1Based - 1),
    );
    if (clampedIdx === currentIdx) return;

    const nextList = [...sectionList];
    const [moved] = nextList.splice(currentIdx, 1);
    nextList.splice(clampedIdx, 0, moved!);

    const payload = nextList.map((item, idx) =>
      toUpsertPayload(item, { sortOrder: idx }),
    );
    setReordering(true);
    try {
      await onReorder(payload);
    } catch {
      // Handled upstream
    } finally {
      setReordering(false);
    }
  };

  const handleMoveRelative = async (q: ResolvedQuestion, delta: -1 | 1) => {
    const sectionList = getFullSectionQuestions(q.sectionId);
    const currentIdx = sectionList.findIndex((item) => item.key === q.key);
    if (currentIdx === -1) return;
    await handleMoveQuestionToPosition(q, currentIdx + 1 + delta);
  };

  const handleCommitInlineOrder = async (q: ResolvedQuestion) => {
    const raw = orderInputValue.trim();
    setEditingOrderKey(null);
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1) return;
    await handleMoveQuestionToPosition(q, parsed);
  };

  const openEditor = (q: ResolvedQuestion) => {
    const sectionList = getFullSectionQuestions(q.sectionId);
    const pos = sectionList.findIndex((item) => item.key === q.key);
    setEditing(q);
    setDraftQuestion(q.question);
    setDraftSectionId(q.sectionId);
    setDraftTopic(q.topic);
    setDraftDifficulty(q.difficulty);
    setDraftResumeRef(q.resumeRef);
    setDraftFollowUp(q.likelyFollowUp);
    setDraftStatus(q.status);
    setDraftConfidence(q.confidence);
    setDraftAnswer(q.answerDraft);
    setDraftNotes(q.notes);
    setDraftOrder(pos >= 0 ? String(pos + 1) : '');
    setAnswerTab('write');
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !draftQuestion.trim()) return;
    setSavingEdit(true);
    try {
      const updatedPayload = toUpsertPayload(editing, {
        sectionId: draftSectionId,
        topic: draftTopic.trim() || 'General',
        difficulty: draftDifficulty,
        resumeRef: draftResumeRef.trim(),
        question: draftQuestion.trim(),
        likelyFollowUp: draftFollowUp.trim(),
        answerDraft: draftAnswer,
        notes: draftNotes,
        status: draftStatus,
        confidence: draftConfidence,
        hidden: false,
      });
      await onUpsert(updatedPayload);

      // Apply requested Order # if the user changed it
      const parsedOrder = Number(draftOrder.trim());
      if (Number.isInteger(parsedOrder) && parsedOrder >= 1) {
        const baseTargetList = getFullSectionQuestions(draftSectionId).filter(
          (item) => item.key !== editing.key,
        );
        const movedEntry: ResolvedQuestion = {
          ...editing,
          sectionId: draftSectionId,
          topic: draftTopic.trim() || 'General',
          difficulty: draftDifficulty,
          resumeRef: draftResumeRef.trim(),
          question: draftQuestion.trim(),
          likelyFollowUp: draftFollowUp.trim(),
          answerDraft: draftAnswer,
          notes: draftNotes,
          status: draftStatus,
          confidence: draftConfidence,
          hidden: false,
        };
        const clampedIdx = Math.max(
          0,
          Math.min(baseTargetList.length, parsedOrder - 1),
        );
        const nextList = [...baseTargetList];
        nextList.splice(clampedIdx, 0, movedEntry);
        await onReorder(
          nextList.map((item, idx) => toUpsertPayload(item, { sortOrder: idx })),
        );
      }

      setEditing(null);
    } catch {
      // Handled upstream
    } finally {
      setSavingEdit(false);
    }
  };

  const performDeleteOrHide = async (target: ResolvedQuestion) => {
    if (target.isCustom && target.itemId) {
      await onDelete(target.itemId);
    } else {
      await onUpsert({
        questionKey: target.key,
        sectionId: target.sectionId,
        topic: target.topic,
        difficulty: target.difficulty,
        resumeRef: target.resumeRef,
        question: target.question,
        likelyFollowUp: target.likelyFollowUp,
        answerDraft: target.answerDraft,
        notes: target.notes,
        status: target.status,
        confidence: target.confidence,
        isCustom: false,
        hidden: true,
      });
    }
  };

  const handleConfirmDeleteTarget = async () => {
    if (!deleteTarget) return;
    setDeletingTarget(true);
    try {
      await performDeleteOrHide(deleteTarget);
      setDeleteTarget(null);
      if (editing?.key === deleteTarget.key) {
        setEditing(null);
      }
    } catch {
      // Handled upstream
    } finally {
      setDeletingTarget(false);
    }
  };

  const handleRestoreHiddenClick = async () => {
    setRestoringHidden(true);
    try {
      await onRestoreHidden();
    } catch {
      // Handled upstream
    } finally {
      setRestoringHidden(false);
    }
  };

  const openAddModal = () => {
    setNewSectionId(activeSection === 'all' ? 'experience' : activeSection);
    setNewTopic('');
    setNewDifficulty('Core');
    setNewResumeRef('');
    setNewQuestion('');
    setNewFollowUp('');
    setNewAnswer('');
    setNewNotes('');
    setAddOpen(true);
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    setAdding(true);
    try {
      const key = `custom-rp:${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await onUpsert({
        questionKey: key,
        sectionId: newSectionId,
        topic: newTopic.trim() || 'Custom',
        difficulty: newDifficulty,
        resumeRef: newResumeRef.trim() || 'Added manually',
        question: newQuestion.trim(),
        likelyFollowUp: newFollowUp.trim(),
        answerDraft: newAnswer,
        notes: newNotes,
        status: 'todo',
        confidence: 3,
        isCustom: true,
        hidden: false,
      });
      setAddOpen(false);
    } catch {
      // Handled upstream
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onReset(false);
      setResetOpen(false);
    } catch {
      // Handled upstream
    } finally {
      setResetting(false);
    }
  };

  const activeSectionMeta =
    activeSection === 'all'
      ? null
      : RESUME_PREP_SECTIONS.find((s) => s.id === activeSection) ?? null;

  return (
    <div className="space-y-5">
      {/* Top Resume Snapshot & Readiness Bar */}
      <div className={`${surfaceClass} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Rahul Kumara Pandi — Resume-Only Interview Prep
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Focused strictly on the skills, metrics, roles, and projects written on your 2 attached resumes — no unnecessary extra topics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setResumeOpen(true)}
              className={btnSecondaryClass}
            >
              <FileText className="w-4 h-4" />
              View Resumes (2)
            </button>
            <button
              type="button"
              onClick={handleToggleQuizMode}
              className={btnSecondaryClass}
              title={quizMode ? 'Answers start hidden so you can test yourself first' : 'Answers shown by default'}
            >
              {quizMode ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              {quizMode ? 'Quiz Mode On' : 'Answers Open'}
            </button>
            <button
              type="button"
              onClick={openAddModal}
              disabled={!connected}
              className={btnPrimaryClass}
            >
              <Plus className="w-4 h-4" />
              Add Question
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              disabled={!connected || stats.ready + stats.practicing === 0}
              className={`${btnSecondaryClass} px-3`}
              title="Reset prep progress"
              aria-label="Reset prep progress"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-segment progress bar */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {stats.total > 0 && (
              <>
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(stats.ready / stats.total) * 100}%` }}
                />
                <div
                  className="h-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${(stats.practicing / stats.total) * 100}%` }}
                />
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {stats.ready} Ready ({stats.pct}%)
            </span>
            <span className="text-indigo-600 dark:text-indigo-400">
              {stats.practicing} Practicing
            </span>
            <span>{stats.todo} Left</span>
            <span className="text-sky-700 dark:text-sky-400">
              {stats.labCount} Backend Labs
            </span>
            <span className="text-amber-700 dark:text-amber-400">
              {stats.trapCount} Trap Qs
            </span>
          </div>
        </div>
      </div>

      {/* Section Cards Grid (matches exact resume sections) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {RESUME_PREP_SECTIONS.map((sec, idx) => {
          const c = sectionCounts.get(sec.id) ?? { total: 0, ready: 0, practicing: 0 };
          const pct = c.total > 0 ? Math.round((c.ready / c.total) * 100) : 0;
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(active ? 'all' : sec.id)}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  <span className="font-mono text-xs text-slate-400 dark:text-slate-500 mr-1.5 tabular-nums">
                    {idx + 1}.
                  </span>
                  {sec.shortLabel}
                </p>
                <span className="text-xs font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
                  {c.ready}/{c.total}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {sec.resumeSkills}
              </p>
              <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <div className={`${surfaceClass} p-4 space-y-3`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search React, Prisma, BunnyCDN, Fluxor..."
                className={`${inputClass} pl-9 py-1.5`}
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c] overflow-x-auto max-w-full">
              {(['all', 'todo', 'practicing', 'ready'] as const).map((st) => {
                const active = statusFilter === st;
                const label = st === 'all' ? 'All Status' : STATUS_META[st].label;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c]">
              {(['all', 'Core', 'Deep Dive', 'Trap'] as const).map((diff) => {
                const active = difficultyFilter === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficultyFilter(diff)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {diff === 'all' ? 'All Levels' : diff}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c]">
              {(
                [
                  { id: 'all', label: 'All Types' },
                  { id: 'qa', label: 'Interview Q&A' },
                  { id: 'lab', label: 'Backend Labs' },
                ] as const
              ).map((opt) => {
                const active = typeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 self-start lg:self-auto shrink-0">
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => void handleRestoreHiddenClick()}
                disabled={restoringHidden || !connected}
                className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {restoringHidden
                  ? 'Restoring...'
                  : `Restore ${hiddenCount} deleted`}
              </button>
            )}
            {activeSection !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveSection('all')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Show all sections
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p>
            {activeSectionMeta
              ? `${activeSectionMeta.label} — ${activeSectionMeta.subtitle}`
              : 'Showing all resume-backed interview questions. Click any section card above to focus.'}
          </p>
          <span className="font-mono tabular-nums shrink-0">
            {filteredQuestions.length} shown
          </span>
        </div>
      </div>

      {!connected && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          Telegram storage is not connected yet — you can study all resume questions right now, and connect Telegram Setup to persist Ready checkmarks and personal answers.
        </div>
      )}

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div className={`${surfaceClass} p-10 text-center space-y-2`}>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No matching questions
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try clearing your search or status/difficulty filters.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedSections.map((group) => {
            const isCollapsed = collapsedSections.has(group.id);
            const groupPct =
              group.questions.length > 0
                ? Math.round((group.readyCount / group.questions.length) * 100)
                : 0;

            return (
              <section key={group.id} className="space-y-3">
                {/* Ordered Section Header */}
                <button
                  type="button"
                  onClick={() => toggleSectionCollapse(group.id)}
                  className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0f141c]/90 hover:border-slate-300 dark:hover:border-slate-700 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-xs font-mono font-bold tabular-nums flex items-center justify-center shrink-0">
                      {group.orderNumber}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {group.label}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {group.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="w-20 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                          style={{ width: `${groupPct}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {group.readyCount}/{group.questions.length}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums sm:hidden font-mono">
                      {group.readyCount}/{group.questions.length}
                    </span>
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {!isCollapsed && (
                  <div className="space-y-3">
                    {group.questions.map((q, qIdx) => {
                      const questionNumber = qIdx + 1;
                      const expanded = isExpanded(q.key);
                      const isReady = q.status === 'ready';
                      const isPracticing = q.status === 'practicing';
                      const secLabel = group.shortLabel;

                      return (
                        <div
                          key={q.key}
                          className={`${surfaceClass} overflow-hidden transition-colors ${
                            isReady ? 'border-emerald-300/70 dark:border-emerald-800/70' : ''
                          }`}
                        >
                          <div className="p-4 flex items-start gap-3">
                            {/* One-click Ready toggle */}
                            <button
                              type="button"
                              onClick={() => void handleQuickStatusToggle(q)}
                              disabled={!connected}
                              aria-label={isReady ? 'Mark as to practice' : 'Mark as ready'}
                              title={isReady ? 'Click to unmark Ready' : 'Click to mark Ready'}
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                                isReady
                                  ? 'bg-emerald-600 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400'
                                  : isPracticing
                                    ? 'bg-indigo-600 border-indigo-700 text-white dark:bg-indigo-500 dark:border-indigo-400'
                                    : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f141c] hover:border-emerald-500'
                              }`}
                            >
                              {isReady && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              {isPracticing && <Clock className="w-3 h-3 stroke-[2.5]" />}
                            </button>

                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                {editingOrderKey === q.key ? (
                                  <input
                                    type="number"
                                    min={1}
                                    max={group.questions.length}
                                    autoFocus
                                    value={orderInputValue}
                                    onChange={(e) => setOrderInputValue(e.target.value)}
                                    onBlur={() => void handleCommitInlineOrder(q)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        void handleCommitInlineOrder(q);
                                      }
                                      if (e.key === 'Escape') setEditingOrderKey(null);
                                    }}
                                    aria-label="Set question order"
                                    className="w-12 rounded border border-indigo-400 bg-white dark:bg-[#0f141c] px-1.5 py-0.5 text-[11px] font-mono font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums focus:outline-none"
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!connected || reordering}
                                    onClick={() => {
                                      setEditingOrderKey(q.key);
                                      setOrderInputValue(String(questionNumber));
                                    }}
                                    title="Click to change order number (e.g. 1, 2, 3)"
                                    className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 font-mono font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 tabular-nums cursor-pointer disabled:opacity-50"
                                  >
                                    Q{questionNumber}
                                  </button>
                                )}
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={!connected || reordering || qIdx === 0}
                                    onClick={() => void handleMoveRelative(q, -1)}
                                    title="Move up"
                                    aria-label={`Move Q${questionNumber} up`}
                                    className="p-0.5 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      !connected ||
                                      reordering ||
                                      qIdx === group.questions.length - 1
                                    }
                                    onClick={() => void handleMoveRelative(q, 1)}
                                    title="Move down"
                                    aria-label={`Move Q${questionNumber} down`}
                                    className="p-0.5 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-200">
                                  {secLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{q.topic}</span>
                                <span aria-hidden="true">·</span>
                                <span className={`font-semibold ${DIFFICULTY_TEXT[q.difficulty]}`}>
                                  {q.difficulty}
                                </span>
                                {q.resumeRef && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate max-w-full sm:max-w-[380px]">
                                      From: {q.resumeRef}
                                    </span>
                                  </>
                                )}
                                {q.isCustom && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-indigo-600 dark:text-indigo-400">Custom</span>
                                  </>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleExpand(q.key)}
                                className="text-left w-full cursor-pointer group"
                              >
                                <h3
                                  className={`text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors ${
                                    isReady ? 'opacity-85' : ''
                                  }`}
                                >
                                  <span className="font-mono text-slate-400 dark:text-slate-500 mr-1.5 tabular-nums">
                                    {questionNumber}.
                                  </span>
                                  {q.question}
                                </h3>
                              </button>

                              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(q.key)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                >
                                  {expanded ? (
                                    <>
                                      <ChevronUp className="w-3.5 h-3.5" />
                                      Hide Answer
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="w-3.5 h-3.5" />
                                      Reveal Answer
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEditor(q)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  {q.notes.trim() ? 'Edit' : 'Edit / Notes'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(q)}
                                  disabled={!connected}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50 cursor-pointer"
                                  title={q.isCustom ? 'Delete question' : 'Remove question from list'}
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Delete
                                </button>

                                {!isPracticing && !isReady && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSetStatus(q, 'practicing')}
                                    disabled={!connected}
                                    className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 disabled:opacity-50 cursor-pointer"
                                  >
                                    Mark Practicing
                                  </button>
                                )}
                                {isPracticing && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSetStatus(q, 'ready')}
                                    disabled={!connected}
                                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50 cursor-pointer"
                                  >
                                    Mark Ready
                                  </button>
                                )}
                                <span className="ml-auto text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                                  Confidence {q.confidence}/5
                                </span>
                              </div>
                            </div>
                          </div>

                          {expanded && (
                            <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0f141c]/70 px-4 sm:px-5 py-4 space-y-4">
                              <div className="space-y-1.5">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  Strong Practical Answer
                                </p>
                                <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                                  <MarkdownViewer content={q.answerDraft} />
                                </div>
                              </div>

                              {q.likelyFollowUp && (
                                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                    Likely Interviewer Follow-Up
                                  </p>
                                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                                    {q.likelyFollowUp}
                                  </p>
                                </div>
                              )}

                              {q.notes.trim() && (
                                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                    My Personal Notes / STAR Story
                                  </p>
                                  <MarkdownViewer content={q.notes} />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Slide-Over Edit Answer & Personal Notes Drawer */}
      <Drawer
        open={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        title="Personalize Prep Answer"
        subtitle={editing?.resumeRef || editing?.topic}
      >
        {editing && (
          <form onSubmit={handleSaveEditor} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Status
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['todo', 'practicing', 'ready'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDraftStatus(st)}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        draftStatus === st
                          ? STATUS_META[st].buttonClass
                          : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Confidence (1–5)
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      type="button"
                      onClick={() => setDraftConfidence(score)}
                      className={`py-2 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                        draftConfidence === score
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Field label="Question" required>
              <textarea
                rows={2}
                value={draftQuestion}
                onChange={(e) => setDraftQuestion(e.target.value)}
                className={inputClass}
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Section">
                <select
                  value={draftSectionId}
                  onChange={(e) => setDraftSectionId(e.target.value)}
                  className={`${selectClass} w-full`}
                >
                  {RESUME_PREP_SECTIONS.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Order #" hint="Position in section">
                <input
                  type="number"
                  min={1}
                  value={draftOrder}
                  onChange={(e) => setDraftOrder(e.target.value)}
                  placeholder="e.g. 1"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </Field>
              <Field label="Difficulty">
                <select
                  value={draftDifficulty}
                  onChange={(e) => setDraftDifficulty(e.target.value as ResumePrepDifficulty)}
                  className={`${selectClass} w-full`}
                >
                  <option value="Core">Core</option>
                  <option value="Deep Dive">Deep Dive</option>
                  <option value="Trap">Trap</option>
                </select>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Topic">
                <input
                  value={draftTopic}
                  onChange={(e) => setDraftTopic(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Source / Stage Reference">
                <input
                  value={draftResumeRef}
                  onChange={(e) => setDraftResumeRef(e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Likely Follow-Up">
              <input
                value={draftFollowUp}
                onChange={(e) => setDraftFollowUp(e.target.value)}
                placeholder="Optional follow-up question..."
                className={inputClass}
              />
            </Field>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Answer Guide (Markdown)
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-[#0f141c]">
                  <button
                    type="button"
                    onClick={() => setAnswerTab('write')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      answerTab === 'write'
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100'
                        : 'text-slate-500'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswerTab('preview')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      answerTab === 'preview'
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100'
                        : 'text-slate-500'
                    }`}
                  >
                    Preview
                  </button>
                </div>
              </div>
              {answerTab === 'write' ? (
                <textarea
                  rows={8}
                  value={draftAnswer}
                  onChange={(e) => setDraftAnswer(e.target.value)}
                  className={`${inputClass} font-mono text-xs leading-relaxed`}
                />
              ) : (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0f141c] p-4 min-h-[160px]">
                  <MarkdownViewer content={draftAnswer} />
                </div>
              )}
            </div>

            <Field
              label="My Personal Talking Points / STAR Story"
              hint="Write your exact Fluxor, RexKnar, or TamilLoft example here"
            >
              <textarea
                rows={4}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Example: At Fluxor I specifically moved /public/laptops/* to BunnyCDN and checked mobile LCP..."
                className={inputClass}
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteTarget(editing)}
                disabled={savingEdit || !connected}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {editing.isCustom ? 'Delete question' : 'Remove from list'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className={btnSecondaryClass}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={btnPrimaryClass}
                  disabled={savingEdit || !connected || !draftQuestion.trim()}
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Drawer>

      {/* Add Custom Question Modal */}
      <Modal
        open={addOpen}
        onClose={() => !adding && setAddOpen(false)}
        title="Add Resume Prep Question"
        description="Save a question from a real interview or mock session straight into Telegram db.json."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddQuestion} className="space-y-4">
          <Field label="Question" required>
            <textarea
              rows={2}
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="e.g., How did you debug slow SQL queries in Prisma on Fluxor?"
              className={inputClass}
              autoFocus
              required
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Section">
              <select
                value={newSectionId}
                onChange={(e) => setNewSectionId(e.target.value as ResumePrepSectionId)}
                className={`${selectClass} w-full`}
              >
                {RESUME_PREP_SECTIONS.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Difficulty">
              <select
                value={newDifficulty}
                onChange={(e) => setNewDifficulty(e.target.value as ResumePrepDifficulty)}
                className={`${selectClass} w-full`}
              >
                <option value="Core">Core</option>
                <option value="Deep Dive">Deep Dive</option>
                <option value="Trap">Trap</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Topic">
              <input
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="e.g., PostgreSQL, Next.js, Fluxor"
                className={inputClass}
              />
            </Field>
            <Field label="Resume Reference">
              <input
                value={newResumeRef}
                onChange={(e) => setNewResumeRef(e.target.value)}
                placeholder="e.g., Ention · Order tracking"
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Likely Follow-Up">
            <input
              value={newFollowUp}
              onChange={(e) => setNewFollowUp(e.target.value)}
              placeholder="Optional follow-up question..."
              className={inputClass}
            />
          </Field>
          <Field label="Answer (Markdown)">
            <textarea
              rows={4}
              value={newAnswer}
              onChange={(e) => setNewAnswer(e.target.value)}
              placeholder="Write your clear, structured answer..."
              className={inputClass}
            />
          </Field>
          <Field label="Notes">
            <textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional personal reminder..."
              className={inputClass}
            />
          </Field>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className={btnSecondaryClass}
              disabled={adding}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={btnPrimaryClass}
              disabled={adding || !newQuestion.trim() || !connected}
            >
              <Plus className="w-4 h-4" />
              {adding ? 'Saving...' : 'Add Question'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Attached Resumes Quick-Viewer Modal */}
      <Modal
        open={resumeOpen}
        onClose={() => setResumeOpen(false)}
        title="Attached Resumes"
        description="Both PDFs have identical experience & projects — note the phone number differs between versions."
        maxWidth="max-w-5xl"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c]">
              {RESUME_FILES.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedResumeId(file.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    selectedResumeId === file.id
                      ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {file.label} ({file.phone})
                </button>
              ))}
            </div>
            <a
              href={activeResume.path}
              target="_blank"
              rel="noopener noreferrer"
              className={btnSecondaryClass}
            >
              <ExternalLink className="w-4 h-4" />
              Open PDF
            </a>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-950 h-[70vh]">
            <iframe
              src={activeResume.path}
              title={activeResume.label}
              className="w-full h-full"
            />
          </div>
        </div>
      </Modal>

      {/* Reset Progress Confirmation */}
      <ConfirmDialog
        open={resetOpen}
        onClose={() => !resetting && setResetOpen(false)}
        onConfirm={() => void handleConfirmReset()}
        title="Reset Resume Prep progress?"
        message="This clears Ready/Practicing statuses, confidence ratings, and edited answers for built-in resume questions (your custom added questions will be kept)."
        confirmLabel={resetting ? 'Resetting...' : 'Reset Progress'}
        busy={resetting}
      />

      {/* Delete / Remove Question Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deletingTarget && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDeleteTarget()}
        title={deleteTarget?.isCustom ? 'Delete this question?' : 'Remove this question?'}
        message={
          deleteTarget?.isCustom
            ? 'This permanently deletes your custom question from Telegram db.json.'
            : 'This removes the question from your Resume Prep list (you can restore removed built-in questions anytime).'
        }
        confirmLabel={
          deletingTarget
            ? 'Deleting...'
            : deleteTarget?.isCustom
              ? 'Delete Question'
              : 'Remove Question'
        }
        busy={deletingTarget}
      />
    </div>
  );
}
