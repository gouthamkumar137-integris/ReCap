import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(
  readFileSync(new URL('../public/manifest.json', import.meta.url), 'utf8'),
);

const CHATGPT_MATCHES = [
  'https://chatgpt.com/*',
  'https://chat.openai.com/*',
];

describe('public/manifest.json', () => {
  it('declares a minimal Manifest V3 extension without a background worker', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe('ReCap');
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.permissions).toEqual(['storage']);
    expect(manifest.background).toBeUndefined();
    expect(manifest.host_permissions).toEqual(CHATGPT_MATCHES);
  });

  it('injects only the bundled content script on the ChatGPT domains', () => {
    expect(manifest.content_scripts).toEqual([
      {
        matches: CHATGPT_MATCHES,
        js: ['content-script.js'],
        run_at: 'document_idle',
      },
    ]);
  });

  it('references popup and icon assets that exist in the source tree', () => {
    expect(manifest.action.default_popup).toBe('popup.html');
    expect(existsSync(new URL('../popup.html', import.meta.url))).toBe(true);

    const iconPaths = new Set([
      ...Object.values(manifest.icons),
      ...Object.values(manifest.action.default_icon),
    ]);

    for (const iconPath of iconPaths) {
      const iconUrl = new URL(`../public/${iconPath}`, import.meta.url);
      expect(existsSync(iconUrl)).toBe(true);
    }
  });
});
