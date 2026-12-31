# ReCap — AI Conversation Continuity

**SOSC Challenge 3: Open Innovation**

> **Never lose your progress. Continue any AI conversation without starting from zero.**

## Project status

**Milestone 1 — Project foundation** is implemented.

The repository currently contains a buildable Chrome extension shell:

- React + Vite project written in JavaScript.
- Separate `popup.html` and `dashboard.html` entry points.
- Content script bundled separately as a standalone IIFE.
- Manifest V3 manifest with narrow permissions.
- Vitest test setup with foundation tests.
- Placeholder popup and dashboard shells.

**Not implemented yet:** conversation capture, checkpoint generation, Chrome storage, project memory, continuation prompts, checkpoint comparison, editing, deletion, and search. The popup has no working product actions yet, and the content script does not read page content. There is no background service worker and no backend.

Milestone 1 verification: `npm test` and `npm run build` pass. A manual Chrome load smoke test is still pending; see [Loading the extension in Chrome](#loading-the-extension-in-chrome).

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

## Planned capabilities

| Capability           | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| Conversation capture | Capture relevant AI conversation messages           |
| Smart checkpoints    | Preserve important context in structured form       |
| Project memory       | Organize information by ongoing projects            |
| Decision history     | Preserve important technical and personal decisions |
| Progress tracking    | Remember completed and pending tasks                |
| Context comparison   | Identify changes between checkpoints                |
| Continuation prompts | Reconstruct context for new conversations           |
| Memory management    | Edit, search and delete saved information           |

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
| Planned storage | Chrome Storage API (`storage` permission is declared; not used yet) |
| Planned AI processing | Local structured drafts plus optional extraction through the current ChatGPT conversation; no paid external API or API keys |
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
| `npm run dev` | Serve the page shells in a normal browser for UI work; this does **not** load the extension |

## Loading the extension in Chrome

The generated `dist/` directory is the unpacked Chrome extension.

1. Run `npm install` and `npm run build`.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `dist/` folder — not the repository root.
5. Click the **ReCap** toolbar icon to open `popup.html`.
6. Find the extension ID on `chrome://extensions` and open `chrome-extension://<extension-id>/dashboard.html` in a new tab to view the dashboard shell.

Expected Milestone 1 result: the popup and dashboard show their placeholder shells. Capture, storage, navigation, and memory features are not part of this milestone.

## Project structure

```text
.
├── public/
│   ├── icons/                  # Extension icons (16, 32, 48, 128 px)
│   └── manifest.json           # Manifest V3 source, copied to dist/
├── src/
│   ├── content/
│   │   └── index.js            # Content script entry (no capture yet)
│   ├── dashboard/
│   │   ├── Dashboard.jsx       # Placeholder dashboard shell
│   │   ├── dashboard.css
│   │   └── main.jsx
│   ├── popup/
│   │   ├── Popup.jsx           # Placeholder popup shell
│   │   ├── popup.css
│   │   └── main.jsx
│   └── styles/
│       └── base.css            # Shared reset and design tokens
├── tests/
│   ├── build-config.test.js    # Entry points and content-script build checks
│   └── manifest.test.js        # Permissions, hosts and asset checks
├── dashboard.html              # Dashboard page entry
├── popup.html                  # Popup page entry
├── vite.config.js              # React multi-page build
├── vite.content.config.js      # Standalone content-script IIFE build
├── vitest.config.js            # Test runner configuration
└── package.json
```

## How the build works

The build has two stages, run in order by `npm run build`:

1. **Pages:** Vite builds `popup.html` and `dashboard.html` with React, empties `dist/`, and copies `public/` (including `manifest.json` and icons).
2. **Content script:** A second Vite build uses `vite.content.config.js` to bundle `src/content/index.js` as a single IIFE named `content-script.js`. It does not empty `dist/` and does not copy `public/` again.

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
- **`storage` permission only** for Chrome APIs.
- **Host permissions** limited to `https://chatgpt.com/*` and `https://chat.openai.com/*`.
- **One content script**, `content-script.js`, injected on those same ChatGPT origins at `document_idle`.
- **No background service worker**, no `<all_urls>` access, no `tabs` or `scripting` permission.

## Roadmap

| Milestone | Task | Deliverable | Status |
| --- | --- | --- | --- |
| M1 | Project setup | GitHub repository + development environment | Done |
| M2 | Extension foundation | Working Chrome extension + navigation | Planned |
| M3 | Conversation capture | Extract messages from supported ChatGPT conversations | Planned |
| M4 | Smart checkpoints | Generate and validate structured checkpoints | Planned |
| M5 | Local memory | Save, organize, edit and delete checkpoints | Planned |
| M6 | Context continuation | Generate prompts to resume previous conversations | Planned |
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

ReCap is designed to be local-first. The Milestone 1 build makes no network requests, contains no analytics, and does not read or store conversation data. The content script only declares a harmless version marker in its isolated world.

Future checkpoint data is planned for `chrome.storage.local`, which stays in the browser profile and is not synced to Google. Local extension storage is not encrypted at rest; this limitation will be documented clearly when storage is implemented.
