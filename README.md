# ReCap — AI Conversation Continuity

**SOSC Challenge 3: Open Innovation**

> **Never lose your progress. Continue any AI conversation without starting from zero.**

## Project status

**Milestone 3 — Core working product** is implemented on top of the Milestone 1 project setup and Milestone 2 UI foundation.

The repository currently contains a working local-first extension core:

- React + Vite project written in JavaScript, with the supplied ReCap branding preserved.
- **Conversation capture:** the popup sends a message to the content script on the active ChatGPT tab. The content script extracts visible user and assistant messages from the DOM only (no private ChatGPT APIs), handles missing conversations, duplicates, empty nodes, and unsupported page layouts, and returns an honest error when extraction fails.
- **Checkpoint drafts:** captured conversations become structured local drafts with a title, summary, requirements, constraints, decisions, completed tasks, pending tasks, and unresolved questions. Drafts are generated with deterministic keyword/line heuristics and are clearly marked for user review; they are not AI summarization.
- **Local persistence:** projects, checkpoints, and the pending captured draft are stored with `chrome.storage.local`. Users can create and delete projects, review drafts, create checkpoints manually, view, edit, and delete checkpoints, and see storage errors and empty states.
- **Continuation prompts:** saved checkpoints generate a copy-ready prompt containing project context and only the populated sections (summary, requirements, constraints, decisions, completed tasks, pending tasks, unresolved questions).
- **Dashboard integration:** hash-based navigation for **Overview**, **Projects**, **Checkpoints**, **Compare**, and **Settings / Privacy**, with live workspace counts, recent checkpoints, editing, deletion controls, and a privacy/clear-data section.
- Separate `popup.html` and `dashboard.html` entry points; content script bundled separately as a standalone IIFE.
- Manifest V3 manifest with the same minimal permissions (`storage` only) and ChatGPT host permissions.
- Vitest tests covering DOM extraction, checkpoint generation, local storage operations, continuation prompts, capture flow, manifest/build configuration, navigation, and UI rendering.

**Not implemented yet:** semantic AI summarization, checkpoint comparison (**Compare** is still a placeholder), search, encryption at rest, cloud sync, backend services, analytics, and external AI APIs. There is no background service worker.

Current verification: `npm test` and `npm run build` pass. The capture → review → save → prompt → edit → clear-data workflow was exercised through the Vite browser preview with mocked Chrome APIs and Chrome local storage. The unpacked build has **not** been loaded or tested on live ChatGPT in real Chrome from this environment yet; see [Loading the extension in Chrome](#loading-the-extension-in-chrome).

## Problem

People increasingly use AI assistants like ChatGPT for long-running activities such as software development, studying, research and personal projects.

However, AI conversations have context limitations.

When conversations become too long, users often need to start new chats. Important information gets lost, including:

- Previous decisions.
- Project requirements.
- Completed work.
- Technical configurations.
- User preferences and instructions.
- Unresolved problems.
- Pending tasks.

Users end up repeatedly explaining the same information, wasting time and losing continuity.

## Solution

**ReCap** is a browser extension that preserves important information from ongoing AI conversations and helps users continue their work in new conversations.

Instead of simply storing chat history, ReCap maintains structured checkpoints representing the actual state of a user's work.

The initial workflow:

1. User works with an AI assistant.
2. User captures the current conversation.
3. ReCap helps extract important context into a structured checkpoint.
4. User reviews and saves the checkpoint.
5. ReCap organizes checkpoints by project.
6. When starting a new conversation, the user generates a continuation prompt.
7. The user pastes the prompt into a new AI conversation and continues working.

## Capabilities

| Capability           | Purpose                                             | Status |
| -------------------- | --------------------------------------------------- | ------ |
| Conversation capture | Capture relevant AI conversation messages           | Implemented via DOM extraction on explicit capture |
| Smart checkpoints    | Preserve important context in structured form       | Implemented as deterministic local drafts for review (not AI summarization) |
| Project memory       | Organize information by ongoing projects            | Implemented with local projects and checkpoints |
| Decision history     | Preserve important technical and personal decisions | Implemented as editable checkpoint sections |
| Progress tracking    | Remember completed and pending tasks                | Implemented as editable checkpoint sections |
| Context comparison   | Identify changes between checkpoints                | Planned — Compare section is a placeholder |
| Continuation prompts | Reconstruct context for new conversations           | Implemented with preview and copy actions |
| Memory management    | Edit, search and delete saved information           | Editing/deleting implemented; search planned |

## Product features

- Chrome browser extension.
- ChatGPT conversation capture.
- Structured checkpoint generation.
- Project-based memory organization.
- Checkpoint history.
- Completed and pending task tracking.
- Important decision preservation.
- User instructions and constraints preservation.
- Checkpoint editing and deletion.
- Previous checkpoint comparison.
- One-click continuation prompt generation.
- Local-first storage and privacy.

The key difference:

**ReCap does not simply remember what users discussed. It preserves the state of their ongoing work so they can continue without repeatedly explaining everything.**

## Technology

Actual stack for this repository:

| Area | Choice |
| --- | --- |
| Extension | Chrome Extension Manifest V3 |
| UI | React 19 + Vite 8 |
| Language | JavaScript (JSX for React components) |
| Styling | Plain CSS with shared design tokens |
| Storage | `chrome.storage.local` (browser profile only; not encrypted at rest) |
| Checkpoint generation | Deterministic local keyword/line heuristics; no paid external API, API keys, or external AI service |
| Testing | Vitest |
| Backend | None |

No backend, database, external AI API, authentication, analytics, or remote code is included.

## Getting started

### Prerequisites

- Node.js `^20.19.0 || >=22.12.0` (verified with Node 24.21.0)
- npm (verified with npm 11.19.0)
- Google Chrome for loading the unpacked extension

### Install and verify

```bash
npm install
npm test
npm run build
```

The production build is written to `dist/`.

### Available scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build the popup and dashboard pages, then bundle the content script into `dist/` |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run dev` | Serve the pages in a normal browser for UI work; Chrome extension APIs are unavailable there, so storage/capture show honest errors or require mocked APIs for preview |

## Loading the extension in Chrome

The generated `dist/` directory is the unpacked Chrome extension.

1. Run `npm install` and `npm run build`.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `dist/` folder — not the repository root.
5. Open a conversation on `https://chatgpt.com/` (or `https://chat.openai.com/`) and wait for the page to finish loading.
6. Click the **ReCap** toolbar icon to open the popup.
7. Click **Capture Conversation**. ReCap reads the visible user and assistant messages, stores a local draft, and opens the dashboard on **Checkpoints** for review.
8. Review and edit the draft, choose or create a project, and click **Save checkpoint to project**. The draft is staged locally until it is saved or discarded.
9. In **Checkpoints**, open a saved checkpoint to generate, preview, and copy its continuation prompt. Use **Edit** or **Delete** to manage it.
10. Create projects in **Projects**, inspect privacy details and use **Clear all local data** in **Settings / Privacy**.

Expected result: the complete capture → review → save → continue workflow works locally in the browser. No network requests are made, and data stays in `chrome.storage.local` for this Chrome profile. If the ChatGPT page layout is unsupported or the content script is unavailable, the popup displays a specific error instead of saving junk data.

Manual Chrome verification status: **pending** in this environment (no Chrome/Chromium runtime available here).

## Project structure

```text
.
├── public/
│   ├── branding/
│   │   └── recap-logo.png      # Supplied ReCap logo sheet, copied unchanged
│   ├── icons/                  # Extension icons cropped from the supplied logo (16, 32, 48, 128 px)
│   └── manifest.json           # Manifest V3 source, copied to dist/
├── src/
│   ├── content/
│   │   ├── extract.js          # DOM-only visible message extraction and errors
│   │   └── index.js            # Content script entry and capture message listener
│   ├── dashboard/
│   │   ├── components/
│   │   │   ├── CheckpointForm.jsx
│   │   │   ├── DashboardIcon.jsx
│   │   │   └── EmptyState.jsx
│   │   ├── hooks/
│   │   │   └── useWorkspace.js # Loads local projects/checkpoints and exposes actions
│   │   ├── views/
│   │   │   ├── CheckpointsView.jsx
│   │   │   ├── CompareView.jsx
│   │   │   ├── OverviewView.jsx
│   │   │   ├── ProjectsView.jsx
│   │   │   └── SettingsView.jsx
│   │   ├── Dashboard.jsx       # Dashboard shell and hash navigation listener
│   │   ├── dashboard.css
│   │   ├── main.jsx
│   │   └── navigation.js       # Section metadata and hash helpers
│   ├── lib/
│   │   ├── capture-flow.js     # Popup -> ChatGPT tab capture -> draft staging
│   │   ├── checkpoint.js       # Deterministic draft generation and list helpers
│   │   ├── continuation-prompt.js # Continuation prompt builder
│   │   ├── extension.js        # chrome.tabs helper for opening the dashboard
│   │   ├── format.js           # Date/count/text formatting helpers
│   │   ├── messages.js         # Chrome message type and dashboard hash constants
│   │   └── storage.js          # chrome.storage.local workspace, CRUD, draft staging
│   ├── popup/
│   │   ├── Popup.jsx           # Capture action and dashboard launcher
│   │   ├── popup.css
│   │   └── main.jsx
│   └── styles/
│       └── base.css            # Shared reset, dark theme tokens, and button styles
├── tests/
│   ├── build-config.test.js        # Entry points and content-script build checks
│   ├── capture-flow.test.js        # Popup capture messaging and draft staging
│   ├── checkpoint.test.js          # Deterministic draft generation and helpers
│   ├── continuation-prompt.test.js # Prompt content and empty-section omission
│   ├── dashboard-navigation.test.js # Section metadata and hash routing helpers
│   ├── extension-navigation.test.js # Popup-to-dashboard tab opening helper
│   ├── extraction.test.js          # DOM extraction, duplicates, and errors
│   ├── manifest.test.js            # Permissions, hosts, and asset checks
│   ├── storage.test.js             # Projects, checkpoints, drafts, clear, errors
│   └── ui-foundation.test.jsx      # Server-rendered popup and dashboard checks
├── dashboard.html              # Dashboard page entry
├── popup.html                  # Popup page entry
├── vite.config.js              # React multi-page build
├── vite.content.config.js      # Standalone content-script IIFE build
├── vitest.config.js            # Test runner configuration
└── package.json
```

## Branding and interface

- The supplied ReCap logo sheet is stored unchanged at `public/branding/recap-logo.png` and displayed in the popup and dashboard sidebar at its original aspect ratio.
- The extension icons in `public/icons/` are scaled crops of the supplied icon mark. No logo element was redrawn, recoloured, or redesigned.
- The interface follows the supplied dark navy, white, teal, and blue-violet identity using plain CSS. It uses no external fonts, icon libraries, animations, or decorative gradients.
- Dashboard navigation uses hash URLs (`#/overview`, `#/projects`, `#/checkpoints`, `#/compare`, `#/settings`) so the selected section survives a refresh and works with the browser's Back and Forward buttons.
- Public assets are referenced from the extension root (for example `/branding/recap-logo.png`), which resolves correctly inside `chrome-extension://<id>/` pages.
- Captured drafts open the dashboard on `#/checkpoints`, keep the visual language of the existing UI, and clearly label drafts as local heuristic output requiring review.

## How the build works

The build has two stages, run in order by `npm run build`:

1. **Pages:** Vite builds `popup.html` and `dashboard.html` with React, empties `dist/`, and copies `public/` (including `manifest.json`, branding, and icons).
2. **Content script:** A second Vite build uses `vite.content.config.js` to bundle `src/content/index.js` (including DOM extraction and the capture message listener) as a single IIFE named `content-script.js`. It does not empty `dist/` and does not copy `public/` again.

Content scripts cannot load ES-module chunks from the extension, so the content script is deliberately kept separate from the React bundle. No CRXJS plugin is required.

Generated structure:

```text
dist/
├── manifest.json
├── popup.html
├── dashboard.html
├── content-script.js
├── icons/
└── assets/                     # Hashed page scripts and styles
```

`dist/` and `node_modules/` are ignored by Git and should not be committed.

## Manifest and permissions

`public/manifest.json` declares:

- **Manifest V3** with extension name **ReCap**.
- **`storage` permission only** for Chrome APIs, used for `chrome.storage.local`.
- **Host permissions** limited to `https://chatgpt.com/*` and `https://chat.openai.com/*`.
- **One content script**, `content-script.js`, injected on those same ChatGPT origins at `document_idle`.
- **No background service worker**, no `<all_urls>` access, no `tabs` or `scripting` permission.
- The popup uses `chrome.tabs.query` for the active tab and `chrome.tabs.sendMessage` to reach the injected content script; host permissions cover the ChatGPT origin, so no `tabs` permission is needed. The content script reads visible DOM messages only after an explicit capture message.

## Roadmap

| Milestone | Task | Deliverable | Status |
| --- | --- | --- | --- |
| M1 | Project setup | GitHub repository + development environment | Done |
| M2 | Extension foundation | Working Chrome extension + navigation | Done |
| M3 | Core working product | DOM capture, deterministic checkpoint drafts, local projects/checkpoints CRUD, continuation prompts, integrated UI | Done |
| M4 | Smart checkpoints | Improved checkpoint generation and validation | Planned |
| M5 | Local memory UX | Search and further project/checkpoint organization | Planned |
| M6 | Context continuation | Prompt customization and enhanced continuation workflow | Planned |
| M7 | Checkpoint comparison | Identify changes between previous and current project states | Planned |
| M8 | Testing and CI | Meaningful automated tests + GitHub Actions | Planned |
| M9 | Documentation and submission | README + screenshots + demonstration video + installation instructions | Planned |

## Development principles

- Build the core workflow before optional features.
- Keep everything local-first and do not transmit private conversation data to external servers.
- Do not add paid APIs, unnecessary dependencies, or a backend unless genuinely required.
- Keep code modular and understandable.
- Build one milestone at a time, verify each change, and maintain meaningful Git commits.
- Do not claim a feature works without testing it.

## Privacy

ReCap is designed to be local-first. The Milestone 3 build makes no network requests, contains no analytics or trackers, and does not send conversation data to any server, paid API, or external AI service.

The content script reads visible user and assistant messages from the current ChatGPT DOM only when the user clicks **Capture Conversation** in the popup. A deterministic checkpoint draft is generated locally and staged in `chrome.storage.local` until the user saves it as a checkpoint, discards it, or clears local data.

Projects, checkpoints, and pending drafts are stored only in `chrome.storage.local` in this Chrome profile and are not synced to Google. Local extension storage is **not encrypted at rest**; anyone with access to this browser profile can read saved data, so avoid capturing secrets. No encryption is claimed.
