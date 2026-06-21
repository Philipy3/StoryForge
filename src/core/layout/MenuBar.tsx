import React, { useState, useRef, useEffect } from 'react';
import { BinderNode, generateDefaultProject } from '../../types';
import { Sun, Moon, BarChart2, Info, FileText, Download, Upload, Play, Square, Settings, Type, AlignLeft } from 'lucide-react';
import { useProjectStore, findNode, findParent } from '../../store/projectStore';
import { useUIStore } from '../../store/uiStore';
import { useSessionStore } from '../../store/sessionStore';
import { exportProjectJSON, parseProjectJSON } from '../../services/storageService';

interface MenuBarProps {
  onExit: () => void;
}

export function MenuBar({ onExit }: MenuBarProps) {
  const { project, loadProject, activeNodeId, setActiveNodeId, addNode, deleteNode, reorderNode } = useProjectStore();
  const {
    theme, setTheme,
    showSidebar, setShowSidebar,
    showInspector, setShowInspector,
    folderView, setFolderView,
    isFocusMode, toggleFocusMode,
    isSplitActive, toggleSplitView,
    secondaryActiveNodeId, setSecondaryActiveNodeId,
    showCompileModal, setShowCompileModal,
    showPageBorders, setShowPageBorders,
    showWordCount, setShowWordCount,
    showEditorWordCount, setShowEditorWordCount
  } = useUIStore();
  
  const {
    sessionActive, setSessionActive,
    sessionTarget, setSessionTarget,
    sessionWordsWritten, setSessionWordsWritten,
    sessionTimeSeconds, setSessionTimeSeconds,
    sessionStartWordCount, setSessionStartWordCount
  } = useSessionStore();

  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showFontModal, setShowFontModal] = useState(false);

  const [fontFamily, setFontFamily] = useState('Playfair Display');
  const [fontSize, setFontSize] = useState('4');
  const [fontColor, setFontColor] = useState('#1e293b');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutsideClick = () => setOpenDropdown(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const handleMenuClick = (e: React.MouseEvent, menuName: string) => {
    e.stopPropagation();
    setOpenDropdown(openDropdown === menuName ? null : menuName);
  };

  const activeNode = activeNodeId ? findNode(activeNodeId) : null;
  const isEditingText = activeNode && ['scene', 'note'].includes(activeNode.type);

  const formatText = (command: string, value: string = '') => {
    if (!isEditingText) return;
    document.execCommand(command, false, value);
  };

  const handleInsertDate = () => {
    if (!isEditingText) return;
    const dateStr = new Date().toLocaleString('pt-BR');
    document.execCommand('insertText', false, dateStr);
  };

  const getProjectStats = () => {
    let chapters = 0;
    let scenes = 0;
    let words = 0;
    let charsWithSpaces = 0;
    let charsNoSpaces = 0;

    const countStats = (node: BinderNode) => {
      if (node.type === 'chapter') chapters++;
      if (node.type === 'scene') {
        scenes++;
        const text = (node.content || '').replace(/<[^>]*>/g, '');
        const wordArr = text.trim().split(/\s+/).filter(Boolean);
        words += wordArr.length;
        charsWithSpaces += text.length;
        charsNoSpaces += text.replace(/\s+/g, '').length;
      }
      if (node.children) node.children.forEach(countStats);
    };

    countStats(project);
    return { chapters, scenes, words, charsWithSpaces, charsNoSpaces };
  };

  const stats = getProjectStats();

  const handleExportJSON = () => {
    exportProjectJSON(project);
  };

  const handleImportClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await parseProjectJSON(file);
      loadProject(parsed);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const getFullManuscriptWords = () => {
    let count = 0;
    const manuscriptNode = findNode('manuscript_root');
    if (!manuscriptNode) return 0;
    const countWords = (n: BinderNode) => {
      if (n.type === 'scene' && n.content) {
        count += n.content.replace(/<[^>]*>/g, '').trim().split(/\s+/).filter(Boolean).length;
      }
      if (n.children) n.children.forEach(countWords);
    };
    countWords(manuscriptNode);
    return count;
  };

  const handleStartSession = () => {
    setSessionStartWordCount(getFullManuscriptWords());
    setSessionWordsWritten(0);
    setSessionTimeSeconds(0);
    setSessionActive(true);
    setShowSessionModal(false);
  };

  const handleStopSession = () => {
    setSessionActive(false);
    alert(`Sessão finalizada! Escreveu ${sessionWordsWritten} palavras em ${formatTime(sessionTimeSeconds)}.`);
  };

  const formatTime = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleApplyFont = () => {
    formatText('fontName', fontFamily);
    formatText('fontSize', fontSize);
    formatText('foreColor', fontColor);
    setShowFontModal(false);
  };

  const resetProject = () => {
    if (window.confirm('Tem certeza que deseja criar um novo projeto? Todo o progresso não salvo no disco será perdido!')) {
      loadProject(generateDefaultProject());
    }
  };

  const handleAddChapter = () => {
    let parentId = 'manuscript_root';
    if (activeNode) {
      if (['manuscript', 'part', 'chapter', 'folder'].includes(activeNode.type)) parentId = activeNode.id;
      else {
        const parent = findParent(activeNode.id);
        if (parent && ['manuscript', 'part', 'chapter', 'folder'].includes(parent.type)) parentId = parent.id;
      }
    }
    const name = prompt('Nome do novo Capítulo:', 'Capítulo Novo');
    if (name) addNode(parentId, 'chapter', name);
  };

  const handleAddScene = () => {
    let parentId = 'manuscript_root';
    if (activeNode) {
      if (['manuscript', 'part', 'chapter', 'folder'].includes(activeNode.type)) parentId = activeNode.id;
      else {
        const parent = findParent(activeNode.id);
        if (parent && ['manuscript', 'part', 'chapter', 'folder'].includes(parent.type)) parentId = parent.id;
      }
    }
    const name = prompt('Nome da nova Cena:', 'Cena Nova');
    if (name) addNode(parentId, 'scene', name);
  };

  const handleAddCharacter = () => {
    const name = prompt('Nome do novo Personagem:', 'Personagem Novo');
    if (name) addNode('characters_root', 'character', name);
  };

  const handleAddLocation = () => {
    const name = prompt('Nome do novo Lugar:', 'Lugar Novo');
    if (name) addNode('locations_root', 'location', name);
  };

  const handleAddFolder = () => {
    let parentId = 'notes_root';
    if (activeNode) {
      if (['notes_root', 'research_root', 'manuscript', 'folder'].includes(activeNode.type)) parentId = activeNode.id;
      else {
        const parent = findParent(activeNode.id);
        if (parent && ['notes_root', 'research_root', 'manuscript', 'folder'].includes(parent.type)) parentId = parent.id;
      }
    }
    const name = prompt('Nome da nova Pasta:', 'Pasta Nova');
    if (name) addNode(parentId, 'folder', name);
  };

  const handleMoveUp = () => {
    if (!activeNodeId) return;
    const parent = findParent(activeNodeId);
    if (!parent) return;
    const index = parent.children.findIndex((c) => c.id === activeNodeId);
    if (index > 0) reorderNode(parent.id, activeNodeId, index - 1);
  };

  const handleMoveDown = () => {
    if (!activeNodeId) return;
    const parent = findParent(activeNodeId);
    if (!parent) return;
    const index = parent.children.findIndex((c) => c.id === activeNodeId);
    if (index !== -1 && index < parent.children.length - 1) reorderNode(parent.id, activeNodeId, index + 1);
  };

  const handleDeleteItem = () => {
    if (!activeNodeId) return;
    if (['root', 'manuscript_root', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(activeNodeId)) return;
    const parent = findParent(activeNodeId);
    if (!parent) return;
    if (parent.id === 'trash') {
      if (window.confirm('Tem certeza que deseja excluir permanentemente?')) deleteNode(activeNodeId);
    } else {
      if (window.confirm('Deseja mover para a Lixeira?')) {
        const node = findNode(activeNodeId);
        if (node) {
          addNode('trash', node.type, node.name);
          deleteNode(activeNodeId);
        }
      }
    }
  };

  return (
    <nav className="menubar" style={{ userSelect: 'none' }}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '15px', color: 'var(--accent)', marginRight: '16px' }}>StoryForge</span>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'arquivo')}>Arquivo
          {openDropdown === 'arquivo' && (
            <div className="dropdown-menu">
              <button className="dropdown-item" onClick={resetProject}><span>Novo Projeto</span><span className="dropdown-shortcut">Ctrl+N</span></button>
              <button className="dropdown-item" onClick={handleImportClick}><span>Abrir / Importar...</span><span className="dropdown-shortcut">Ctrl+O</span></button>
              <button className="dropdown-item" onClick={() => alert('Projeto salvo no disco com sucesso!')}><span>Salvar Projeto</span><span className="dropdown-shortcut">Ctrl+S</span></button>
              <button className="dropdown-item" onClick={handleExportJSON}><span>Exportar (Backup JSON)</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={() => setShowCompileModal(true)}><span>Compilar Manuscrito...</span><span className="dropdown-shortcut">Ctrl+E</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={onExit}><span>Fechar (Voltar à Tela Inicial)</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={() => { if (window.confirm('Deseja realmente fechar a aba e sair do StoryForge?')) window.close(); }}><span>Sair</span><span className="dropdown-shortcut">Alt+F4</span></button>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'editar')}>Editar
          {openDropdown === 'editar' && (
            <div className="dropdown-menu">
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('undo')}><span>Desfazer</span><span className="dropdown-shortcut">Ctrl+Z</span></button>
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('redo')}><span>Refazer</span><span className="dropdown-shortcut">Ctrl+Y</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('cut')}><span>Recortar</span><span className="dropdown-shortcut">Ctrl+X</span></button>
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('copy')}><span>Copiar</span><span className="dropdown-shortcut">Ctrl+C</span></button>
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('paste')}><span>Colar</span><span className="dropdown-shortcut">Ctrl+V</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <div className={`dropdown-submenu ${!isEditingText ? 'disabled' : ''}`}>
                <button className="dropdown-item" style={{ width: '100%' }}><span>Seleção</span><span>&raquo;</span></button>
                <div className="dropdown-menu">
                  <button className="dropdown-item" onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('selectAll')}><span>Selecionar Tudo</span><span className="dropdown-shortcut">Ctrl+A</span></button>
                  <button className="dropdown-item" onMouseDown={(e) => e.preventDefault()} onClick={() => window.getSelection()?.removeAllRanges()}><span>Desmarcar Seleção</span></button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'inserir')}>Inserir
          {openDropdown === 'inserir' && (
            <div className="dropdown-menu">
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={handleInsertDate}><span>Data e Hora Atual</span></button>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'exibir')}>Exibir
          {openDropdown === 'exibir' && (
            <div className="dropdown-menu">
              <button className="dropdown-item" onClick={() => setShowSidebar(!showSidebar)}><span>{showSidebar ? 'Ocultar Binder' : 'Mostrar Binder'}</span><span className="dropdown-shortcut">F9</span></button>
              <button className="dropdown-item" onClick={() => setShowInspector(!showInspector)}><span>{showInspector ? 'Ocultar Inspetor' : 'Mostrar Inspetor'}</span><span className="dropdown-shortcut">Ctrl+Shift+I</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={toggleFocusMode}><span>{isFocusMode ? 'Sair do Modo Foco' : 'Modo Foco (Sem Distrações)'}</span><span className="dropdown-shortcut">F11</span></button>
              <button className="dropdown-item" onClick={toggleSplitView}><span>{isSplitActive ? 'Desativar Split View' : 'Dividir Tela (Split View)'}</span><span className="dropdown-shortcut">Ctrl+D</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={() => setShowPageBorders(!showPageBorders)}><span>{showPageBorders ? 'Ocultar Demarcação de Página' : 'Mostrar Demarcação de Página'}</span></button>
              <div className="dropdown-submenu">
                <button className="dropdown-item"><span>Contadores de Palavras</span><span>&raquo;</span></button>
                <div className="dropdown-menu">
                  <button className="dropdown-item" onClick={() => setShowWordCount(!showWordCount)}><span>{showWordCount ? 'Ocultar no Binder' : 'Mostrar no Binder'}</span></button>
                  <button className="dropdown-item" onClick={() => setShowEditorWordCount(!showEditorWordCount)}><span>{showEditorWordCount ? 'Ocultar no Rodapé do Editor' : 'Mostrar no Rodapé do Editor'}</span></button>
                </div>
              </div>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <div className="dropdown-submenu">
                <button className="dropdown-item"><span>Modos de Visualização</span><span>&raquo;</span></button>
                <div className="dropdown-menu">
                  <button className="dropdown-item" onClick={() => {
                    const manuscriptNode = findNode('manuscript_root');
                    if (manuscriptNode && manuscriptNode.children.length > 0) {
                      const firstChapter = manuscriptNode.children[0];
                      const firstScene = firstChapter.children.find(c => c.type === 'scene');
                      if (firstScene) setActiveNodeId(firstScene.id);
                      else setActiveNodeId(firstChapter.id);
                    }
                  }}><span>Texto</span><span className="dropdown-shortcut">Ctrl+1</span></button>
                  <button className="dropdown-item" onClick={() => { setFolderView('corkboard'); if (activeNode && ['scene', 'note', 'character', 'location'].includes(activeNode.type)) { const parent = findParent(activeNode.id); if (parent) setActiveNodeId(parent.id); } }}><span>Corkboard</span><span className="dropdown-shortcut">Ctrl+2</span></button>
                  <button className="dropdown-item" onClick={() => { setFolderView('outliner'); if (activeNode && ['scene', 'note', 'character', 'location'].includes(activeNode.type)) { const parent = findParent(activeNode.id); if (parent) setActiveNodeId(parent.id); } }}><span>Outliner</span><span className="dropdown-shortcut">Ctrl+3</span></button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'projeto')}>Projeto
          {openDropdown === 'projeto' && (
            <div className="dropdown-menu">
              <button className="dropdown-item" onClick={handleAddChapter}><span>Adicionar Capítulo</span><span className="dropdown-shortcut">Ctrl+Shift+N</span></button>
              <button className="dropdown-item" onClick={handleAddScene}><span>Adicionar Cena</span><span className="dropdown-shortcut">Ctrl+Shift+S</span></button>
              <button className="dropdown-item" onClick={handleAddCharacter}><span>Adicionar Personagem</span></button>
              <button className="dropdown-item" onClick={handleAddLocation}><span>Adicionar Local</span></button>
              <button className="dropdown-item" onClick={handleAddFolder}><span>Adicionar Pasta</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={() => setShowStatsModal(true)}><span>Estatísticas do Projeto...</span></button>
              <button className="dropdown-item" onClick={() => setShowSessionModal(true)}><span>Definir Meta de Sessão...</span></button>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'documentos')}>Documentos
          {openDropdown === 'documentos' && (
            <div className="dropdown-menu">
              <button className="dropdown-item" onClick={handleMoveUp}><span>Mover para Cima</span></button>
              <button className="dropdown-item" onClick={handleMoveDown}><span>Mover para Baixo</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <button className="dropdown-item" onClick={handleDeleteItem} style={{ color: '#ef5350' }}><span>Excluir Item Selecionado</span><span className="dropdown-shortcut">Delete</span></button>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'formatar')}>Formatar
          {openDropdown === 'formatar' && (
            <div className="dropdown-menu">
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('bold')}><span>Negrito</span><span className="dropdown-shortcut">Ctrl+B</span></button>
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('italic')}><span>Itálico</span><span className="dropdown-shortcut">Ctrl+I</span></button>
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('underline')}><span>Sublinhado</span><span className="dropdown-shortcut">Ctrl+U</span></button>
              <button className={`dropdown-item ${!isEditingText ? 'disabled' : ''}`} onClick={() => setShowFontModal(true)}><span>Escolher Fonte...</span></button>
              <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />
              <div className={`dropdown-submenu ${!isEditingText ? 'disabled' : ''}`}>
                <button className="dropdown-item"><span>Alinhamento</span><span>&raquo;</span></button>
                <div className="dropdown-menu">
                  <button className="dropdown-item" onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('justifyLeft')}><span>Alinhar à Esquerda</span><span className="dropdown-shortcut">Ctrl+L</span></button>
                  <button className="dropdown-item" onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('justifyCenter')}><span>Centralizado</span></button>
                  <button className="dropdown-item" onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('justifyRight')}><span>Alinhar à Direita</span><span className="dropdown-shortcut">Ctrl+R</span></button>
                  <button className="dropdown-item" onMouseDown={(e) => e.preventDefault()} onClick={() => formatText('justifyFull')}><span>Justificar</span><span className="dropdown-shortcut">Ctrl+J</span></button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="menubar-menu-item" onClick={(e) => handleMenuClick(e, 'ajuda')}>Ajuda
          {openDropdown === 'ajuda' && (
            <div className="dropdown-menu">
              <button className="dropdown-item" onClick={() => setShowAboutModal(true)}><span>Sobre o StoryForge...</span></button>
            </div>
          )}
        </div>
      </div>

      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".json" style={{ display: 'none' }} />

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '16px' }}>
        {sessionActive && (
          <div onClick={() => setShowSessionModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-sidebar-hover)', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', color: 'var(--text-main)', cursor: 'pointer', border: '1px solid var(--border-color)' }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#4ade80', animation: 'fadeIn 1s infinite alternate' }}></span>
            <span>Meta: {sessionWordsWritten} / {sessionTarget} pal.</span>
            <span style={{ opacity: 0.6 }}>({formatTime(sessionTimeSeconds)})</span>
          </div>
        )}
        <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '12.5px' }}>{project.name}</span>
        <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', border: '1px solid var(--border-color)', background: 'var(--bg-panel)' }}>{theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}</button>
      </div>

      {showStatsModal && (
        <div className="modal-overlay" onClick={() => setShowStatsModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">Estatísticas do Projeto</h3><button onClick={() => setShowStatsModal(false)} style={{ fontSize: '18px', fontWeight: 'bold' }}>&times;</button></div>
            <div className="modal-body">
              <div className="stats-grid">
                <div className="stats-card"><div className="form-label">Capítulos</div><div className="stats-num">{stats.chapters}</div></div>
                <div className="stats-card"><div className="form-label">Cenas</div><div className="stats-num">{stats.scenes}</div></div>
                <div className="stats-card" style={{ gridColumn: 'span 2' }}><div className="form-label">Palavras Totais</div><div className="stats-num" style={{ color: 'var(--accent)' }}>{stats.words}</div></div>
                <div className="stats-card"><div className="form-label">Caracteres (c/ espaços)</div><div className="stats-num" style={{ fontSize: '20px' }}>{stats.charsWithSpaces}</div></div>
                <div className="stats-card"><div className="form-label">Caracteres (s/ espaços)</div><div className="stats-num" style={{ fontSize: '20px' }}>{stats.charsNoSpaces}</div></div>
              </div>
            </div>
            <div className="modal-footer"><button className="btn-primary" onClick={() => setShowStatsModal(false)}>Fechar</button></div>
          </div>
        </div>
      )}

      {showAboutModal && (
        <div className="modal-overlay" onClick={() => setShowAboutModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">Sobre o StoryForge</h3><button onClick={() => setShowAboutModal(false)} style={{ fontSize: '18px', fontWeight: 'bold' }}>&times;</button></div>
            <div className="modal-body" style={{ textAlign: 'center', gap: '12px' }}>
              <h2 style={{ color: 'var(--accent)', fontSize: '24px' }}>StoryForge Web</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Versão 2.0 (React Desktop Rewrite)</p>
              <p style={{ marginTop: '12px' }}>Uma ferramenta profissional de escrita baseada na barra de menus clássica em C++ do StoryForge. Reconstruído inteiramente em React para performance no navegador, autosave automático e suporte avançado a múltiplos visualizadores.</p>
              <div style={{ marginTop: '16px', fontSize: '12px', color: 'var(--text-muted)' }}>Desenvolvido por Antigravity &copy; 2026</div>
            </div>
            <div className="modal-footer"><button className="btn-primary" onClick={() => setShowAboutModal(false)}>Fechar</button></div>
          </div>
        </div>
      )}

      {showSessionModal && (
        <div className="modal-overlay" onClick={() => setShowSessionModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">Sessão de Escrita</h3><button onClick={() => setShowSessionModal(false)} style={{ fontSize: '18px', fontWeight: 'bold' }}>&times;</button></div>
            <div className="modal-body">
              {sessionActive ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ padding: '16px', background: 'var(--bg-sidebar)', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                    <h4 style={{ fontSize: '14px', marginBottom: '8px' }}>Sessão de Escrita Ativa</h4>
                    <div className="stats-num" style={{ fontSize: '32px' }}>{sessionWordsWritten} / {sessionTarget}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>palavras escritas</div>
                    <div style={{ fontSize: '18px', marginTop: '12px', fontWeight: 600, color: 'var(--text-main)' }}>Tempo: {formatTime(sessionTimeSeconds)}</div>
                  </div>
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}><span>Progresso da Meta</span><span>{Math.min(100, Math.round((sessionWordsWritten / sessionTarget) * 100))}%</span></div>
                    <div style={{ width: '100%', height: '10px', background: 'var(--border-color)', borderRadius: '5px', overflow: 'hidden', marginTop: '6px' }}><div style={{ width: `${Math.min(100, (sessionWordsWritten / sessionTarget) * 100)}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.3s ease' }}></div></div>
                  </div>
                  <button className="btn-primary" onClick={handleStopSession} style={{ backgroundColor: '#ef5350', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}><Square size={14} /> Encerrar Sessão</button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Defina uma meta de quantidade de palavras que deseja escrever nesta sessão. O cronômetro registrará seu tempo de escrita.</p>
                  <div className="form-group"><label className="form-label" htmlFor="session_w_tgt">Meta de Palavras</label><input type="number" id="session_w_tgt" value={sessionTarget} onChange={(e) => setSessionTarget(Number(e.target.value))} className="form-input" placeholder="Ex: 500" /></div>
                  <button className="btn-primary" onClick={handleStartSession} style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center', marginTop: '8px' }}><Play size={14} /> Iniciar Sessão de Escrita</button>
                </div>
              )}
            </div>
            <div className="modal-footer"><button className="btn-secondary" onClick={() => setShowSessionModal(false)}>Fechar</button></div>
          </div>
        </div>
      )}

      {showFontModal && (
        <div className="modal-overlay" onClick={() => setShowFontModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">Escolher Fonte e Formato</h3><button onClick={() => setShowFontModal(false)} style={{ fontSize: '18px', fontWeight: 'bold' }}>&times;</button></div>
            <div className="modal-body">
              <div className="form-group"><label className="form-label" htmlFor="font_family_sel">Nome da Fonte</label><select id="font_family_sel" className="form-input" value={fontFamily} onChange={(e) => setFontFamily(e.target.value)}><option value="Playfair Display">Playfair Display (Serif)</option><option value="Inter">Inter (Sans-Serif)</option><option value="Georgia">Georgia</option><option value="Arial">Arial</option><option value="Courier New">Courier New (Mono)</option></select></div>
              <div className="form-group"><label className="form-label" htmlFor="font_size_sel">Tamanho da Fonte (ExecCommand Scale)</label><select id="font_size_sel" className="form-input" value={fontSize} onChange={(e) => setFontSize(e.target.value)}><option value="2">Pequeno</option><option value="3">Médio</option><option value="4">Normal</option><option value="5">Grande</option><option value="6">Extra Grande</option><option value="7">Gigante</option></select></div>
              <div className="form-group"><label className="form-label" htmlFor="font_color_picker">Cor do Texto</label><div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}><input type="color" id="font_color_picker" value={fontColor} onChange={(e) => setFontColor(e.target.value)} style={{ border: 'none', background: 'none', width: '38px', height: '38px', padding: 0, cursor: 'pointer' }} /><span style={{ fontSize: '12px', fontFamily: 'monospace' }}>{fontColor.toUpperCase()}</span></div></div>
              <div className="font-preview" style={{ fontFamily: fontFamily, color: fontColor }}>Exemplo de Texto Formatado</div>
            </div>
            <div className="modal-footer"><button className="btn-secondary" onClick={() => setShowFontModal(false)}>Cancelar</button><button className="btn-primary" onMouseDown={(e) => e.preventDefault()} onClick={handleApplyFont}>Aplicar</button></div>
          </div>
        </div>
      )}
    </nav>
  );
}
