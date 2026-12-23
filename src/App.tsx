import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  CheckSquare,
  Code2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquareText,
  Moon,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import {
  ApiError,
  bulkDeletePrepSheet,
  bulkImportPrepSheet,
  bulkUpdatePrepSheet,
  bulkUpdateRoadmapStatus,
  bulkUpdateTasks,
  commitSmartAdd,
  createCustomRoadmap,
  createPrepSheetRow,
  createRecord,
  createSavedSite,
  deleteCustomRoadmap,
  deletePrepSheetRow,
  deleteRecord,
  deleteResumePrepItem,
  deleteRoadmapItem,
  deleteSavedSite,
  downloadDatabaseBackup,
  fetchAuthStatus,
  fetchBootstrap,
  fetchTelegramStatus,
  hasStoredRefreshToken,
  importRows,
  logoutAllSessions,
  logoutSession,
  refreshAccessToken,
  reorderResumePrepItems,
  resetResumePrep,
  resetRoadmapTrack,
  restoreHiddenResumePrep,
  saveCustomRoadmap,
  seedStarterData,
  setUnauthorizedHandler,
  updatePrepSheetRow,
  updateRecord,
  updateSavedSite,
  upsertResumePrepItem,
  upsertRoadmapNode,
  type SmartAddTarget,
} from './lib/api.ts';
import {
  createEmptyDatabase,
  type CustomRoadmap,
  type CustomRoadmapSection,
  type DatabaseData,
  type EntityKey,
  type PrepSheetEntry,
  type PrepSheetEntryInput,
  type ResumePrepItem,
  type ResumePrepItemInput,
  type RoadmapId,
  type RoadmapItem,
  type RoadmapItemInput,
  type RoadmapNodeStatus,
  type SavedSite,
  type SavedSiteInput,
  type Task,
  type TaskInput,
  type TelegramStatus,
} from './lib/schemas.ts';
import { formatDateTime } from './lib/dates.ts';
import { DashboardView, type NavSection } from './components/views/DashboardView.tsx';
import { TasksView } from './components/views/TasksView.tsx';
import { DsaView } from './components/views/DsaView.tsx';
import { InterviewView } from './components/views/InterviewView.tsx';
import { ResumePrepView } from './components/views/ResumePrepView.tsx';
import { RoadmapView } from './components/views/RoadmapView.tsx';
import { JobsView } from './components/views/JobsView.tsx';
import { HackathonsView } from './components/views/HackathonsView.tsx';
import { SitesView } from './components/views/SitesView.tsx';
import { PrepSheetView } from './components/views/PrepSheetView.tsx';
import { ImportView } from './components/views/ImportView.tsx';
import { SetupModal } from './components/views/SetupModal.tsx';
import { SessionsModal } from './components/views/SessionsModal.tsx';
import { SmartAddModal } from './components/views/SmartAddModal.tsx';
import { LoginGate } from './components/views/LoginGate.tsx';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ToastContainer,
  type ToastMessage,
} from './components/ui/Primitives.tsx';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Command Center',
    subtitle: 'Daily progress, coding velocity, applications, and upcoming deadlines.',
    icon: LayoutDashboard,
  },
  {
    id: 'tasks',
    label: 'Tasks',
    title: 'Tasks',
    subtitle: 'Day-to-day execution tracker synced with Telegram db.json.',
    ctaLabel: 'New Task',
    icon: CheckSquare,
  },
  {
    id: 'prep-sheet',
    label: 'Prep Sheet',
    title: 'Prep Tracker Sheet',
    subtitle: 'Editable daily spreadsheet synced to Telegram — update cells, statuses, days, and CSV exports.',
    ctaLabel: 'Add Row',
    icon: Table2,
  },
  {
    id: 'dsa',
    label: 'DSA Sheet',
    title: 'DSA Coding Sheet',
    subtitle: 'Track patterns, complexities, statuses, and Markdown solution notes.',
    ctaLabel: 'Add Problem',
    icon: Code2,
  },
  {
    id: 'interview',
    label: 'Interview Bank',
    title: 'Interview Bank',
    subtitle: 'Flashcards, Q&A notes, confidence levels, and revisit queue.',
    ctaLabel: 'Add Question',
    icon: MessageSquareText,
  },
  {
    id: 'resume-prep',
    label: 'Resume Prep',
    title: 'Resume Interview Prep',
    subtitle: 'Practical tech, project, and experience questions mapped strictly to your attached resumes.',
    ctaLabel: 'Add Question',
    icon: FileCheck2,
  },
  {
    id: 'roadmaps',
    label: 'Roadmaps',
    title: 'Learning Roadmaps',
    subtitle: 'Create custom roadmaps or explore starter tracks with sections, topics, and notes synced to Telegram.',
    ctaLabel: 'New Roadmap',
    icon: MapIcon,
  },
  {
    id: 'jobs',
    label: 'Jobs',
    title: 'Job Tracker',
    subtitle: 'Manage your application pipeline across Table and Kanban views.',
    ctaLabel: 'Add Application',
    icon: Briefcase,
  },
  {
    id: 'hackathons',
    label: 'Hackathons',
    title: 'Hackathons',
    subtitle: 'Deadlines, live countdowns, tech stacks, and submission status.',
    ctaLabel: 'Add Hackathon',
    icon: Trophy,
  },
  {
    id: 'sites',
    label: 'Saved Sites',
    title: 'Saved Sites & Platforms',
    subtitle: 'Remember hackathon sites, coding platforms, blogs, and tools with notes synced to Telegram.',
    ctaLabel: 'Add Site',
    icon: Bookmark,
  },
  {
    id: 'import',
    label: 'CSV Import',
    title: 'CSV Data Importer',
    subtitle: 'Upload spreadsheet exports and append rows straight into Telegram db.json.',
    icon: FileSpreadsheet,
  },
];

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('ccc_theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [authChecked, setAuthChecked] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [db, setDb] = useState<DatabaseData>(() => createEmptyDatabase());
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [smartAddOpen, setSmartAddOpen] = useState(false);

  // Trigger counter lets header primary CTA open each module's Create modal cleanly
  const [createTriggers, setCreateTriggers] = useState<Record<EntityKey, number>>({
    tasks: 0,
    dsa: 0,
    interview: 0,
    jobs: 0,
    hackathons: 0,
  });
  const [roadmapCreateTrigger, setRoadmapCreateTrigger] = useState(0);
  const [resumePrepCreateTrigger, setResumePrepCreateTrigger] = useState(0);
  const [sitesCreateTrigger, setSitesCreateTrigger] = useState(0);
  const [prepSheetCreateTrigger, setPrepSheetCreateTrigger] = useState(0);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('ccc_theme', theme);
  }, [theme]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthEnabled(true);
      setShowLoginModal(true);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  const loadWorkspace = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setSyncing(true);
      else setLoading(true);
      try {
        const { status: nextStatus, data: nextDb } = await fetchBootstrap(forceRefresh);
        setStatus(nextStatus);
        if (nextStatus.configured && nextStatus.connected) {
          setDb(nextDb);
        }
        if (forceRefresh) {
          pushToast(
            nextStatus.connected ? 'success' : 'error',
            nextStatus.connected
              ? 'Synced with Telegram db.json.'
              : nextStatus.error ?? 'Telegram is not configured yet.',
          );
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setAuthEnabled(true);
          setShowLoginModal(true);
          pushToast('info', 'Please sign in to access your workspace.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to load data.');
        }
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [pushToast],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const auth = await fetchAuthStatus();
        if (!active) return;
        setAuthEnabled(auth.authEnabled);

        let isAuthed = auth.authenticated;
        // Silently renew using either the HttpOnly cookie or local iframe-safe refresh token
        if (auth.authEnabled && !isAuthed && (auth.hasRefreshSession || hasStoredRefreshToken())) {
          isAuthed = await refreshAccessToken();
        }
        if (!active) return;

        setAuthenticated(isAuthed);
        if (isAuthed) {
          await loadWorkspace(false);
        } else {
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspace]);

  // Keep session alive seamlessly when waking laptop or returning to the tab
  useEffect(() => {
    if (!authEnabled || !authenticated) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshAccessToken();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [authEnabled, authenticated]);

  const handleSeed = useCallback(async () => {
    setSeeding(true);
    try {
      const res = await seedStarterData(false);
      setDb(res.data);
      const nextStatus = await fetchTelegramStatus();
      setStatus(nextStatus);
      pushToast('success', 'Starter records saved to your Telegram channel.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        pushToast('info', 'Please sign in to populate starter data.');
        return;
      }
      pushToast('error', err instanceof Error ? err.message : 'Failed to load starter data.');
    } finally {
      setSeeding(false);
    }
  }, [pushToast]);

  const handleExport = useCallback(async () => {
    try {
      await downloadDatabaseBackup();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        pushToast('info', 'Please sign in to export your backup.');
        return;
      }
      pushToast('error', err instanceof Error ? err.message : 'Export failed.');
    }
  }, [pushToast]);

  const makeCreate =
    <TInput,>(entity: EntityKey, label: string) =>
    async (input: TInput) => {
      try {
        const res = await createRecord<TInput, unknown>(entity, input);
        setDb(res.data);
        pushToast('success', `${label} saved.`);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          const msg = err instanceof Error ? err.message : `Failed to create ${label}.`;
          pushToast('error', msg);
        }
        throw err;
      }
    };

  const makeUpdate =
    <TPatch,>(entity: EntityKey) =>
    async (id: string, patch: TPatch) => {
      const prevDb = db;
      // Optimistic local update for snappy inline toggles and dropdowns
      setDb((current) => {
        const list = current[entity] as Array<Record<string, unknown>>;
        return {
          ...current,
          [entity]: list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        } as DatabaseData;
      });
      try {
        const res = await updateRecord<TPatch, unknown>(entity, id, patch);
        setDb(res.data);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Update failed.');
        }
        throw err;
      }
    };

  const makeDelete = (entity: EntityKey, label: string) => async (id: string) => {
    try {
      const res = await deleteRecord(entity, id);
      setDb(res.data);
      pushToast('success', `${label} deleted.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        pushToast('info', 'Session expired — please sign in and try again.');
      } else {
        pushToast('error', err instanceof Error ? err.message : `Failed to delete ${label}.`);
      }
      throw err;
    }
  };

  const handleBulkUpdateTasks = useCallback(
    async (ids: string[], patch: Partial<TaskInput>, successMessage: string) => {
      if (ids.length === 0) return;
      const prevDb = db;
      const idSet = new Set(ids);
      setDb((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          idSet.has(task.id) ? { ...task, ...patch } : task,
        ),
      }));
      try {
        const res = await bulkUpdateTasks(ids, patch);
        setDb(res.data);
        pushToast('success', successMessage);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Bulk update failed.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleImport = useCallback(
    async (entity: EntityKey, rows: Array<Record<string, unknown>>) => {
      try {
        const res = await importRows(entity, rows);
        setDb(res.data);
        pushToast('success', `Imported ${res.imported} row${res.imported === 1 ? '' : 's'} into Telegram.`);
        return { imported: res.imported, skipped: res.skipped, errors: res.errors };
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and retry import.');
          return { imported: 0, skipped: rows.length, errors: [] };
        }
        pushToast('error', err instanceof Error ? err.message : 'CSV import failed.');
        return { imported: 0, skipped: rows.length, errors: [] };
      }
    },
    [pushToast],
  );

  const handleCommitSmartAdd = useCallback(
    async (items: Array<{ entity: EntityKey; data: Record<string, unknown> }>) => {
      try {
        const res = await commitSmartAdd(items);
        setDb(res.data);
        pushToast(
          'success',
          `Saved ${res.created} ${res.created === 1 ? 'item' : 'items'} to Telegram db.json.`,
        );
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try saving again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to save items.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleUpsertRoadmapNode = useCallback(
    async (input: RoadmapItemInput) => {
      const prevDb = db;
      const now = new Date().toISOString();
      setDb((current) => {
        const list = current.roadmap ?? [];
        const idx = list.findIndex(
          (item) => item.roadmapId === input.roadmapId && item.nodeKey === input.nodeKey,
        );
        if (idx >= 0) {
          const nextList = [...list];
          nextList[idx] = { ...list[idx]!, ...input, updatedAt: now };
          return { ...current, roadmap: nextList };
        }
        const tempItem: RoadmapItem = {
          ...input,
          id: `temp-${Date.now()}`,
          createdAt: now,
          updatedAt: now,
        };
        return { ...current, roadmap: [tempItem, ...list] };
      });
      try {
        const res = await upsertRoadmapNode(input);
        setDb(res.data);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to save roadmap topic.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleBulkRoadmapStatus = useCallback(
    async (
      roadmapId: RoadmapId,
      status: RoadmapNodeStatus,
      nodes: Array<{
        nodeKey: string;
        sectionKey: string;
        title: string;
        side: 'left' | 'right' | 'center';
      }>,
      message: string,
    ) => {
      const prevDb = db;
      const now = new Date().toISOString();
      setDb((current) => {
        const nextList = [...(current.roadmap ?? [])];
        for (const node of nodes) {
          const idx = nextList.findIndex(
            (item) => item.roadmapId === roadmapId && item.nodeKey === node.nodeKey,
          );
          if (idx >= 0) {
            nextList[idx] = { ...nextList[idx]!, status, updatedAt: now };
          } else {
            nextList.push({
              id: `temp-${node.nodeKey}`,
              roadmapId,
              nodeKey: node.nodeKey,
              sectionKey: node.sectionKey,
              title: node.title,
              side: node.side,
              status,
              priority: 'Medium',
              resourceUrl: '',
              notes: '',
              isCustom: false,
              hidden: false,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
        return { ...current, roadmap: nextList };
      });
      try {
        const res = await bulkUpdateRoadmapStatus({ roadmapId, status, nodes });
        setDb(res.data);
        pushToast('success', message);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to update section.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleResetRoadmapTrack = useCallback(
    async (roadmapId: RoadmapId, includeCustom: boolean) => {
      try {
        const res = await resetRoadmapTrack(roadmapId, includeCustom);
        setDb(res.data);
        pushToast('success', 'Roadmap track progress reset.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to reset track.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleDeleteRoadmapItem = useCallback(
    async (id: string) => {
      try {
        const res = await deleteRoadmapItem(id);
        setDb(res.data);
        pushToast('success', 'Custom topic deleted.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to delete topic.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleCreateRoadmap = useCallback(
    async (payload: {
      title: string;
      shortTitle?: string;
      description?: string;
      sections?: CustomRoadmapSection[];
    }): Promise<CustomRoadmap> => {
      try {
        const res = await createCustomRoadmap(payload);
        setDb(res.data);
        pushToast('success', `Roadmap "${res.roadmap.title}" created.`);
        return res.roadmap;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to create roadmap.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleUpdateRoadmap = useCallback(
    async (
      roadmapId: RoadmapId,
      patch: {
        title?: string;
        shortTitle?: string;
        description?: string;
        sections?: CustomRoadmapSection[];
      },
      successMessage?: string,
    ) => {
      try {
        const res = await saveCustomRoadmap(roadmapId, patch);
        setDb(res.data);
        if (successMessage) {
          pushToast('success', successMessage);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to update roadmap.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleDeleteRoadmap = useCallback(
    async (roadmapId: RoadmapId) => {
      try {
        const res = await deleteCustomRoadmap(roadmapId);
        setDb(res.data);
        pushToast('success', 'Custom roadmap deleted.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to delete roadmap.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleUpsertResumePrep = useCallback(
    async (input: ResumePrepItemInput) => {
      const prevDb = db;
      const now = new Date().toISOString();
      setDb((current) => {
        const list = current.resumePrep ?? [];
        const idx = list.findIndex((item) => item.questionKey === input.questionKey);
        if (idx >= 0) {
          const nextList = [...list];
          nextList[idx] = { ...list[idx]!, ...input, updatedAt: now };
          return { ...current, resumePrep: nextList };
        }
        const tempItem: ResumePrepItem = {
          ...input,
          id: `temp-${Date.now()}`,
          createdAt: now,
          updatedAt: now,
        };
        return { ...current, resumePrep: [tempItem, ...list] };
      });
      try {
        const res = await upsertResumePrepItem(input);
        setDb(res.data);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to save prep progress.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleReorderResumePrep = useCallback(
    async (orderedItems: ResumePrepItemInput[]) => {
      if (orderedItems.length === 0) return;
      const prevDb = db;
      const now = new Date().toISOString();
      setDb((current) => {
        const list = [...(current.resumePrep ?? [])];
        const idxByKey = new Map<string, number>();
        list.forEach((item, idx) => idxByKey.set(item.questionKey, idx));
        for (const entry of orderedItems) {
          const existingIdx = idxByKey.get(entry.questionKey);
          if (existingIdx !== undefined) {
            list[existingIdx] = {
              ...list[existingIdx]!,
              sectionId: entry.sectionId,
              sortOrder: entry.sortOrder,
              updatedAt: now,
            };
          } else {
            idxByKey.set(entry.questionKey, list.length);
            list.push({
              ...entry,
              id: `temp-${entry.questionKey}`,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
        return { ...current, resumePrep: list };
      });
      try {
        const res = await reorderResumePrepItems(orderedItems);
        setDb(res.data);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to save question order.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleDeleteResumePrep = useCallback(
    async (id: string) => {
      try {
        const res = await deleteResumePrepItem(id);
        setDb(res.data);
        pushToast('success', 'Question deleted.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to delete question.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleResetResumePrep = useCallback(
    async (includeCustom: boolean) => {
      try {
        const res = await resetResumePrep(includeCustom);
        setDb(res.data);
        pushToast('success', 'Resume prep progress reset.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to reset progress.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleRestoreHiddenResumePrep = useCallback(async () => {
    try {
      const res = await restoreHiddenResumePrep();
      setDb(res.data);
      pushToast('success', `Restored ${res.restored} removed question${res.restored === 1 ? '' : 's'}.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        pushToast('info', 'Session expired — please sign in and try again.');
      } else {
        pushToast('error', err instanceof Error ? err.message : 'Failed to restore questions.');
      }
      throw err;
    }
  }, [pushToast]);

  const handleCreateSite = useCallback(
    async (input: SavedSiteInput) => {
      try {
        const res = await createSavedSite(input);
        setDb(res.data);
        pushToast('success', `Saved "${res.item.name}".`);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to save site.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleUpdateSite = useCallback(
    async (id: string, patch: Partial<SavedSiteInput>) => {
      const prevDb = db;
      const now = new Date().toISOString();
      setDb((current) => ({
        ...current,
        savedSites: (current.savedSites ?? []).map((site): SavedSite =>
          site.id === id ? { ...site, ...patch, updatedAt: now } : site,
        ),
      }));
      try {
        const res = await updateSavedSite(id, patch);
        setDb(res.data);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to update site.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleDeleteSite = useCallback(
    async (id: string) => {
      try {
        const res = await deleteSavedSite(id);
        setDb(res.data);
        pushToast('success', 'Site deleted.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to delete site.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleCreatePrepRow = useCallback(
    async (input: PrepSheetEntryInput) => {
      try {
        const res = await createPrepSheetRow(input);
        setDb(res.data);
        pushToast('success', `Added row to ${res.item.dayLabel}.`);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to add row.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleUpdatePrepRow = useCallback(
    async (id: string, patch: Partial<PrepSheetEntryInput>) => {
      const prevDb = db;
      const now = new Date().toISOString();
      setDb((current) => ({
        ...current,
        prepSheet: (current.prepSheet ?? []).map((row): PrepSheetEntry =>
          row.id === id ? { ...row, ...patch, updatedAt: now } : row,
        ),
      }));
      try {
        const res = await updatePrepSheetRow(id, patch);
        setDb(res.data);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to update row.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleDeletePrepRow = useCallback(
    async (id: string) => {
      try {
        const res = await deletePrepSheetRow(id);
        setDb(res.data);
        pushToast('success', 'Row deleted.');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to delete row.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleBulkImportPrepSheet = useCallback(
    async (rows: PrepSheetEntryInput[], mode: 'append' | 'replace') => {
      try {
        const res = await bulkImportPrepSheet(rows, mode);
        setDb(res.data);
        pushToast(
          'success',
          `${mode === 'replace' ? 'Loaded' : 'Added'} ${res.imported} row${
            res.imported === 1 ? '' : 's'
          } into Prep Sheet.`,
        );
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to import sheet.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleBulkUpdatePrepSheet = useCallback(
    async (ids: string[], patch: Partial<PrepSheetEntryInput>, successMessage: string) => {
      const prevDb = db;
      const idSet = new Set(ids);
      const now = new Date().toISOString();
      setDb((current) => ({
        ...current,
        prepSheet: (current.prepSheet ?? []).map((row) =>
          idSet.has(row.id) ? { ...row, ...patch, updatedAt: now } : row,
        ),
      }));
      try {
        const res = await bulkUpdatePrepSheet(ids, patch);
        setDb(res.data);
        pushToast('success', successMessage);
      } catch (err) {
        setDb(prevDb);
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to update rows.');
        }
        throw err;
      }
    },
    [db, pushToast],
  );

  const handleBulkDeletePrepSheet = useCallback(
    async (ids: string[], successMessage: string) => {
      try {
        const res = await bulkDeletePrepSheet(ids);
        setDb(res.data);
        pushToast('success', successMessage);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          pushToast('info', 'Session expired — please sign in and try again.');
        } else {
          pushToast('error', err instanceof Error ? err.message : 'Failed to delete day.');
        }
        throw err;
      }
    },
    [pushToast],
  );

  const handleLogout = async () => {
    await logoutSession();
    setAuthenticated(false);
    setShowLoginModal(false);
    setDb(createEmptyDatabase());
  };

  const handleLogoutAll = async () => {
    await logoutAllSessions();
    setAuthenticated(false);
    setShowLoginModal(false);
    setDb(createEmptyDatabase());
    pushToast('info', 'Signed out of all active sessions.');
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8f9fb] dark:bg-[#0b0f14] text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (authEnabled && !authenticated) {
    return (
      <LoginGate
        onAuthenticated={() => {
          setAuthenticated(true);
          void loadWorkspace(false);
        }}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const countForNav = (id: NavSection): number | null => {
    if (id === 'tasks') return db.tasks.length;
    if (id === 'prep-sheet') return (db.prepSheet ?? []).length;
    if (id === 'dsa') return db.dsa.length;
    if (id === 'interview') return db.interview.length;
    if (id === 'resume-prep') {
      return (db.resumePrep ?? []).filter((q) => !q.hidden && q.status === 'ready').length;
    }
    if (id === 'roadmaps') {
      return (db.roadmap ?? []).filter((r) => !r.hidden && r.status === 'done').length;
    }
    if (id === 'jobs') return db.jobs.length;
    if (id === 'hackathons') return db.hackathons.length;
    if (id === 'sites') return (db.savedSites ?? []).length;
    return null;
  };

  const handleHeaderCta = () => {
    if (section === 'prep-sheet') {
      setPrepSheetCreateTrigger((prev) => prev + 1);
      return;
    }
    if (section === 'sites') {
      setSitesCreateTrigger((prev) => prev + 1);
      return;
    }
    if (section === 'resume-prep') {
      setResumePrepCreateTrigger((prev) => prev + 1);
      return;
    }
    if (section === 'roadmaps') {
      setRoadmapCreateTrigger((prev) => prev + 1);
      return;
    }
    if (
      section === 'tasks' ||
      section === 'dsa' ||
      section === 'interview' ||
      section === 'jobs' ||
      section === 'hackathons'
    ) {
      setCreateTriggers((prev) => ({ ...prev, [section]: prev[section] + 1 }));
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setSection('dashboard');
            setMobileNavOpen(false);
          }}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap cursor-pointer"
        >
          CareerOS
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          const count = countForNav(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {count !== null && (
                <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            setSetupOpen(true);
            setMobileNavOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <Settings2 className="w-4 h-4 shrink-0" />
          <span className="truncate">Telegram Setup</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSessionsOpen(true);
            setMobileNavOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="truncate">Security &amp; Sessions</span>
        </button>
        <button
          type="button"
          onClick={() => void handleExport()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="truncate">Export db.json</span>
        </button>
        {authEnabled && (
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">Lock Workspace</span>
          </button>
        )}
        <p className="px-3 pt-2 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums truncate">
          {status?.connected
            ? `Synced ${formatDateTime(db.meta.lastSyncedAt ?? status.lastSyncedAt)}`
            : status?.configured
              ? 'Connection issue'
              : 'Env vars needed'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f8f9fb] dark:bg-[#0b0f14] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-slate-950/50 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-64 max-w-[80vw] h-full bg-white dark:bg-[#121821] border-r border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#121821]/90 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {activeNav.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadWorkspace(true)}
              disabled={syncing}
              title="Sync from Telegram"
              aria-label="Sync from Telegram"
              className={`${btnSecondaryClass} px-2.5`}
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`${btnSecondaryClass} px-2.5`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSmartAddOpen(true)}
              title="Smart Add from plain notes"
              className={btnSecondaryClass}
            >
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">Smart Add</span>
            </button>
            {activeNav.ctaLabel && (
              <button
                type="button"
                onClick={handleHeaderCta}
                className={btnPrimaryClass}
                disabled={!status?.connected}
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">{activeNav.ctaLabel}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
            {activeNav.subtitle}
          </p>

          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] animate-pulse" />
            </div>
          ) : (
            <>
              {section === 'dashboard' && (
                <DashboardView
                  data={db}
                  status={status}
                  onNavigate={setSection}
                  onCreateTask={makeCreate<TaskInput>('tasks', 'Task')}
                  onToggleTask={(task: Task) =>
                    makeUpdate<{ completed: boolean }>('tasks')(task.id, {
                      completed: !task.completed,
                    })
                  }
                  onOpenSetup={() => setSetupOpen(true)}
                  onSeed={handleSeed}
                  seeding={seeding}
                />
              )}
              {section === 'tasks' && (
                <TasksView
                  tasks={db.tasks}
                  onCreate={makeCreate('tasks', 'Task')}
                  onUpdate={makeUpdate('tasks')}
                  onBulkUpdate={handleBulkUpdateTasks}
                  onDelete={makeDelete('tasks', 'Task')}
                  createTrigger={createTriggers.tasks}
                />
              )}
              {section === 'prep-sheet' && (
                <PrepSheetView
                  rows={db.prepSheet ?? []}
                  connected={Boolean(status?.connected)}
                  onCreate={handleCreatePrepRow}
                  onUpdate={handleUpdatePrepRow}
                  onDelete={handleDeletePrepRow}
                  onBulkImport={handleBulkImportPrepSheet}
                  onBulkUpdate={handleBulkUpdatePrepSheet}
                  onBulkDelete={handleBulkDeletePrepSheet}
                  createTrigger={prepSheetCreateTrigger}
                />
              )}
              {section === 'dsa' && (
                <DsaView
                  problems={db.dsa}
                  onCreate={makeCreate('dsa', 'Problem')}
                  onUpdate={makeUpdate('dsa')}
                  onDelete={makeDelete('dsa', 'Problem')}
                  createTrigger={createTriggers.dsa}
                />
              )}
              {section === 'interview' && (
                <InterviewView
                  questions={db.interview}
                  onCreate={makeCreate('interview', 'Question')}
                  onUpdate={makeUpdate('interview')}
                  onDelete={makeDelete('interview', 'Question')}
                  createTrigger={createTriggers.interview}
                />
              )}
              {section === 'resume-prep' && (
                <ResumePrepView
                  items={db.resumePrep ?? []}
                  connected={Boolean(status?.connected)}
                  onUpsert={handleUpsertResumePrep}
                  onReorder={handleReorderResumePrep}
                  onDelete={handleDeleteResumePrep}
                  onReset={handleResetResumePrep}
                  onRestoreHidden={handleRestoreHiddenResumePrep}
                  createTrigger={resumePrepCreateTrigger}
                />
              )}
              {section === 'roadmaps' && (
                <RoadmapView
                  items={db.roadmap ?? []}
                  customRoadmaps={db.customRoadmaps ?? []}
                  connected={Boolean(status?.connected)}
                  onUpsertNode={handleUpsertRoadmapNode}
                  onBulkStatus={handleBulkRoadmapStatus}
                  onResetTrack={handleResetRoadmapTrack}
                  onDeleteItem={handleDeleteRoadmapItem}
                  onCreateRoadmap={handleCreateRoadmap}
                  onUpdateRoadmap={handleUpdateRoadmap}
                  onDeleteRoadmap={handleDeleteRoadmap}
                  createTrigger={roadmapCreateTrigger}
                />
              )}
              {section === 'jobs' && (
                <JobsView
                  jobs={db.jobs}
                  onCreate={makeCreate('jobs', 'Application')}
                  onUpdate={makeUpdate('jobs')}
                  onDelete={makeDelete('jobs', 'Application')}
                  createTrigger={createTriggers.jobs}
                />
              )}
              {section === 'hackathons' && (
                <HackathonsView
                  hackathons={db.hackathons}
                  onCreate={makeCreate('hackathons', 'Hackathon')}
                  onUpdate={makeUpdate('hackathons')}
                  onDelete={makeDelete('hackathons', 'Hackathon')}
                  createTrigger={createTriggers.hackathons}
                />
              )}
              {section === 'sites' && (
                <SitesView
                  sites={db.savedSites ?? []}
                  connected={Boolean(status?.connected)}
                  onCreate={handleCreateSite}
                  onUpdate={handleUpdateSite}
                  onDelete={handleDeleteSite}
                  createTrigger={sitesCreateTrigger}
                />
              )}
              {section === 'import' && (
                <ImportView connected={Boolean(status?.connected)} onImport={handleImport} />
              )}
            </>
          )}
        </main>
      </div>

      <SetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        status={status}
        onRefresh={() => loadWorkspace(true)}
        refreshing={syncing}
        onSeed={handleSeed}
        seeding={seeding}
        onExport={handleExport}
      />

      <SessionsModal
        open={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
        authEnabled={authEnabled}
        onLogoutAll={handleLogoutAll}
        onRevokeCurrent={() => {
          setSessionsOpen(false);
          setAuthenticated(false);
          setDb(createEmptyDatabase());
        }}
      />

      <SmartAddModal
        open={smartAddOpen}
        onClose={() => setSmartAddOpen(false)}
        defaultTarget={
          (section === 'tasks' ||
          section === 'dsa' ||
          section === 'interview' ||
          section === 'jobs' ||
          section === 'hackathons'
            ? section
            : 'auto') as SmartAddTarget
        }
        connected={Boolean(status?.connected)}
        onCommit={handleCommitSmartAdd}
        onAuthError={() => {
          setAuthEnabled(true);
          setShowLoginModal(true);
        }}
      />

      {showLoginModal && (
        <LoginGate
          isModal
          message="Your session expired or needs to be unlocked before saving changes. Enter your password to continue."
          onClose={() => setShowLoginModal(false)}
          onAuthenticated={() => {
            setAuthenticated(true);
            setShowLoginModal(false);
            pushToast('success', 'Signed in. You can continue saving changes.');
            void loadWorkspace(false);
          }}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
