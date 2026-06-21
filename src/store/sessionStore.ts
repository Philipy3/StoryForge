import { create } from 'zustand';
import { BinderNode } from '../types';

interface SessionState {
  sessionActive: boolean;
  setSessionActive: (active: boolean) => void;

  sessionTarget: number;
  setSessionTarget: (target: number) => void;

  sessionWordsWritten: number;
  setSessionWordsWritten: (words: number) => void;

  sessionTimeSeconds: number;
  setSessionTimeSeconds: (seconds: number) => void;

  sessionStartWordCount: number;
  setSessionStartWordCount: (count: number) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  sessionActive: false,
  setSessionActive: (active) => set({ sessionActive: active }),

  sessionTarget: 500,
  setSessionTarget: (target) => set({ sessionTarget: target }),

  sessionWordsWritten: 0,
  setSessionWordsWritten: (words) => set({ sessionWordsWritten: words }),

  sessionTimeSeconds: 0,
  setSessionTimeSeconds: (seconds) => set({ sessionTimeSeconds: seconds }),

  sessionStartWordCount: 0,
  setSessionStartWordCount: (count) => set({ sessionStartWordCount: count }),
}));

export const getManuscriptWordCount = (node: BinderNode): number => {
  let count = node.wordCount || 0;
  if (node.children) {
    for (const child of node.children) {
      count += getManuscriptWordCount(child);
    }
  }
  return count;
};
