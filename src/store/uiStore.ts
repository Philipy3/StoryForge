import { create } from 'zustand';

interface UIState {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;

  showSidebar: boolean;
  setShowSidebar: (show: boolean) => void;

  showInspector: boolean;
  setShowInspector: (show: boolean) => void;

  folderView: 'editor' | 'corkboard' | 'outliner';
  setFolderView: (view: 'editor' | 'corkboard' | 'outliner') => void;

  editorZoom: number;
  setEditorZoom: (zoom: number) => void;

  isFocusMode: boolean;
  setIsFocusMode: (focus: boolean) => void;
  toggleFocusMode: () => void;

  isSplitActive: boolean;
  setIsSplitActive: (split: boolean) => void;
  toggleSplitView: () => void;

  secondaryActiveNodeId: string | null;
  setSecondaryActiveNodeId: (id: string | null) => void;

  showCompileModal: boolean;
  setShowCompileModal: (show: boolean) => void;

  showPageBorders: boolean;
  setShowPageBorders: (show: boolean) => void;

  showWordCount: boolean;
  setShowWordCount: (show: boolean) => void;

  showEditorWordCount: boolean;
  setShowEditorWordCount: (show: boolean) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  theme: (localStorage.getItem('storyforge_theme') as 'light' | 'dark') || 'dark',
  setTheme: (theme) => {
    localStorage.setItem('storyforge_theme', theme);
    set({ theme });
  },

  showSidebar: true,
  setShowSidebar: (show) => set({ showSidebar: show }),

  showInspector: false,
  setShowInspector: (show) => set({ showInspector: show }),

  folderView: 'corkboard',
  setFolderView: (view) => set({ folderView: view }),

  editorZoom: parseFloat(localStorage.getItem('storyforge_editor_zoom') || '1.0'),
  setEditorZoom: (zoom) => {
    localStorage.setItem('storyforge_editor_zoom', zoom.toString());
    set({ editorZoom: zoom });
  },

  isFocusMode: false,
  setIsFocusMode: (focus) => set({ isFocusMode: focus }),
  toggleFocusMode: () => {
    const state = get();
    const willFocus = !state.isFocusMode;
    if (willFocus) {
      set({ showSidebar: false, showInspector: false, isFocusMode: true });
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      set({ showSidebar: true, showInspector: true, isFocusMode: false });
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  },

  isSplitActive: false,
  setIsSplitActive: (split) => set({ isSplitActive: split }),
  toggleSplitView: () => {
    const state = get();
    // I need access to activeNodeId from projectStore to set secondaryActiveNodeId.
    // Instead of doing it here, I can just toggle the boolean. MenuBar can handle the secondary node logic if needed.
    set({ isSplitActive: !state.isSplitActive });
  },

  secondaryActiveNodeId: null,
  setSecondaryActiveNodeId: (id) => set({ secondaryActiveNodeId: id }),

  showCompileModal: false,
  setShowCompileModal: (show) => set({ showCompileModal: show }),

  showPageBorders: localStorage.getItem('storyforge_show_page_borders') === 'true',
  setShowPageBorders: (show) => {
    localStorage.setItem('storyforge_show_page_borders', show.toString());
    set({ showPageBorders: show });
  },

  showWordCount: localStorage.getItem('storyforge_show_word_count') === 'true',
  setShowWordCount: (show) => {
    localStorage.setItem('storyforge_show_word_count', show.toString());
    set({ showWordCount: show });
  },

  showEditorWordCount: localStorage.getItem('storyforge_show_editor_word_count') !== 'false',
  setShowEditorWordCount: (show) => {
    localStorage.setItem('storyforge_show_editor_word_count', show.toString());
    set({ showEditorWordCount: show });
  }
}));
