export const DEFAULT_SECTION = 'overview';

export const DASHBOARD_SECTIONS = Object.freeze([
  Object.freeze({
    id: 'overview',
    label: 'Overview',
    summary: 'Your workspace at a glance, with recent checkpoints and the ReCap workflow.',
  }),
  Object.freeze({
    id: 'projects',
    label: 'Projects',
    summary: 'Group checkpoints by the work they belong to.',
  }),
  Object.freeze({
    id: 'checkpoints',
    label: 'Checkpoints',
    summary: 'Structured snapshots of decisions, progress, and open work.',
  }),
  Object.freeze({
    id: 'compare',
    label: 'Compare',
    summary: 'See what changed between two points in a project.',
  }),
  Object.freeze({
    id: 'settings',
    label: 'Settings / Privacy',
    summary: 'How ReCap stores your data locally, and how to clear it.',
  }),
]);

const SECTION_IDS = new Set(DASHBOARD_SECTIONS.map((section) => section.id));

export function getSectionFromHash(hash = '') {
  const [candidate] = String(hash)
    .replace(/^#\/?/, '')
    .split(/[/?]/)
    .map((part) => part.toLowerCase());

  return SECTION_IDS.has(candidate) ? candidate : DEFAULT_SECTION;
}

export function getHashForSection(sectionId) {
  return `#/${SECTION_IDS.has(sectionId) ? sectionId : DEFAULT_SECTION}`;
}
