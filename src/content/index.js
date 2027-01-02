import { CAPTURE_CONVERSATION_MESSAGE } from '../lib/messages.js';
import { captureConversation, serializeExtractionError } from './extract.js';

/**
 * ReCap content script entry point.
 *
 * Runs in the isolated content-script world on ChatGPT domains. It only reads
 * visible conversation messages through DOM extraction when the extension sends
 * an explicit capture message; it never sends data anywhere.
 */
export const RECAP_CONTENT_SCRIPT_VERSION = '0.1.0';

if (
  typeof chrome !== 'undefined' &&
  chrome.runtime &&
  typeof chrome.runtime.onMessage?.addListener === 'function'
) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== CAPTURE_CONVERSATION_MESSAGE) {
      return undefined;
    }

    try {
      const conversation = captureConversation();
      sendResponse({ ok: true, conversation });
    } catch (error) {
      sendResponse({ ok: false, error: serializeExtractionError(error) });
    }

    return false;
  });
}

globalThis.__RECAP_CONTENT_SCRIPT__ = Object.freeze({
  version: RECAP_CONTENT_SCRIPT_VERSION,
});
