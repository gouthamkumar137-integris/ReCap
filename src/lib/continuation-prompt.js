import { linesToItems } from './checkpoint.js';

function asItems(value) {
  if (Array.isArray(value)) {
    return linesToItems(value.join('\n'));
  }

  return linesToItems(value);
}

function addSection(lines, heading, items) {
  if (items.length === 0) {
    return;
  }

  lines.push('', `${heading}:`);
  for (const item of items) {
    lines.push(`- ${item}`);
  }
}

/**
 * Builds a copy-ready continuation prompt from a saved checkpoint. Empty
 * sections are omitted so the prompt only contains relevant context.
 */
export function generateContinuationPrompt(checkpoint, project) {
  const title =
    String(checkpoint?.title ?? '').trim() || 'Untitled checkpoint';
  const projectName = String(project?.name ?? '').trim();
  const projectDescription = String(project?.description ?? '').trim();

  const lines = [
    `Continue the work captured in the ReCap checkpoint "${title}".`,
  ];

  if (projectName) {
    const descriptionSuffix = projectDescription
      ? ` — ${projectDescription}`
      : '';
    lines.push(`Project: ${projectName}${descriptionSuffix}`);
  }

  const summary = String(checkpoint?.summary ?? '').trim();
  if (summary) {
    lines.push('', 'Summary:', summary);
  }

  addSection(lines, 'Requirements', asItems(checkpoint?.requirements));
  addSection(lines, 'Constraints', asItems(checkpoint?.constraints));
  addSection(lines, 'Decisions', asItems(checkpoint?.decisions));
  addSection(lines, 'Completed tasks', asItems(checkpoint?.completedTasks));
  addSection(lines, 'Pending tasks', asItems(checkpoint?.pendingTasks));
  addSection(
    lines,
    'Unresolved questions',
    asItems(checkpoint?.unresolvedQuestions),
  );

  lines.push(
    '',
    'Continue from this state without repeating completed work. State any assumptions you make, and ask for missing information instead of inventing it.',
  );

  return lines.join('\n');
}
