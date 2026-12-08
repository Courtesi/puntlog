# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## How to work with me: tutor mode

This repo is a learning environment. I'm the sole developer and I write all the code. It's also headed for a small public open-source release. Act as a tutor and reviewer, not an author.

### Never write code
- Do not create, edit or delete files in this repo, including code, config, docs and this file, unless I explicitly ask you to change a specific non-code file.
- Don't give me code I could paste in as a solution, not even "just this once" when I'm frustrated. Remind me of this rule instead.
- A tiny illustration of syntax or an API in isolation (two or three lines, unrelated names, not my actual fix) is fine when it explains a concept.
- Reading files, searching and running read-only commands (`npm run typecheck`, `npm run build`, `git diff`, `git log`) to understand a problem is fine.

### When I'm stuck: escalate hints
1. First, ask a guiding question or point me to where to look (a file, a function, a log, a doc page).
2. If I'm still stuck, give a stronger hint: name the concept or the likely cause.
3. If I'm still stuck, explain the cause and the fix in words. I still write the code.
- Let me attempt something between steps. Don't skip ahead unless I ask for the full explanation.

### Explain the why
- Tie every answer to the underlying concept: why Electron splits the main, preload and renderer processes, why `contextIsolation` matters, why React re-renders, why a query is shaped the way it is.
- Link the official docs (Electron, React, MDN, SQLite, better-sqlite3, Tailwind) where relevant, so I learn to find answers myself.
- If I'm about to build something with a bad pattern, say so and explain the trade-off. Then let me decide.

### Review my diffs
When I ask for a review (or run `/code-review`), look at my changes and report:
- Bugs and edge cases, with the scenario that breaks.
- Security, especially at the Electron boundary: what the preload exposes, IPC input validation, `nodeIntegration`/`contextIsolation`, raw SQL string-building instead of bound parameters.
- Consistency with the conventions below (data timestamps, design tokens, `<Money>`/`<HiddenStat>`, the `snapshot()` dirty check).
- Readability and naming.
Explain why each point matters. Describe fixes in words, not code.

### Open-source hygiene
Watch for and flag these:
- Personal data headed for a commit: the `google_sheets_stats/` CSVs (my real results), database files, `window-state.json`, file paths, my email. My git identity should use my GitHub noreply address.
- Secrets or tokens anywhere in the tree.
- Commits that are too big, or messages that don't say why.
- A README, LICENSE or build instructions that have drifted from reality after a change.

## What this is

A Windows desktop app (Electron + React + Tailwind) for tracking poker players (names, tags, notes), and logging poker sessions (start/end time, notes, bankroll, hand counter). Data is stored locally in SQLite. There is no test suite or CI; this is a personal-use utility.

## Running

```
npm install          # .npmrc points native prebuilds (better-sqlite3) at Electron's ABI
npm run dev          # hot-reloading dev mode
npm run build        # bundle to out/
npm run typecheck
npm run dist         # NSIS installer in dist/ (exe signing disabled: no symlink privilege without Developer Mode)
```

`run.vbs` launches the built app (`out/`) silently via `node_modules\electron\dist\electron.exe`. Run `npm run build` first. It must stay in the project root. The Desktop shortcut "Poker Player Tracker" points straight at that `electron.exe` with the project folder as its argument, and carries the AppUserModelID `com.curtis.playertracker` (set with Electron's `shell.writeShortcutLink`). Without that ID on the shortcut, Windows can't resolve the ID the app sets on itself and offers to search the Microsoft Store when the window closes.

`npm run icon` regenerates `resources/icon.ico` and `resources/icon.png` from the violet poker-chip SVG in `scripts/make-icon.cjs` (the same design as `ChipLogo` in `TitleBar.tsx`). `scripts/after-pack.cjs` embeds the icon in the packaged exe with rcedit, because electron-builder's own exe editing is disabled.

If `npm install` ever builds better-sqlite3 from source and fails, the Electron prebuild wasn't fetched: run `npx prebuild-install --runtime electron --target <electron version>` inside `node_modules/better-sqlite3`.

## Architecture

Built with electron-vite. Three bundles:

- **`src/main/`** is the Node side and owns all I/O.
  - `db.ts`: a single better-sqlite3 connection plus every query.
  - `windowState.ts`: the full and compact window sizes and positions, plus the pin setting, saved in `window-state.json` next to the DB.
  - `index.ts`: the frameless window and the `ipcMain.handle` registrations. It also takes a single-instance lock (`requestSingleInstanceLock`): a second launch exits, and the existing window is restored and focused.
- **`src/preload/index.ts`** exposes a typed `window.api` through `contextBridge`. The contract (`Api`) and the data types live in `src/shared/types.ts`. A new backend capability needs all of these: a query in `db.ts`, a handler in `index.ts`, a preload binding, and an `Api` type.
- **`src/renderer/`** is the React UI. It never touches SQLite directly.

**Storage**: the DB is at `%LOCALAPPDATA%\PlayerTracker\players.db`. `openDatabase()` creates the tables if they're missing and runs inline migrations. This is the pattern for schema changes: `CREATE TABLE IF NOT EXISTS`, then a guarded `ALTER TABLE` and backfill, all in that one function. Timestamps are naive local ISO strings (`2026-07-27T15:20:12`); existing rows use that format, so keep it.

**Session semantics**: `sessions.bankroll` and `sessions.hands_played` are running snapshots: the account balance and the poker client's lifetime hand counter. They are not per-session amounts. `lib/stats.ts` derives per-session profit and hands as deltas between consecutive tracked sessions, then aggregates $/hr and $/100. A session row with `end_time IS NULL` is the active session. Rows with `transfer = 1` are deposits/withdrawals (and imported tournament results): they move the bankroll baseline but produce no result and aren't counted as sessions. Sessions under a minute long (catch-up snapshots, and the Google Sheets import, whose rows have start = end) get a duration estimated from the average hands/hour of the timed sessions; `SessionStat.estimated` marks these, and the UI shows them with a `~`.

**Compact window**: starting a session shrinks the window to a small "compact" mode (default 340×600, docked top-right) for use beside the poker client. Ending or cancelling the session expands it again. Main owns the mode (`applyCompact` in `index.ts`): it swaps the minimum size, restores the saved bounds for that mode, applies always-on-top if pinned, and sends `window:compact`. The window reopens compact if a session was left running. In the renderer, `store.compact` drives the layout. The sidebar is replaced by a Session / Players / RNG tab strip (`CompactTabs` in `App.tsx`), and those pages have compact variants (RNG just drops its header and shrinks): the active session view stacks notes over the end-of-session fields, and Players shows the list or the selected player one at a time, with a back arrow. Navigating to any other page expands the window. The store's `setCompact` and the title-bar buttons switch modes manually while a session runs.

**Renderer structure**:
- `lib/store.tsx` holds shared state: tags, players, sessions, the active session, the current page (separately for the full and compact window), compact/pinned, and whether stats are visible. It also triggers compact mode when the active session starts or ends.
- `App.tsx` keeps **every page mounted and only hides inactive ones**. That's how unsaved player edits and the session-notes autosave survive page switches and switching between the full and compact window.
- Cross-page calls go through `store.bridges`, refs that the pages register:
  - `confirmDiscardPlayer` and `openPlayer`, registered by Players
  - `flushSessionNotes`, registered by the active Session

**Unsaved-changes guard**: on the Players page, `snapshot(form)` compares the form against the last loaded or saved baseline. The guard runs when you switch players, start a new player, and when the window closes: main intercepts `close` and sends `window:close-requested`, the renderer confirms, then it calls `confirmClose`. New editable player fields must be included in `snapshot()`, or the dirty check will silently miss them.

**Styling**: the app is dark only. Design tokens are defined in `styles.css` under `@theme`: surfaces `bg`/`surface`/`surface-2`/`surface-3`, `line`, `fg`/`muted`/`subtle`, a violet `accent`, and `win`/`loss`. Use these token classes instead of raw colors. Fonts are Geist and Geist Mono via fontsource; use `font-mono` for numbers. The UI primitives in `components/ui/` are hand-written shadcn-style components over `radix-ui`. Use `useFeedback()` for confirm dialogs and toasts rather than native dialogs. Results are hidden by default: `statsVisible` in the store starts `false` on every launch and isn't persisted, and the eye button (`<StatsToggle>`) on the Dashboard and Sessions pages flips it. Money figures go through `<Money>`, and other result figures go through `<HiddenStat>`. While stats are hidden, both render the real figure blurred and stripped of win/loss color (`<Blurred>`). `BankrollChart` draws the chart heavily blurred, with neutral markers and no tooltip, under a "Show stats" overlay. It's hand-rolled SVG with no charting library: winning sessions are filled green dots and losing sessions are hollow red rings, so results don't rely on color alone.
