import { normalizeCheckpointItems } from './checkpoint.js';

export const STORAGE_KEYS = Object.freeze({
  workspace: 'recap:workspace',
  pendingDraft: 'recap:pendingDraft',
});

export const STORAGE_ERROR_CODES = Object.freeze({
  UNAVAILABLE: 'UNAVAILABLE',
  READ_FAILED: 'READ_FAILED',
  WRITE_FAILED: 'WRITE_FAILED',
  VALIDATION: 'VALIDATION',
  NOT_FOUND: 'NOT_FOUND',
});

export class StorageError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

const LIST_FIELDS = [
  'requirements',
  'constraints',
  'decisions',
  'completedTasks',
  'pendingTasks',
  'unresolvedQuestions',
];

function emptyWorkspace() {
  return { version: 1, projects: [], checkpoints: [] };
}

function getLocalStorage(chromeApi) {
  const local = chromeApi?.storage?.local;
  if (
    typeof local?.get !== 'function' ||
    typeof local?.set !== 'function' ||
    typeof local?.remove !== 'function'
  ) {
    throw new StorageError(
      STORAGE_ERROR_CODES.UNAVAILABLE,
      'ReCap local storage is only available in the installed Chrome extension.',
    );
  }

  return local;
}

function errorMessage(error) {
  return error instanceof Error && error.message ? error.message : 'Unknown error';
}

function normalizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeCheckpointRecord(record) {
  if (!record || typeof record !== 'object') {
    return null;
  }

  const id = normalizeString(record.id);
  const projectId = normalizeString(record.projectId);
  const title = normalizeString(record.title);

  if (!id || !projectId || !title) {
    return null;
  }

  const source =
    record.source && typeof record.source === 'object'
      ? {
          title: normalizeString(record.source.title),
          url: normalizeString(record.source.url),
          capturedAt:
            typeof record.source.capturedAt === 'string'
              ? record.source.capturedAt
              : null,
          messageCount: Number.isFinite(record.source.messageCount)
            ? record.source.messageCount
            : 0,
        }
      : null;

  return {
    id,
    projectId,
    title,
    summary: normalizeString(record.summary),
    requirements: normalizeCheckpointItems(record.requirements),
    constraints: normalizeCheckpointItems(record.constraints),
    decisions: normalizeCheckpointItems(record.decisions),
    completedTasks: normalizeCheckpointItems(record.completedTasks),
    pendingTasks: normalizeCheckpointItems(record.pendingTasks),
    unresolvedQuestions: normalizeCheckpointItems(record.unresolvedQuestions),
    source,
    createdAt:
      typeof record.createdAt === 'string' ? record.createdAt : new Date(0).toISOString(),
    updatedAt:
      typeof record.updatedAt === 'string' ? record.updatedAt : new Date(0).toISOString(),
  };
}

function normalizeProjectRecord(record) {
  if (!record || typeof record !== 'object') {
    return null;
  }

  const id = normalizeString(record.id);
  const name = normalizeString(record.name);
  if (!id || !name) {
    return null;
  }

  return {
    id,
    name,
    description: normalizeString(record.description),
    createdAt:
      typeof record.createdAt === 'string' ? record.createdAt : new Date(0).toISOString(),
    updatedAt:
      typeof record.updatedAt === 'string' ? record.updatedAt : new Date(0).toISOString(),
  };
}

export function normalizeWorkspace(raw) {
  if (!raw || typeof raw !== 'object') {
    return emptyWorkspace();
  }

  const projects = Array.isArray(raw.projects)
    ? raw.projects.map(normalizeProjectRecord).filter(Boolean)
    : [];
  const checkpoints = Array.isArray(raw.checkpoints)
    ? raw.checkpoints.map(normalizeCheckpointRecord).filter(Boolean)
    : [];

  return { version: 1, projects, checkpoints };
}

function createId(prefix) {
  const randomId = globalThis.crypto?.randomUUID?.();
  if (randomId) {
    return `${prefix}_${randomId}`;
  }

  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }

  return date.toISOString();
}

export async function readWorkspace(chromeApi = globalThis.chrome) {
  const local = getLocalStorage(chromeApi);

  let result;
  try {
    result = await local.get(STORAGE_KEYS.workspace);
  } catch (error) {
    throw new StorageError(
      STORAGE_ERROR_CODES.READ_FAILED,
      `Could not read saved ReCap data: ${errorMessage(error)}`,
      error,
    );
  }

  return normalizeWorkspace(result?.[STORAGE_KEYS.workspace]);
}

async function writeWorkspace(state, local) {
  const normalized = normalizeWorkspace(state);

  try {
    await local.set({ [STORAGE_KEYS.workspace]: normalized });
  } catch (error) {
    throw new StorageError(
      STORAGE_ERROR_CODES.WRITE_FAILED,
      `Could not save ReCap data: ${errorMessage(error)}`,
      error,
    );
  }

  return normalized;
}

function validateProjectName(name, projects, ignoreId) {
  const cleaned = normalizeString(name);
  if (!cleaned) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Enter a project name before saving.',
    );
  }

  if (cleaned.length > 80) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Project names must be 80 characters or fewer.',
    );
  }

  const duplicate = projects.some(
    (project) =>
      project.id !== ignoreId &&
      project.name.toLowerCase() === cleaned.toLowerCase(),
  );
  if (duplicate) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      `A project named "${cleaned}" already exists.`,
    );
  }

  return cleaned;
}

function validateProjectDescription(description) {
  const cleaned = normalizeString(description);
  if (cleaned.length > 500) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Project descriptions must be 500 characters or fewer.',
    );
  }

  return cleaned;
}

function buildCheckpointFields(input, existing = null) {
  const title = normalizeString(input.title);
  if (!title) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Enter a checkpoint title before saving.',
    );
  }

  if (title.length > 140) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Checkpoint titles must be 140 characters or fewer.',
    );
  }

  const fields = {
    title,
    summary: normalizeString(input.summary),
  };

  for (const key of LIST_FIELDS) {
    fields[key] = normalizeCheckpointItems(
      input[key] ?? existing?.[key] ?? [],
    );
  }

  if (fields.summary.length > 2000) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Checkpoint summaries must be 2000 characters or fewer.',
    );
  }

  return fields;
}

function sanitizeSource(source) {
  if (!source || typeof source !== 'object') {
    return null;
  }

  return {
    title: normalizeString(source.title),
    url: normalizeString(source.url),
    capturedAt: typeof source.capturedAt === 'string' ? source.capturedAt : null,
    messageCount: Number.isFinite(source.messageCount)
      ? Math.max(0, Math.trunc(source.messageCount))
      : 0,
  };
}

export async function createProject(
  { name, description = '' } = {},
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  const state = await readWorkspace(chromeApi);
  const cleanedName = validateProjectName(name, state.projects);
  const cleanedDescription = validateProjectDescription(description);
  const timestamp = new Date().toISOString();
  const project = {
    id: createId('project'),
    name: cleanedName,
    description: cleanedDescription,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await writeWorkspace(
    { ...state, projects: [...state.projects, project] },
    local,
  );
  return project;
}

export async function updateProject(
  projectId,
  updates = {},
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  const state = await readWorkspace(chromeApi);
  const existing = state.projects.find((project) => project.id === projectId);
  if (!existing) {
    throw new StorageError(
      STORAGE_ERROR_CODES.NOT_FOUND,
      'That project no longer exists.',
    );
  }

  const nextName = Object.hasOwn(updates, 'name')
    ? validateProjectName(updates.name, state.projects, projectId)
    : existing.name;
  const nextDescription = Object.hasOwn(updates, 'description')
    ? validateProjectDescription(updates.description)
    : existing.description;
  const updated = {
    ...existing,
    name: nextName,
    description: nextDescription,
    updatedAt: new Date().toISOString(),
  };

  await writeWorkspace(
    {
      ...state,
      projects: state.projects.map((project) =>
        project.id === projectId ? updated : project,
      ),
    },
    local,
  );
  return updated;
}

export async function deleteProject(
  projectId,
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  const state = await readWorkspace(chromeApi);
  if (!state.projects.some((project) => project.id === projectId)) {
    throw new StorageError(
      STORAGE_ERROR_CODES.NOT_FOUND,
      'That project no longer exists.',
    );
  }

  await writeWorkspace(
    {
      ...state,
      projects: state.projects.filter((project) => project.id !== projectId),
      checkpoints: state.checkpoints.filter(
        (checkpoint) => checkpoint.projectId !== projectId,
      ),
    },
    local,
  );
  return true;
}

export async function createCheckpoint(
  input,
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  const state = await readWorkspace(chromeApi);
  const projectId = normalizeString(input?.projectId);

  if (!projectId || !state.projects.some((project) => project.id === projectId)) {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'Choose an existing project before saving this checkpoint.',
    );
  }

  const fields = buildCheckpointFields(input);
  const timestamp = new Date().toISOString();
  const checkpoint = {
    id: createId('checkpoint'),
    projectId,
    ...fields,
    source: sanitizeSource(input?.source),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await writeWorkspace(
    { ...state, checkpoints: [...state.checkpoints, checkpoint] },
    local,
  );
  return checkpoint;
}

export async function updateCheckpoint(
  checkpointId,
  updates = {},
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  const state = await readWorkspace(chromeApi);
  const existing = state.checkpoints.find(
    (checkpoint) => checkpoint.id === checkpointId,
  );
  if (!existing) {
    throw new StorageError(
      STORAGE_ERROR_CODES.NOT_FOUND,
      'That checkpoint no longer exists.',
    );
  }

  let projectId = existing.projectId;
  if (Object.hasOwn(updates, 'projectId')) {
    projectId = normalizeString(updates.projectId);
    if (
      !projectId ||
      !state.projects.some((project) => project.id === projectId)
    ) {
      throw new StorageError(
        STORAGE_ERROR_CODES.VALIDATION,
        'Choose an existing project before saving this checkpoint.',
      );
    }
  }

  const fields = buildCheckpointFields(
    {
      title: Object.hasOwn(updates, 'title') ? updates.title : existing.title,
      summary: Object.hasOwn(updates, 'summary')
        ? updates.summary
        : existing.summary,
      ...Object.fromEntries(
        LIST_FIELDS.filter((key) => Object.hasOwn(updates, key)).map((key) => [
          key,
          updates[key],
        ]),
      ),
    },
    existing,
  );
  const updated = {
    ...existing,
    projectId,
    ...fields,
    source: Object.hasOwn(updates, 'source')
      ? sanitizeSource(updates.source)
      : existing.source,
    updatedAt: new Date().toISOString(),
  };

  await writeWorkspace(
    {
      ...state,
      checkpoints: state.checkpoints.map((checkpoint) =>
        checkpoint.id === checkpointId ? updated : checkpoint,
      ),
    },
    local,
  );
  return updated;
}

export async function deleteCheckpoint(
  checkpointId,
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  const state = await readWorkspace(chromeApi);
  if (!state.checkpoints.some((checkpoint) => checkpoint.id === checkpointId)) {
    throw new StorageError(
      STORAGE_ERROR_CODES.NOT_FOUND,
      'That checkpoint no longer exists.',
    );
  }

  await writeWorkspace(
    {
      ...state,
      checkpoints: state.checkpoints.filter(
        (checkpoint) => checkpoint.id !== checkpointId,
      ),
    },
    local,
  );
  return true;
}

export async function savePendingDraft(
  draft,
  chromeApi = globalThis.chrome,
) {
  const local = getLocalStorage(chromeApi);
  if (!draft || typeof draft !== 'object') {
    throw new StorageError(
      STORAGE_ERROR_CODES.VALIDATION,
      'There is no captured draft to review.',
    );
  }

  const pending = {
    ...draft,
    pendingSavedAt: new Date().toISOString(),
  };

  try {
    await local.set({ [STORAGE_KEYS.pendingDraft]: pending });
  } catch (error) {
    throw new StorageError(
      STORAGE_ERROR_CODES.WRITE_FAILED,
      `Could not stage the captured draft: ${errorMessage(error)}`,
      error,
    );
  }

  return pending;
}

export async function readPendingDraft(chromeApi = globalThis.chrome) {
  const local = getLocalStorage(chromeApi);

  let result;
  try {
    result = await local.get(STORAGE_KEYS.pendingDraft);
  } catch (error) {
    throw new StorageError(
      STORAGE_ERROR_CODES.READ_FAILED,
      `Could not read the pending draft: ${errorMessage(error)}`,
      error,
    );
  }

  const draft = result?.[STORAGE_KEYS.pendingDraft];
  if (!draft || typeof draft !== 'object' || typeof draft.title !== 'string') {
    return null;
  }

  return draft;
}

export async function clearPendingDraft(chromeApi = globalThis.chrome) {
  const local = getLocalStorage(chromeApi);
  try {
    await local.remove(STORAGE_KEYS.pendingDraft);
  } catch (error) {
    throw new StorageError(
      STORAGE_ERROR_CODES.WRITE_FAILED,
      `Could not clear the pending draft: ${errorMessage(error)}`,
      error,
    );
  }

  return true;
}

export async function clearWorkspace(chromeApi = globalThis.chrome) {
  const local = getLocalStorage(chromeApi);
  try {
    await local.remove([STORAGE_KEYS.workspace, STORAGE_KEYS.pendingDraft]);
  } catch (error) {
    throw new StorageError(
      STORAGE_ERROR_CODES.WRITE_FAILED,
      `Could not clear local ReCap data: ${errorMessage(error)}`,
      error,
    );
  }

  return true;
}
