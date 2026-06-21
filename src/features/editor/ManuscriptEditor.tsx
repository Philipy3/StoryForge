import React, { useState, useEffect, useRef } from 'react';
import { useEditor, EditorContent, Extension, InputRule, Mark } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import FontFamily from '@tiptap/extension-font-family';
import { TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Color from '@tiptap/extension-color';
import { Bold, Italic, Underline as UnderlineIcon, AlignLeft, AlignCenter, AlignRight, AlignJustify, Undo, Redo, List, ListOrdered, Quote, Highlighter, Eraser } from 'lucide-react';

import { useProjectStore, findNode } from '../../store/projectStore';
import { useUIStore } from '../../store/uiStore';
import { useSessionStore } from '../../store/sessionStore';

// Extensions
const EmDashExtension = Extension.create({
  name: 'emDash',
  addInputRules() {
    return [
      new InputRule({
        find: /--$/,
        handler: ({ state, range }) => {
          const { tr } = state;
          tr.delete(range.from, range.to);
          tr.insertText('—');
        }
      })
    ];
  }
});

const FontSize = Mark.create({
  name: 'fontSize',
  addAttributes() {
    return {
      size: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style.fontSize,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.size) return {};
          return { style: `font-size: ${attributes.size}` };
        }
      }
    };
  },
  parseHTML() { return [{ style: 'font-size' }]; },
  renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, any> }) { return ['span', HTMLAttributes, 0]; },
  addCommands() {
    return {
      setFontSize: (size: string) => ({ chain }: any) => chain().setMark('fontSize', { size }).run(),
      unsetFontSize: () => ({ chain }: any) => chain().unsetMark('fontSize').run()
    };
  }
} as any);

const Highlight = Mark.create({
  name: 'highlight',
  addAttributes() {
    return {
      color: {
        default: '#fef08a',
        parseHTML: (element: HTMLElement) => element.style.backgroundColor,
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes.color) return {};
          return { style: `background-color: ${attributes.color}` };
        }
      }
    };
  },
  parseHTML() { return [{ style: 'background-color' }]; },
  renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, any> }) { return ['span', HTMLAttributes, 0]; },
  addCommands() {
    return {
      setHighlight: (color: string) => ({ chain }: any) => chain().setMark('highlight', { color }).run(),
      unsetHighlight: () => ({ chain }: any) => chain().unsetMark('highlight').run()
    };
  }
} as any);

const EditorToolbar = React.memo(function EditorToolbar({
  isBold, isItalic, isUnderline, isBulletList, isOrderedList, isBlockquote, isHighlight, canUndo, canRedo, activeAlign, activeFont, activeSize,
  onToggleBold, onToggleItalic, onToggleUnderline, onToggleBulletList, onToggleOrderedList, onToggleBlockquote, onToggleHighlight, onUndo, onRedo, onClearFormatting, onAlign, onFontChange, onSizeChange
}: any) {
  return (
    <div className="editor-toolbar">
      <div style={{display:'flex', gap:'4px'}}>
        <select className="editor-toolbar-select" value={activeFont} onChange={(e) => onFontChange(e.target.value)}>
          <option value="Playfair Display">Playfair Display</option>
          <option value="Merriweather">Merriweather</option>
          <option value="Inter">Inter</option>
          <option value="Courier Prime">Courier Prime</option>
          <option value="Garamond">Garamond</option>
          <option value="Open Sans">Open Sans</option>
          <option value="Roboto">Roboto</option>
          <option value="Arial">Arial</option>
        </select>
        <select className="editor-toolbar-select" style={{width:'70px'}} value={activeSize} onChange={(e) => onSizeChange(e.target.value)}>
          <option value="12px">12</option>
          <option value="14px">14</option>
          <option value="16px">16</option>
          <option value="17px">17</option>
          <option value="18px">18</option>
          <option value="20px">20</option>
          <option value="24px">24</option>
          <option value="32px">32</option>
        </select>
      </div>
      <div className="editor-toolbar-divider" />
      <button className={`editor-toolbar-btn ${isBold ? 'active' : ''}`} onMouseDown={onToggleBold} title="Negrito (Ctrl+B)"><Bold size={15} /></button>
      <button className={`editor-toolbar-btn ${isItalic ? 'active' : ''}`} onMouseDown={onToggleItalic} title="Itálico (Ctrl+I)"><Italic size={15} /></button>
      <button className={`editor-toolbar-btn ${isUnderline ? 'active' : ''}`} onMouseDown={onToggleUnderline} title="Sublinhado (Ctrl+U)"><UnderlineIcon size={15} /></button>
      <button className={`editor-toolbar-btn ${isHighlight ? 'active' : ''}`} onMouseDown={onToggleHighlight} title="Marca Texto"><Highlighter size={15} /></button>
      <button className="editor-toolbar-btn" onMouseDown={onClearFormatting} title="Limpar Formatação"><Eraser size={15} /></button>
      <div className="editor-toolbar-divider" />
      <button className={`editor-toolbar-btn ${activeAlign === 'left' ? 'active' : ''}`} onMouseDown={(e) => onAlign(e, 'left')} title="Alinhar à Esquerda"><AlignLeft size={15} /></button>
      <button className={`editor-toolbar-btn ${activeAlign === 'center' ? 'active' : ''}`} onMouseDown={(e) => onAlign(e, 'center')} title="Centralizar"><AlignCenter size={15} /></button>
      <button className={`editor-toolbar-btn ${activeAlign === 'right' ? 'active' : ''}`} onMouseDown={(e) => onAlign(e, 'right')} title="Alinhar à Direita"><AlignRight size={15} /></button>
      <button className={`editor-toolbar-btn ${activeAlign === 'justify' ? 'active' : ''}`} onMouseDown={(e) => onAlign(e, 'justify')} title="Justificar"><AlignJustify size={15} /></button>
      <div className="editor-toolbar-divider" />
      <button className="editor-toolbar-btn" disabled={!canUndo} onMouseDown={onUndo} title="Desfazer (Ctrl+Z)"><Undo size={15} /></button>
      <button className="editor-toolbar-btn" disabled={!canRedo} onMouseDown={onRedo} title="Refazer (Ctrl+Shift+Z)"><Redo size={15} /></button>
      <div className="editor-toolbar-divider" />
      <button className={`editor-toolbar-btn ${isBulletList ? 'active' : ''}`} onMouseDown={onToggleBulletList} title="Lista"><List size={15} /></button>
      <button className={`editor-toolbar-btn ${isOrderedList ? 'active' : ''}`} onMouseDown={onToggleOrderedList} title="Lista Numerada"><ListOrdered size={15} /></button>
      <button className={`editor-toolbar-btn ${isBlockquote ? 'active' : ''}`} onMouseDown={onToggleBlockquote} title="Citação"><Quote size={15} /></button>
    </div>
  );
});

export function ManuscriptEditor({ nodeId }: { nodeId?: string }) {
  const targetId = nodeId || useProjectStore(s => s.activeNodeId);
  const node = useProjectStore(s => targetId ? findNode(targetId) : null);
  const updateNode = useProjectStore(s => s.updateNode);

  const showPageBorders = useUIStore(s => s.showPageBorders);
  const editorZoom = useUIStore(s => s.editorZoom);
  const showEditorWordCount = useUIStore(s => s.showEditorWordCount);

  const { sessionActive, sessionWordsWritten, sessionTarget } = useSessionStore();

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [toolbarState, setToolbarState] = useState({
    isBold: false, isItalic: false, isUnderline: false, isBulletList: false, isOrderedList: false, isBlockquote: false, isHighlight: false, canUndo: false, canRedo: false,
    align: 'left' as 'left' | 'center' | 'right' | 'justify',
    font: 'Playfair Display', size: '17px'
  });

  const nodeRef = useRef(node);
  nodeRef.current = node;

  const editor = useEditor({
    extensions: [StarterKit, Underline, TextStyle, FontFamily, TextAlign.configure({ types: ['paragraph', 'heading'] }), Color, EmDashExtension, FontSize, Highlight],
    content: node?.content || '',
    editorProps: {
      attributes: { class: showPageBorders ? 'demarcated' : 'seamless' },
      handleKeyDown(view, event) {
        if (event.key === 'Tab') { event.preventDefault(); return true; }
        return false;
      }
    },
    onUpdate: () => setSaveStatus('saving'),
    onTransaction: ({ editor }) => {
      let align: 'left' | 'center' | 'right' | 'justify' = 'left';
      if (editor.isActive({ textAlign: 'center' })) align = 'center';
      else if (editor.isActive({ textAlign: 'right' })) align = 'right';
      else if (editor.isActive({ textAlign: 'justify' })) align = 'justify';

      const textStyleAttrs = editor.getAttributes('textStyle');
      const fontSizeAttrs = editor.getAttributes('fontSize');
      setToolbarState({
        isBold: editor.isActive('bold'), isItalic: editor.isActive('italic'), isUnderline: editor.isActive('underline'), isBulletList: editor.isActive('bulletList'),
        isOrderedList: editor.isActive('orderedList'), isBlockquote: editor.isActive('blockquote'), isHighlight: editor.isActive('highlight'),
        canUndo: editor.can().undo(), canRedo: editor.can().redo(), align, font: textStyleAttrs.fontFamily || 'Playfair Display', size: fontSizeAttrs.size || '17px'
      });
    }
  });

  useEffect(() => {
    if (editor && node) {
      const currentHtml = editor.getHTML();
      if (currentHtml !== node.content) {
        editor.commands.setContent(node.content || '');
      }
    }
  }, [node?.id, editor]);

  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.setOptions({ editorProps: { attributes: { class: showPageBorders ? 'demarcated' : 'seamless' } } });
    }
  }, [editor, showPageBorders]);

  // Debounced Autosave Effect with word count caching
  useEffect(() => {
    if (!editor || !node) return;

    const timer = setTimeout(() => {
      const currentHtml = editor.getHTML();
      if (currentHtml !== nodeRef.current?.content) {
        const text = editor.getText();
        const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
        updateNode(node.id, { content: currentHtml, wordCount });
      }
      setSaveStatus('saved');
    }, 1000); // 1-second debounce

    return () => clearTimeout(timer);
  }, [editor?.getHTML()]);

  if (!node) return <div className="editor-empty">Nenhum documento selecionado</div>;

  const counts = editor ? {
    words: editor.getText().trim().split(/\s+/).filter(Boolean).length,
    charsWithSpaces: editor.getText().length,
    charsNoSpaces: editor.getText().replace(/\s+/g, '').length
  } : { words: 0, charsWithSpaces: 0, charsNoSpaces: 0 };

  return (
    <div className="editor-container">
      <EditorToolbar {...toolbarState}
        onToggleBold={(e: any) => { e.preventDefault(); editor?.chain().focus().toggleBold().run(); }}
        onToggleItalic={(e: any) => { e.preventDefault(); editor?.chain().focus().toggleItalic().run(); }}
        onToggleUnderline={(e: any) => { e.preventDefault(); editor?.chain().focus().toggleUnderline().run(); }}
        onToggleBulletList={(e: any) => { e.preventDefault(); editor?.chain().focus().toggleBulletList().run(); }}
        onToggleOrderedList={(e: any) => { e.preventDefault(); editor?.chain().focus().toggleOrderedList().run(); }}
        onToggleBlockquote={(e: any) => { e.preventDefault(); editor?.chain().focus().toggleBlockquote().run(); }}
        onToggleHighlight={(e: any) => { e.preventDefault(); editor?.isActive('highlight') ? (editor.chain().focus() as any).unsetHighlight().run() : (editor.chain().focus() as any).setHighlight('#fef08a').run(); }}
        onUndo={(e: any) => { e.preventDefault(); editor?.chain().focus().undo().run(); }}
        onRedo={(e: any) => { e.preventDefault(); editor?.chain().focus().redo().run(); }}
        onClearFormatting={(e: any) => { e.preventDefault(); editor?.chain().focus().unsetAllMarks().clearNodes().run(); (editor?.chain().focus() as any).unsetFontSize().unsetHighlight().run(); }}
        onAlign={(e: any, align: any) => { e.preventDefault(); editor?.chain().focus().setTextAlign(align).run(); }}
        onFontChange={(font: any) => editor?.chain().focus().setFontFamily(font).run()}
        onSizeChange={(size: any) => (editor?.chain().focus() as any).setFontSize(size).run()}
      />

      <div className="editor-content-area" style={{ '--editor-zoom': editorZoom } as React.CSSProperties}>
        <EditorContent editor={editor} style={{ width: '100%', height: '100%', display: 'flex', justifyContent: 'center' }} />
      </div>

      {sessionActive && sessionWordsWritten !== undefined && sessionTarget && (
        <div style={{ padding: '4px 16px', background: 'var(--bg-sidebar)', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px', color: 'var(--text-muted)' }}>
          <span>Progresso da Sessão: {sessionWordsWritten} / {sessionTarget} palavras</span>
          <div style={{ flex: 1, height: '6px', background: 'var(--border-color)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min(100, (sessionWordsWritten / sessionTarget) * 100)}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.3s ease' }}></div>
          </div>
          <span>{Math.min(100, Math.round((sessionWordsWritten / sessionTarget) * 100))}%</span>
        </div>
      )}

      <div className="editor-footer">
        <div className="editor-footer-status">
          {saveStatus === 'saving' ? (
            <><span className="status-dot saving"></span> Salvando alterações...</>
          ) : (
            <><span className="status-dot saved"></span> Salvo localmente (Offline)</>
          )}
        </div>
        {showEditorWordCount && (
          <div className="editor-footer-stats">
            <span>{counts.words} palavras</span>
            <span className="stats-divider">|</span>
            <span>{counts.charsWithSpaces} caracteres</span>
          </div>
        )}
      </div>
    </div>
  );
}
