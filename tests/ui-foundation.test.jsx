import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Dashboard from '../src/dashboard/Dashboard.jsx';
import {
  DASHBOARD_SECTIONS,
  getHashForSection,
} from '../src/dashboard/navigation.js';
import CheckpointsView from '../src/dashboard/views/CheckpointsView.jsx';
import SettingsView from '../src/dashboard/views/SettingsView.jsx';
import { DRAFT_NOTICE } from '../src/lib/checkpoint.js';
import Popup from '../src/popup/Popup.jsx';

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findButton(html, label) {
  const pattern = new RegExp(`<button[^>]*>${escapeRegExp(label)}</button>`);

  return html.match(pattern)?.[0] ?? '';
}

const noopActions = {
  addProject: async () => {},
  removeProject: async () => {},
  addCheckpoint: async () => {},
  editCheckpoint: async () => {},
  removeCheckpoint: async () => {},
  discardPendingDraft: async () => {},
  clearAllData: async () => {},
  refresh: async () => {},
};

describe('Popup foundation', () => {
  const html = renderToStaticMarkup(<Popup />);

  it('renders the supplied ReCap logo and a short product description', () => {
    expect(html).toContain('src="/branding/recap-logo.png"');
    expect(html).toContain('alt="ReCap"');
    expect(html).toContain('AI Conversation Continuity');
    expect(html).toContain('review a structured draft');
  });

  it('shows an enabled capture action, dashboard action, and honest local-draft status', () => {
    const captureButton = findButton(html, 'Capture Conversation');
    const dashboardButton = findButton(html, 'Open dashboard');

    expect(captureButton).toContain('aria-describedby="capture-status"');
    expect(captureButton).not.toBe('');
    expect(captureButton).not.toContain('disabled');
    expect(dashboardButton).not.toBe('');
    expect(dashboardButton).not.toContain('disabled');

    expect(html).toContain('Local capture and drafts.');
    expect(html).toContain('not AI summarization');
    expect(html).not.toContain('Capture is not available yet.');
  });
});

describe('Dashboard foundation', () => {
  const html = renderToStaticMarkup(<Dashboard />);

  it('renders the ReCap logo and a navigation link for every section', () => {
    expect(html).toContain('src="/branding/recap-logo.png"');
    expect(html).toContain('alt="ReCap"');
    expect(html).toContain('aria-label="Dashboard sections"');

    for (const section of DASHBOARD_SECTIONS) {
      expect(html).toContain(`href="${getHashForSection(section.id)}"`);
      expect(html).toContain(section.label);
    }
  });

  it('marks only Overview as current and renders the server-side loading state', () => {
    const currentLinks = [
      ...html.matchAll(
        /<a[^>]*aria-current="page"[^>]*>([\s\S]*?)<\/a>/g,
      ),
    ];

    expect(currentLinks).toHaveLength(1);
    expect(currentLinks[0][1]).toContain('Overview');
    expect(html).toContain('Loading workspace');
    expect(html).toContain('Loading saved data');
  });
});

describe('Checkpoint review view', () => {
  it('shows a captured draft with review notice and create-project option', () => {
    const html = renderToStaticMarkup(
      <CheckpointsView
        workspace={{
          loading: false,
          error: '',
          projects: [],
          checkpoints: [],
          pendingDraft: {
            isDraft: true,
            notice: DRAFT_NOTICE,
            title: 'Launch plan',
            summary: 'Draft summary',
            requirements: ['Dark mode'],
            constraints: [],
            decisions: ['Use React'],
            completedTasks: [],
            pendingTasks: ['Add tests'],
            unresolvedQuestions: [],
            source: { messageCount: 4 },
            generatedAt: '2027-01-02T00:00:00.000Z',
          },
        }}
        actions={noopActions}
      />,
    );

    expect(html).toContain('Review before saving');
    expect(html).toContain('Draft · not saved');
    expect(html).toContain('Generated locally from simple keyword');
    expect(html).toContain('Save checkpoint to project');
    expect(html).toContain('Create first project');
    expect(html).toContain('Launch plan');
    expect(html).toContain('Use React');
  });

  it('shows an empty state when no checkpoints or drafts exist', () => {
    const html = renderToStaticMarkup(
      <CheckpointsView
        workspace={{
          loading: false,
          error: '',
          projects: [],
          checkpoints: [],
          pendingDraft: null,
        }}
        actions={noopActions}
      />,
    );

    expect(html).toContain('No checkpoints yet');
    expect(html).toContain('saved only after you review and confirm');
  });
});

describe('Settings privacy view', () => {
  it('states local storage and no encryption honestly', () => {
    const html = renderToStaticMarkup(
      <SettingsView
        workspace={{
          loading: false,
          error: '',
          projects: [{ id: 'p1', name: 'Site' }],
          checkpoints: [{ id: 'c1' }],
          pendingDraft: null,
        }}
        actions={noopActions}
      />,
    );

    expect(html).toContain('Local-only, not encrypted.');
    expect(html).toContain('1 project and 1 checkpoint');
    expect(html).toContain('not encrypted at rest');
    expect(html).toContain('Clear all local data');
  });
});
