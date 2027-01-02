import { describe, expect, it } from 'vitest';
import { generateContinuationPrompt } from '../src/lib/continuation-prompt.js';

const CHECKPOINT = {
  title: 'Launch plan',
  summary: 'Local draft from the conversation.',
  requirements: ['Dark mode landing page'],
  constraints: ['No backend', 'Keep data local'],
  decisions: ['Use React'],
  completedTasks: ['Implemented header'],
  pendingTasks: ['Add contact form', 'Add tests'],
  unresolvedQuestions: ['What is the deadline?'],
};

describe('generateContinuationPrompt', () => {
  it('includes project context and all populated checkpoint sections', () => {
    const prompt = generateContinuationPrompt(CHECKPOINT, {
      name: 'Website relaunch',
      description: 'Public marketing site',
    });

    expect(prompt).toContain(
      'Continue the work captured in the ReCap checkpoint "Launch plan".',
    );
    expect(prompt).toContain('Project: Website relaunch — Public marketing site');
    expect(prompt).toContain('Summary:\nLocal draft from the conversation.');
    expect(prompt).toContain('Requirements:\n- Dark mode landing page');
    expect(prompt).toContain('Constraints:\n- No backend\n- Keep data local');
    expect(prompt).toContain('Decisions:\n- Use React');
    expect(prompt).toContain('Completed tasks:\n- Implemented header');
    expect(prompt).toContain('Pending tasks:\n- Add contact form\n- Add tests');
    expect(prompt).toContain(
      'Unresolved questions:\n- What is the deadline?',
    );
    expect(prompt).toContain('Continue from this state without repeating');
  });

  it('omits empty sections and missing project context', () => {
    const prompt = generateContinuationPrompt({
      title: 'Small checkpoint',
      summary: '',
      requirements: [],
      constraints: [],
      decisions: [],
      completedTasks: [],
      pendingTasks: ['Finish the draft'],
      unresolvedQuestions: [],
    });

    expect(prompt).toContain('"Small checkpoint"');
    expect(prompt).not.toContain('Project:');
    expect(prompt).not.toContain('Summary:');
    expect(prompt).not.toContain('Requirements:');
    expect(prompt).not.toContain('Constraints:');
    expect(prompt).not.toContain('Decisions:');
    expect(prompt).not.toContain('Completed tasks:');
    expect(prompt).not.toContain('Unresolved questions:');
    expect(prompt).toContain('Pending tasks:\n- Finish the draft');
  });

  it('handles blank line-based strings and missing titles', () => {
    const prompt = generateContinuationPrompt({
      title: '  ',
      decisions: 'Use Vite\n\nUse Vitest\nUse Vite',
    });

    expect(prompt).toContain('"Untitled checkpoint"');
    expect(prompt).toContain('Decisions:\n- Use Vite\n- Use Vitest');
    expect(prompt.match(/^- Use Vite$/gm)).toHaveLength(1);
  });
});
