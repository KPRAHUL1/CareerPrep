import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FolderPlus,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  SITE_CATEGORIES,
  toSafeHref,
  type SavedSite,
  type SavedSiteInput,
} from '../../lib/schemas.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  ConfirmDialog,
  Field,
  inputClass,
  Modal,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

interface SitesViewProps {
  sites: SavedSite[];
  connected: boolean;
  onCreate: (input: SavedSiteInput) => Promise<void>;
  onUpdate: (id: string, patch: Partial<SavedSiteInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  createTrigger: number;
}

const STARTER_SUGGESTIONS: Array<SavedSiteInput> = [
  // Hackathons
  {
    name: 'Devpost',
    url: 'https://devpost.com',
    category: 'Hackathons',
    notes: 'Global online and sponsored hackathons with strong prizes and portfolios.',
    tags: 'global, prizes, submissions',
    pinned: false,
  },
  {
    name: 'Unstop',
    url: 'https://unstop.com',
    category: 'Hackathons',
    notes: 'India-focused hackathons, coding competitions, and hiring challenges.',
    tags: 'india, contests, hiring',
    pinned: false,
  },
  {
    name: 'Devfolio',
    url: 'https://devfolio.co',
    category: 'Hackathons',
    notes: 'Popular builder and student hackathon platform across India & Web3.',
    tags: 'india, web3, builders',
    pinned: false,
  },
  {
    name: 'Major League Hacking (MLH)',
    url: 'https://mlh.io/seasons/2026/events',
    category: 'Hackathons',
    notes: 'Official student hackathon league with weekend global events.',
    tags: 'student, weekend, global',
    pinned: false,
  },
  {
    name: 'Hackerearth Challenges',
    url: 'https://www.hackerearth.com/challenges/',
    category: 'Hackathons',
    notes: 'Company-sponsored hackathons and hiring contests.',
    tags: 'hiring, backend, contests',
    pinned: false,
  },
  // Coding
  {
    name: 'LeetCode',
    url: 'https://leetcode.com',
    category: 'Coding',
    notes: 'Daily DSA practice, company-tagged problems, and weekly contests.',
    tags: 'dsa, interviews, contests',
    pinned: false,
  },
  {
    name: 'Codeforces',
    url: 'https://codeforces.com',
    category: 'Coding',
    notes: 'Competitive programming rounds for algorithmic speed and logic.',
    tags: 'cp, math, contests',
    pinned: false,
  },
  {
    name: 'GeeksforGeeks',
    url: 'https://www.geeksforgeeks.org',
    category: 'Coding',
    notes: 'Quick revision for CS fundamentals, SQL, OS, DBMS, and DSA.',
    tags: 'dsa, cs, interview',
    pinned: false,
  },
  {
    name: 'NeetCode',
    url: 'https://neetcode.io',
    category: 'Coding',
    notes: 'Curated NeetCode 150 roadmap grouped by DSA pattern.',
    tags: 'dsa, patterns, roadmap',
    pinned: false,
  },
  // Blogs
  {
    name: 'Hashnode',
    url: 'https://hashnode.com',
    category: 'Blogs',
    notes: 'Developer blogging platform with custom domains and clean writing editor.',
    tags: 'writing, dev-blog, portfolio',
    pinned: false,
  },
  {
    name: 'Dev.to',
    url: 'https://dev.to',
    category: 'Blogs',
    notes: 'Community articles, tutorials, and feedback on engineering posts.',
    tags: 'community, tutorials, react',
    pinned: false,
  },
  {
    name: 'Medium',
    url: 'https://medium.com',
    category: 'Blogs',
    notes: 'Long-form engineering deep dives and system design write-ups.',
    tags: 'essays, system-design, blog',
    pinned: false,
  },
  {
    name: 'Substack',
    url: 'https://substack.com',
    category: 'Blogs',
    notes: 'Newsletter-style engineering blogs and subscriber updates.',
    tags: 'newsletter, writing, essays',
    pinned: false,
  },
];

function normalizeInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function SitesView({
  sites,
  connected,
  onCreate,
  onUpdate,
  onDelete,
  createTrigger,
}: SitesViewProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | 'pinned' | string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'pinned' | 'newest' | 'name'>('pinned');
  const [viewMode, setViewMode] = useState<'grouped' | 'list'>('grouped');

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SavedSite | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [categorySelect, setCategorySelect] = useState<string>('Hackathons');
  const [customCategory, setCustomCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState('');
  const [pinned, setPinned] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Starter suggestions modal
  const [starterOpen, setStarterOpen] = useState(false);
  const [addingSuggestionUrl, setAddingSuggestionUrl] = useState<string | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<SavedSite | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Clipboard copy feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const handleCopyUrl = async (site: SavedSite) => {
    const safeUrl = toSafeHref(site.url) ?? site.url.trim();
    if (!safeUrl) return;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(safeUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = safeUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedId(site.id);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const lastTriggerRef = useRef(createTrigger);

  const openCreateModal = (presetCategory?: string) => {
    setEditing(null);
    setName('');
    setUrl('');
    const cat =
      presetCategory && presetCategory !== 'all' && presetCategory !== 'pinned'
        ? presetCategory
        : 'Hackathons';
    if ((SITE_CATEGORIES as readonly string[]).includes(cat)) {
      setCategorySelect(cat);
      setCustomCategory('');
    } else {
      setCategorySelect('__custom__');
      setCustomCategory(cat);
    }
    setNotes('');
    setTags('');
    setPinned(false);
    setFormError(null);
    setModalOpen(true);
  };

  if (createTrigger !== lastTriggerRef.current) {
    lastTriggerRef.current = createTrigger;
    queueMicrotask(() => {
      openCreateModal(activeCategory);
    });
  }

  const openEditModal = (site: SavedSite) => {
    setEditing(site);
    setName(site.name);
    setUrl(site.url);
    if ((SITE_CATEGORIES as readonly string[]).includes(site.category)) {
      setCategorySelect(site.category);
      setCustomCategory('');
    } else {
      setCategorySelect('__custom__');
      setCustomCategory(site.category);
    }
    setNotes(site.notes);
    setTags(site.tags);
    setPinned(site.pinned);
    setFormError(null);
    setModalOpen(true);
  };

  // All categories = built-in presets + any custom category currently used in saved sites
  const allCategories = useMemo(() => {
    const set = new Set<string>(SITE_CATEGORIES);
    for (const s of sites) {
      if (s.category.trim()) set.add(s.category.trim());
    }
    return Array.from(set);
  }, [sites]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let pinnedCount = 0;
    for (const s of sites) {
      if (s.pinned) pinnedCount += 1;
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    return { counts, pinnedCount };
  }, [sites]);

  const savedHostnames = useMemo(() => {
    const set = new Set<string>();
    for (const s of sites) {
      set.add(getHostname(s.url).toLowerCase());
    }
    return set;
  }, [sites]);

  const query = search.trim().toLowerCase();

  const filteredSites = useMemo(() => {
    const filtered = sites.filter((s) => {
      if (activeCategory === 'pinned' && !s.pinned) return false;
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'pinned' &&
        s.category !== activeCategory
      ) {
        return false;
      }
      if (query) {
        const hay = `${s.name} ${s.url} ${s.category} ${s.notes} ${s.tags}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'pinned') {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [sites, activeCategory, query, sortBy]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, SavedSite[]>();
    for (const site of filteredSites) {
      const arr = map.get(site.category) ?? [];
      arr.push(site);
      map.set(site.category, arr);
    }
    return Array.from(map.entries()).sort(([catA], [catB]) => {
      const idxA = (SITE_CATEGORIES as readonly string[]).indexOf(catA);
      const idxB = (SITE_CATEGORIES as readonly string[]).indexOf(catB);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return catA.localeCompare(catB);
    });
  }, [filteredSites]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = name.trim();
    const normalizedUrl = normalizeInputUrl(url);
    const finalCategory =
      categorySelect === '__custom__' ? customCategory.trim() : categorySelect;

    if (!trimmedName) {
      setFormError('Site name is required.');
      return;
    }
    if (!toSafeHref(normalizedUrl)) {
      setFormError('Enter a valid http:// or https:// website URL.');
      return;
    }
    if (!finalCategory) {
      setFormError('Please pick or enter a category.');
      return;
    }

    setSaving(true);
    try {
      const payload: SavedSiteInput = {
        name: trimmedName,
        url: normalizedUrl,
        category: finalCategory,
        notes: notes.trim(),
        tags: tags.trim(),
        pinned,
      };
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save site.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (site: SavedSite) => {
    try {
      await onUpdate(site.id, { pinned: !site.pinned });
    } catch {
      // Handled upstream
    }
  };

  const handleAddSuggestion = async (suggestion: SavedSiteInput) => {
    setAddingSuggestionUrl(suggestion.url);
    try {
      await onCreate(suggestion);
    } catch {
      // Handled upstream
    } finally {
      setAddingSuggestionUrl(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // Handled upstream
    } finally {
      setDeleting(false);
    }
  };

  const renderSiteCard = (site: SavedSite) => {
    const safeUrl = toSafeHref(site.url);
    const domain = getHostname(site.url);

    return (
      <div
        key={site.id}
        className={`${surfaceClass} p-4 flex flex-col gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 truncate transition-colors"
                >
                  {site.name}
                </a>
              ) : (
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {site.name}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              {domain} · {site.category}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleTogglePin(site)}
            disabled={!connected}
            title={site.pinned ? 'Unpin site' : 'Pin site to top'}
            aria-label={site.pinned ? `Unpin ${site.name}` : `Pin ${site.name}`}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
              site.pinned
                ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15'
                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Star className={`w-4 h-4 ${site.pinned ? 'fill-current' : ''}`} />
          </button>
        </div>

        {site.notes && (
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
            {site.notes}
          </p>
        )}

        {site.tags && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {site.tags}
          </p>
        )}

        <div className="mt-auto pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => openEditModal(site)}
              disabled={!connected}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-50 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(site)}
              disabled={!connected}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>
          {safeUrl && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleCopyUrl(site)}
                title="Copy link to clipboard"
                aria-label={`Copy link for ${site.name}`}
                className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  copiedId === site.id
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                }`}
              >
                {copiedId === site.id ? (
                  <>
                    <Check className="w-3 h-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copy
                  </>
                )}
              </button>
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Open
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Category Switcher Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
            activeCategory === 'all'
              ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-400'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">All Sites</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {sites.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('pinned')}
          className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
            activeCategory === 'pinned'
              ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-400'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pinned</p>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {categoryCounts.pinnedCount}
          </p>
        </button>

        {allCategories.slice(0, 8).map((cat) => {
          const count = categoryCounts.counts.get(cat) ?? 0;
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(active ? 'all' : cat)}
              className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 dark:border-indigo-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121821] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {cat}
              </p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {count}
              </p>
            </button>
          );
        })}
      </div>

      {/* Controls Toolbar */}
      <div className={`${surfaceClass} p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sites, notes, tags..."
              className={`${inputClass} pl-9 py-1.5`}
            />
          </div>
          <select
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            className={`${selectClass} py-1.5`}
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            <option value="pinned">Pinned Only</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat} ({categoryCounts.counts.get(cat) ?? 0})
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'pinned' | 'newest' | 'name')}
            className={`${selectClass} py-1.5`}
            aria-label="Sort sites"
          >
            <option value="pinned">Pinned first</option>
            <option value="newest">Newest added</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0f141c]">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grouped
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-[#1a2230] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
          <button
            type="button"
            onClick={() => setStarterOpen(true)}
            disabled={!connected}
            className={btnSecondaryClass}
          >
            <FolderPlus className="w-4 h-4" />
            Quick Add Platforms
          </button>
          <button
            type="button"
            onClick={() => openCreateModal(activeCategory)}
            disabled={!connected}
            className={btnPrimaryClass}
          >
            <Plus className="w-4 h-4" />
            Add Site
          </button>
        </div>
      </div>

      {!connected && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          Telegram storage is not connected yet — connect Telegram Setup to save and sync your site bookmarks.
        </div>
      )}

      {/* Empty State */}
      {sites.length === 0 ? (
        <div className={`${surfaceClass} p-12 text-center space-y-3`}>
          <Bookmark className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-600" />
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No saved sites yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Store your favorite hackathon sites (Devpost, Unstop, Devfolio), coding platforms (LeetCode, Codeforces), blog platforms (Hashnode, Dev.to, Medium), and personal notes in one searchable place.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setStarterOpen(true)}
              disabled={!connected}
              className={btnSecondaryClass}
            >
              <FolderPlus className="w-4 h-4" />
              Browse Popular Platforms
            </button>
            <button
              type="button"
              onClick={() => openCreateModal()}
              disabled={!connected}
              className={btnPrimaryClass}
            >
              <Plus className="w-4 h-4" />
              Add Your First Site
            </button>
          </div>
        </div>
      ) : filteredSites.length === 0 ? (
        <div className={`${surfaceClass} p-10 text-center space-y-2`}>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No matching sites
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try clearing your search or switching category.
          </p>
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-6">
          {groupedByCategory.map(([cat, list]) => (
            <section key={cat} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {cat}{' '}
                  <span className="font-mono text-xs font-normal text-slate-400 dark:text-slate-500 tabular-nums">
                    ({list.length})
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => openCreateModal(cat)}
                  disabled={!connected}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add to {cat}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {list.map(renderSiteCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className={`${surfaceClass} overflow-x-auto`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Site</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {filteredSites.map((site) => {
                const safeUrl = toSafeHref(site.url);
                return (
                  <tr key={site.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(site)}
                          disabled={!connected}
                          className={`cursor-pointer ${
                            site.pinned ? 'text-amber-500' : 'text-slate-300 hover:text-amber-500 dark:text-slate-600'
                          }`}
                          aria-label={site.pinned ? `Unpin ${site.name}` : `Pin ${site.name}`}
                        >
                          <Star className={`w-3.5 h-3.5 ${site.pinned ? 'fill-current' : ''}`} />
                        </button>
                        <div className="min-w-0">
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1"
                            >
                              {site.name}
                              <ExternalLink className="w-3 h-3 opacity-60" />
                            </a>
                          ) : (
                            <span className="font-medium">{site.name}</span>
                          )}
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {getHostname(site.url)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {site.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-md truncate">
                      {site.notes || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right space-x-3">
                      {safeUrl && (
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(site)}
                          className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                            copiedId === site.id
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-indigo-600 dark:text-indigo-400 hover:underline'
                          }`}
                        >
                          {copiedId === site.id ? (
                            <>
                              <Check className="w-3 h-3" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(site)}
                        disabled={!connected}
                        className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(site)}
                        disabled={!connected}
                        className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Site Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Saved Site' : 'Add Site to Remember'}
        description="Store hackathon sites, coding platforms, blogs, or any useful resource in Telegram db.json."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Site / Platform Name" required>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Devpost, Unstop, LeetCode, Hashnode"
              className={inputClass}
              autoFocus
              required
            />
          </Field>
          <Field label="Website URL" required hint="http:// or https://">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://devpost.com"
              className={inputClass}
              required
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Category" required>
              <select
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
                className={`${selectClass} w-full`}
              >
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">+ Custom Category...</option>
              </select>
            </Field>
            {categorySelect === '__custom__' ? (
              <Field label="Custom Category Name" required>
                <input
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g., AI Tools, Freelance"
                  className={inputClass}
                  required
                />
              </Field>
            ) : (
              <Field label="Tags" hint="Optional keywords">
                <input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="global, prizes, daily"
                  className={inputClass}
                />
              </Field>
            )}
          </div>
          {categorySelect === '__custom__' && (
            <Field label="Tags" hint="Optional keywords">
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="global, prizes, daily"
                className={inputClass}
              />
            </Field>
          )}
          <Field label="Notes" hint="Why you saved this site or login reminders (never store passwords)">
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Best for weekend student hackathons and finding teammates..."
              className={inputClass}
            />
          </Field>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
            />
            Pin this site to the top
          </label>
          {formError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>
          )}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={btnSecondaryClass}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={btnPrimaryClass}
              disabled={saving || !connected}
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Site'}
            </button>
          </div>
        </form>
      </Modal>

      {/* One-Click Popular Platforms Picker */}
      <Modal
        open={starterOpen}
        onClose={() => setStarterOpen(false)}
        title="Quick Add Popular Platforms"
        description="Click Add on any hackathon, coding, or blog platform you want to save to Telegram db.json."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-5">
          {(['Hackathons', 'Coding', 'Blogs'] as const).map((group) => (
            <div key={group} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {group}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STARTER_SUGGESTIONS.filter((s) => s.category === group).map((item) => {
                  const host = getHostname(item.url).toLowerCase();
                  const alreadySaved = savedHostnames.has(host);
                  const busy = addingSuggestionUrl === item.url;
                  return (
                    <div
                      key={item.url}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0f141c] p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {host}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                          {item.notes}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={alreadySaved || busy || !connected}
                        onClick={() => void handleAddSuggestion(item)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          alreadySaved
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50'
                        }`}
                      >
                        {alreadySaved ? 'Saved' : busy ? 'Adding...' : 'Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        message="This permanently removes this saved site and its notes from Telegram db.json."
        confirmLabel={deleting ? 'Deleting...' : 'Delete Site'}
        busy={deleting}
      />
    </div>
  );
}
