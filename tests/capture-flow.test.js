import { describe, expect, it, vi } from 'vitest';
import {
  CaptureFlowError,
  captureActiveConversation,
  stageCaptureForReview,
} from '../src/lib/capture-flow.js';
import { CAPTURE_CONVERSATION_MESSAGE } from '../src/lib/messages.js';
import { readPendingDraft } from '../src/lib/storage.js';

const CONVERSATION = {
  title: 'Plan',
  url: 'https://chatgpt.com/c/abc',
  capturedAt: '2027-01-01T10:00:00.000Z',
  messages: [
    { role: 'user', text: 'Decision: use React.' },
    { role: 'assistant', text: "I've implemented the header." },
  ],
};

function createChrome({
  tabs = [{ id: 7, url: 'https://chatgpt.com/c/abc' }],
  queryError,
  sendResponse = { ok: true, conversation: CONVERSATION },
  sendError,
} = {}) {
  const store = new Map();
  const chromeApi = {
    tabs: {
      query: vi.fn(async () => {
        if (queryError) {
          throw queryError;
        }
        return tabs;
      }),
      sendMessage: vi.fn(async () => {
        if (sendError) {
          throw sendError;
        }
        return sendResponse;
      }),
    },
    storage: {
      local: {
        async get(key) {
          return store.has(key) ? { [key]: store.get(key) } : {};
        },
        async set(values) {
          for (const [key, value] of Object.entries(values)) {
            store.set(key, value);
          }
        },
        async remove(key) {
          for (const itemKey of Array.isArray(key) ? key : [key]) {
            store.delete(itemKey);
          }
        },
      },
    },
  };

  return { chromeApi, store };
}

describe('capture flow', () => {
  it('sends a capture message to the active ChatGPT tab and returns the conversation', async () => {
    const { chromeApi } = createChrome();

    const result = await captureActiveConversation(chromeApi);

    expect(result).toEqual(CONVERSATION);
    expect(chromeApi.tabs.query).toHaveBeenCalledWith({
      active: true,
      currentWindow: true,
    });
    expect(chromeApi.tabs.sendMessage).toHaveBeenCalledWith(7, {
      type: CAPTURE_CONVERSATION_MESSAGE,
    });
  });

  it('stages a generated draft in local storage for review', async () => {
    const { chromeApi } = createChrome();
    const now = new Date('2027-01-02T00:00:00.000Z');

    const draft = await stageCaptureForReview(chromeApi, { now });
    const pending = await readPendingDraft(chromeApi);

    expect(draft.isDraft).toBe(true);
    expect(draft.title).toBe('Plan');
    expect(draft.decisions).toEqual(['Use React.']);
    expect(draft.completedTasks).toEqual([
      "I've implemented the header.",
    ]);
    expect(pending).toMatchObject({
      title: 'Plan',
      isDraft: true,
      pendingSavedAt: expect.any(String),
    });
  });

  it('explains when the active tab is not a ChatGPT conversation', async () => {
    const { chromeApi } = createChrome({
      tabs: [{ id: 3, url: 'https://example.com/' }],
    });

    await expect(stageCaptureForReview(chromeApi)).rejects.toMatchObject({
      name: 'CaptureFlowError',
      code: 'NOT_CHATGPT_TAB',
      message: expect.stringContaining('chatgpt.com'),
    });
    expect(chromeApi.tabs.sendMessage).not.toHaveBeenCalled();
  });

  it('handles a missing content script and extraction errors', async () => {
    const missingScript = createChrome({
      sendError: new Error('Could not establish connection. Receiving end does not exist.'),
    });
    await expect(
      captureActiveConversation(missingScript.chromeApi),
    ).rejects.toMatchObject({
      code: 'CONTENT_SCRIPT_UNAVAILABLE',
      message: expect.stringContaining('Reload the ChatGPT tab'),
    });

    const extractionFailure = createChrome({
      sendResponse: {
        ok: false,
        error: { code: 'NO_MESSAGES', message: 'No readable messages were found.' },
      },
    });
    await expect(
      captureActiveConversation(extractionFailure.chromeApi),
    ).rejects.toMatchObject({
      code: 'NO_MESSAGES',
      message: 'No readable messages were found.',
    });
  });

  it('reports missing extension APIs, empty responses, and query failures', async () => {
    await expect(captureActiveConversation(undefined)).rejects.toBeInstanceOf(
      CaptureFlowError,
    );
    await expect(
      captureActiveConversation({
        tabs: { query: vi.fn(async () => []), sendMessage: vi.fn() },
      }),
    ).rejects.toMatchObject({ code: 'NO_ACTIVE_TAB' });

    const emptyResponse = createChrome({
      sendResponse: { ok: true, conversation: { messages: [] } },
    });
    await expect(
      captureActiveConversation(emptyResponse.chromeApi),
    ).rejects.toMatchObject({ code: 'CAPTURE_FAILED' });

    const queryFailure = createChrome({ queryError: new Error('tab query failed') });
    await expect(
      captureActiveConversation(queryFailure.chromeApi),
    ).rejects.toMatchObject({ code: 'TAB_QUERY_FAILED' });
  });
});
