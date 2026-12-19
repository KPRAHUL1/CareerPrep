export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateLocal(dateStr: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function diffDaysFromToday(dateStr: string): number | null {
  const target = parseIsoDateLocal(dateStr);
  if (!target) return null;
  const today = parseIsoDateLocal(getTodayIso());
  if (!today) return null;
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function formatShortDate(dateStr: string): string {
  const date = parseIsoDateLocal(dateStr);
  if (!date) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(isoStr: string | null): string {
  if (!isoStr) return 'Never';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatCountdownLabel(days: number | null): {
  label: string;
  tone: 'overdue' | 'soon' | 'upcoming' | 'none';
} {
  if (days === null) return { label: 'No deadline', tone: 'none' };
  if (days < 0) return { label: `Closed ${Math.abs(days)}d ago`, tone: 'overdue' };
  if (days === 0) return { label: 'Due today', tone: 'soon' };
  if (days === 1) return { label: '1 day left', tone: 'soon' };
  if (days <= 7) return { label: `${days} days left`, tone: 'soon' };
  return { label: `${days} days left`, tone: 'upcoming' };
}

export function addDaysIso(offset: number, baseIso?: string): string {
  const base = baseIso ? parseIsoDateLocal(baseIso) : parseIsoDateLocal(getTodayIso());
  const date = base ?? new Date();
  date.setDate(date.getDate() + offset);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDayHeading(dateStr: string): string {
  if (!dateStr) return 'No Date';
  const date = parseIsoDateLocal(dateStr);
  if (!date) return dateStr;
  const days = diffDaysFromToday(dateStr);
  const formatted = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (days === 0) return `Today · ${formatted}`;
  if (days === 1) return `Tomorrow · ${formatted}`;
  if (days === -1) return `Yesterday · ${formatted}`;
  return formatted;
}
