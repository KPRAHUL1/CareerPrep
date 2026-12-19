import { RefreshCw, Sparkles, Download } from 'lucide-react';
import type { TelegramStatus } from '../../lib/schemas.ts';
import { formatDateTime } from '../../lib/dates.ts';
import { btnPrimaryClass, btnSecondaryClass, Modal } from '../ui/Primitives.tsx';

interface SetupModalProps {
  open: boolean;
  onClose: () => void;
  status: TelegramStatus | null;
  onRefresh: () => Promise<void>;
  refreshing: boolean;
  onSeed: () => Promise<void>;
  seeding: boolean;
  onExport: () => Promise<void>;
}

export function SetupModal({
  open,
  onClose,
  status,
  onRefresh,
  refreshing,
  onSeed,
  seeding,
  onExport,
}: SetupModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Telegram Database Setup"
      description="Store your entire Career Command Center inside a single pinned db.json file in a private Telegram Channel."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6 text-sm text-slate-700 dark:text-slate-300">
        {/* Connection summary */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0f141c] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-medium text-slate-900 dark:text-slate-100">
              {status?.connected
                ? `Connected${status.chatTitle ? ` to ${status.chatTitle}` : ''}`
                : status?.configured
                  ? 'Configured — connection issue'
                  : 'Environment variables not set'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {status?.connected
                ? `${status.hasPinnedDb ? 'Pinned db.json found' : 'No pinned db.json yet (will be created on first save)'} · Last sync: ${formatDateTime(status.lastSyncedAt)}`
                : status?.error ?? 'Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Settings → Secrets (or .env).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className={btnSecondaryClass}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Check Status
          </button>
        </div>

        {/* Step-by-step instructions */}
        <ol className="space-y-4 list-decimal pl-5 leading-relaxed">
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Create a Telegram Bot:</strong>{' '}
            Open <span className="font-mono text-xs">@BotFather</span> on Telegram, run{' '}
            <code className="font-mono text-xs px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">/newbot</code>,
            and copy the returned token.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Create a Private Channel:</strong>{' '}
            Create a private Telegram channel (for example, <em>Career DB</em>), open Channel Administrators, and add your bot with permissions to{' '}
            <strong>Post messages</strong>, <strong>Pin messages</strong>, and <strong>Delete messages</strong>.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Find your Chat ID:</strong>{' '}
            Send any message in the private channel, then visit{' '}
            <code className="font-mono text-xs break-all">
              https://api.telegram.org/bot&lt;YOUR_TOKEN&gt;/getUpdates
            </code>{' '}
            in your browser and copy the <code className="font-mono text-xs">channel_post.chat.id</code> value (starts with <code className="font-mono text-xs">-100</code>).
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">Add Secrets / Environment Variables:</strong>{' '}
            In AI Studio, open <strong>Settings → Secrets</strong> (or your local <code className="font-mono text-xs">.env</code> file) and add:
            <pre className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100 p-3 text-xs font-mono overflow-x-auto">
{`TELEGRAM_BOT_TOKEN=123456789:ABCdef...
TELEGRAM_CHAT_ID=-1001234567890

# Optional single-user password gate:
APP_PASSWORD=`}
            </pre>
          </li>
        </ol>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSeed}
              disabled={!status?.connected || seeding}
              className={btnPrimaryClass}
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Populating...' : 'Load Starter Data'}
            </button>
            <button
              type="button"
              onClick={() => void onExport()}
              className={btnSecondaryClass}
            >
              <Download className="w-4 h-4" />
              Export db.json
            </button>
          </div>
          <button type="button" onClick={onClose} className={btnSecondaryClass}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
