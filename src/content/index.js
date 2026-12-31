/**
 * ReCap content script entry point.
 *
 * Milestone 1 only establishes the build pipeline. The marker below lives in
 * the content script's isolated world and confirms that the bundle was
 * injected. Conversation capture is intentionally not implemented yet.
 */
export const RECAP_CONTENT_SCRIPT_VERSION = '0.1.0';

globalThis.__RECAP_CONTENT_SCRIPT__ = Object.freeze({
  version: RECAP_CONTENT_SCRIPT_VERSION,
});
