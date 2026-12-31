We are building **ThreadKeep — AI Conversation Continuity** for the SOSC Challenge 3: Open Innovation.

This is the project concept we have finalized. Follow it closely.

# 1. Project vision

**ThreadKeep — Never lose your progress. Continue any AI conversation without starting from zero.**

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

ThreadKeep is a browser extension that preserves important information from ongoing AI conversations and helps users continue their work in new conversations.

Instead of simply storing chat history, ThreadKeep maintains structured checkpoints representing the actual state of a user's work.

The initial workflow:

1. User works with an AI assistant.
2. User captures the current conversation.
3. ThreadKeep helps extract important context into a structured checkpoint.
4. User reviews and saves the checkpoint.
5. ThreadKeep organizes checkpoints by project.
6. When starting a new conversation, the user generates a continuation prompt.
7. The user pastes the prompt into a new AI conversation and continues working.

# 2. Planned capabilities

| Capability | Purpose |
|---|---|
| Conversation capture | Capture relevant AI conversation messages |
| Smart checkpoints | Preserve important context in structured form |
| Project memory | Organize information by ongoing projects |
| Decision history | Preserve important technical and personal decisions |
| Progress tracking | Remember completed and pending tasks |
| Context comparison | Identify changes between checkpoints |
| Continuation prompts | Reconstruct context for new conversations |
| Memory management | Edit, search and delete saved information |

# 3. Product features

Our planned features include:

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

ThreadKeep doesn't simply remember what users discussed. It preserves the state of their ongoing work so they can continue without repeatedly explaining everything.

# 4. Technology preferences

- Browser extension: Chrome Extension Manifest V3.
- Frontend: React + Vite.
- Language: JavaScript.
- Styling: CSS or Tailwind CSS.
- Storage: Chrome Storage API.
- AI processing: Structured extraction using the existing AI conversation, without requiring a paid external API.
- Testing: Vitest.
- Automation: GitHub Actions.
- Backend: Python + FastAPI, only if genuinely required.

Do not introduce unnecessary technologies.

Prioritize local-first architecture. Private conversation data should not be transmitted to external servers in the initial MVP.

# 5. Overall roadmap

Follow these milestones in order:

| Milestone | Task | Deliverable |
|---|---|---|
| M1 | Project setup | GitHub repository + development environment |
| M2 | Extension foundation | Working Chrome extension + navigation |
| M3 | Conversation capture | Extract messages from supported ChatGPT conversations |
| M4 | Smart checkpoints | Generate and validate structured checkpoints |
| M5 | Local memory | Save, organize, edit and delete checkpoints |
| M6 | Context continuation | Generate prompts to resume previous conversations |
| M7 | Checkpoint comparison | Identify changes between previous and current project states |
| M8 | Testing and CI | Meaningful automated tests + GitHub Actions |
| M9 | Documentation and submission | README + screenshots + demonstration video + deployment/installation instructions |

# 6. Development rules

- This is a solo student project.
- The available development time for the initial submission is approximately 4 hours.
- Build a genuinely useful and functional product.
- Prioritize the core workflow over unnecessary features.
- Avoid overengineering.
- Do not introduce paid APIs or unnecessary external dependencies.
- Do not build a complicated backend unless required.
- Keep conversation data private.
- Keep code modular and understandable.
- Explain important technical decisions.
- Build one milestone at a time.
- Do not generate the entire project in one response.
- Ask for approval before moving to the next milestone.
- Do not claim features work without testing them.
- Verify the extension actually loads and functions in Chrome.
- Include at least two meaningful automated tests.
- Maintain meaningful Git commits.
- Create a professional README with installation and usage instructions.

# 7. Your immediate task

We are currently at the planning stage.

First:

1. Inspect the existing project directory.
2. Recommend the simplest suitable architecture.
3. Explain the Chrome extension architecture and Manifest V3 components.
4. Explain how conversation messages will be extracted reliably from ChatGPT.
5. Explain how structured checkpoints will be generated without depending on a paid external LLM API.
6. Explain how checkpoints will be stored securely using local storage.
7. Explain how continuation prompts will be generated.
8. Identify which features require external AI services and which can work locally.
9. Identify technical limitations, browser restrictions and potential failure cases.
10. Break Milestone 2 into small implementation tasks.

Do not create or modify any files yet.

Do not start implementation until I approve the architecture.

Keep the planning concise, technically accurate and practical for a four-hour development window.