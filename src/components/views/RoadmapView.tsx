import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  GitBranch,
  Layers,
  ListChecks,
  MinusCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  getAllBlueprintNodeKeys,
  ROADMAP_BLUEPRINTS,
  type BlueprintNode,
  type BlueprintSection,
  type NodeRecommendation,
  type RoadmapBlueprint,
} from '../../lib/roadmap-blueprints.ts';
import {
  PRIORITIES,
  toSafeHref,
  type CustomRoadmap,
  type CustomRoadmapSection,
  type Priority,
  type RoadmapId,
  type RoadmapItem,
  type RoadmapItemInput,
  type RoadmapNodeStatus,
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

interface RoadmapViewProps {
  items: RoadmapItem[];
  customRoadmaps: CustomRoadmap[];
  connected: boolean;
  onUpsertNode: (input: RoadmapItemInput) => Promise<void>;
  onBulkStatus: (
    roadmapId: RoadmapId,
    status: RoadmapNodeStatus,
    nodes: Array<{
      nodeKey: string;
      sectionKey: string;
      title: string;
      side: 'left' | 'right' | 'center';
    }>,
    message: string,
  ) => Promise<void>;
  onResetTrack: (roadmapId: RoadmapId, includeCustom: boolean) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onCreateRoadmap: (payload: {
    title: string;
    shortTitle?: string;
    description?: string;
    sections?: CustomRoadmapSection[];
  }) => Promise<CustomRoadmap>;
  onUpdateRoadmap: (
    roadmapId: RoadmapId,
    patch: {
      title?: string;
      shortTitle?: string;
      description?: string;
      sections?: CustomRoadmapSection[];
    },
    successMessage?: string,
  ) => Promise<void>;
  onDeleteRoadmap: (roadmapId: RoadmapId) => Promise<void>;
  createTrigger: number;
}

interface UnifiedTrack extends RoadmapBlueprint {
  isBuiltIn: boolean;
  customSections: CustomRoadmapSection[];
  extraSectionKeys: Set<string>;
}

interface ResolvedNode {
  key: string;
  sectionKey: string;
  title: string;
  side: 'left' | 'right' | 'center';
  subGroup?: string;
  rec?: NodeRecommendation;
  status: RoadmapNodeStatus;
  priority: Priority;
  resourceUrl: string;
  notes: string;
  isCustom: boolean;
  hidden: boolean;
  itemId?: string;
}

const STATUS_META: Record<
  RoadmapNodeStatus,
  { label: string; buttonClass: string }
> = {
  pending: {
    label: 'Pending',
    buttonClass:
      'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0f141c]',
  },
  in_progress: {
    label: 'In Progress',
    buttonClass:
      'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400',
  },
  done: {
    label: 'Done',
    buttonClass:
      'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500',
  },
  skip: {
    label: 'Skipped',
    buttonClass:
      'border-slate-400 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600',
  },
};

function makeSectionKey(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const rand = Math.random().toString(36).slice(2, 7);
  return `sec-${slug || 'section'}-${rand}`;
}

function resolveBlueprintNode(
  node: BlueprintNode,
  sectionKey: string,
  side: 'left' | 'right' | 'center',
  savedMap: Map<string, RoadmapItem>,
): ResolvedNode {
  const saved = savedMap.get(node.key);
  return {
    key: node.key,
    sectionKey,
    title: saved?.title ?? node.title,
    side: saved?.side ?? side,
    subGroup: node.subGroup,
    rec: node.rec,
    status: saved?.status ?? 'pending',
    priority: saved?.priority ?? 'Medium',
    resourceUrl: saved?.resourceUrl ?? '',
    notes: saved?.notes ?? node.defaultNotes ?? '',
    isCustom: false,
    hidden: saved?.hidden ?? false,
    itemId: saved?.id,
  };
}

function getTrackStats(bp: UnifiedTrack, items: RoadmapItem[]) {
  const savedMap = new Map<string, RoadmapItem>();
  let customVisible = 0;
  let customDone = 0;
  let customInProgress = 0;

  for (const item of items) {
    if (item.roadmapId !== bp.id) continue;
    if (item.isCustom && !item.hidden) {
      customVisible += 1;
      if (item.status === 'done') customDone += 1;
      else if (item.status === 'in_progress') customInProgress += 1;
    } else if (!item.isCustom) {
      savedMap.set(item.nodeKey, item);
    }
  }

  let total = customVisible;
  let done = customDone;
  let inProgress = customInProgress;

  for (const key of getAllBlueprintNodeKeys(bp)) {
    const saved = savedMap.get(key);
    if (saved?.hidden) continue;
    total += 1;
    if (saved?.status === 'done') done += 1;
    else if (saved?.status === 'in_progress') inProgress += 1;
  }

  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, done, inProgress, pct };
}

function groupBySubGroup(nodes: ResolvedNode[]): Array<{ label: string | null; nodes: ResolvedNode[] }> {
  const groups: Array<{ label: string | null; nodes: ResolvedNode[] }> = [];
  for (const node of nodes) {
    const lbl = node.subGroup ?? null;
    const last = groups[groups.length - 1];
    if (last && last.label === lbl) {
      last.nodes.push(node);
    } else {
      groups.push({ label: lbl, nodes: [node] });
    }
  }
  return groups;
}

export function RoadmapView({
  items,
  customRoadmaps,
  connected,
  onUpsertNode,
  onBulkStatus,
  onResetTrack,
  onDeleteItem,
  onCreateRoadmap,
  onUpdateRoadmap,
  onDeleteRoadmap,
  createTrigger,
}: RoadmapViewProps) {
  const [activeId, setActiveId] = useState<RoadmapId>('system-design');
  const [viewMode, setViewMode] = useState<'diagram' | 'checklist'>('diagram');
  const [statusFilter, setStatusFilter] = useState<'all' | RoadmapNodeStatus>('all');
  const [search, setSearch] = useState('');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [pdfOpen, setPdfOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Slide-over editor drawer state
  const [editingNode, setEditingNode] = useState<ResolvedNode | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftStatus, setDraftStatus] = useState<RoadmapNodeStatus>('pending');
  const [draftPriority, setDraftPriority] = useState<Priority>('Medium');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [notesMode, setNotesMode] = useState<'edit' | 'preview'>('edit');
  const [savingNode, setSavingNode] = useState(false);

  // Custom topic modal state
  const [addOpen, setAddOpen] = useState(false);
  const [newSectionKey, setNewSectionKey] = useState('');
  const [newSide, setNewSide] = useState<'left' | 'right'>('right');
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('Medium');
  const [newUrl, setNewUrl] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [addingNode, setAddingNode] = useState(false);

  // Create / Edit Roadmap modal state
  const [roadmapModalMode, setRoadmapModalMode] = useState<'create' | 'edit' | null>(null);
  const [rmTitle, setRmTitle] = useState('');
  const [rmShortTitle, setRmShortTitle] = useState('');
  const [rmDescription, setRmDescription] = useState('');
  const [rmStarterSections, setRmStarterSections] = useState('');
  const [savingRoadmap, setSavingRoadmap] = useState(false);
  const [deleteRoadmapOpen, setDeleteRoadmapOpen] = useState(false);
  const [deletingRoadmap, setDeletingRoadmap] = useState(false);

  // Add Section modal state
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [secTitle, setSecTitle] = useState('');
  const [secSubtitle, setSecSubtitle] = useState('');
  const [addingSection, setAddingSection] = useState(false);
  const [sectionToDelete, setSectionToDelete] = useState<BlueprintSection | null>(null);
  const [deletingSection, setDeletingSection] = useState(false);

  const lastTriggerRef = useRef(createTrigger);
  const topRef = useRef<HTMLDivElement>(null);

  // Merge built-in starter blueprints (with any user-appended extra sections) and custom roadmaps
  const allTracks = useMemo<UnifiedTrack[]>(() => {
    const builtInIds = new Set(ROADMAP_BLUEPRINTS.map((bp) => bp.id));
    const customById = new Map<string, CustomRoadmap>();
    for (const cr of customRoadmaps) {
      customById.set(cr.id, cr);
    }

    const builtIns: UnifiedTrack[] = ROADMAP_BLUEPRINTS.map((bp) => {
      const extra = customById.get(bp.id);
      const customSections = extra?.sections ?? [];
      const extraSectionKeys = new Set(customSections.map((s) => s.key));
      const appendedSections: BlueprintSection[] = customSections.map((s) => ({
        key: s.key,
        title: s.title,
        subtitle: s.subtitle || undefined,
      }));
      return {
        ...bp,
        sections: [...bp.sections, ...appendedSections],
        isBuiltIn: true,
        customSections,
        extraSectionKeys,
      };
    });

    const userCreated: UnifiedTrack[] = customRoadmaps
      .filter((cr) => !builtInIds.has(cr.id))
      .map((cr) => {
        const extraSectionKeys = new Set(cr.sections.map((s) => s.key));
        return {
          id: cr.id,
          title: cr.title,
          shortTitle: cr.shortTitle || cr.title,
          description: cr.description || 'Custom learning roadmap saved in Telegram db.json.',
          pdfPath: '',
          related: [],
          sections: cr.sections.map((s) => ({
            key: s.key,
            title: s.title,
            subtitle: s.subtitle || undefined,
          })),
          isBuiltIn: false,
          customSections: cr.sections,
          extraSectionKeys,
        };
      });

    return [...builtIns, ...userCreated];
  }, [customRoadmaps]);

  const activeTrack = useMemo(
    () => allTracks.find((t) => t.id === activeId) ?? allTracks[0]!,
    [allTracks, activeId],
  );

  // Header primary CTA triggers "New Roadmap"
  if (createTrigger !== lastTriggerRef.current) {
    lastTriggerRef.current = createTrigger;
    queueMicrotask(() => {
      setRmTitle('');
      setRmShortTitle('');
      setRmDescription('');
      setRmStarterSections('');
      setRoadmapModalMode('create');
    });
  }

  const savedMap = useMemo(() => {
    const map = new Map<string, RoadmapItem>();
    for (const item of items) {
      if (item.roadmapId === activeTrack.id && !item.isCustom) {
        map.set(item.nodeKey, item);
      }
    }
    return map;
  }, [items, activeTrack.id]);

  const customBySection = useMemo(() => {
    const map = new Map<string, ResolvedNode[]>();
    for (const item of items) {
      if (item.roadmapId !== activeTrack.id || !item.isCustom || item.hidden) continue;
      const node: ResolvedNode = {
        key: item.nodeKey,
        sectionKey: item.sectionKey,
        title: item.title,
        side: item.side,
        status: item.status,
        priority: item.priority,
        resourceUrl: item.resourceUrl,
        notes: item.notes,
        isCustom: true,
        hidden: false,
        itemId: item.id,
      };
      const arr = map.get(item.sectionKey) ?? [];
      arr.push(node);
      map.set(item.sectionKey, arr);
    }
    return map;
  }, [items, activeTrack.id]);

  const trackStats = useMemo(
    () =>
      allTracks.map((track) => ({
        track,
        stats: getTrackStats(track, items),
      })),
    [allTracks, items],
  );

  const activeStats = useMemo(
    () =>
      trackStats.find((t) => t.track.id === activeTrack.id)?.stats ?? {
        total: 0,
        done: 0,
        inProgress: 0,
        pct: 0,
      },
    [trackStats, activeTrack.id],
  );

  const query = search.trim().toLowerCase();

  const matchesFilters = (node: ResolvedNode): boolean => {
    if (statusFilter !== 'all' && node.status !== statusFilter) return false;
    if (query) {
      const hay = `${node.title} ${node.subGroup ?? ''} ${node.notes}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  };

  const resolveSection = (sec: BlueprintSection) => {
    const customNodes = customBySection.get(sec.key) ?? [];
    const customLeft = customNodes.filter((n) => n.side === 'left');
    const customRight = customNodes.filter((n) => n.side !== 'left');

    const leftAll = [
      ...(sec.left ?? []).map((node) => resolveBlueprintNode(node, sec.key, 'left', savedMap)),
      ...customLeft,
    ].filter((n) => !n.hidden);

    const rightAll = [
      ...(sec.right ?? []).map((node) => resolveBlueprintNode(node, sec.key, 'right', savedMap)),
      ...customRight,
    ].filter((n) => !n.hidden);

    const columnsAll = (sec.columns ?? []).map((col) => ({
      title: col.title,
      nodes: col.nodes
        .map((node) => resolveBlueprintNode(node, sec.key, 'center', savedMap))
        .filter((n) => !n.hidden),
    }));

    const allNodes = [
      ...leftAll,
      ...rightAll,
      ...columnsAll.flatMap((c) => c.nodes),
    ];

    const doneCount = allNodes.filter((n) => n.status === 'done').length;
    const totalCount = allNodes.length;

    const leftVisible = leftAll.filter(matchesFilters);
    const rightVisible = rightAll.filter(matchesFilters);
    const columnsVisible = columnsAll
      .map((col) => ({ ...col, nodes: col.nodes.filter(matchesFilters) }))
      .filter((col) => col.nodes.length > 0);

    const anyVisible =
      leftVisible.length > 0 ||
      rightVisible.length > 0 ||
      columnsVisible.length > 0;

    return {
      allNodes,
      doneCount,
      totalCount,
      leftVisible,
      rightVisible,
      columnsVisible,
      anyVisible,
      customNodes,
    };
  };

  const openCreateRoadmap = () => {
    setRmTitle('');
    setRmShortTitle('');
    setRmDescription('');
    setRmStarterSections('');
    setRoadmapModalMode('create');
  };

  const openEditRoadmap = () => {
    if (activeTrack.isBuiltIn) return;
    setRmTitle(activeTrack.title);
    setRmShortTitle(activeTrack.shortTitle);
    setRmDescription(activeTrack.description);
    setRmStarterSections('');
    setRoadmapModalMode('edit');
  };

  const openAddSection = () => {
    setSecTitle('');
    setSecSubtitle('');
    setAddSectionOpen(true);
  };

  const openEditor = (node: ResolvedNode) => {
    setEditingNode(node);
    setDraftTitle(node.title);
    setDraftStatus(node.status);
    setDraftPriority(node.priority);
    setDraftUrl(node.resourceUrl);
    setDraftNotes(node.notes);
    setNotesMode('edit');
  };

  const openAddInSection = (sectionKey: string, side: 'left' | 'right' = 'right') => {
    if (activeTrack.sections.length === 0) {
      openAddSection();
      return;
    }
    setNewSectionKey(sectionKey || activeTrack.sections[0]!.key);
    setNewSide(side);
    setNewTitle('');
    setNewPriority('Medium');
    setNewUrl('');
    setNewNotes('');
    setAddOpen(true);
  };

  const handleSaveRoadmapModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = rmTitle.trim();
    if (!title) return;
    setSavingRoadmap(true);
    try {
      if (roadmapModalMode === 'create') {
        const starterList = rmStarterSections
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 40)
          .map((line) => ({
            key: makeSectionKey(line),
            title: line.slice(0, 160),
            subtitle: '',
          }));
        const created = await onCreateRoadmap({
          title,
          shortTitle: rmShortTitle.trim() || undefined,
          description: rmDescription.trim(),
          sections: starterList,
        });
        setActiveId(created.id);
        setStatusFilter('all');
        setSearch('');
        setRoadmapModalMode(null);
        topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (roadmapModalMode === 'edit') {
        await onUpdateRoadmap(
          activeTrack.id,
          {
            title,
            shortTitle: rmShortTitle.trim() || title.slice(0, 40),
            description: rmDescription.trim(),
          },
          'Roadmap updated.',
        );
        setRoadmapModalMode(null);
      }
    } catch {
      // Handled upstream
    } finally {
      setSavingRoadmap(false);
    }
  };

  const handleConfirmDeleteRoadmap = async () => {
    if (activeTrack.isBuiltIn) return;
    setDeletingRoadmap(true);
    try {
      await onDeleteRoadmap(activeTrack.id);
      setDeleteRoadmapOpen(false);
      setActiveId('system-design');
    } catch {
      // Handled upstream
    } finally {
      setDeletingRoadmap(false);
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = secTitle.trim();
    if (!title) return;
    setAddingSection(true);
    try {
      const nextSection: CustomRoadmapSection = {
        key: makeSectionKey(title),
        title,
        subtitle: secSubtitle.trim(),
      };
      await onUpdateRoadmap(
        activeTrack.id,
        {
          sections: [...activeTrack.customSections, nextSection],
        },
        `Added section "${title}".`,
      );
      setAddSectionOpen(false);
    } catch {
      // Handled upstream
    } finally {
      setAddingSection(false);
    }
  };

  const handleConfirmDeleteSection = async () => {
    if (!sectionToDelete) return;
    setDeletingSection(true);
    try {
      const remaining = activeTrack.customSections.filter(
        (s) => s.key !== sectionToDelete.key,
      );
      await onUpdateRoadmap(
        activeTrack.id,
        { sections: remaining },
        `Removed section "${sectionToDelete.title}".`,
      );
      setSectionToDelete(null);
    } catch {
      // Handled upstream
    } finally {
      setDeletingSection(false);
    }
  };

  const handleQuickToggle = async (e: React.MouseEvent, node: ResolvedNode) => {
    e.stopPropagation();
    const nextStatus: RoadmapNodeStatus = node.status === 'done' ? 'pending' : 'done';
    try {
      await onUpsertNode({
        roadmapId: activeTrack.id,
        nodeKey: node.key,
        sectionKey: node.sectionKey,
        title: node.title,
        side: node.side,
        status: nextStatus,
        priority: node.priority,
        resourceUrl: node.resourceUrl,
        notes: node.notes,
        isCustom: node.isCustom,
        hidden: node.hidden,
      });
    } catch {
      // Toast + auth modal handled upstream
    }
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNode || !draftTitle.trim()) return;
    setSavingNode(true);
    try {
      await onUpsertNode({
        roadmapId: activeTrack.id,
        nodeKey: editingNode.key,
        sectionKey: editingNode.sectionKey,
        title: draftTitle.trim(),
        side: editingNode.side,
        status: draftStatus,
        priority: draftPriority,
        resourceUrl: draftUrl.trim(),
        notes: draftNotes,
        isCustom: editingNode.isCustom,
        hidden: false,
      });
      setEditingNode(null);
    } catch {
      // Handled upstream
    } finally {
      setSavingNode(false);
    }
  };

  const handleHideOrDeleteNode = async () => {
    if (!editingNode) return;
    setSavingNode(true);
    try {
      if (editingNode.isCustom && editingNode.itemId) {
        await onDeleteItem(editingNode.itemId);
      } else {
        await onUpsertNode({
          roadmapId: activeTrack.id,
          nodeKey: editingNode.key,
          sectionKey: editingNode.sectionKey,
          title: editingNode.title,
          side: editingNode.side,
          status: editingNode.status,
          priority: editingNode.priority,
          resourceUrl: editingNode.resourceUrl,
          notes: editingNode.notes,
          isCustom: false,
          hidden: true,
        });
      }
      setEditingNode(null);
    } catch {
      // Handled upstream
    } finally {
      setSavingNode(false);
    }
  };

  const handleCreateCustomNode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setAddingNode(true);
    try {
      const nodeKey = `custom:${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await onUpsertNode({
        roadmapId: activeTrack.id,
        nodeKey,
        sectionKey: newSectionKey || activeTrack.sections[0]?.key || 'custom',
        title: trimmed,
        side: newSide,
        status: 'pending',
        priority: newPriority,
        resourceUrl: newUrl.trim(),
        notes: newNotes,
        isCustom: true,
        hidden: false,
      });
      setAddOpen(false);
    } catch {
      // Handled upstream
    } finally {
      setAddingNode(false);
    }
  };

  const handleMarkSectionDone = async (sec: BlueprintSection, allNodes: ResolvedNode[]) => {
    if (allNodes.length === 0) return;
    const allDone = allNodes.every((n) => n.status === 'done');
    const nextStatus: RoadmapNodeStatus = allDone ? 'pending' : 'done';
    try {
      await onBulkStatus(
        activeTrack.id,
        nextStatus,
        allNodes.map((n) => ({
          nodeKey: n.key,
          sectionKey: n.sectionKey,
          title: n.title,
          side: n.side,
        })),
        allDone
          ? `Reset "${sec.title}" to pending.`
          : `Marked "${sec.title}" complete.`,
      );
    } catch {
      // Handled upstream
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetTrack(activeTrack.id, false);
      setResetOpen(false);
    } catch {
      // Handled upstream
    } finally {
      setResetting(false);
    }
  };

  const switchTrack = (nextId: RoadmapId) => {
    setActiveId(nextId);
    setStatusFilter('all');
    setSearch('');
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderNodeCard = (node: ResolvedNode, compact = false) => {
    const isDone = node.status === 'done';
    const isInProg = node.status === 'in_progress';
    const isSkip = node.status === 'skip';
    const safeLink = toSafeHref(node.resourceUrl);

    const cardTone = isDone
      ? 'bg-emerald-50/90 border-emerald-600/80 text-emerald-950 dark:bg-emerald-950/45 dark:border-emerald-500/70 dark:text-emerald-100'
      : isInProg
        ? 'bg-indigo-50/90 border-indigo-600/80 text-indigo-950 dark:bg-indigo-950/50 dark:border-indigo-400/80 dark:text-indigo-100'
        : isSkip
          ? 'bg-slate-50 border-dashed border-slate-400/70 text-slate-500 dark:bg-slate-900/40 dark:border-slate-700 dark:text-slate-400 opacity-70'
          : 'bg-[#fef3c7]/80 border-slate-900/75 text-slate-900 hover:bg-[#fde68a]/90 dark:bg-[#19212e] dark:border-slate-600 dark:text-slate-100 dark:hover:bg-[#222d3e]';

    return (
      <div
        key={node.key}
        onClick={() => openEditor(node)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openEditor(node);
          }
        }}
        className={`group flex items-center gap-2.5 rounded-lg border px-3 ${
          compact ? 'py-2' : 'py-2.5'
        } text-left transition-colors cursor-pointer select-none shadow-[1px_1px_0_rgba(15,23,42,0.12)] dark:shadow-none ${cardTone}`}
      >
        <button
          type="button"
          onClick={(e) => void handleQuickToggle(e, node)}
          aria-label={isDone ? `Mark "${node.title}" incomplete` : `Mark "${node.title}" done`}
          title={isDone ? 'Click to mark pending' : 'Click to mark done'}
          className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            isDone
              ? 'bg-emerald-600 border-emerald-700 text-white dark:bg-emerald-500 dark:border-emerald-400'
              : isInProg
                ? 'bg-indigo-600 border-indigo-700 text-white dark:bg-indigo-500 dark:border-indigo-400'
                : isSkip
                  ? 'bg-slate-300 border-slate-400 text-slate-700 dark:bg-slate-700 dark:border-slate-500 dark:text-slate-200'
                  : 'bg-white/90 border-slate-700/70 hover:border-emerald-600 dark:bg-[#0f141c] dark:border-slate-500 dark:hover:border-emerald-400'
          }`}
        >
          {isDone && <Check className="w-3 h-3 stroke-[3]" />}
          {isInProg && <Clock className="w-2.5 h-2.5 stroke-[2.5]" />}
          {isSkip && <MinusCircle className="w-3 h-3" />}
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={`text-[13px] font-medium leading-snug break-words ${
              isDone || isSkip ? 'line-through decoration-slate-500/70' : ''
            }`}
          >
            {node.title}
          </p>
          {(node.notes.trim() || safeLink || node.isCustom) && (
            <div className="mt-0.5 flex items-center gap-2 text-[11px] opacity-75">
              {node.notes.trim() && <span>Notes</span>}
              {safeLink && (
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:opacity-100"
                >
                  Link
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
              {node.isCustom && <span>Custom</span>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {node.rec === 'recommended' && (
            <span
              title="Recommended"
              className="w-4 h-4 rounded-full bg-violet-600 text-white flex items-center justify-center"
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
          {node.rec === 'alternative' && (
            <span
              title="Alternative option"
              className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center"
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
          <Pencil className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity" />
        </div>
      </div>
    );
  };

  const renderNodeList = (nodes: ResolvedNode[], compact = false) => {
    const groups = groupBySubGroup(nodes);
    return (
      <div className="space-y-3">
        {groups.map((grp, idx) => (
          <div
            key={`${grp.label ?? 'default'}-${idx}`}
            className={
              grp.label
                ? 'rounded-xl border border-slate-300/80 dark:border-slate-700/80 bg-white/75 dark:bg-[#111827]/55 p-2.5 space-y-1.5'
                : 'space-y-1.5'
            }
          >
            {grp.label && (
              <p className="px-1 text-[11px] font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {grp.label}
              </p>
            )}
            <div className="space-y-1.5">
              {grp.nodes.map((node) => renderNodeCard(node, compact))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const relatedTracks = useMemo(
    () =>
      activeTrack.related
        .map((relId) => allTracks.find((t) => t.id === relId))
        .filter((t): t is UnifiedTrack => Boolean(t)),
    [activeTrack.related, allTracks],
  );

  return (
    <div ref={topRef} className="space-y-5">
      {/* Track Switcher Cards + New Roadmap Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {trackStats.map(({ track, stats }) => {
          const active = track.id === activeTrack.id;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => switchTrack(track.id)}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">
                  {track.shortTitle}
                </p>
                <span className="text-xs font-mono font-semibold tabular-nums text-indigo-600 dark:text-indigo-400 shrink-0">
                  {stats.pct}%
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {stats.done} / {stats.total} done
                {stats.inProgress > 0 ? ` · ${stats.inProgress} active` : ''}
                {!track.isBuiltIn ? ' · Custom' : ''}
              </p>
              <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={openCreateRoadmap}
          disabled={!connected}
          className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-[#121821]/60 hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:border-indigo-500/70 dark:hover:bg-indigo-500/5 p-4 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex flex-col justify-center gap-1"
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            <Plus className="w-4 h-4" />
            New Roadmap
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Create a custom learning track saved in Telegram db.json
          </span>
        </button>
      </div>

      {/* Controls & Progress Strip */}
      <div className={`${surfaceClass} p-4 space-y-3.5`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {activeTrack.title}
              {!activeTrack.title.toLowerCase().includes('roadmap') ? ' Roadmap' : ''}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {activeTrack.description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeTrack.pdfPath && (
              <button
                type="button"
                onClick={() => setPdfOpen(true)}
                className={btnSecondaryClass}
              >
                <FileText className="w-4 h-4" />
                Source PDF
              </button>
            )}
            {!activeTrack.isBuiltIn && (
              <>
                <button
                  type="button"
                  onClick={openEditRoadmap}
                  disabled={!connected}
                  className={btnSecondaryClass}
                >
                  <Pencil className="w-4 h-4" />
                  Edit Track
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteRoadmapOpen(true)}
                  disabled={!connected}
                  className={`${btnSecondaryClass} text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30`}
                  aria-label="Delete roadmap"
                  title="Delete custom roadmap"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={openAddSection}
              disabled={!connected}
              className={btnSecondaryClass}
            >
              <Layers className="w-4 h-4" />
              Add Section
            </button>
            <button
              type="button"
              onClick={() => openAddInSection(activeTrack.sections[0]?.key ?? '', 'right')}
              disabled={!connected}
              className={btnPrimaryClass}
            >
              <Plus className="w-4 h-4" />
              Add Topic
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              disabled={!connected || activeStats.done + activeStats.inProgress === 0}
              className={`${btnSecondaryClass} px-3`}
              title="Reset track progress"
              aria-label="Reset track progress"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Multi-segment progress bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {activeStats.total > 0 && (
              <>
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(activeStats.done / activeStats.total) * 100}%` }}
                />
                <div
                  className="h-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${(activeStats.inProgress / activeStats.total) * 100}%` }}
                />
              </>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {activeStats.done} Done
            </span>
            <span className="text-indigo-600 dark:text-indigo-400">
              {activeStats.inProgress} In Progress
            </span>
            <span>{activeStats.total} Total</span>
          </div>
        </div>

        {/* Search, Status Filters & View Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search topics or notes..."
                className={`${inputClass} pl-9 py-1.5`}
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c] overflow-x-auto max-w-full">
              {(['all', 'pending', 'in_progress', 'done', 'skip'] as const).map((st) => {
                const active = statusFilter === st;
                const label = st === 'all' ? 'All' : STATUS_META[st].label;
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
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c] shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('diagram')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'diagram'
                  ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              Diagram
            </button>
            <button
              type="button"
              onClick={() => setViewMode('checklist')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'checklist'
                  ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              Checklist
            </button>
          </div>
        </div>

        {/* Quiet legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Click any checkbox to mark Done</span>
          <span aria-hidden="true">·</span>
          <span>Click any topic box to edit title, notes, link &amp; status</span>
          <span aria-hidden="true">·</span>
          <span>Use Add Section for new milestones and + Add inside any milestone for topics</span>
          {activeTrack.id === 'backend' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded-full bg-violet-600 text-white inline-flex items-center justify-center">
                  <Check className="w-2 h-2 stroke-[3]" />
                </span>
                Recommended
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center">
                  <Check className="w-2 h-2 stroke-[3]" />
                </span>
                Alternative
              </span>
            </>
          )}
        </div>
      </div>

      {!connected && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          Telegram storage is not connected yet — you can browse starter roadmaps, and connect Telegram Setup to create roadmaps, sections, and checkmarks.
        </div>
      )}

      {/* Empty Custom Roadmap State */}
      {activeTrack.sections.length === 0 ? (
        <div className={`${surfaceClass} p-12 text-center space-y-3`}>
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No sections in {activeTrack.title} yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add your first milestone section (for example: Fundamentals, Core Concepts, Projects, or Interview Prep), then add topics to either side of the spine.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={openAddSection}
              disabled={!connected}
              className={btnPrimaryClass}
            >
              <Layers className="w-4 h-4" />
              Add First Section
            </button>
          </div>
        </div>
      ) : viewMode === 'diagram' ? (
        /* Diagram View — Interactive roadmap.sh-style visual spine */
        <div
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#fbfcfe] dark:bg-[#0d121a] px-4 sm:px-6 lg:px-8 py-8 overflow-x-hidden"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(148,163,184,0.22) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          {/* Roadmap Title Header */}
          <div className="max-w-lg mx-auto text-center mb-10">
            <h3 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {activeTrack.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {activeTrack.isBuiltIn ? 'Starter learning map' : 'Custom learning map'} ·{' '}
              {activeStats.done} of {activeStats.total} topics completed
            </p>
          </div>

          <div className="relative max-w-5xl mx-auto">
            {/* Continuous center vertical spine line on desktop */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute left-1/2 -translate-x-1/2 top-0 bottom-8 w-[3px] bg-blue-600/80 dark:bg-blue-500/70 rounded-full"
            />

            <div className="space-y-10 relative">
              {activeTrack.sections.map((sec) => {
                const resolved = resolveSection(sec);
                const isCustomSec = activeTrack.extraSectionKeys.has(sec.key);
                if (!resolved.anyVisible && (statusFilter !== 'all' || query)) {
                  return null;
                }
                const sectionDone =
                  resolved.totalCount > 0 && resolved.doneCount === resolved.totalCount;

                // Wide multi-column pattern sections
                if (sec.columns && sec.columns.length > 0) {
                  return (
                    <div key={sec.key} className="relative">
                      <div className="flex justify-center mb-4 relative z-10">
                        <div className="rounded-xl border-2 border-slate-900 dark:border-amber-400/80 bg-[#fde047] dark:bg-[#3a3014] text-slate-950 dark:text-amber-50 px-5 py-2.5 shadow-[3px_3px_0_#18181b] dark:shadow-[3px_3px_0_rgba(251,191,36,0.28)] flex flex-col items-center gap-1 min-w-[240px]">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold tracking-tight">
                              {sec.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums opacity-75">
                              {resolved.doneCount}/{resolved.totalCount}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void handleMarkSectionDone(sec, resolved.allNodes)}
                              disabled={!connected}
                              className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCheck className="w-3 h-3" />
                              {sectionDone ? 'Reset' : 'Mark all done'}
                            </button>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => openAddInSection(sec.key, 'right')}
                              disabled={!connected}
                              className="inline-flex items-center gap-0.5 font-medium underline-offset-2 hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Add
                            </button>
                          </div>
                        </div>
                      </div>

                      {sec.subtitle && (
                        <p className="text-center text-xs text-slate-500 dark:text-slate-400 mb-4 max-w-xl mx-auto">
                          {sec.subtitle}
                        </p>
                      )}

                      <div className="relative z-10 rounded-2xl border-2 border-slate-900/80 dark:border-slate-700 bg-white/95 dark:bg-[#121821]/95 p-4 grid grid-cols-1 md:grid-cols-3 gap-4 shadow-sm">
                        {resolved.columnsVisible.map((col) => (
                          <div key={col.title} className="space-y-2">
                            <div className="rounded-lg bg-[#fde047] dark:bg-[#3a3014] border border-slate-900/80 dark:border-amber-400/60 px-3 py-1.5 text-xs font-bold text-slate-950 dark:text-amber-50 text-center">
                              {col.title}
                            </div>
                            {renderNodeList(col.nodes, true)}
                          </div>
                        ))}
                      </div>

                      {(resolved.leftVisible.length > 0 || resolved.rightVisible.length > 0) && (
                        <div className="mt-3 relative z-10 max-w-2xl mx-auto space-y-1.5">
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Custom topics in {sec.title}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {[...resolved.leftVisible, ...resolved.rightVisible].map((n) =>
                              renderNodeCard(n, true),
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                // Classic 3-column spine section: Left branch · Spine Node · Right branch
                const hasLeft = resolved.leftVisible.length > 0;
                const hasRight = resolved.rightVisible.length > 0;

                return (
                  <div
                    key={sec.key}
                    className="grid grid-cols-1 lg:grid-cols-[1fr_240px_1fr] gap-4 lg:gap-0 items-center relative"
                  >
                    {/* Left Branch */}
                    <div className={`order-2 lg:order-1 ${hasLeft ? 'lg:pr-8 relative' : 'hidden lg:block'}`}>
                      {hasLeft && (
                        <>
                          <div
                            aria-hidden="true"
                            className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 w-8 border-t-2 border-dotted border-blue-500/80"
                          />
                          {renderNodeList(resolved.leftVisible)}
                        </>
                      )}
                    </div>

                    {/* Center Main Spine Topic Node */}
                    <div className="order-1 lg:order-2 flex justify-center relative z-10">
                      <div className="w-full max-w-[240px] rounded-xl border-2 border-slate-900 dark:border-amber-400/80 bg-[#fde047] dark:bg-[#3a3014] text-slate-950 dark:text-amber-50 px-4 py-3 shadow-[3px_3px_0_#18181b] dark:shadow-[3px_3px_0_rgba(251,191,36,0.28)] text-center">
                        <p className="text-sm font-bold leading-snug">{sec.title}</p>
                        {sec.subtitle && (
                          <p className="mt-0.5 text-[11px] opacity-75 leading-snug">
                            {sec.subtitle}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px]">
                          <span className="font-mono font-medium tabular-nums opacity-80">
                            {resolved.doneCount}/{resolved.totalCount}
                          </span>
                          {resolved.totalCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => void handleMarkSectionDone(sec, resolved.allNodes)}
                                disabled={!connected}
                                className="font-medium underline-offset-2 hover:underline disabled:opacity-50 cursor-pointer"
                              >
                                {sectionDone ? 'Undo' : 'Done all'}
                              </button>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => openAddInSection(sec.key, hasLeft && !hasRight ? 'left' : 'right')}
                            disabled={!connected}
                            className="inline-flex items-center font-medium underline-offset-2 hover:underline disabled:opacity-50 cursor-pointer"
                            title={`Add topic to ${sec.title}`}
                          >
                            <Plus className="w-3 h-3" />
                            Add
                          </button>
                          {isCustomSec && (
                            <button
                              type="button"
                              onClick={() => setSectionToDelete(sec)}
                              disabled={!connected}
                              className="inline-flex items-center opacity-70 hover:opacity-100 hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 cursor-pointer"
                              title={`Remove section "${sec.title}"`}
                              aria-label={`Remove section "${sec.title}"`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Branch */}
                    <div className={`order-3 ${hasRight ? 'lg:pl-8 relative' : 'hidden lg:block'}`}>
                      {hasRight && (
                        <>
                          <div
                            aria-hidden="true"
                            className="hidden lg:block absolute left-0 top-1/2 -translate-y-1/2 w-8 border-t-2 border-dotted border-blue-500/80"
                          />
                          {renderNodeList(resolved.rightVisible)}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Append Section button right at bottom of spine */}
              <div className="flex justify-center pt-2 relative z-10">
                <button
                  type="button"
                  onClick={openAddSection}
                  disabled={!connected}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-400 dark:border-slate-600 bg-white/90 dark:bg-[#121821] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:border-indigo-400 dark:hover:text-indigo-300 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Section to Spine
                </button>
              </div>
            </div>

            {/* Related Tracks Footer Box */}
            {relatedTracks.length > 0 && (
              <div className="mt-10 relative z-10 max-w-md mx-auto rounded-xl border-2 border-slate-900 dark:border-slate-700 bg-white dark:bg-[#121821] px-5 py-4 text-center shadow-[3px_3px_0_rgba(15,23,42,0.16)] dark:shadow-none">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Continue learning with related roadmaps
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {relatedTracks.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => switchTrack(rel.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer"
                    >
                      {rel.shortTitle}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Checklist View — Fast collapsible sections */
        <div className="space-y-3">
          {activeTrack.sections.map((sec) => {
            const resolved = resolveSection(sec);
            const isCustomSec = activeTrack.extraSectionKeys.has(sec.key);
            if (!resolved.anyVisible && (statusFilter !== 'all' || query)) return null;
            const visibleNodes = [
              ...resolved.leftVisible,
              ...resolved.rightVisible,
              ...resolved.columnsVisible.flatMap((c) => c.nodes),
            ];
            const collapsed = Boolean(collapsedSections[sec.key]);
            const pct =
              resolved.totalCount > 0
                ? Math.round((resolved.doneCount / resolved.totalCount) * 100)
                : 0;

            return (
              <div key={sec.key} className={`${surfaceClass} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50/70 dark:bg-[#0f141c]/60 border-b border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSections((prev) => ({ ...prev, [sec.key]: !collapsed }))
                    }
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    {collapsed ? (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {sec.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {resolved.doneCount}/{resolved.totalCount} ({pct}%)
                    </span>
                  </button>
                  <div className="flex items-center gap-3 shrink-0">
                    {resolved.totalCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkSectionDone(sec, resolved.allNodes)}
                        disabled={!connected}
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {resolved.doneCount === resolved.totalCount
                          ? 'Reset section'
                          : 'Done all'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openAddInSection(sec.key, 'right')}
                      disabled={!connected}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add topic
                    </button>
                    {isCustomSec && (
                      <button
                        type="button"
                        onClick={() => setSectionToDelete(sec)}
                        disabled={!connected}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 cursor-pointer"
                        aria-label={`Remove section "${sec.title}"`}
                        title={`Remove section "${sec.title}"`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {!collapsed && (
                  <div className="p-4">
                    {visibleNodes.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No topics in this section yet. Click &ldquo;Add topic&rdquo; to populate it.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {visibleNodes.map((node) => renderNodeCard(node, true))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Slide-Over Edit & Markdown Notes Drawer */}
      <Drawer
        open={Boolean(editingNode)}
        onClose={() => !savingNode && setEditingNode(null)}
        title={editingNode?.title ?? 'Edit Topic'}
        subtitle={
          editingNode
            ? `${activeTrack.shortTitle} · ${
                activeTrack.sections.find((s) => s.key === editingNode.sectionKey)?.title ??
                'Section'
              }`
            : undefined
        }
      >
        {editingNode && (
          <form onSubmit={handleSaveEditor} className="space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Progress Status
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['pending', 'in_progress', 'done', 'skip'] as const).map((st) => {
                  const active = draftStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDraftStatus(st)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? STATUS_META[st].buttonClass
                          : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="Topic Title" required>
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className={inputClass}
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Priority">
                <select
                  value={draftPriority}
                  onChange={(e) => setDraftPriority(e.target.value as Priority)}
                  className={`${selectClass} w-full`}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Resource Link" hint="http/https only">
                <div className="flex items-center gap-1.5">
                  <input
                    value={draftUrl}
                    onChange={(e) => setDraftUrl(e.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                  {toSafeHref(draftUrl) && (
                    <a
                      href={toSafeHref(draftUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btnSecondaryClass} px-2.5`}
                      aria-label="Open resource link"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </Field>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Study Notes (Markdown)
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-[#0f141c]">
                  <button
                    type="button"
                    onClick={() => setNotesMode('edit')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      notesMode === 'edit'
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100'
                        : 'text-slate-500'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotesMode('preview')}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                      notesMode === 'preview'
                        ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100'
                        : 'text-slate-500'
                    }`}
                  >
                    Preview
                  </button>
                </div>
              </div>
              {notesMode === 'edit' ? (
                <textarea
                  rows={10}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Key takeaways, trade-offs, interview points, code snippets..."
                  className={`${inputClass} font-mono text-xs leading-relaxed`}
                />
              ) : (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0f141c] p-4 min-h-[160px]">
                  <MarkdownViewer content={draftNotes} />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void handleHideOrDeleteNode()}
                disabled={savingNode || !connected}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {editingNode.isCustom ? 'Delete topic' : 'Hide from roadmap'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingNode(null)}
                  className={btnSecondaryClass}
                  disabled={savingNode}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={btnPrimaryClass}
                  disabled={savingNode || !connected || !draftTitle.trim()}
                >
                  {savingNode ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Drawer>

      {/* Create / Edit Roadmap Modal */}
      <Modal
        open={roadmapModalMode !== null}
        onClose={() => !savingRoadmap && setRoadmapModalMode(null)}
        title={roadmapModalMode === 'edit' ? 'Edit Roadmap' : 'Create New Roadmap'}
        description={
          roadmapModalMode === 'edit'
            ? 'Update the title and description for this custom roadmap.'
            : 'Build a brand-new learning roadmap saved directly in your Telegram db.json.'
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveRoadmapModal} className="space-y-4">
          <Field label="Roadmap Title" required>
            <input
              value={rmTitle}
              onChange={(e) => setRmTitle(e.target.value)}
              placeholder="e.g., Frontend Engineering, DevOps & Kubernetes, DSA Mastery"
              className={inputClass}
              autoFocus
              required
            />
          </Field>
          <Field label="Short Label" hint="Shown on switcher cards (optional)">
            <input
              value={rmShortTitle}
              onChange={(e) => setRmShortTitle(e.target.value)}
              placeholder="e.g., Frontend, DevOps"
              className={inputClass}
            />
          </Field>
          <Field label="Description">
            <textarea
              rows={2}
              value={rmDescription}
              onChange={(e) => setRmDescription(e.target.value)}
              placeholder="Brief overview of what this learning track covers..."
              className={inputClass}
            />
          </Field>
          {roadmapModalMode === 'create' && (
            <Field
              label="Starter Sections"
              hint="Optional — one yellow spine milestone per line"
            >
              <textarea
                rows={4}
                value={rmStarterSections}
                onChange={(e) => setRmStarterSections(e.target.value)}
                placeholder={'Fundamentals\nCore Architecture\nTesting & CI/CD\nProduction Monitoring'}
                className={`${inputClass} font-mono text-xs`}
              />
            </Field>
          )}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setRoadmapModalMode(null)}
              className={btnSecondaryClass}
              disabled={savingRoadmap}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={btnPrimaryClass}
              disabled={savingRoadmap || !rmTitle.trim() || !connected}
            >
              {roadmapModalMode === 'create' && <Plus className="w-4 h-4" />}
              {savingRoadmap
                ? 'Saving...'
                : roadmapModalMode === 'edit'
                  ? 'Save Roadmap'
                  : 'Create Roadmap'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Section Modal */}
      <Modal
        open={addSectionOpen}
        onClose={() => !addingSection && setAddSectionOpen(false)}
        title="Add Section"
        description={`Append a new milestone section to ${activeTrack.title}.`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddSection} className="space-y-4">
          <Field label="Section Title" required>
            <input
              value={secTitle}
              onChange={(e) => setSecTitle(e.target.value)}
              placeholder="e.g., Distributed Consensus, Observability, Auth Flows"
              className={inputClass}
              autoFocus
              required
            />
          </Field>
          <Field label="Subtitle" hint="Optional short context">
            <input
              value={secSubtitle}
              onChange={(e) => setSecSubtitle(e.target.value)}
              placeholder="e.g., Core patterns and trade-offs"
              className={inputClass}
            />
          </Field>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAddSectionOpen(false)}
              className={btnSecondaryClass}
              disabled={addingSection}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={btnPrimaryClass}
              disabled={addingSection || !secTitle.trim() || !connected}
            >
              <Plus className="w-4 h-4" />
              {addingSection ? 'Adding...' : 'Add Section'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Custom Topic Modal */}
      <Modal
        open={addOpen}
        onClose={() => !addingNode && setAddOpen(false)}
        title="Add Roadmap Topic"
        description={`Add a topic inside ${activeTrack.title}.`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateCustomNode} className="space-y-4">
          <Field label="Topic Title" required>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Consistent Hashing, MCP Protocol, Hexagonal Architecture"
              className={inputClass}
              autoFocus
              required
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Section">
              <select
                value={newSectionKey}
                onChange={(e) => setNewSectionKey(e.target.value)}
                className={`${selectClass} w-full`}
              >
                {activeTrack.sections.map((sec) => (
                  <option key={sec.key} value={sec.key}>
                    {sec.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Branch Side">
              <select
                value={newSide}
                onChange={(e) => setNewSide(e.target.value as 'left' | 'right')}
                className={`${selectClass} w-full`}
              >
                <option value="right">Right branch</option>
                <option value="left">Left branch</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Priority">
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as Priority)}
                className={`${selectClass} w-full`}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Resource URL">
              <input
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Notes (Markdown)">
            <textarea
              rows={3}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional study notes or checklist..."
              className={inputClass}
            />
          </Field>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className={btnSecondaryClass}
              disabled={addingNode}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={btnPrimaryClass}
              disabled={addingNode || !newTitle.trim() || !connected}
            >
              <Plus className="w-4 h-4" />
              {addingNode ? 'Adding...' : 'Add Topic'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Original PDF Reference Modal (built-in tracks only) */}
      {activeTrack.pdfPath && (
        <Modal
          open={pdfOpen}
          onClose={() => setPdfOpen(false)}
          title={`${activeTrack.title} — Reference PDF`}
          description="Original roadmap diagram attached to this workspace."
          maxWidth="max-w-5xl"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-end gap-2">
              <a
                href={activeTrack.pdfPath}
                target="_blank"
                rel="noopener noreferrer"
                className={btnSecondaryClass}
              >
                <ExternalLink className="w-4 h-4" />
                Open Full PDF
              </a>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-950 h-[70vh]">
              <iframe
                src={activeTrack.pdfPath}
                title={`${activeTrack.title} PDF`}
                className="w-full h-full"
              />
            </div>
          </div>
        </Modal>
      )}

      {/* Reset Track Progress Confirmation */}
      <ConfirmDialog
        open={resetOpen}
        onClose={() => !resetting && setResetOpen(false)}
        onConfirm={() => void handleConfirmReset()}
        title={`Reset ${activeTrack.title} progress?`}
        message="This clears all completed statuses, notes, and hidden-node changes for this roadmap track (your custom added topics will be kept)."
        confirmLabel={resetting ? 'Resetting...' : 'Reset Track'}
        busy={resetting}
      />

      {/* Delete Custom Roadmap Confirmation */}
      <ConfirmDialog
        open={deleteRoadmapOpen}
        onClose={() => !deletingRoadmap && setDeleteRoadmapOpen(false)}
        onConfirm={() => void handleConfirmDeleteRoadmap()}
        title={`Delete "${activeTrack.title}"?`}
        message="This permanently removes this custom roadmap, its sections, and all topic progress inside it from Telegram db.json."
        confirmLabel={deletingRoadmap ? 'Deleting...' : 'Delete Roadmap'}
        busy={deletingRoadmap}
      />

      {/* Remove Custom Section Confirmation */}
      <ConfirmDialog
        open={Boolean(sectionToDelete)}
        onClose={() => !deletingSection && setSectionToDelete(null)}
        onConfirm={() => void handleConfirmDeleteSection()}
        title={`Remove section "${sectionToDelete?.title ?? ''}"?`}
        message="This removes the section header from this roadmap. Topics created inside it will be hidden from the spine."
        confirmLabel={deletingSection ? 'Removing...' : 'Remove Section'}
        busy={deletingSection}
      />
    </div>
  );
}
