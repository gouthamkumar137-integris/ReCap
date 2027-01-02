export const EXTRACTION_ERROR_CODES = Object.freeze({
  NOT_SUPPORTED: 'NOT_SUPPORTED',
  NO_MESSAGES: 'NO_MESSAGES',
  UNSUPPORTED_STRUCTURE: 'UNSUPPORTED_STRUCTURE',
});

export class ExtractionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ExtractionError';
    this.code = code;
  }
}

const SUPPORTED_HOSTS = new Set(['chatgpt.com', 'chat.openai.com']);
const SUPPORTED_ROLES = new Set(['user', 'assistant']);
const CURRENT_ROLE_HEADING_SELECTOR = '[data-conversation-role]';
const CURRENT_SEARCH_UNIT_SELECTOR = '[data-chatgpt-search-unit-key]';
const CURRENT_TURN_SELECTOR = '[data-turn-key]';
const CURRENT_MESSAGE_BODY_SELECTOR =
  '[data-user-message-bubble], [data-markdown-text-style="assistant-message"]';
const UI_ONLY_LINES = new Set([
  'copy',
  'copy code',
  'copy message',
  'edit',
  'edit message',
  'retry',
  'regenerate',
  'share',
  'read aloud',
  'good response',
  'bad response',
  'more actions',
  'stop',
]);

export function isSupportedChatGptUrl(url) {
  if (typeof url !== 'string' || !url) {
    return false;
  }

  try {
    return SUPPORTED_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

function normalizeRole(value) {
  const role = String(value ?? '')
    .trim()
    .toLowerCase();

  return SUPPORTED_ROLES.has(role) ? role : null;
}

function normalizeMessageText(value) {
  const lines = String(value ?? '')
    .replace(/\u200b/g, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim());

  while (lines.length > 0 && lines[0] === '') {
    lines.shift();
  }

  while (
    lines.length > 0 &&
    (lines[lines.length - 1] === '' ||
      UI_ONLY_LINES.has(lines[lines.length - 1].toLowerCase()))
  ) {
    lines.pop();
  }

  return lines
    .filter((line) => !UI_ONLY_LINES.has(line.toLowerCase()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function readVisibleText(node) {
  // In a real browser innerText is layout-aware: hidden nodes return an empty
  // string, so do not fall back to textContent in that case.
  if (typeof node?.innerText === 'string') {
    return normalizeMessageText(node.innerText);
  }

  return normalizeMessageText(node?.textContent);
}

function getAttribute(node, name) {
  if (typeof node?.getAttribute === 'function') {
    return node.getAttribute(name);
  }

  return node?.[name] ?? null;
}

function queryAll(root, selector) {
  if (typeof root?.querySelectorAll !== 'function') {
    return [];
  }

  return Array.from(root.querySelectorAll(selector));
}

function queryOne(root, selector) {
  if (typeof root?.querySelector !== 'function') {
    return null;
  }

  return root.querySelector(selector);
}

function hasAttribute(node, name) {
  const value = getAttribute(node, name);
  return value !== null && value !== undefined;
}

function pushEntry(entries, seen, role, text, node) {
  if (!role || !text) {
    return;
  }

  const dedupeKey = `${role}:${text}`;
  if (seen.has(dedupeKey)) {
    return;
  }

  seen.add(dedupeKey);
  entries.push({ role, text, node });
}

function pushMessage(messages, seen, role, text) {
  if (!role || !text) {
    return;
  }

  const dedupeKey = `${role}:${text}`;
  if (seen.has(dedupeKey)) {
    return;
  }

  seen.add(dedupeKey);
  messages.push({ role, text });
}

function containsNode(container, node) {
  return (
    typeof container?.contains === 'function' &&
    container !== node &&
    container.contains(node)
  );
}

function compareDocumentOrder(left, right) {
  if (!left || !right || left === right) {
    return 0;
  }

  if (typeof left.compareDocumentPosition === 'function') {
    const position = left.compareDocumentPosition(right);
    // Node.DOCUMENT_POSITION_FOLLOWING === 4, PRECEDING === 2.
    if (position & 4) {
      return -1;
    }
    if (position & 2) {
      return 1;
    }
  }

  return 0;
}

function mergeEntries(groups) {
  const usedNodes = [];
  const accepted = [];

  for (const group of groups) {
    const groupAccepted = [];

    for (const entry of group) {
      if (
        entry.node &&
        usedNodes.some(
          (node) =>
            node === entry.node ||
            containsNode(node, entry.node) ||
            containsNode(entry.node, node),
        )
      ) {
        continue;
      }

      groupAccepted.push(entry);
    }

    for (const entry of groupAccepted) {
      accepted.push(entry);
      if (entry.node && !usedNodes.includes(entry.node)) {
        usedNodes.push(entry.node);
      }
    }
  }

  const ordered = [...accepted].sort((left, right) =>
    compareDocumentOrder(left.node, right.node),
  );
  const messages = [];
  const seen = new Set();

  for (const entry of ordered) {
    pushMessage(messages, seen, entry.role, entry.text);
  }

  return messages;
}

function outermostNodes(nodes) {
  return nodes.filter((node) => {
    return !nodes.some(
      (other) =>
        other !== node &&
        typeof other?.contains === 'function' &&
        other.contains(node),
    );
  });
}

function collectRoleNodes(nodes) {
  const messages = [];
  const seen = new Set();

  for (const node of nodes) {
    const role = normalizeRole(getAttribute(node, 'data-message-author-role'));
    if (!role) {
      continue;
    }

    const text = readVisibleText(node);
    pushEntry(messages, seen, role, text, node);
  }

  return messages;
}

function inferTurnRole(node) {
  const directRole = normalizeRole(
    getAttribute(node, 'data-message-author-role') ??
      getAttribute(node, 'data-turn') ??
      getAttribute(node, 'data-author'),
  );
  if (directRole) {
    return directRole;
  }

  const nested = queryOne(node, '[data-message-author-role]');
  const nestedRole = normalizeRole(
    nested ? getAttribute(nested, 'data-message-author-role') : null,
  );
  if (nestedRole) {
    return nestedRole;
  }

  const currentHeading = queryOne(node, CURRENT_ROLE_HEADING_SELECTOR);
  const currentHeadingRole = normalizeRole(
    currentHeading
      ? getAttribute(currentHeading, 'data-conversation-role')
      : null,
  );
  if (currentHeadingRole) {
    return currentHeadingRole;
  }

  const heading = queryOne(node, 'h5, h6') ?? queryOne(node, 'h4');
  const headingText = String(
    (typeof heading?.innerText === 'string' && heading.innerText) ||
      heading?.textContent ||
      '',
  )
    .trim()
    .toLowerCase();

  if (headingText.includes('you said') || headingText === 'you') {
    return 'user';
  }

  if (headingText.includes('chatgpt said') || headingText === 'chatgpt') {
    return 'assistant';
  }

  return null;
}

function stripAuthorHeading(text) {
  return text
    .replace(/^(you said|chatgpt said|you|assistant)(?:\s*:|\s*\n)\s*/i, '')
    .trim();
}

function collectTurnNodes(nodes) {
  const messages = [];
  const seen = new Set();

  for (const node of nodes) {
    const role = inferTurnRole(node);
    if (!role) {
      continue;
    }

    const text = stripAuthorHeading(readVisibleText(node));
    pushEntry(messages, seen, role, text, node);
  }

  return messages;
}

function roleFromCurrentBody(node) {
  if (hasAttribute(node, 'data-user-message-bubble')) {
    return 'user';
  }

  if (getAttribute(node, 'data-markdown-text-style') === 'assistant-message') {
    return 'assistant';
  }

  return normalizeRole(getAttribute(node, 'data-conversation-role'));
}

function roleFromCurrentMarkers(node) {
  const explicitRole = normalizeRole(
    getAttribute(node, 'data-conversation-role'),
  );
  if (explicitRole) {
    return explicitRole;
  }

  const heading = queryOne(node, CURRENT_ROLE_HEADING_SELECTOR);
  const headingRole = normalizeRole(
    heading ? getAttribute(heading, 'data-conversation-role') : null,
  );
  if (headingRole) {
    return headingRole;
  }

  if (
    hasAttribute(node, 'data-user-message-bubble') ||
    queryOne(node, '[data-user-message-bubble]')
  ) {
    return 'user';
  }

  if (
    getAttribute(node, 'data-markdown-text-style') === 'assistant-message' ||
    queryOne(node, '[data-markdown-text-style="assistant-message"]')
  ) {
    return 'assistant';
  }

  return null;
}

function collectCurrentHeadingNodes(nodes) {
  const messages = [];
  const seen = new Set();

  for (const heading of nodes) {
    const role = normalizeRole(
      getAttribute(heading, 'data-conversation-role'),
    );
    if (!role) {
      continue;
    }

    const container = heading.parentElement;
    if (!container) {
      continue;
    }

    // Only treat the heading's parent as a message container when it wraps a
    // single role heading. Otherwise the parent is likely an exchange or the
    // whole transcript, and role-to-content association would be ambiguous.
    if (
      queryAll(container, CURRENT_ROLE_HEADING_SELECTOR).length > 1
    ) {
      continue;
    }

    const text = stripAuthorHeading(readVisibleText(container));
    pushEntry(messages, seen, role, text, container);
  }

  return messages;
}

function collectCurrentSearchUnitNodes(nodes) {
  const messages = [];
  const seen = new Set();

  for (const node of outermostNodes(nodes)) {
    const unitKey = String(
      getAttribute(node, 'data-chatgpt-search-unit-key') ?? '',
    );
    const keyRole = normalizeRole(unitKey.split(':').pop());
    const role = keyRole ?? roleFromCurrentMarkers(node);
    if (!role) {
      continue;
    }

    const text = stripAuthorHeading(readVisibleText(node));
    pushEntry(messages, seen, role, text, node);
  }

  return messages;
}

function collectCurrentTurnNodes(nodes) {
  const messages = [];
  const seen = new Set();

  for (const turn of outermostNodes(nodes)) {
    const bodyNodes = outermostNodes(
      queryAll(turn, CURRENT_MESSAGE_BODY_SELECTOR),
    );
    const grouped = new Map();

    for (const node of bodyNodes) {
      const role = roleFromCurrentBody(node);
      if (!role) {
        continue;
      }

      const text = stripAuthorHeading(readVisibleText(node));
      if (!text) {
        continue;
      }

      const texts = grouped.get(role) ?? [];
      if (!texts.includes(text)) {
        texts.push(text);
      }
      grouped.set(role, texts);
    }

    if (grouped.size === 0) {
      const role = roleFromCurrentMarkers(turn);
      const text = stripAuthorHeading(readVisibleText(turn));
      pushEntry(messages, seen, role, text, turn);
      continue;
    }

    for (const [role, texts] of grouped) {
      pushEntry(messages, seen, role, texts.join('\n\n'), turn);
    }
  }

  return messages;
}

function collectCurrentBodyNodes(nodes) {
  const messages = [];
  const seen = new Set();

  for (const node of outermostNodes(nodes)) {
    const role = roleFromCurrentBody(node);
    if (!role) {
      continue;
    }

    const text = stripAuthorHeading(readVisibleText(node));
    pushEntry(messages, seen, role, text, node);
  }

  return messages;
}

function collectCurrentMessageGroups(documentRef) {
  const searchUnitNodes = queryAll(documentRef, CURRENT_SEARCH_UNIT_SELECTOR);
  const turnNodes = queryAll(documentRef, CURRENT_TURN_SELECTOR);
  const headingNodes = queryAll(documentRef, CURRENT_ROLE_HEADING_SELECTOR);
  const bodyNodes = queryAll(documentRef, CURRENT_MESSAGE_BODY_SELECTOR);

  return {
    groups: [
      collectCurrentSearchUnitNodes(searchUnitNodes),
      collectCurrentHeadingNodes(headingNodes),
      collectCurrentBodyNodes(bodyNodes),
      collectCurrentTurnNodes(turnNodes),
    ],
    nodeCount:
      searchUnitNodes.length +
      turnNodes.length +
      headingNodes.length +
      bodyNodes.length,
  };
}

function extractTitle(documentRef) {
  const raw = typeof documentRef?.title === 'string' ? documentRef.title : '';
  const cleaned = raw
    .replace(/\s*[-|–—]\s*ChatGPT\s*$/i, '')
    .replace(/^ChatGPT\s*[-|–—]\s*/i, '')
    .trim();

  if (!cleaned || /^ChatGPT$/i.test(cleaned)) {
    return 'Untitled conversation';
  }

  return cleaned;
}

/**
 * Extracts visible user/assistant messages from the current ChatGPT page using
 * only DOM structure and visible text. No private ChatGPT APIs are used.
 */
export function captureConversation(
  documentRef = globalThis.document,
  { locationRef = globalThis.location, now = new Date() } = {},
) {
  const href = locationRef?.href ?? '';
  if (href && !isSupportedChatGptUrl(href)) {
    throw new ExtractionError(
      EXTRACTION_ERROR_CODES.NOT_SUPPORTED,
      'Open a ChatGPT conversation, then try capturing again.',
    );
  }

  if (!documentRef || typeof documentRef.querySelectorAll !== 'function') {
    throw new ExtractionError(
      EXTRACTION_ERROR_CODES.UNSUPPORTED_STRUCTURE,
      'ReCap could not read this page.',
    );
  }

  const roleNodes = queryAll(documentRef, '[data-message-author-role]');
  const turnNodes = queryAll(
    documentRef,
    '[data-testid^="conversation-turn-"]',
  );
  const current = collectCurrentMessageGroups(documentRef);
  const messages = mergeEntries([
    collectRoleNodes(roleNodes),
    collectTurnNodes(turnNodes),
    ...current.groups,
  ]);

  if (messages.length === 0) {
    if (
      roleNodes.length > 0 ||
      turnNodes.length > 0 ||
      current.nodeCount > 0
    ) {
      throw new ExtractionError(
        EXTRACTION_ERROR_CODES.NO_MESSAGES,
        'No readable messages were found in this conversation. Scroll through the conversation and try again.',
      );
    }

    throw new ExtractionError(
      EXTRACTION_ERROR_CODES.UNSUPPORTED_STRUCTURE,
      'This page layout is not supported, or no conversation is open. Open a ChatGPT conversation and try again.',
    );
  }

  const capturedAt = (now instanceof Date ? now : new Date(now)).toISOString();

  return Object.freeze({
    title: extractTitle(documentRef),
    url: href,
    capturedAt,
    messages: messages.map((message) => Object.freeze(message)),
  });
}

export function serializeExtractionError(error) {
  if (error instanceof ExtractionError) {
    return { code: error.code, message: error.message };
  }

  return {
    code: 'UNKNOWN',
    message:
      'ReCap could not capture this conversation. Reload the ChatGPT tab and try again.',
  };
}
