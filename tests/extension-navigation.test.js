import { describe, expect, it, vi } from 'vitest';
import { DASHBOARD_PAGE, openDashboardTab } from '../src/lib/extension.js';

describe('openDashboardTab', () => {
  it('opens the packaged dashboard page in a new tab', () => {
    const getURL = vi.fn((path) => `chrome-extension://recap-test/${path}`);
    const create = vi.fn();
    const chromeApi = { runtime: { getURL }, tabs: { create } };

    expect(openDashboardTab(chromeApi)).toBe(true);
    expect(DASHBOARD_PAGE).toBe('dashboard.html');
    expect(getURL).toHaveBeenCalledWith('dashboard.html');
    expect(create).toHaveBeenCalledWith({
      url: 'chrome-extension://recap-test/dashboard.html',
    });
  });

  it('appends an optional hash to the dashboard URL', () => {
    const create = vi.fn();
    const chromeApi = {
      runtime: { getURL: (path) => `chrome-extension://recap-test/${path}` },
      tabs: { create },
    };

    expect(
      openDashboardTab(chromeApi, { hash: '#/checkpoints' }),
    ).toBe(true);
    expect(create).toHaveBeenCalledWith({
      url: 'chrome-extension://recap-test/dashboard.html#/checkpoints',
    });
  });

  it('does not open a tab when no extension URL can be resolved', () => {
    const create = vi.fn();

    expect(
      openDashboardTab({
        runtime: { getURL: () => undefined },
        tabs: { create },
      }),
    ).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });

  it('returns false when Chrome extension APIs are unavailable', () => {
    expect(openDashboardTab(undefined)).toBe(false);
    expect(openDashboardTab({})).toBe(false);
    expect(openDashboardTab({ runtime: {}, tabs: {} })).toBe(false);
  });
});
