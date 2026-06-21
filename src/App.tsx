import { useState, useEffect } from 'react';
import { BinderNode, generateDefaultProject } from './types';
import { MenuBar } from './core/layout/MenuBar';
import { BinderSidebar } from './features/binder/BinderSidebar';
import { Workspace } from './features/workspace/Workspace';
import { Inspector } from './features/editor/Inspector';
import { ProjectLauncher } from './features/launcher/ProjectLauncher';
import { useProjects } from './hooks/useProjects';
import { PencilLoader } from './core/ui/PencilLoader';
import { Compiler } from './features/compiler/CompilerModal';
import { useProjectStore } from './store/projectStore';
import { useUIStore } from './store/uiStore';
import { useSessionStore } from './store/sessionStore';
import { get } from 'idb-keyval';

interface EditorEnvironmentProps {
  projectId: string;
  onExit: () => void;
}

function EditorEnvironment({ projectId, onExit }: EditorEnvironmentProps) {
  const { loadProject, activeNodeId, project } = useProjectStore();
  const {
    showSidebar, setShowSidebar,
    showInspector, setShowInspector,
    isFocusMode, setIsFocusMode,
    showCompileModal, setShowCompileModal,
    setFolderView
  } = useUIStore();
  const {
    sessionActive, setSessionTimeSeconds, setSessionWordsWritten, sessionStartWordCount
  } = useSessionStore();

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    get(`storyforge_project_${projectId}`).then((p: any) => {
      if (p) loadProject(p);
      else loadProject(generateDefaultProject());
      setIsLoading(false);
    }).catch(e => {
      console.error(e);
      loadProject(generateDefaultProject());
      setIsLoading(false);
    });
  }, [projectId, loadProject]);

  // Handle Fullscreen exit via ESC key
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      if (!isCurrentlyFullscreen && isFocusMode) {
        setIsFocusMode(false);
        setShowSidebar(true);
        setShowInspector(true);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isFocusMode, setIsFocusMode, setShowSidebar, setShowInspector]);

  // Bind Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isTyping = activeEl && (
        activeEl.tagName === 'INPUT' || 
        activeEl.tagName === 'TEXTAREA' || 
        activeEl.getAttribute('contenteditable') === 'true'
      );

      if (e.key === 'F9') { e.preventDefault(); setShowSidebar(!showSidebar); }
      if (e.key === 'F11') { 
        e.preventDefault(); 
        if (!isFocusMode) {
          setShowSidebar(false); setShowInspector(false); setIsFocusMode(true);
          if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        } else {
          setShowSidebar(true); setShowInspector(true); setIsFocusMode(false);
          if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        }
      }
      if ((e.altKey && e.key.toLowerCase() === 'i') || (e.ctrlKey && e.shiftKey && e.key === 'I')) { e.preventDefault(); setShowInspector(!showInspector); }
      if (e.ctrlKey && e.key === '2') { e.preventDefault(); setFolderView('corkboard'); }
      if (e.ctrlKey && e.key === '3') { e.preventDefault(); setFolderView('outliner'); }
      if (e.ctrlKey && e.key.toLowerCase() === 'e') { e.preventDefault(); setShowCompileModal(true); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFocusMode, showSidebar, showInspector, setIsFocusMode, setShowSidebar, setShowInspector, setFolderView, setShowCompileModal]);

  if (isLoading) return <div style={{ width: '100vw', height: '100vh', background: 'var(--bg-main)' }}><PencilLoader message="Abrindo o manuscrito..." /></div>;

  return (
    <div className="app-container">
      <MenuBar onExit={onExit} />
      <div className={`main-content ${isFocusMode ? 'focus-mode' : ''}`}>
        {showSidebar && <BinderSidebar />}
        <Workspace />
        {activeNodeId && showInspector && <Inspector />}
      </div>
      {showCompileModal && <Compiler onClose={() => setShowCompileModal(false)} />}
    </div>
  );
}

export default function App() {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const { projects, isLoading, importProject, addProject, renameProject, removeProject, removeFromRecents } = useProjects();
  
  const { theme } = useUIStore();

  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);

  const handleLaunchProject = (id: string) => {
    setSelectedProjectId(id);
  };

  const handleAddProject = (name: string) => {
    const newId = addProject(name);
    handleLaunchProject(newId);
    return newId;
  };

  const handleImportProject = (id: string, name: string) => {
    importProject(id, name);
    handleLaunchProject(id);
  };

  if (isLoading) return <div style={{ width: '100vw', height: '100vh', background: 'var(--bg-main)' }}><PencilLoader message="Carregando projetos..." /></div>;

  return selectedProjectId ? (
    <EditorEnvironment projectId={selectedProjectId} onExit={() => setSelectedProjectId(null)} />
  ) : (
    <ProjectLauncher
      projects={projects}
      onSelectProject={handleLaunchProject}
      addProject={handleAddProject}
      importProject={handleImportProject}
      renameProject={renameProject}
      removeProject={removeProject}
      removeFromRecents={removeFromRecents}
    />
  );
}
