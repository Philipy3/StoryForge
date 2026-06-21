import { useState, useEffect } from 'react';
import { get, set } from 'idb-keyval';
import { BinderNode, generateDefaultProject, Snapshot } from '../types';

export function useProject(projectId: string) {
  const localStorageKey = `storyforge_project_${projectId}`;

  const [project, setProject] = useState<BinderNode>(generateDefaultProject());
  const [isLoading, setIsLoading] = useState(true);

  // Initial load
  useEffect(() => {
    let isMounted = true;
    async function loadProject() {
      setIsLoading(true);
      try {
        const saved = await get(localStorageKey);
        if (saved && isMounted) {
          setProject(saved);
        } else if (isMounted) {
          // If no project in IndexedDB, use default
          setProject(generateDefaultProject());
        }
      } catch (e) {
        console.error('Error loading project from idb', e);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadProject();
    return () => { isMounted = false; };
  }, [projectId, localStorageKey]);

  const [activeNodeId, setActiveNodeId] = useState<string | null>('scene_1');
  const [historyStack, setHistoryStack] = useState<string[]>(['scene_1']);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Monitor activeNodeId changes to build history stack
  useEffect(() => {
    if (!activeNodeId) return;
    
    setHistoryStack((prev) => {
      // If the node at historyIndex is already this activeNodeId, do nothing (we navigated via back/forward)
      if (prev[historyIndex] === activeNodeId) {
        return prev;
      }
      
      // Truncate any forward history and append the new node
      const nextStack = prev.slice(0, historyIndex + 1);
      
      // Avoid pushing duplicate consecutively
      if (nextStack[nextStack.length - 1] === activeNodeId) {
        return prev;
      }
      
      const updated = [...nextStack, activeNodeId];
      setHistoryIndex(updated.length - 1);
      return updated;
    });
  }, [activeNodeId]);

  const handleNavigateBack = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      setHistoryIndex(prevIdx);
      setActiveNodeId(historyStack[prevIdx]);
    }
  };

  const handleNavigateForward = () => {
    if (historyIndex < historyStack.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setActiveNodeId(historyStack[nextIdx]);
    }
  };

  // Autosave
  useEffect(() => {
    if (isLoading) return; // Do not save while loading

    set(localStorageKey, project).catch(e => console.error('Error saving project to idb', e));
    
    // Also update lastModified in the projects index asynchronously
    get('storyforge_projects_index').then(index => {
      if (index) {
        const updatedIndex = index.map((p: any) => {
          if (p.id === projectId) {
            return { ...p, lastModified: Date.now(), name: project.name };
          }
          return p;
        });
        set('storyforge_projects_index', updatedIndex);
      }
    }).catch(e => console.error('Error updating project index timestamp in idb', e));
  }, [project, localStorageKey, projectId, isLoading]);

  // Recursively find a node
  const findNodeRecursive = (current: BinderNode, id: string): BinderNode | null => {
    if (current.id === id) return current;
    for (const child of current.children) {
      const found = findNodeRecursive(child, id);
      if (found) return found;
    }
    return null;
  };

  const findNode = (id: string): BinderNode | null => {
    return findNodeRecursive(project, id);
  };

  // Recursively find a node's parent
  const findParentRecursive = (current: BinderNode, childId: string): BinderNode | null => {
    for (const child of current.children) {
      if (child.id === childId) return current;
      const found = findParentRecursive(child, childId);
      if (found) return found;
    }
    return null;
  };

  const findParent = (childId: string): BinderNode | null => {
    return findParentRecursive(project, childId);
  };

  // Update node helper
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

  const updateNode = (id: string, updates: Partial<Omit<BinderNode, 'id' | 'children' | 'type'>>) => {
    setProject((prev) => updateNodeInTree(prev, id, updates));
  };

  // Save snapshot
  const takeSnapshot = (nodeId: string, name: string) => {
    setProject(prev => {
      const newSnapshotId = Math.random().toString(36).substr(2, 9);
      const updateSnapshotRecursive = (current: BinderNode): BinderNode => {
        if (current.id === nodeId) {
          const newSnapshot: Snapshot = {
            id: newSnapshotId,
            timestamp: new Date().toISOString(),
            name,
            content: current.content
          };
          return {
            ...current,
            snapshots: [newSnapshot, ...(current.snapshots || [])]
          };
        }
        return {
          ...current,
          children: current.children.map(updateSnapshotRecursive)
        };
      };
      return updateSnapshotRecursive(prev);
    });
  };

  // Restore snapshot
  const restoreSnapshot = (nodeId: string, snapshotId: string) => {
    setProject(prev => {
      const restoreRecursive = (current: BinderNode): BinderNode => {
        if (current.id === nodeId) {
          const snapshot = current.snapshots?.find(s => s.id === snapshotId);
          if (snapshot) {
            return {
              ...current,
              content: snapshot.content
            };
          }
        }
        return {
          ...current,
          children: current.children.map(restoreRecursive)
        };
      };
      return restoreRecursive(prev);
    });
  };

  // Delete snapshot
  const deleteSnapshot = (nodeId: string, snapshotId: string) => {
    setProject(prev => {
      const deleteRecursive = (current: BinderNode): BinderNode => {
        if (current.id === nodeId) {
          return {
            ...current,
            snapshots: current.snapshots?.filter(s => s.id !== snapshotId) || []
          };
        }
        return {
          ...current,
          children: current.children.map(deleteRecursive)
        };
      };
      return deleteRecursive(prev);
    });
  };

  // Add node helper
  const addNodeToTree = (
    current: BinderNode,
    parentId: string,
    newNode: BinderNode
  ): BinderNode => {
    if (current.id === parentId) {
      return {
        ...current,
        children: [...current.children, newNode],
      };
    }
    return {
      ...current,
      children: current.children.map((child) => addNodeToTree(child, parentId, newNode)),
    };
  };

  const addNode = (parentId: string, type: BinderNode['type'], name: string, useTemplate?: boolean) => {
    const newNode: BinderNode = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      name,
      content: useTemplate ? 'Conteúdo do template' : '',
      children: [],
      status: 'Sem Status',
      pov: '',
      characters: '',
      location: '',
      date: '',
      summary: '',
      snapshots: []
    };
    setProject((prev) => addNodeToTree(prev, parentId, newNode));
    setActiveNodeId(newNode.id);
  };

  // Delete node helper
  const deleteNodeFromTree = (current: BinderNode, id: string): BinderNode | null => {
    if (current.id === id) return null; // Remove this node
    return {
      ...current,
      children: current.children
        .map((child) => deleteNodeFromTree(child, id))
        .filter((child) => child !== null) as BinderNode[],
    };
  };

  const deleteNode = (id: string) => {
    if (id === 'root') return; // Cannot delete root
    setProject((prev) => deleteNodeFromTree(prev, id) as BinderNode);
    if (activeNodeId === id) {
      setActiveNodeId(null);
    }
  };

  const reorderNode = (parentId: string, nodeId: string, newIndex: number) => {
    setProject(prev => {
      const treeCopy = JSON.parse(JSON.stringify(prev)) as BinderNode;
      let draggedNode: BinderNode | null = null;
      let parentNode: BinderNode | null = null;

      // 1. Find and detach dragged node
      const findAndDetach = (node: BinderNode) => {
        for (let i = 0; i < (node.children || []).length; i++) {
          if (node.children[i].id === nodeId) {
            draggedNode = node.children.splice(i, 1)[0];
            return;
          }
          findAndDetach(node.children[i]);
        }
      };
      findAndDetach(treeCopy);

      if (!draggedNode) return prev;

      // 2. Find target parent
      const findParent = (node: BinderNode) => {
        if (node.id === parentId) {
          parentNode = node;
          return;
        }
        (node.children || []).forEach(findParent);
      };
      findParent(treeCopy);

      if (parentNode) {
        const parent = parentNode as BinderNode;
        const dragged = draggedNode as BinderNode;
        if (!parent.children) parent.children = [];
        const safeIndex = Math.max(0, Math.min(newIndex, parent.children.length));
        parent.children.splice(safeIndex, 0, dragged);
      }

      return treeCopy;
    });
  };

  const moveNode = (nodeId: string, newParentId: string): boolean => {
    if (nodeId === newParentId) return false;
    
    // Check if newParentId is inside nodeId to prevent cycles
    let isCycle = false;
    const checkCycle = (node: BinderNode) => {
      if (node.id === newParentId) isCycle = true;
      (node.children || []).forEach(checkCycle);
    };
    const dragged = findNode(nodeId);
    if (dragged) checkCycle(dragged);
    if (isCycle) return false;

    setProject(prev => {
      const treeCopy = JSON.parse(JSON.stringify(prev)) as BinderNode;
      let draggedNode: BinderNode | null = null;
      let parentNode: BinderNode | null = null;

      // 1. Find and detach dragged node
      const findAndDetach = (node: BinderNode) => {
        for (let i = 0; i < (node.children || []).length; i++) {
          if (node.children[i].id === nodeId) {
            draggedNode = node.children.splice(i, 1)[0];
            return;
          }
          findAndDetach(node.children[i]);
        }
      };
      findAndDetach(treeCopy);

      if (!draggedNode) return prev;

      // 2. Find target parent
      const findParent = (node: BinderNode) => {
        if (node.id === newParentId) {
          parentNode = node;
          return;
        }
        (node.children || []).forEach(findParent);
      };
      findParent(treeCopy);

      if (parentNode) {
        const parent = parentNode as BinderNode;
        const dragged = draggedNode as BinderNode;
        if (!parent.children) parent.children = [];
        parent.children.push(dragged);
      }

      return treeCopy;
    });
    return true;
  };

  const emptyTrash = () => {
    setProject(prev => {
      const emptyTrashRecursive = (node: BinderNode): BinderNode => {
        if (node.id === 'trash') {
          return { ...node, children: [] };
        }
        return {
          ...node,
          children: node.children.map(emptyTrashRecursive)
        };
      };
      return emptyTrashRecursive(prev);
    });
    if (activeNodeId) {
      const nodeStillExists = findNode(activeNodeId);
      if (!nodeStillExists) setActiveNodeId(null);
    }
  };

  const duplicateNode = (id: string) => {
    const original = findNode(id);
    const parent = findParent(id);
    if (!original || !parent) return;

    // Deep clone the node, generate new IDs
    const cloneNode = (node: BinderNode): BinderNode => {
      const isContainer = ['manuscript', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'templates_root', 'trash', 'root'].includes(node.type);
      
      return {
        ...node,
        id: Math.random().toString(36).substr(2, 9),
        name: isContainer ? node.name : `${node.name} (Cópia)`,
        children: node.children.map(cloneNode),
        snapshots: [] // Do not duplicate snapshots
      };
    };

    const cloned = cloneNode(original);
    
    // Make sure the top level clone clearly says it's a copy
    cloned.name = `${original.name} (Cópia)`;

    setProject(prev => {
      const insertRecursive = (node: BinderNode): BinderNode => {
        if (node.id === parent.id) {
          const index = node.children.findIndex(c => c.id === id);
          const newChildren = [...node.children];
          newChildren.splice(index + 1, 0, cloned);
          return { ...node, children: newChildren };
        }
        return {
          ...node,
          children: node.children.map(insertRecursive)
        };
      };
      return insertRecursive(prev);
    });
    
    setActiveNodeId(cloned.id);
  };

  return {
    project,
    isLoading,
    loadProject: setProject,
    activeNodeId,
    setActiveNodeId,
    updateNode,
    addNode,
    deleteNode,
    moveNode,
    reorderNode,
    findNode,
    findParent,
    historyStack,
    historyIndex,
    handleNavigateBack,
    handleNavigateForward,
    takeSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    emptyTrash,
    duplicateNode,
  };
}
