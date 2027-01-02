import { describe, expect, it } from 'vitest';
import {
  EXTRACTION_ERROR_CODES,
  ExtractionError,
  captureConversation,
  isSupportedChatGptUrl,
  serializeExtractionError,
} from '../src/content/extract.js';

function createNode({
  attrs = {},
  innerText = '',
  textContent = '',
  query = {},
} = {}) {
  return {
    innerText,
    textContent,
    getAttribute(name) {
      return Object.hasOwn(attrs, name) ? attrs[name] : null;
    },
    querySelector(selector) {
      return query[selector]?.[0] ?? null;
    },
    querySelectorAll(selector) {
      return query[selector] ?? [];
    },
  };
}

function createDocument({ title = 'Plan - ChatGPT', selectorResults = {} } = {}) {
  return {
    title,
    querySelectorAll(selector) {
      return selectorResults[selector] ?? [];
    },
  };
}

function matchesSimpleSelector(element, selector) {
  const match = /^([a-z0-9-]+)?((?:\[[^\]]+\])*)$/i.exec(selector.trim());
  if (!match) {
    return false;
  }

  const [, tag, attributesPart] = match;
  if (tag && element.tagName.toLowerCase() !== tag.toLowerCase()) {
    return false;
  }

  for (const [, expression] of attributesPart.matchAll(/\[([^\]]+)\]/g)) {
    const attribute = /^([^=^$]+)(?:(\^|\$)?="([^"]*)")?$/.exec(
      expression.trim(),
    );
    if (!attribute) {
      return false;
    }

    const [, name, operator, value] = attribute;
    const actual = element.getAttribute(name);
    if (actual === null) {
      return false;
    }

    if (operator === '^' && !actual.startsWith(value)) {
      return false;
    }
    if (operator === '$' && !actual.endsWith(value)) {
      return false;
    }
    if (!operator && value !== undefined && actual !== value) {
      return false;
    }
  }

  return true;
}

function matchesSelector(element, selector) {
  return selector.split(',').some((part) => {
    return matchesSimpleSelector(element, part);
  });
}

function createElement({
  tag = 'div',
  attrs = {},
  text = '',
  children = [],
} = {}) {
  const element = {
    tagName: tag.toUpperCase(),
    children: [],
    parentElement: null,
    ownText: text,
    getAttribute(name) {
      return Object.hasOwn(attrs, name) ? attrs[name] : null;
    },
    querySelectorAll(selector) {
      const results = [];
      const visit = (node) => {
        for (const child of node.children) {
          if (matchesSelector(child, selector)) {
            results.push(child);
          }
          visit(child);
        }
      };
      visit(this);
      return results;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    },
    contains(node) {
      if (node === this) {
        return true;
      }
      return this.children.some((child) => child.contains(node));
    },
    get innerText() {
      const lines = [];
      if (this.ownText) {
        lines.push(this.ownText);
      }
      for (const child of this.children) {
        const childText = child.innerText;
        if (childText) {
          lines.push(childText);
        }
      }
      return lines.join('\n');
    },
    get textContent() {
      const parts = [];
      if (this.ownText) {
        parts.push(this.ownText);
      }
      for (const child of this.children) {
        const childText = child.textContent;
        if (childText) {
          parts.push(childText);
        }
      }
      return parts.join('\n');
    },
  };

  for (const child of children) {
    child.parentElement = element;
    element.children.push(child);
  }

  return element;
}

function createDom(children, { title = 'Current conversation - ChatGPT' } = {}) {
  const root = createElement({ tag: 'body', children });
  let order = 0;

  const visit = (node) => {
    const nodeOrder = order;
    order += 1;
    node.compareDocumentPosition = (other) => {
      if (nodeOrder === other.__order) {
        return 0;
      }
      return other.__order > nodeOrder ? 4 : 2;
    };
    node.__order = nodeOrder;
    node.children.forEach(visit);
  };
  visit(root);

  return {
    title,
    querySelectorAll(selector) {
      return root.querySelectorAll(selector);
    },
    querySelector(selector) {
      return root.querySelector(selector);
    },
  };
}

const NOW = new Date('2027-01-02T03:04:05.000Z');
const CHATGPT_LOCATION = { href: 'https://chatgpt.com/c/abc-123' };

describe('captureConversation', () => {
  it('extracts visible user and assistant messages in order and cleans UI noise', () => {
    const documentRef = createDocument({
      title: 'Launch plan - ChatGPT',
      selectorResults: {
        '[data-message-author-role]': [
          createNode({
            attrs: { 'data-message-author-role': 'user' },
            innerText: '  Build   a landing page.\n\n',
          }),
          createNode({
            attrs: { 'data-message-author-role': 'assistant' },
            innerText: 'Here is the plan.\nCopy\n\nRead aloud\n',
          }),
          createNode({
            attrs: { 'data-message-author-role': 'system' },
            innerText: 'Hidden system prompt',
          }),
          createNode({
            attrs: { 'data-message-author-role': 'tool' },
            innerText: 'Tool output',
          }),
        ],
      },
    });

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result).toEqual({
      title: 'Launch plan',
      url: 'https://chatgpt.com/c/abc-123',
      capturedAt: NOW.toISOString(),
      messages: [
        { role: 'user', text: 'Build a landing page.' },
        { role: 'assistant', text: 'Here is the plan.' },
      ],
    });
  });

  it('falls back to conversation turn nodes and removes duplicate messages', () => {
    const documentRef = createDocument({
      title: 'ChatGPT',
      selectorResults: {
        '[data-message-author-role]': [],
        '[data-testid^="conversation-turn-"]': [
          createNode({
            attrs: { 'data-turn': 'user' },
            innerText: 'You said\nSummarize the notes.',
          }),
          createNode({
            attrs: { 'data-turn': 'user' },
            innerText: 'You said\nSummarize the notes.',
          }),
          createNode({
            attrs: { 'data-turn': 'assistant' },
            innerText: 'ChatGPT said\nThe notes cover three topics.',
          }),
        ],
      },
    });

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.title).toBe('Untitled conversation');
    expect(result.messages).toEqual([
      { role: 'user', text: 'Summarize the notes.' },
      { role: 'assistant', text: 'The notes cover three topics.' },
    ]);
  });

  it('infers fallback roles from headings', () => {
    const documentRef = createDocument({
      selectorResults: {
        '[data-message-author-role]': [],
        '[data-testid^="conversation-turn-"]': [
          createNode({
            innerText: 'You\nHelp me plan a trip.',
            query: {
              'h5, h6': [createNode({ textContent: 'You said' })],
            },
          }),
          createNode({
            innerText: 'Assistant\nHere is a draft itinerary.',
            query: {
              'h5, h6': [createNode({ textContent: 'ChatGPT said' })],
            },
          }),
        ],
      },
    });

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.messages).toEqual([
      { role: 'user', text: 'Help me plan a trip.' },
      { role: 'assistant', text: 'Here is a draft itinerary.' },
    ]);
  });

  it('reports no readable messages when message nodes are empty', () => {
    const documentRef = createDocument({
      selectorResults: {
        '[data-message-author-role]': [
          createNode({
            attrs: { 'data-message-author-role': 'user' },
            innerText: '   \n ',
            textContent: '',
          }),
        ],
      },
    });

    expect(() =>
      captureConversation(documentRef, {
        locationRef: CHATGPT_LOCATION,
        now: NOW,
      }),
    ).toThrowError(
      expect.objectContaining({
        name: 'ExtractionError',
        code: EXTRACTION_ERROR_CODES.NO_MESSAGES,
      }),
    );
  });

  it('reports an unsupported structure when no message nodes exist', () => {
    const documentRef = createDocument({ selectorResults: {} });

    expect(() =>
      captureConversation(documentRef, {
        locationRef: CHATGPT_LOCATION,
        now: NOW,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: EXTRACTION_ERROR_CODES.UNSUPPORTED_STRUCTURE,
      }),
    );
  });

  it('extracts current semantic role headings and strips author labels', () => {
    const documentRef = createDom([
      createElement({ tag: 'nav', children: [
        createElement({ tag: 'button', text: 'New chat' }),
      ] }),
      createElement({
        children: [
          createElement({
            tag: 'h4',
            attrs: { 'data-conversation-role': 'user' },
            text: 'You said:',
          }),
          createElement({ tag: 'p', text: 'Draft a launch checklist.' }),
        ],
      }),
      createElement({
        children: [
          createElement({
            tag: 'h4',
            attrs: { 'data-conversation-role': 'assistant' },
            text: 'ChatGPT said:',
          }),
          createElement({
            attrs: { 'data-markdown-text-style': 'assistant-message' },
            text: 'Here is a launch checklist.',
          }),
        ],
      }),
    ]);

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.messages).toEqual([
      { role: 'user', text: 'Draft a launch checklist.' },
      { role: 'assistant', text: 'Here is a launch checklist.' },
    ]);
  });

  it('extracts current search unit messages and ignores unrelated UI', () => {
    const documentRef = createDom([
      createElement({
        tag: 'nav',
        children: [
          createElement({ tag: 'a', text: 'Chat history' }),
          createElement({ tag: 'button', text: 'Search' }),
        ],
      }),
      createElement({
        tag: 'main',
        children: [
          createElement({
            attrs: { 'data-chatgpt-search-unit-key': 'turn-0:0:user' },
            children: [
              createElement({
                attrs: { 'data-content-search-unit-key': 'turn-0:0:user' },
                children: [
                  createElement({ tag: 'p', text: 'Explain this formula.' }),
                  createElement({ tag: 'button', text: 'Copy message' }),
                ],
              }),
            ],
          }),
          createElement({
            attrs: { 'data-chatgpt-search-unit-key': 'turn-0:2:assistant' },
            children: [
              createElement({
                tag: 'h4',
                attrs: { 'data-conversation-role': 'assistant' },
                text: 'ChatGPT said:',
              }),
              createElement({
                attrs: { 'data-markdown-text-style': 'assistant-message' },
                text: 'Here is a clear explanation.',
              }),
              createElement({ tag: 'button', text: 'Share' }),
            ],
          }),
        ],
      }),
      createElement({
        tag: 'textarea',
        text: 'Composer draft that should not be captured',
      }),
    ]);

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.messages).toEqual([
      { role: 'user', text: 'Explain this formula.' },
      { role: 'assistant', text: 'Here is a clear explanation.' },
    ]);
  });

  it('falls back to current body markers and turn containers', () => {
    const documentRef = createDom([
      createElement({
        attrs: { 'data-turn-key': 'turn-0' },
        children: [
          createElement({
            attrs: { 'data-user-message-bubble': '' },
            text: 'First question.',
          }),
        ],
      }),
      createElement({
        attrs: { 'data-turn-key': 'turn-1' },
        children: [
          createElement({
            tag: 'h4',
            attrs: { 'data-conversation-role': 'assistant' },
            text: 'ChatGPT said:',
          }),
          createElement({
            attrs: { 'data-markdown-text-style': 'assistant-message' },
            text: 'First answer.',
          }),
        ],
      }),
      createElement({
        attrs: { 'data-turn-key': 'turn-2' },
        children: [
          createElement({
            children: [
              createElement({
                tag: 'h4',
                attrs: { 'data-conversation-role': 'user' },
                text: 'You said:',
              }),
            ],
          }),
          createElement({ tag: 'p', text: 'Follow-up from a turn container.' }),
        ],
      }),
    ]);

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.messages).toEqual([
      { role: 'user', text: 'First question.' },
      { role: 'assistant', text: 'First answer.' },
      { role: 'user', text: 'Follow-up from a turn container.' },
    ]);
  });

  it('merges mixed legacy and current selectors without duplicates', () => {
    const documentRef = createDom([
      createElement({
        attrs: { 'data-chatgpt-search-unit-key': 'mixed:0:user' },
        children: [
          createElement({
            attrs: { 'data-message-author-role': 'user' },
            text: 'Legacy user message.',
          }),
        ],
      }),
      createElement({
        attrs: { 'data-chatgpt-search-unit-key': 'mixed:1:assistant' },
        children: [
          createElement({
            attrs: { 'data-markdown-text-style': 'assistant-message' },
            text: 'Current assistant reply.',
          }),
        ],
      }),
    ]);

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.messages).toEqual([
      { role: 'user', text: 'Legacy user message.' },
      { role: 'assistant', text: 'Current assistant reply.' },
    ]);
  });

  it('prevents duplicates from nested current message containers', () => {
    const documentRef = createDom([
      createElement({
        attrs: { 'data-chatgpt-search-unit-key': 'nested:0:user' },
        children: [
          createElement({
            attrs: { 'data-chatgpt-search-unit-key': 'nested:0:user' },
            text: 'Nested question.',
          }),
        ],
      }),
      createElement({
        attrs: { 'data-chatgpt-search-unit-key': 'nested:1:assistant' },
        children: [
          createElement({
            attrs: { 'data-markdown-text-style': 'assistant-message' },
            children: [
              createElement({
                attrs: { 'data-markdown-text-style': 'assistant-message' },
                text: 'Nested answer.',
              }),
            ],
          }),
        ],
      }),
    ]);

    const result = captureConversation(documentRef, {
      locationRef: CHATGPT_LOCATION,
      now: NOW,
    });

    expect(result.messages).toEqual([
      { role: 'user', text: 'Nested question.' },
      { role: 'assistant', text: 'Nested answer.' },
    ]);
  });

  it('reports no readable messages for empty current message containers', () => {
    const documentRef = createDom([
      createElement({
        attrs: { 'data-chatgpt-search-unit-key': 'empty:0:user' },
        text: '   ',
      }),
      createElement({
        attrs: { 'data-markdown-text-style': 'assistant-message' },
        text: '\n ',
      }),
    ]);

    expect(() =>
      captureConversation(documentRef, {
        locationRef: CHATGPT_LOCATION,
        now: NOW,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: EXTRACTION_ERROR_CODES.NO_MESSAGES,
      }),
    );
  });

  it('reports unsupported structure for pages with only unrelated UI', () => {
    const documentRef = createDom([
      createElement({
        tag: 'nav',
        children: [createElement({ tag: 'a', text: 'New chat' })],
      }),
      createElement({ tag: 'textarea', text: 'Composer draft' }),
    ]);

    expect(() =>
      captureConversation(documentRef, {
        locationRef: CHATGPT_LOCATION,
        now: NOW,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: EXTRACTION_ERROR_CODES.UNSUPPORTED_STRUCTURE,
      }),
    );
  });

  it('rejects pages that are not ChatGPT conversations', () => {
    expect(() =>
      captureConversation(createDocument(), {
        locationRef: { href: 'https://example.com/chat' },
        now: NOW,
      }),
    ).toThrowError(
      expect.objectContaining({ code: EXTRACTION_ERROR_CODES.NOT_SUPPORTED }),
    );
  });

  it('accepts only supported ChatGPT hosts and serializes extraction errors', () => {
    expect(isSupportedChatGptUrl('https://chatgpt.com/c/1')).toBe(true);
    expect(isSupportedChatGptUrl('https://chat.openai.com/c/1')).toBe(true);
    expect(isSupportedChatGptUrl('https://example.com/')).toBe(false);
    expect(isSupportedChatGptUrl('not a url')).toBe(false);

    expect(
      serializeExtractionError(
        new ExtractionError(
          EXTRACTION_ERROR_CODES.UNSUPPORTED_STRUCTURE,
          'Unsupported page',
        ),
      ),
    ).toEqual({
      code: EXTRACTION_ERROR_CODES.UNSUPPORTED_STRUCTURE,
      message: 'Unsupported page',
    });

    expect(serializeExtractionError(new Error('secret detail'))).toEqual({
      code: 'UNKNOWN',
      message:
        'ReCap could not capture this conversation. Reload the ChatGPT tab and try again.',
    });
  });
});
