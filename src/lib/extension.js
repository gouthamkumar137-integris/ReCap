export const DASHBOARD_PAGE = 'dashboard.html';

/**
 * Opens the packaged dashboard page in a new tab.
 *
 * The Chrome API is injectable so this navigation path can be tested without
 * a browser. Returns false when the extension APIs are unavailable (for
 * example, when a page is previewed through the Vite dev server).
 */
export function openDashboardTab(
  chromeApi = globalThis.chrome,
  { hash = '' } = {},
) {
  const getURL = chromeApi?.runtime?.getURL;
  const createTab = chromeApi?.tabs?.create;

  if (typeof getURL !== 'function' || typeof createTab !== 'function') {
    return false;
  }

  const url = getURL(DASHBOARD_PAGE);
  if (!url) {
    return false;
  }

  const normalizedHash =
    hash && hash.startsWith('#') ? hash : hash ? `#${hash}` : '';

  try {
    const result = createTab({ url: `${url}${normalizedHash}` });
    if (result && typeof result.catch === 'function') {
      result.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}
