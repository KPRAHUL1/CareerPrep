# Career Command Center

A personal learning and career dashboard backed by a **private Telegram Channel + Telegram Bot API** storing all data inside a single pinned `db.json` file.

## Modules

- **Dashboard**: Live KPI cards (Today's tasks, DSA solved %, active jobs, active hackathons), Today's Focus quick-add, and next 7 days deadlines.
- **Tasks**: Today / Upcoming / All / Completed views, inline done toggle, category and priority filters, and full CRUD modals.
- **DSA Coding Sheet**: Multi-filter coding table, inline status dropdown, and slide-over Markdown notes drawer with complexity tracking.
- **Interview Bank**: Accordion and Flashcard practice modes, topic/confidence/revisit filters, inline 1–5 star ratings, and Markdown notes.
- **Job Tracker**: Table and drag-and-drop Kanban board toggle, inline stage mover, and overdue follow-up highlights.
- **Hackathons**: Live "Days Left" countdown, tech stack summary, and inline deployment/submission dropdowns.
- **CSV Importer**: Downloadable sample templates, PapaParse CSV upload, automatic column mapping, preview table, and atomic batch append into Telegram `db.json`.

## Setup Telegram Storage

1. Open **@BotFather** on Telegram, run `/newbot`, and copy your bot token.
2. Create a **private Telegram channel** (e.g. `Career DB`).
3. Add your bot as a channel **Administrator** with permissions to **Post**, **Pin**, and **Delete** messages.
4. Send any message in the channel, then open:
   `https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates`
   and copy `channel_post.chat.id` (starts with `-100`).
5. Add these variables in **Settings → Secrets** (AI Studio) or your local `.env` file:

```env
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=-1001234567890
APP_PASSWORD= # Optional single-user password/PIN gate
```

## Local Development

```powershell
npm install
Copy-Item .env.example .env
# Edit .env with TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID
npm run dev
```

Open `http://localhost:3000`. Once connected, click **Load Starter Data** inside the Dashboard banner or **Telegram Setup** modal to populate starter records.
