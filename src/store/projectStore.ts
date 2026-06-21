import { create } from 'zustand';
import { get, set } from 'idb-keyval';
import { BinderNode, generateDefaultProject, Snapshot } from '../types';

interface ProjectState {
  projectId: string;
  project: BinderNode;
  isLoading: boolean;
  activeNodeId: string | null;
  historyStack: string[];
  historyIndex: number;

  // Actions
  loadProject: (idOrProject: string | BinderNode) => Promise<void>;
  setActiveNodeId: (id: string | null) => void;
  handleNavigateBack: () => void;
  handleNavigateForward: () => void;
  updateNode: (id: string, updates: Partial<Omit<BinderNode, 'id' | 'children' | 'type'>>) => void;
  addNode: (parentId: string, type: BinderNode['type'], name: string, useTemplate?: boolean) => void;
  deleteNode: (id: string) => void;
  moveNode: (nodeId: string, newParentId: string) => boolean;
  reorderNode: (parentId: string, nodeId: string, newIndex: number) => void;
  takeSnapshot: (nodeId: string, name: string) => void;
  restoreSnapshot: (nodeId: string, snapshotId: string) => void;
  deleteSnapshot: (nodeId: string, snapshotId: string) => void;
  emptyTrash: () => void;
  duplicateNode: (id: string) => void;
}

// Helpers
const updateNodeInTree = (
  current: BinderNode,
  id: string,
  updates: Partial<Omit<BinderNode, 'id' | 'children' | 'type'>>
): BinderNode => {
  if (current.id === id) {
    return { ...current, ...updates };
  }
  return {
    ...current,
    children: current.children.map((child) => updateNodeInTree(child, id, updates)),
  };
};

const findNodeRecursive = (current: BinderNode, id: string): BinderNode | null => {
  if (current.id === id) return current;
  for (const child of current.children) {
    const found = findNodeRecursive(child, id);
    if (found) return found;
  }
  return null;
};

const findParentRecursive = (current: BinderNode, childId: string): BinderNode | null => {
  for (const child of current.children) {
    if (child.id === childId) return current;
    const found = findParentRecursive(child, childId);
    if (found) return found;
  }
  return null;
};

// Auto-save debounce timer
let saveTimeout: any = null;
const debouncedSave = (projectId: string, project: BinderNode) => {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    const key = `storyforge_project_${projectId}`;
    set(key, project).catch(e => console.error('Error saving project', e));
    
    get('storyforge_projects_index').then(index => {
      if (index) {
        const updatedIndex = index.map((p: any) => p.id === projectId ? { ...p, lastModified: Date.now(), name: project.name } : p);
        set('storyforge_projects_index', updatedIndex);
      }
    });
  }, 1000);
};

export const useProjectStore = create<ProjectState>((setStore, getStore) => ({
  projectId: '',
  project: generateDefaultProject(),
  isLoading: true,
  activeNodeId: 'scene_1',
  historyStack: ['scene_1'],
  historyIndex: 0,

  loadProject: async (idOrProject) => {
    if (typeof idOrProject === 'string') {
      setStore({ isLoading: true, projectId: idOrProject });
      const key = `storyforge_project_${idOrProject}`;
      const saved = await get(key);
      if (saved) {
        setStore({ project: saved, isLoading: false });
      } else {
        setStore({ project: generateDefaultProject(), isLoading: false });
      }
    } else {
      // It's a BinderNode
      setStore({ project: idOrProject, projectId: idOrProject.id, isLoading: false });
      debouncedSave(idOrProject.id, idOrProject);
    }
  },

  setActiveNodeId: (id: string | null) => {
    const state = getStore();
    if (!id || state.activeNodeId === id) {
      setStore({ activeNodeId: id });
      return;
    }
    
    const prevStack = state.historyStack;
    const nextStack = prevStack.slice(0, state.historyIndex + 1);
    
    if (nextStack[nextStack.length - 1] === id) {
      setStore({ activeNodeId: id });
      return;
    }
    
    // Cap at 50 items
    let updatedStack = [...nextStack, id];
    if (updatedStack.length > 50) {
      updatedStack = updatedStack.slice(updatedStack.length - 50);
    }
    
    setStore({ 
      activeNodeId: id,
      historyStack: updatedStack,
      historyIndex: updatedStack.length - 1
    });
  },

  handleNavigateBack: () => {
    const { historyIndex, historyStack } = getStore();
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      setStore({ historyIndex: prevIdx, activeNodeId: historyStack[prevIdx] });
    }
  },

  handleNavigateForward: () => {
    const { historyIndex, historyStack } = getStore();
    if (historyIndex < historyStack.length - 1) {
      const nextIdx = historyIndex + 1;
      setStore({ historyIndex: nextIdx, activeNodeId: historyStack[nextIdx] });
    }
  },

  updateNode: (id, updates) => {
    setStore((state) => {
      const nextProject = updateNodeInTree(state.project, id, updates);
      debouncedSave(state.projectId, nextProject);
      return { project: nextProject };
    });
  },

  addNode: (parentId, type, name, useTemplate) => {
    setStore((state) => {
      const newNode: BinderNode = {
        id: Math.random().toString(36).substr(2, 9),
        type, name, content: useTemplate ? 'Conteúdo do template' : '', wordCount: 0, children: [], status: 'Sem Status', pov: '', characters: '', location: '', date: '', summary: '', snapshots: []
      };
      
      const addNodeToTree = (current: BinderNode): BinderNode => {
        if (current.id === parentId) return { ...current, children: [...current.children, newNode] };
        return { ...current, children: current.children.map(addNodeToTree) };
      };
      
      const nextProject = addNodeToTree(state.project);
      debouncedSave(state.projectId, nextProject);
      getStore().setActiveNodeId(newNode.id);
      return { project: nextProject };
    });
  },

  deleteNode: (id) => {
    if (id === 'root') return;
    setStore((state) => {
      const deleteNodeFromTree = (current: BinderNode): BinderNode | null => {
        if (current.id === id) return null;
        return { ...current, children: current.children.map(deleteNodeFromTree).filter(c => c !== null) as BinderNode[] };
      };
      
      const nextProject = deleteNodeFromTree(state.project) as BinderNode;
      debouncedSave(state.projectId, nextProject);
      if (state.activeNodeId === id) {
        setTimeout(() => getStore().setActiveNodeId(null), 0);
      }
      return { project: nextProject };
    });
  },

  moveNode: (nodeId, newParentId) => {
    if (nodeId === newParentId) return false;
    let success = true;
    setStore((state) => {
      let isCycle = false;
      const checkCycle = (n: BinderNode) => {
        if (n.id === newParentId) isCycle = true;
        (n.children || []).forEach(checkCycle);
      };
      const dragged = findNodeRecursive(state.project, nodeId);
      if (dragged) checkCycle(dragged);
      if (isCycle) {
        success = false;
        return state;
      }

      const treeCopy = JSON.parse(JSON.stringify(state.project)) as BinderNode;
      let draggedNode: BinderNode | null = null;
      let parentNode: BinderNode | null = null;

      const findAndDetach = (n: BinderNode) => {
        for (let i = 0; i < (n.children || []).length; i++) {
          if (n.children[i].id === nodeId) {
            draggedNode = n.children.splice(i, 1)[0];
            return;
          }
          findAndDetach(n.children[i]);
        }
      };
      findAndDetach(treeCopy);
      if (!draggedNode) return state;

      const findParent = (n: BinderNode) => {
        if (n.id === newParentId) { parentNode = n; return; }
        (n.children || []).forEach(findParent);
      };
      findParent(treeCopy);

      if (parentNode) {
        if (!(parentNode as BinderNode).children) (parentNode as BinderNode).children = [];
        (parentNode as BinderNode).children.push(draggedNode);
      }
      
      debouncedSave(state.projectId, treeCopy);
      return { project: treeCopy };
    });
    return success;
  },

  reorderNode: (parentId, nodeId, newIndex) => {
    setStore((state) => {
      const treeCopy = JSON.parse(JSON.stringify(state.project)) as BinderNode;
      let draggedNode: BinderNode | null = null;
      let parentNode: BinderNode | null = null;

      const findAndDetach = (n: BinderNode) => {
        for (let i = 0; i < (n.children || []).length; i++) {
          if (n.children[i].id === nodeId) {
            draggedNode = n.children.splice(i, 1)[0];
            return;
          }
          findAndDetach(n.children[i]);
        }
      };
      findAndDetach(treeCopy);
      if (!draggedNode) return state;

      const findParent = (n: BinderNode) => {
        if (n.id === parentId) { parentNode = n; return; }
        (n.children || []).forEach(findParent);
      };
      findParent(treeCopy);

      if (parentNode) {
        const parent = parentNode as BinderNode;
        if (!parent.children) parent.children = [];
        const safeIndex = Math.max(0, Math.min(newIndex, parent.children.length));
        parent.children.splice(safeIndex, 0, draggedNode);
      }

      debouncedSave(state.projectId, treeCopy);
      return { project: treeCopy };
    });
  },

  takeSnapshot: (nodeId, name) => {
    setStore((state) => {
      const newSnapshotId = Math.random().toString(36).substr(2, 9);
      const updateSnapshotRecursive = (current: BinderNode): BinderNode => {
        if (current.id === nodeId) {
          const newSnapshot: Snapshot = { id: newSnapshotId, timestamp: new Date().toISOString(), name, content: current.content };
          return { ...current, snapshots: [newSnapshot, ...(current.snapshots || [])] };
        }
        return { ...current, children: current.children.map(updateSnapshotRecursive) };
      };
      const nextProject = updateSnapshotRecursive(state.project);
      debouncedSave(state.projectId, nextProject);
      return { project: nextProject };
    });
  },

  restoreSnapshot: (nodeId, snapshotId) => {
    setStore((state) => {
      const restoreRecursive = (current: BinderNode): BinderNode => {
        if (current.id === nodeId) {
          const snapshot = current.snapshots?.find(s => s.id === snapshotId);
          if (snapshot) return { ...current, content: snapshot.content };
        }
        return { ...current, children: current.children.map(restoreRecursive) };
      };
      const nextProject = restoreRecursive(state.project);
      debouncedSave(state.projectId, nextProject);
      return { project: nextProject };
    });
  },

  deleteSnapshot: (nodeId, snapshotId) => {
    setStore((state) => {
      const deleteRecursive = (current: BinderNode): BinderNode => {
        if (current.id === nodeId) return { ...current, snapshots: current.snapshots?.filter(s => s.id !== snapshotId) || [] };
        return { ...current, children: current.children.map(deleteRecursive) };
      };
      const nextProject = deleteRecursive(state.project);
      debouncedSave(state.projectId, nextProject);
      return { project: nextProject };
    });
  },

  emptyTrash: () => {
    setStore((state) => {
      const emptyTrashRecursive = (node: BinderNode): BinderNode => {
        if (node.id === 'trash') return { ...node, children: [] };
        return { ...node, children: node.children.map(emptyTrashRecursive) };
      };
      const nextProject = emptyTrashRecursive(state.project);
      debouncedSave(state.projectId, nextProject);
      
      if (state.activeNodeId) {
        const nodeStillExists = findNodeRecursive(nextProject, state.activeNodeId);
        if (!nodeStillExists) {
          setTimeout(() => getStore().setActiveNodeId(null), 0);
        }
      }
      return { project: nextProject };
    });
  },

  duplicateNode: (id) => {
    setStore((state) => {
      const original = findNodeRecursive(state.project, id);
      const parent = findParentRecursive(state.project, id);
      if (!original || !parent) return state;

      const cloneNode = (node: BinderNode): BinderNode => {
        const isContainer = ['manuscript', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'templates_root', 'trash', 'root'].includes(node.type);
        return {
          ...node,
          id: Math.random().toString(36).substr(2, 9),
          name: isContainer ? node.name : `${node.name} (Cópia)`,
          children: node.children.map(cloneNode),
          snapshots: []
        };
      };

      const cloned = cloneNode(original);
      cloned.name = `${original.name} (Cópia)`;

      const insertRecursive = (node: BinderNode): BinderNode => {
        if (node.id === parent.id) {
          const index = node.children.findIndex(c => c.id === id);
          const newChildren = [...node.children];
          newChildren.splice(index + 1, 0, cloned);
          return { ...node, children: newChildren };
        }
        return { ...node, children: node.children.map(insertRecursive) };
      };

      const nextProject = insertRecursive(state.project);
      debouncedSave(state.projectId, nextProject);
      setTimeout(() => getStore().setActiveNodeId(cloned.id), 0);
      return { project: nextProject };
    });
  }
}));

export const findNode = (id: string) => {
  return findNodeRecursive(useProjectStore.getState().project, id);
};

export const findParent = (id: string) => {
  return findParentRecursive(useProjectStore.getState().project, id);
};
