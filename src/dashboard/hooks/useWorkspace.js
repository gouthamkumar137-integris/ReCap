import { useCallback, useEffect, useState } from 'react';
import {
  clearPendingDraft,
  clearWorkspace,
  createCheckpoint,
  createProject,
  deleteCheckpoint,
  deleteProject,
  readPendingDraft,
  readWorkspace,
  updateCheckpoint,
} from '../../lib/storage.js';

const INITIAL_STATE = Object.freeze({
  loading: true,
  error: '',
  projects: [],
  checkpoints: [],
  pendingDraft: null,
});

export default function useWorkspace(chromeApi = globalThis.chrome) {
  const [workspace, setWorkspace] = useState(INITIAL_STATE);

  const refresh = useCallback(async () => {
    try {
      const [data, pendingDraft] = await Promise.all([
        readWorkspace(chromeApi),
        readPendingDraft(chromeApi),
      ]);

      setWorkspace({
        loading: false,
        error: '',
        projects: data.projects,
        checkpoints: data.checkpoints,
        pendingDraft,
      });
    } catch (error) {
      setWorkspace({
        loading: false,
        error:
          error?.message ||
          'ReCap could not read local workspace data from Chrome storage.',
        projects: [],
        checkpoints: [],
        pendingDraft: null,
      });
    }
  }, [chromeApi]);

  useEffect(() => {
    let isActive = true;

    async function loadInitialWorkspace() {
      try {
        const [data, pendingDraft] = await Promise.all([
          readWorkspace(chromeApi),
          readPendingDraft(chromeApi),
        ]);

        if (!isActive) {
          return;
        }

        setWorkspace({
          loading: false,
          error: '',
          projects: data.projects,
          checkpoints: data.checkpoints,
          pendingDraft,
        });
      } catch (error) {
        if (!isActive) {
          return;
        }

        setWorkspace({
          loading: false,
          error:
            error?.message ||
            'ReCap could not read local workspace data from Chrome storage.',
          projects: [],
          checkpoints: [],
          pendingDraft: null,
        });
      }
    }

    loadInitialWorkspace();
    return () => {
      isActive = false;
    };
  }, [chromeApi]);

  const actions = {
    refresh,
    async addProject(input) {
      const project = await createProject(input, chromeApi);
      await refresh();
      return project;
    },
    async removeProject(projectId) {
      await deleteProject(projectId, chromeApi);
      await refresh();
    },
    async addCheckpoint(input) {
      const checkpoint = await createCheckpoint(input, chromeApi);
      await refresh();
      return checkpoint;
    },
    async editCheckpoint(checkpointId, updates) {
      const checkpoint = await updateCheckpoint(
        checkpointId,
        updates,
        chromeApi,
      );
      await refresh();
      return checkpoint;
    },
    async removeCheckpoint(checkpointId) {
      await deleteCheckpoint(checkpointId, chromeApi);
      await refresh();
    },
    async discardPendingDraft() {
      await clearPendingDraft(chromeApi);
      await refresh();
    },
    async clearAllData() {
      await clearWorkspace(chromeApi);
      await refresh();
    },
  };

  return { workspace, actions };
}
