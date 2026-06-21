import { useState, useEffect } from 'react';
import { get, set, del } from 'idb-keyval';
import { ProjectIndexEntry, generateId } from '../types';

export const PROJECTS_INDEX_KEY = 'storyforge_projects_index';

export function useProjects() {
  const [projects, setProjects] = useState<ProjectIndexEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Initial load
  useEffect(() => {
    async function loadIndex() {
      try {
        const saved = await get(PROJECTS_INDEX_KEY);
        if (saved) {
          setProjects(saved);
        }
      } catch (e) {
        console.error('Error loading projects index from idb', e);
      } finally {
        setIsLoading(false);
      }
    }
    loadIndex();
  }, []);

  // Sync to idb on changes
  useEffect(() => {
    if (!isLoading) {
      set(PROJECTS_INDEX_KEY, projects).catch(e => console.error('Error saving projects index', e));
    }
  }, [projects, isLoading]);

  const addProject = (name: string): string => {
    const newId = generateId();
    const newEntry: ProjectIndexEntry = {
      id: newId,
      name,
      lastModified: Date.now()
    };
    setProjects(prev => [newEntry, ...prev]);
    return newId;
  };

  const importProject = (id: string, name: string) => {
    setProjects(prev => {
      if (prev.find(p => p.id === id)) {
        return prev;
      }
      return [{ id, name, lastModified: Date.now() }, ...prev];
    });
  };

  const updateProjectTimestamp = (id: string, newName?: string) => {
    setProjects(prev => 
      prev.map(p => {
        if (p.id === id) {
          return { ...p, lastModified: Date.now(), name: newName || p.name };
        }
        return p;
      })
    );
  };

  const removeProject = (id: string) => {
    setProjects(prev => prev.filter(p => p.id !== id));
    del(`storyforge_project_${id}`).catch(e => console.error('Error deleting project from idb', e));
  };

  const removeFromRecents = (id: string) => {
    setProjects(prev => prev.filter(p => p.id !== id));
  };

  const renameProject = (id: string, newName: string) => {
    setProjects(prev => 
      prev.map(p => {
        if (p.id === id) {
          return { ...p, name: newName };
        }
        return p;
      })
    );
    
    // Update payload asynchronously without blocking
    get(`storyforge_project_${id}`).then((proj: any) => {
      if (proj) {
        proj.name = newName;
        return set(`storyforge_project_${id}`, proj);
      }
    }).catch(e => console.error('Failed to rename internal project data in idb', e));
  };

  return {
    projects,
    isLoading,
    addProject,
    importProject,
    updateProjectTimestamp,
    removeProject,
    removeFromRecents,
    renameProject
  };
}
