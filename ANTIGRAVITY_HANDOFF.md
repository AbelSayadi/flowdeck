# FlowDeck — Antigravity Project Brief

> **Purpose:** Use this document as an implementation brief for improving FlowDeck. First inspect the existing repository and verify each finding against the current code. Keep the product a personal, local-first Windows desktop app. Make focused changes, preserve existing behavior unless a change is needed to fix a verified issue, and report what changed and how it was checked.

## Project overview

FlowDeck is a personal productivity command center built with Tauri 2, React 19, TypeScript, Vite, Tailwind CSS, Rust, and SQLite. The app has a customizable workspace dashboard, reusable widgets, built-in and imported modules, workflow automation, an Ideas Vault, optional AI providers, activity history, and local backup/restore.

The project already has substantial functionality. Prioritize reliability and a coherent, polished daily workflow over adding many features at once. Treat the app as single-user and local-first; do not introduce accounts, cloud sync, telemetry, or a backend service unless explicitly requested.

## Instructions for working in this repository

1. Read `README.md`, `FLOWDECK.md`, relevant `docs/` pages, and any applicable `AGENTS.md` instructions before changing code.
2. Inspect current code before acting on the findings below. Line references and implementation details can change; a finding is a hypothesis until reproduced or confirmed.
3. Keep changes scoped, consistent with existing patterns, and compatible with Windows and Tauri 2.
4. Preserve local data. Any schema changes require a forward-only migration and a safe upgrade path.
5. Do not remove existing features simply because they are optional. Recommend removal only when there is a verified maintenance, usability, or reliability reason.
6. Add or update focused tests for changed behavior. Run relevant checks and report exact outcomes. If a check cannot run, explain why.
7. Do not silently swallow errors on user-facing operations. Show a useful message and preserve recoverable state.
8. At completion, summarize files changed, behavior changed, checks run, and remaining known limitations.

## Recommended priorities

### P0 — Reliability and data safety

#### 1. Use local calendar dates for daily behavior

**Observed risk:** Daily workflow scheduling compares local clock time with a date derived using `toISOString()`, which is UTC. The Daily Intention widget also derives its date in UTC. Around local midnight, daily triggers can be treated as already fired for the wrong day, and the intention can reset at a surprising local time.

**Likely locations:**

- `src/workflows/useTriggerScheduler.ts`
- `src/widgets/DailyIntentionWidget.tsx`
- Search the repository for other `toISOString().slice(0, 10)` date-only logic.

**Implementation direction:** Create or use a shared local-date helper that produces `YYYY-MM-DD` from local year/month/day components. Apply it consistently anywhere the user expects a local calendar date. Keep UTC timestamps for persisted event instants; do not replace timestamp serialization globally.

**Acceptance checks:**

- A daily trigger fires once per local calendar day at its configured local time.
- A trigger that fired shortly before local midnight is eligible again after the next local day begins.
- Daily Intention retains today’s text throughout the local day and resets on the next local day.
- Add tests for times near midnight and for a timezone whose offset is not UTC.

#### 2. Guarantee workflow cleanup when run-history persistence fails

**Observed risk:** The workflow runner calls `recordWorkflowRun` before `onComplete`. If persisting the history fails, completion cleanup may not occur and the UI can remain in a running state even though step execution ended.

**Likely location:** `src/workflows/runner.ts`, especially the end of `WorkflowExecutionController.run()`.

**Implementation direction:** Make run-state cleanup and completion notification execute through a `finally`-style path. Preserve the original execution outcome, surface history-persistence errors in a useful way, and avoid turning a successfully executed workflow into a misleading failed execution solely because its history could not be saved.

**Acceptance checks:**

- The UI leaves the running state after success, step failure, cancellation, and history-save failure.
- History-save failure is visible or otherwise recoverable, and does not erase the workflow’s actual execution status.
- Add a focused test that makes `recordWorkflowRun` reject.

#### 3. Make SQLite restore atomic or recoverable

**Observed risk:** Restore swaps out and drops the active connection before copying and reopening the replacement database. A copy or reopen error may leave the app without a valid active database connection or may leave a partial replacement on disk.

**Likely location:** `src-tauri/src/commands/phase8.rs`, `restore_database_inner()`.

**Implementation direction:** Copy the candidate backup to a temporary file beside the target, validate its SQLite header and FlowDeck schema, and successfully open/configure it before replacing the active database. Keep a recovery path if the final replacement fails. Clean up temporary files on both success and error. Preserve the currently open database until a valid replacement is ready.

**Acceptance checks:**

- Invalid, truncated, or incompatible backup files leave the active database usable and unchanged.
- A simulated copy/reopen failure leaves the original database intact and usable.
- A valid backup restores successfully and the application can perform a subsequent read/write.
- Add Rust tests for invalid backup and failure-safe restore paths where practical.

### P1 — User-visible reliability and safety

#### 4. Handle widget persistence failures consistently

**Observed risk:** Widget reorder and remove actions update in-memory state before persistence, but do not restore state when persistence fails. Some caught failures are not shown to the user. Similar optimistic mutations should be reviewed for rollback behavior.

**Likely locations:** `src/stores/useWidgetsStore.ts`; dashboard operations in `src/pages/DashboardPage.tsx`.

**Implementation direction:** Either persist first or retain a snapshot and roll back on failure. Return or expose the error so the UI can show a useful toast. Apply consistent behavior to reorder, delete, and any other optimistic widget mutation. Avoid unhandled promise rejections.

**Acceptance checks:**

- When a save fails, the board accurately reflects persisted state or clearly offers retry.
- A failed remove does not make the widget disappear permanently from the visible board.
- A failed reorder does not silently change the displayed order.

#### 5. Replace dynamic JavaScript evaluation in Quick Calc

**Observed risk:** The math widget filters expression characters, then evaluates the expression with `Function`. This is harder to bound and reason about than a small arithmetic parser.

**Likely location:** `src/widgets/QuickCalcWidget.tsx`, `safeEvalMath()`.

**Implementation direction:** Implement a small parser for the supported arithmetic grammar (numbers, parentheses, unary signs, `+ - * / %`, and exponentiation if desired). Define operator precedence, associativity, division-by-zero handling, and reasonable expression length/depth limits. Do not add `eval` or `Function` as a fallback.

**Acceptance checks:**

- Existing ordinary expressions continue to produce expected results.
- Invalid syntax, excessive input, division by zero, and non-finite results are handled without crashing.
- Operator precedence and exponent associativity are explicit and tested.
- No dynamic code evaluation remains in the calculator.

#### 6. Prevent overlapping or lost workflow-trigger checks

**Observed risk:** The trigger scheduler returns while a workflow is running, and polls at a fixed interval. Depending on interval and file-watch state, events may be delayed or overlooked; repeated timer ticks could also overlap if a check takes longer than the interval.

**Likely location:** `src/workflows/useTriggerScheduler.ts`.

**Implementation direction:** First verify the exact loss/replay behavior. Prevent concurrent scheduler ticks with a single-flight guard. Decide and document a simple personal-app policy for triggers encountered during another workflow: queue one pending run, coalesce repeated events, or explicitly skip with a visible record. Do not add a complex job system unless needed.

**Acceptance checks:**

- A slow directory poll cannot start overlapping scheduler passes.
- Trigger behavior while another workflow is active is deterministic and documented in the UI or code.
- Interval triggers do not run twice for the same due timestamp.
- File-watch trigger behavior is verified for changes between polls.

### P2 — Product polish

#### 7. Improve dashboard setup and recovery

- Offer a few editable starter board layouts, such as **Focus**, **Daily**, and **Developer**. Keep them as presets that populate the existing board model.
- Add a clear way to rename and duplicate a widget instance.
- Add undo for accidental board removal/reordering if it fits the existing interaction pattern.
- Make widget picker state clear: show which widgets are already on the board and whether duplicates are allowed.
- Provide visible feedback when a widget is saved, removed, floated, or fails to save.
- Review keyboard navigation and accessible labels for dashboard controls, drag/reorder actions, dialogs, and widget inputs.
- Keep empty states helpful and offer a direct next action.

#### 8. Clarify module and widget discovery

- Add category filters and search to the widget gallery if the list is difficult to scan.
- Explain the distinction between widgets, modules, and workflows in concise in-app copy.
- Make imported-module permissions understandable before installation and easy to inspect later.
- Keep the built-in module catalog and README feature list synchronized with the actual registry.

#### 9. Visual consistency

- Review spacing, typography, empty states, loading states, and error states across pages.
- Ensure compact mode, theme, accent, and glass-strength settings apply consistently.
- Check small floating windows and narrow layouts for clipped content and inaccessible controls.
- Prefer restrained animation and provide reduced-motion support for decorative motion.

## Feature ideas — choose selectively

These are candidates, not a requirement to implement all of them. Prefer one or two that match actual daily use.

### Widget ideas

1. **Quick Capture:** a global shortcut to save a thought, URL, or task to the Ideas Vault without changing context.
2. **Focus Log:** record completed timer sessions and show a small weekly summary.
3. **Workflow Status:** show recent runs, failures, and a safe retry action.
4. **Today Timeline:** combine the daily intention, selected tasks, focus sessions, and upcoming workflow runs.
5. **Clipboard Pinboard:** keep a few deliberately saved reusable snippets separate from temporary clipboard history.
6. **File Drop Zone:** accept dropped files and offer clear actions such as open, reveal, pin to launcher, or include in a session snapshot.
7. **Project Pulse:** show one workspace’s next deadline, open tasks, and recent activity.
8. **Battery and Network:** show laptop battery, network state, and connection type when the operating system exposes reliable values.

### Module ideas

- **Daily Review:** summarize completed tasks, focus sessions, captured ideas, and tomorrow’s first action.
- **Session Templates:** save and restore named groups of apps, folders, and URLs, extending Session Snapshot.
- **Snippet Manager:** organize reusable text by tags, with copy and search.
- **Local File Inbox:** track a chosen folder and provide a review queue for new files.

## Ideas to defer unless they solve a real need

- Cloud sync, accounts, collaboration, and social features conflict with the current personal local-first scope and add ongoing operational work.
- A large plugin marketplace is premature until importing, updating, and permission management are well tested.
- More widgets that duplicate existing modules should wait until the distinction and daily use case are clear.
- Avoid implementing every idea in this brief in one pass. Ship small, independently reviewable improvements.

## Verification baseline

At the time this brief was written, `pnpm build` completed successfully, including TypeScript checks and the Vite production build. This does not prove runtime behavior or Rust correctness.

After changes, run the checks appropriate to the files changed. The repository documents these commands:

```powershell
pnpm typecheck
pnpm test
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml
```

Do not claim a check passed unless it was actually run. If the native environment prevents a check, state the limitation.

## Suggested implementation sequence

1. Confirm the current code still has the local-date and workflow cleanup issues; write focused regression tests.
2. Fix local date handling and workflow completion cleanup.
3. Make database restore failure-safe and add Rust regression coverage.
4. Fix widget mutation rollback/error feedback and replace calculator dynamic evaluation.
5. Prevent scheduler overlap and settle trigger behavior while a workflow is active.
6. Choose one dashboard polish improvement and one feature idea based on actual personal use.
7. Run relevant checks, review the diff, and update documentation for behavior changes.

## Definition of done

- The verified P0/P1 issues addressed in the implementation have regression coverage where feasible.
- Existing local user data remains compatible and is not discarded.
- User-facing failures have understandable feedback and do not leave stale UI state.
- Relevant type, frontend, and Rust checks are run and their results are reported accurately.
- The final response lists completed work, checks, and any remaining limitations.
