import { describe, expect, it } from 'vitest';
import {
  DRAFT_NOTICE,
  generateCheckpointDraft,
  itemsToLines,
  linesToItems,
  normalizeCheckpointItems,
} from '../src/lib/checkpoint.js';

const NOW = new Date('2027-01-02T03:04:05.000Z');

const CONVERSATION = {
  title: 'Launch plan',
  url: 'https://chatgpt.com/c/abc',
  capturedAt: '2027-01-01T10:00:00.000Z',
  messages: [
    {
      role: 'user',
      text: [
        'We need a dark mode landing page.',
        'Decision: we will use React.',
        'Must not add a backend.',
        'TODO: add a contact form.',
        'Should we support mobile?',
      ].join('\n'),
    },
    {
      role: 'assistant',
      text: [
        "I've implemented the header and fixed the navigation.",
        "Let's use CSS variables for theming.",
        'Next step: add tests.',
        'What is the deadline?',
      ].join('\n'),
    },
  ],
};

describe('generateCheckpointDraft', () => {
  it('builds a structured, explicitly marked draft from deterministic rules', () => {
    const draft = generateCheckpointDraft(CONVERSATION, { now: NOW });

    expect(draft.isDraft).toBe(true);
    expect(draft.notice).toBe(DRAFT_NOTICE);
    expect(draft.generatedAt).toBe(NOW.toISOString());
    expect(draft.title).toBe('Launch plan');
    expect(draft.summary).toContain('Launch plan');
    expect(draft.summary).toContain('2 captured messages');
    expect(draft.summary).toContain('1 from you');
    expect(draft.summary).toContain('1 from the assistant');

    expect(draft.requirements).toContain('We need a dark mode landing page.');
    expect(draft.constraints).toContain('Must not add a backend.');
    expect(draft.decisions).toContain('We will use React.');
    expect(draft.decisions).toContain(
      "Let's use CSS variables for theming.",
    );
    expect(draft.completedTasks).toContain(
      "I've implemented the header and fixed the navigation.",
    );
    expect(draft.pendingTasks).toContain('Add a contact form.');
    expect(draft.pendingTasks).toContain('Add tests.');
    expect(draft.unresolvedQuestions).toContain('Should we support mobile?');
    expect(draft.unresolvedQuestions).toContain('What is the deadline?');
    expect(draft.source).toEqual({
      title: 'Launch plan',
      url: 'https://chatgpt.com/c/abc',
      capturedAt: '2027-01-01T10:00:00.000Z',
      messageCount: 2,
    });
  });

  it('is deterministic for the same conversation and timestamp', () => {
    const first = generateCheckpointDraft(CONVERSATION, { now: NOW });
    const second = generateCheckpointDraft(CONVERSATION, { now: NOW });

    expect(second).toEqual(first);
  });

  it('keeps empty sections as empty arrays and reports no detected cues', () => {
    const draft = generateCheckpointDraft(
      {
        title: '',
        messages: [
          { role: 'user', text: 'Hello there.' },
          { role: 'assistant', text: 'Hi there.' },
        ],
      },
      { now: NOW },
    );

    expect(draft.title).toBe('Untitled conversation');
    expect(draft.requirements).toEqual([]);
    expect(draft.constraints).toEqual([]);
    expect(draft.decisions).toEqual([]);
    expect(draft.completedTasks).toEqual([]);
    expect(draft.pendingTasks).toEqual([]);
    expect(draft.unresolvedQuestions).toEqual([]);
    expect(draft.summary).toContain('No decision, task, or question cues');
  });

  it('deduplicates repeated lines and rejects conversations without messages', () => {
    const draft = generateCheckpointDraft(
      {
        title: 'Duplicates',
        messages: [
          { role: 'user', text: 'TODO: add tests.\nTODO: add tests.' },
          { role: 'assistant', text: 'Done: add tests.' },
        ],
      },
      { now: NOW },
    );

    expect(draft.pendingTasks).toEqual(['Add tests.']);
    expect(draft.completedTasks).toEqual(['Add tests.']);

    expect(() =>
      generateCheckpointDraft({ title: 'Empty', messages: [] }, { now: NOW }),
    ).toThrow(/without captured messages/);
  });
});

describe('checkpoint list helpers', () => {
  it('converts between item arrays and one-per-line text', () => {
    expect(itemsToLines(['First', 'Second'])).toBe('First\nSecond');
    expect(linesToItems(' First \n\nSecond\nfirst\n')).toEqual([
      'First',
      'Second',
    ]);
    expect(normalizeCheckpointItems([' One ', '']) ).toEqual(['One']);
    expect(normalizeCheckpointItems('One\nTwo')).toEqual(['One', 'Two']);
  });
});
