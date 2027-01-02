import { describe, expect, it } from 'vitest';
import {
  STORAGE_ERROR_CODES,
  STORAGE_KEYS,
  StorageError,
  clearPendingDraft,
  clearWorkspace,
  createCheckpoint,
  createProject,
  deleteCheckpoint,
  deleteProject,
  normalizeWorkspace,
  readPendingDraft,
  readWorkspace,
  savePendingDraft,
  updateCheckpoint,
  updateProject,
} from '../src/lib/storage.js';

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function createFakeChrome({
  seed = {},
  failGet = false,
  failSet = false,
  failRemove = false,
} = {}) {
  const store = new Map(Object.entries(seed).map(([key, value]) => [key, clone(value)]));

  const chromeApi = {
    storage: {
      local: {
        async get(key) {
          if (failGet) {
            throw new Error('storage read failed');
          }

          const keys = Array.isArray(key) ? key : [key];
          const result = {};
          for (const itemKey of keys) {
            if (store.has(itemKey)) {
              result[itemKey] = clone(store.get(itemKey));
            }
          }
          return result;
        },
        async set(values) {
          if (failSet) {
            throw new Error('storage write failed');
          }

          for (const [key, value] of Object.entries(values)) {
            store.set(key, clone(value));
          }
        },
        async remove(keys) {
          if (failRemove) {
            throw new Error('storage remove failed');
          }

          for (const key of Array.isArray(keys) ? keys : [keys]) {
            store.delete(key);
          }
        },
      },
    },
  };

  return { chromeApi, store };
}

describe('local storage operations', () => {
  it('reads an empty workspace and normalizes malformed records', async () => {
    const { chromeApi } = createFakeChrome();
    expect(await readWorkspace(chromeApi)).toEqual({
      version: 1,
      projects: [],
      checkpoints: [],
    });

    expect(
      normalizeWorkspace({
        projects: [{ id: 'p1', name: '  Project  ', description: 42 }, null],
        checkpoints: [
          {
            id: 'c1',
            projectId: 'p1',
            title: '  Title ',
            pendingTasks: 'One\nTwo',
            extra: 'ignored',
          },
          { id: 'missing-title', projectId: 'p1' },
        ],
      }),
    ).toMatchObject({
      version: 1,
      projects: [{ id: 'p1', name: 'Project', description: '' }],
      checkpoints: [
        {
          id: 'c1',
          projectId: 'p1',
          title: 'Title',
          pendingTasks: ['One', 'Two'],
        },
      ],
    });
  });

  it('creates, updates, and deletes projects with validation', async () => {
    const { chromeApi, store } = createFakeChrome();

    const project = await createProject(
      { name: '  Website  ', description: 'Marketing site' },
      chromeApi,
    );
    expect(project).toMatchObject({
      name: 'Website',
      description: 'Marketing site',
    });
    expect(project.id).toMatch(/^project_/);
    expect(store.has(STORAGE_KEYS.workspace)).toBe(true);

    await expect(
      createProject({ name: 'website' }, chromeApi),
    ).rejects.toBeInstanceOf(StorageError);
    await expect(createProject({ name: '   ' }, chromeApi)).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.VALIDATION,
    });

    const renamed = await updateProject(
      project.id,
      { name: 'Website v2', description: 'Updated' },
      chromeApi,
    );
    expect(renamed.name).toBe('Website v2');

    await deleteProject(project.id, chromeApi);
    expect((await readWorkspace(chromeApi)).projects).toEqual([]);
    await expect(deleteProject(project.id, chromeApi)).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.NOT_FOUND,
    });
  });

  it('creates, updates, lists, and deletes checkpoints under projects', async () => {
    const { chromeApi } = createFakeChrome();
    const project = await createProject({ name: 'Website' }, chromeApi);
    const otherProject = await createProject({ name: 'Research' }, chromeApi);

    await expect(
      createCheckpoint(
        { projectId: 'missing', title: 'Orphan' },
        chromeApi,
      ),
    ).rejects.toMatchObject({ code: STORAGE_ERROR_CODES.VALIDATION });
    await expect(
      createCheckpoint({ projectId: project.id, title: '  ' }, chromeApi),
    ).rejects.toMatchObject({ code: STORAGE_ERROR_CODES.VALIDATION });

    const checkpoint = await createCheckpoint(
      {
        projectId: project.id,
        title: '  Launch plan ',
        summary: 'Summary',
        requirements: [' One ', '', 'One', 'Two'],
        pendingTasks: 'Add tests\nAdd tests',
        source: {
          title: 'Launch plan',
          url: 'https://chatgpt.com/c/1',
          capturedAt: '2027-01-01T00:00:00.000Z',
          messageCount: 4,
        },
      },
      chromeApi,
    );

    expect(checkpoint).toMatchObject({
      projectId: project.id,
      title: 'Launch plan',
      requirements: ['One', 'Two'],
      pendingTasks: ['Add tests'],
      constraints: [],
      decisions: [],
      completedTasks: [],
      unresolvedQuestions: [],
      source: { messageCount: 4 },
    });
    expect(checkpoint.id).toMatch(/^checkpoint_/);

    const updated = await updateCheckpoint(
      checkpoint.id,
      {
        title: 'Launch plan v2',
        decisions: 'Use React',
        projectId: otherProject.id,
      },
      chromeApi,
    );
    expect(updated).toMatchObject({
      title: 'Launch plan v2',
      decisions: ['Use React'],
      projectId: otherProject.id,
      requirements: ['One', 'Two'],
      createdAt: checkpoint.createdAt,
    });

    await expect(
      updateCheckpoint(checkpoint.id, { projectId: 'missing' }, chromeApi),
    ).rejects.toMatchObject({ code: STORAGE_ERROR_CODES.VALIDATION });
    await expect(
      updateCheckpoint('missing', { title: 'Nope' }, chromeApi),
    ).rejects.toMatchObject({ code: STORAGE_ERROR_CODES.NOT_FOUND });

    const workspace = await readWorkspace(chromeApi);
    expect(workspace.checkpoints).toHaveLength(1);

    await deleteCheckpoint(checkpoint.id, chromeApi);
    expect((await readWorkspace(chromeApi)).checkpoints).toEqual([]);
    await expect(deleteCheckpoint(checkpoint.id, chromeApi)).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.NOT_FOUND,
    });
  });

  it('deleting a project also deletes its checkpoints but keeps others', async () => {
    const { chromeApi } = createFakeChrome();
    const first = await createProject({ name: 'First' }, chromeApi);
    const second = await createProject({ name: 'Second' }, chromeApi);
    await createCheckpoint(
      { projectId: first.id, title: 'First checkpoint' },
      chromeApi,
    );
    await createCheckpoint(
      { projectId: second.id, title: 'Second checkpoint' },
      chromeApi,
    );

    await deleteProject(first.id, chromeApi);
    const workspace = await readWorkspace(chromeApi);

    expect(workspace.projects.map((project) => project.id)).toEqual([second.id]);
    expect(workspace.checkpoints.map((checkpoint) => checkpoint.title)).toEqual([
      'Second checkpoint',
    ]);
  });

  it('stages, reads, and clears a pending draft, and clears all data', async () => {
    const { chromeApi } = createFakeChrome();
    await createProject({ name: 'Website' }, chromeApi);

    expect(await readPendingDraft(chromeApi)).toBeNull();
    await savePendingDraft(
      { title: 'Draft title', summary: 'Draft summary' },
      chromeApi,
    );
    expect(await readPendingDraft(chromeApi)).toMatchObject({
      title: 'Draft title',
      summary: 'Draft summary',
    });

    await clearPendingDraft(chromeApi);
    expect(await readPendingDraft(chromeApi)).toBeNull();

    await savePendingDraft({ title: 'Another draft' }, chromeApi);
    await clearWorkspace(chromeApi);
    expect((await readWorkspace(chromeApi)).projects).toEqual([]);
    expect(await readPendingDraft(chromeApi)).toBeNull();
  });

  it('reports missing Chrome storage and wraps read/write failures', async () => {
    await expect(readWorkspace(undefined)).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.UNAVAILABLE,
    });

    const failingRead = createFakeChrome({ failGet: true });
    await expect(readWorkspace(failingRead.chromeApi)).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.READ_FAILED,
      message: expect.stringContaining('storage read failed'),
    });

    const failingWrite = createFakeChrome({ failSet: true });
    await expect(
      createProject({ name: 'Blocked' }, failingWrite.chromeApi),
    ).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.WRITE_FAILED,
      message: expect.stringContaining('storage write failed'),
    });

    const failingRemove = createFakeChrome({ failRemove: true });
    await expect(clearWorkspace(failingRemove.chromeApi)).rejects.toMatchObject({
      code: STORAGE_ERROR_CODES.WRITE_FAILED,
    });
  });
});
