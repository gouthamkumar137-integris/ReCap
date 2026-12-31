import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import pageConfig from '../vite.config.js';
import contentConfig from '../vite.content.config.js';

describe('Vite extension build configuration', () => {
  it('registers popup and dashboard as separate page entry points', () => {
    const inputs = pageConfig.build.rollupOptions.input;

    expect(Object.keys(inputs).sort()).toEqual(['dashboard', 'popup']);
    expect(inputs.popup).toBe(
      fileURLToPath(new URL('../popup.html', import.meta.url)),
    );
    expect(inputs.dashboard).toBe(
      fileURLToPath(new URL('../dashboard.html', import.meta.url)),
    );

    for (const htmlPath of Object.values(inputs)) {
      expect(existsSync(htmlPath)).toBe(true);
    }

    expect(pageConfig.build.outDir).toBe('dist');
    expect(pageConfig.build.emptyOutDir).toBe(true);
  });

  it('emits the content script as one IIFE without clearing the page build', () => {
    const { lib, outDir, emptyOutDir } = contentConfig.build;

    expect(lib.formats).toEqual(['iife']);
    expect(lib.fileName('iife', 'content-script')).toBe('content-script.js');
    expect(lib.entry).toBe(
      fileURLToPath(new URL('../src/content/index.js', import.meta.url)),
    );
    expect(existsSync(lib.entry)).toBe(true);
    expect(outDir).toBe('dist');
    expect(emptyOutDir).toBe(false);
    expect(contentConfig.publicDir).toBe(false);
  });
});
