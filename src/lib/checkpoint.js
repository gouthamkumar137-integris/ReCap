export const DRAFT_NOTICE =
  'Generated locally from simple keyword and line rules, not AI summarization. Review and edit before saving.';

export const CHECKPOINT_LIST_FIELDS = Object.freeze([
  Object.freeze({
    key: 'requirements',
    label: 'Requirements',
    placeholder: 'One requirement per line',
  }),
  Object.freeze({
    key: 'constraints',
    label: 'Constraints',
    placeholder: 'One constraint per line',
  }),
  Object.freeze({
    key: 'decisions',
    label: 'Decisions',
    placeholder: 'One decision per line',
  }),
  Object.freeze({
    key: 'completedTasks',
    label: 'Completed tasks',
    placeholder: 'One completed task per line',
  }),
  Object.freeze({
    key: 'pendingTasks',
    label: 'Pending tasks',
    placeholder: 'One pending task per line',
  }),
  Object.freeze({
    key: 'unresolvedQuestions',
    label: 'Unresolved questions',
    placeholder: 'One open question per line',
  }),
]);

const MAX_ITEMS_PER_SECTION = 10;

const QUESTION_PATTERNS = [
  /\?\s*$/,
  /^(open question|question|unresolved|tbd|to be decided)\b/i,
];

const DECISION_PATTERNS = [
  /\b(decision|decided|we chose|we've chosen|chose to|chosen to|going with|settled on)\b/i,
  /\b(we'll use|we will use|let's use|let's go with|i'll use|i will use|agreed to)\b/i,
  /\b(the plan is to|final choice is|we are using|we're using)\b/i,
];

const CONSTRAINT_PATTERNS = [
  /\b(must not|mustn't|should not|shouldn't|do not|don't|never|cannot|can't)\b/i,
  /\b(without|only use|only support|no external|no backend|no database|no paid|local[- ]only|local[- ]first)\b/i,
  /\b(constraint|constraints|restriction|limited to|at most|at least)\b/i,
  /\bmust\b/i,
];

const COMPLETED_PATTERNS = [
  /\b(completed|done|finished|implemented|fixed|resolved|built|created|added|updated|refactored|merged|deployed|passed|working now|now works|already done)\b/i,
  /\b(i've|we've)\s+(added|built|created|fixed|implemented|updated|finished|completed|refactored|tested)\b/i,
];

const PENDING_PATTERNS = [
  /\b(todo|to-do|pending|remaining|still need|still to do|next step|next steps|follow[- ]up|not yet|yet to)\b/i,
  /\b(need to|needs to|will need|plan to|planning to|going to|will add|will fix|will implement|later|task:)\b/i,
];

const REQUIREMENT_PATTERNS = [
  /\b(requirement|requirements|must have|needs?|i want|i need|we want|we need|should have|please)\b/i,
  /^(add|build|create|implement|make|fix|update|refactor|write|design|convert|remove|change|use|keep|support|ensure)\b/i,
];

function normalizeWhitespace(value) {
  return String(value ?? '')
    .replace(/\u200b/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

const LABEL_CATEGORIES = new Map([
  ['decision', 'decisions'],
  ['constraint', 'constraints'],
  ['requirement', 'requirements'],
  ['todo', 'pendingTasks'],
  ['to-do', 'pendingTasks'],
  ['pending', 'pendingTasks'],
  ['next step', 'pendingTasks'],
  ['next steps', 'pendingTasks'],
  ['action item', 'pendingTasks'],
  ['done', 'completedTasks'],
  ['completed', 'completedTasks'],
  ['question', 'unresolvedQuestions'],
  ['open question', 'unresolvedQuestions'],
]);

function cleanLine(value) {
  return normalizeWhitespace(value)
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*•]\s+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/^\*\*(.+)\*\*$/, '$1')
    .replace(/^(decision|constraint|requirement|todo|to-do|pending|done|completed|question|open question|next step|next steps|action item)\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function readLabelCategory(value) {
  const match = /^(decision|constraint|requirement|todo|to-do|pending|done|completed|question|open question|next step|next steps|action item)\s*:\s*/i.exec(
    normalizeWhitespace(value),
  );
  return match ? LABEL_CATEGORIES.get(match[1].toLowerCase()) ?? null : null;
}

function splitIntoCandidateLines(messages) {
  const candidates = [];

  for (const message of messages) {
    const role = message.role === 'assistant' ? 'assistant' : 'user';
    const lines = String(message.text ?? '').split(/\r?\n/);

    for (const rawLine of lines) {
      const trimmed = normalizeWhitespace(rawLine);
      if (!trimmed || /^```/.test(trimmed) || /^[-*_]{3,}$/.test(trimmed)) {
        continue;
      }

      const segments =
        trimmed.length > 240
          ? trimmed.split(/(?<=[.!?])\s+(?=[A-Z0-9"'`])/)
          : [trimmed];

      for (const segment of segments) {
        const cleaned = cleanLine(segment);
        if (cleaned.length < 3 || cleaned.length > 500) {
          continue;
        }

        candidates.push({
          role,
          text: cleaned,
          labelCategory: readLabelCategory(segment),
        });
      }
    }
  }

  return candidates;
}

function classifyLine(text, role) {
  if (QUESTION_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'unresolvedQuestions';
  }

  if (DECISION_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'decisions';
  }

  if (CONSTRAINT_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'constraints';
  }

  if (COMPLETED_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'completedTasks';
  }

  if (PENDING_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'pendingTasks';
  }

  if (REQUIREMENT_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'requirements';
  }

  return null;
}

function capitalize(value) {
  if (!value) {
    return value;
  }

  return value[0].toUpperCase() + value.slice(1);
}

function truncate(value, maxLength) {
  const text = normalizeWhitespace(value);
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function extractSections(messages) {
  const buckets = {
    requirements: [],
    constraints: [],
    decisions: [],
    completedTasks: [],
    pendingTasks: [],
    unresolvedQuestions: [],
  };
  const seen = new Set();

  for (const { role, text, labelCategory } of splitIntoCandidateLines(messages)) {
    const bucket = labelCategory ?? classifyLine(text, role);
    if (!bucket) {
      continue;
    }

    const key = `${bucket}:${text.toLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }

    if (buckets[bucket].length >= MAX_ITEMS_PER_SECTION) {
      continue;
    }

    seen.add(key);
    buckets[bucket].push(bucket === 'unresolvedQuestions' ? text : capitalize(text));
  }

  return buckets;
}

function buildSummary(title, conversation, sections) {
  const messages = Array.isArray(conversation.messages)
    ? conversation.messages
    : [];
  const userCount = messages.filter((message) => message.role === 'user').length;
  const assistantCount = messages.length - userCount;
  const firstSentence = `Local draft from "${title}" based on ${messages.length} captured messages (${userCount} from you, ${assistantCount} from the assistant).`;

  if (sections.decisions.length > 0) {
    return `${firstSentence} Key decision noted: ${truncate(sections.decisions[0], 150)}`;
  }

  if (sections.pendingTasks.length > 0) {
    return `${firstSentence} Pending work noted: ${truncate(sections.pendingTasks[0], 150)}`;
  }

  if (sections.requirements.length > 0) {
    return `${firstSentence} Main requirement noted: ${truncate(sections.requirements[0], 150)}`;
  }

  return `${firstSentence} No decision, task, or question cues were detected — add details during review.`;
}

export function generateCheckpointDraft(conversation, { now = new Date() } = {}) {
  const messages = Array.isArray(conversation?.messages)
    ? conversation.messages.filter(
        (message) =>
          message &&
          (message.role === 'user' || message.role === 'assistant') &&
          typeof message.text === 'string' &&
          message.text.trim(),
      )
    : [];

  if (messages.length === 0) {
    throw new Error(
      'Cannot generate a checkpoint draft without captured messages.',
    );
  }

  const rawTitle = normalizeWhitespace(conversation.title);
  const title = rawTitle || 'Untitled conversation';
  const sections = extractSections(messages);
  const generatedAt = (now instanceof Date ? now : new Date(now)).toISOString();

  return {
    isDraft: true,
    notice: DRAFT_NOTICE,
    title,
    summary: buildSummary(title, conversation, sections),
    ...sections,
    source: {
      title,
      url: typeof conversation.url === 'string' ? conversation.url : '',
      capturedAt: conversation.capturedAt ?? null,
      messageCount: messages.length,
    },
    generatedAt,
  };
}

export function itemsToLines(items) {
  return Array.isArray(items) ? items.join('\n') : '';
}

export function linesToItems(value) {
  const seen = new Set();
  const items = [];

  for (const rawLine of String(value ?? '').split(/\r?\n/)) {
    const line = normalizeWhitespace(rawLine);
    if (!line) {
      continue;
    }

    const key = line.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    items.push(line);
  }

  return items;
}

export function normalizeCheckpointItems(items) {
  if (Array.isArray(items)) {
    return linesToItems(items.join('\n'));
  }

  return linesToItems(items);
}
