import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SECTION,
  DASHBOARD_SECTIONS,
  getHashForSection,
  getSectionFromHash,
} from '../src/dashboard/navigation.js';

describe('dashboard navigation', () => {
  it('defines the five requested sections in sidebar order', () => {
    expect(DASHBOARD_SECTIONS.map(({ id, label }) => ({ id, label }))).toEqual([
      { id: 'overview', label: 'Overview' },
      { id: 'projects', label: 'Projects' },
      { id: 'checkpoints', label: 'Checkpoints' },
      { id: 'compare', label: 'Compare' },
      { id: 'settings', label: 'Settings / Privacy' },
    ]);
  });

  it('resolves known hashes and falls back to overview for unknown values', () => {
    expect(getSectionFromHash('#/projects')).toBe('projects');
    expect(getSectionFromHash('#/settings')).toBe('settings');
    expect(getSectionFromHash('#checkpoints')).toBe('checkpoints');
    expect(getSectionFromHash('#/SETTINGS')).toBe('settings');
    expect(getSectionFromHash('')).toBe(DEFAULT_SECTION);
    expect(getSectionFromHash('#/not-a-section')).toBe('overview');
  });

  it('builds hash links that round-trip for every section', () => {
    for (const section of DASHBOARD_SECTIONS) {
      const hash = getHashForSection(section.id);

      expect(hash).toBe(`#/${section.id}`);
      expect(getSectionFromHash(hash)).toBe(section.id);
    }

    expect(getHashForSection('unknown')).toBe('#/overview');
  });
});
