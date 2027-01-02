import { isSupportedChatGptUrl } from '../content/extract.js';
import { generateCheckpointDraft } from './checkpoint.js';
import { CAPTURE_CONVERSATION_MESSAGE } from './messages.js';
import { savePendingDraft } from './storage.js';

export class CaptureFlowError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CaptureFlowError';
    this.code = code;
  }
}

function describeError(error) {
  return error instanceof Error && error.message ? error.message : String(error);
}

/**
 * Sends a capture request to the content script in the active ChatGPT tab.
 * Uses Chrome's tabs messaging API; no page data leaves the browser.
 */
export async function captureActiveConversation(
  chromeApi = globalThis.chrome,
) {
  const queryTabs = chromeApi?.tabs?.query;
  const sendMessage = chromeApi?.tabs?.sendMessage;

  if (typeof queryTabs !== 'function' || typeof sendMessage !== 'function') {
    throw new CaptureFlowError(
      'EXTENSION_UNAVAILABLE',
      'Capture only works from the installed ReCap extension.',
    );
  }

  let tabs;
  try {
    tabs = await queryTabs({ active: true, currentWindow: true });
  } catch (error) {
    throw new CaptureFlowError(
      'TAB_QUERY_FAILED',
      `ReCap could not inspect the active tab: ${describeError(error)}`,
    );
  }

  const tab = Array.isArray(tabs) ? tabs[0] : null;
  if (!tab?.id) {
    throw new CaptureFlowError(
      'NO_ACTIVE_TAB',
      'Open a ChatGPT conversation tab, then try capturing again.',
    );
  }

  if (!isSupportedChatGptUrl(tab.url)) {
    throw new CaptureFlowError(
      'NOT_CHATGPT_TAB',
      'Open a ChatGPT conversation on chatgpt.com, then try capturing again.',
    );
  }

  let response;
  try {
    response = await sendMessage(tab.id, {
      type: CAPTURE_CONVERSATION_MESSAGE,
    });
  } catch (error) {
    const message = describeError(error);
    if (/Receiving end does not exist|Could not establish connection/i.test(message)) {
      throw new CaptureFlowError(
        'CONTENT_SCRIPT_UNAVAILABLE',
        'ReCap could not reach the ChatGPT page. Reload the ChatGPT tab and try again.',
      );
    }

    throw new CaptureFlowError(
      'CAPTURE_FAILED',
      `ReCap could not capture this conversation: ${message}`,
    );
  }

  if (!response || typeof response !== 'object') {
    throw new CaptureFlowError(
      'CAPTURE_FAILED',
      'The ChatGPT page did not return a capture result. Reload the tab and try again.',
    );
  }

  if (!response.ok) {
    throw new CaptureFlowError(
      response.error?.code ?? 'CAPTURE_FAILED',
      response.error?.message ??
        'ReCap could not capture this conversation. Reload the ChatGPT tab and try again.',
    );
  }

  const conversation = response.conversation;
  if (
    !conversation ||
    typeof conversation !== 'object' ||
    !Array.isArray(conversation.messages) ||
    conversation.messages.length === 0
  ) {
    throw new CaptureFlowError(
      'CAPTURE_FAILED',
      'No readable messages were returned from the ChatGPT page.',
    );
  }

  return conversation;
}

/**
 * Captures the active conversation, builds a deterministic checkpoint draft,
 * and stages it in chrome.storage.local for review in the dashboard.
 */
export async function stageCaptureForReview(
  chromeApi = globalThis.chrome,
  { now = new Date() } = {},
) {
  const conversation = await captureActiveConversation(chromeApi);

  let draft;
  try {
    draft = generateCheckpointDraft(conversation, { now });
  } catch (error) {
    throw new CaptureFlowError(
      'CHECKPOINT_FAILED',
      `ReCap could not build a checkpoint draft: ${describeError(error)}`,
    );
  }

  try {
    await savePendingDraft(draft, chromeApi);
  } catch (error) {
    throw new CaptureFlowError(
      error?.code ?? 'STORAGE_FAILED',
      error?.message ?? 'ReCap could not save the captured draft locally.',
    );
  }

  return draft;
}
