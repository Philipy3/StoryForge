import React, { useState } from 'react';
import { BinderNode } from '../../types';
import { ManuscriptEditor } from '../editor/ManuscriptEditor';
import { Corkboard } from './Corkboard';
import { Outliner } from './Outliner';
import { CharacterSheet } from './CharacterSheet';
import { LayoutGrid, List, FileText, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ZoomIn, LayoutList, AlignLeft } from 'lucide-react';
import { useProjectStore, findNode, findParent } from '../../store/projectStore';
import { useUIStore } from '../../store/uiStore';
import { useSessionStore } from '../../store/sessionStore';

export function Workspace() {
  const { 
    activeNodeId, 
    project, 
    historyStack, 
    historyIndex, 
    handleNavigateBack, 
    handleNavigateForward,
    setActiveNodeId,
    updateNode,
    addNode,
    deleteNode,
    reorderNode
  } = useProjectStore();

  const {
    folderView,
    setFolderView,
    isSplitActive,
    secondaryActiveNodeId,
    setSecondaryActiveNodeId,
    showPageBorders,
    editorZoom,
    setEditorZoom,
    showEditorWordCount
  } = useUIStore();

  const activeNode = activeNodeId ? findNode(activeNodeId) : null;

  const [cardMode, setCardMode] = useState<'sketch' | 'freetext'>(() => {
    if (!activeNodeId) return 'sketch';
    const saved = localStorage.getItem(`storyforge_cardmode_${activeNodeId}`);
    return saved === 'freetext' ? 'freetext' : 'sketch';
  });

  React.useEffect(() => {
    if (!activeNodeId) return;
    const saved = localStorage.getItem(`storyforge_cardmode_${activeNodeId}`);
    setCardMode(saved === 'freetext' ? 'freetext' : 'sketch');
  }, [activeNodeId]);

  const handleSetCardMode = (mode: 'sketch' | 'freetext') => {
    setCardMode(mode);
    if (activeNodeId) {
      localStorage.setItem(`storyforge_cardmode_${activeNodeId}`, mode);
    }
  };

  const getBreadcrumbs = (nodeId: string): BinderNode[] => {
    const path: BinderNode[] = [];
    let current = findNode(nodeId);
    while (current && current.id !== 'root') {
      path.unshift(current);
      const parent = findParent(current.id);
      if (!parent || parent.id === 'root') break;
      current = parent;
    }
    return path;
  };

  const getSiblings = (nodeId: string): BinderNode[] => {
    const parent = findParent(nodeId);
    if (!parent) return [];
    return parent.children || [];
  };

  const navigateSibling = (direction: 'prev' | 'next') => {
    if (!activeNodeId) return;
    const siblings = getSiblings(activeNodeId);
    const currentIdx = siblings.findIndex((s) => s.id === activeNodeId);
    if (currentIdx === -1) return;
    const newIdx = direction === 'prev' ? currentIdx - 1 : currentIdx + 1;
    if (newIdx >= 0 && newIdx < siblings.length) {
      setActiveNodeId(siblings[newIdx].id);
    }
  };

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < historyStack.length - 1;

  const breadcrumbs = activeNodeId ? getBreadcrumbs(activeNodeId) : [];
  const siblings = activeNodeId ? getSiblings(activeNodeId) : [];
  const siblingIdx = siblings.findIndex((s) => s.id === activeNodeId);
  const canGoPrev = siblingIdx > 0;
  const canGoNext = siblingIdx !== -1 && siblingIdx < siblings.length - 1;

  const zoomOptions = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

  const PathBar = ({ showViewButtons = false, showCardMode = false }: { showViewButtons?: boolean; showCardMode?: boolean }) => (
    <div className="path-bar">
      <div className="path-bar-left">
        <button className={`path-nav-btn ${!canGoBack ? 'disabled' : ''}`} onClick={handleNavigateBack} disabled={!canGoBack} title="Voltar (histórico)"><ChevronLeft size={14} /></button>
        <button className={`path-nav-btn ${!canGoForward ? 'disabled' : ''}`} onClick={handleNavigateForward} disabled={!canGoForward} title="Avançar (histórico)"><ChevronRight size={14} /></button>
        <div className="path-bar-divider" />
        <div className="path-breadcrumbs">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.id}>
              {idx > 0 && <span className="path-sep">›</span>}
              <button className={`path-crumb ${crumb.id === activeNodeId ? 'active' : ''}`} onClick={() => setActiveNodeId(crumb.id)} title={crumb.name}>{crumb.name}</button>
            </React.Fragment>
          ))}
        </div>
        <div className="path-bar-divider" />
        <button className={`path-nav-btn ${!canGoPrev ? 'disabled' : ''}`} onClick={() => navigateSibling('prev')} disabled={!canGoPrev} title="Item anterior (na mesma pasta)"><ChevronUp size={14} /></button>
        <button className={`path-nav-btn ${!canGoNext ? 'disabled' : ''}`} onClick={() => navigateSibling('next')} disabled={!canGoNext} title="Próximo item (na mesma pasta)"><ChevronDown size={14} /></button>
      </div>

      <div className="path-bar-right">
        {showCardMode && (
          <div className="view-toggle-group path-view-toggle">
            <button className={`view-toggle-btn ${cardMode === 'sketch' ? 'active' : ''}`} onClick={() => handleSetCardMode('sketch')} title="Ficha estruturada"><LayoutList size={12} /> Ficha</button>
            <button className={`view-toggle-btn ${cardMode === 'freetext' ? 'active' : ''}`} onClick={() => handleSetCardMode('freetext')} title="Texto livre"><AlignLeft size={12} /> Texto Livre</button>
          </div>
        )}

        {showViewButtons && (
          <div className="view-toggle-group path-view-toggle">
            <button className={`view-toggle-btn ${folderView === 'editor' ? 'active' : ''}`} onClick={() => setFolderView('editor')} title="Texto (Ctrl+1)"><FileText size={12} /> Texto</button>
            <button className={`view-toggle-btn ${folderView === 'corkboard' ? 'active' : ''}`} onClick={() => setFolderView('corkboard')} title="Corkboard (Ctrl+2)"><LayoutGrid size={12} /> Corkboard</button>
            <button className={`view-toggle-btn ${folderView === 'outliner' ? 'active' : ''}`} onClick={() => setFolderView('outliner')} title="Outliner (Ctrl+3)"><List size={12} /> Outliner</button>
          </div>
        )}

        {setEditorZoom && (
          <div className="path-zoom-control">
            <ZoomIn size={12} style={{ color: 'var(--text-muted)' }} />
            <select className="path-zoom-select" value={editorZoom} onChange={(e) => setEditorZoom(parseFloat(e.target.value))} title="Zoom do editor">
              {zoomOptions.map((z) => <option key={z} value={z}>{Math.round(z * 100)}%</option>)}
            </select>
          </div>
        )}
      </div>
    </div>
  );

  if (!activeNode) {
    return <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontStyle: 'italic', background: 'var(--bg-panel)' }}>Nenhum item selecionado. Selecione um item no Binder lateral para começar a escrever.</div>;
  }

  const getEditableNodes = (node: BinderNode): BinderNode[] => {
    let list: BinderNode[] = [];
    if (['scene', 'note'].includes(node.type)) list.push(node);
    if (node.children) node.children.forEach(child => { list = [...list, ...getEditableNodes(child)]; });
    return list;
  };
  const editableNodes = getEditableNodes(project);

  if (activeNode.type === 'scene' || activeNode.type === 'note') {
    if (isSplitActive) {
      const secondaryNode = secondaryActiveNodeId ? findNode(secondaryActiveNodeId) : activeNode;
      return (
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <PathBar />
          <div className="split-view-container" style={{ display: 'flex', flex: 1, overflow: 'hidden', height: '100%' }}>
            <div className="split-pane" style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border-color)', overflow: 'hidden' }}>
              <div className="split-pane-header" style={{ padding: '6px 12px', background: 'var(--bg-panel)', fontSize: '11px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)', fontWeight: 600 }}>Painel Principal: {activeNode.name}</div>
              <div style={{ flex: 1, overflow: 'hidden', display: 'flex' }}><ManuscriptEditor nodeId={activeNode.id} /></div>
            </div>
            <div className="split-pane" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div className="split-pane-header" style={{ padding: '4px 12px', background: 'var(--bg-panel)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Painel Secundário:</span>
                <select value={secondaryActiveNodeId || activeNode.id} onChange={(e) => setSecondaryActiveNodeId(e.target.value)} className="form-input" style={{ padding: '2px 8px', fontSize: '11px', height: '22px', width: 'auto', maxWidth: '200px', margin: 0 }}>
                  {editableNodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </div>
              <div style={{ flex: 1, overflow: 'hidden', display: 'flex' }}>
                {secondaryNode ? <ManuscriptEditor nodeId={secondaryNode.id} /> : <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>Nenhum documento selecionado no painel secundário.</div>}
              </div>
            </div>
          </div>
        </main>
      );
    }
    return (
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <PathBar />
        <div style={{ flex: 1, overflow: 'hidden' }}><ManuscriptEditor nodeId={activeNode.id} /></div>
      </main>
    );
  }

  if (activeNode.type === 'character') {
    return (
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-panel)' }}>
        <PathBar showCardMode />
        <div style={{ flex: 1, overflow: 'hidden' }}>
          {cardMode === 'freetext' ? <ManuscriptEditor nodeId={activeNode.id} /> : <CharacterSheet charNode={activeNode} project={project} updateNode={updateNode} setActiveNodeId={setActiveNodeId} findNode={findNode} />}
        </div>
      </main>
    );
  }

  if (activeNode.type === 'location') {
    const parseLocationDesc = () => {
      const raw = activeNode.summary || "Descrição: \nHistória: \nImportância: ";
      const extract = (label: string, nextLabel?: string) => {
        const startIdx = raw.indexOf(label);
        if (startIdx === -1) return '';
        const valStart = startIdx + label.length;
        let valEnd = raw.length;
        if (nextLabel) {
          const nextIdx = raw.indexOf(nextLabel);
          if (nextIdx !== -1 && nextIdx > valStart) valEnd = nextIdx;
        }
        return raw.substring(valStart, valEnd).trim();
      };
      return { description: extract('Descrição:', 'História:'), history: extract('História:', 'Importância:'), importance: extract('Importância:') };
    };

    const locData = parseLocationDesc();

    const handleLocChange = (field: string, val: string) => {
      const desc = field === 'description' ? val : locData.description;
      const hist = field === 'history' ? val : locData.history;
      const imp = field === 'importance' ? val : locData.importance;
      updateNode(activeNode.id, { summary: `Descrição: ${desc}\nHistória: ${hist}\nImportância: ${imp}` });
    };

    return (
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-panel)' }}>
        <PathBar showCardMode />
        <div style={{ flex: 1, overflow: cardMode === 'freetext' ? 'hidden' : 'auto' }}>
          {cardMode === 'freetext' ? <ManuscriptEditor nodeId={activeNode.id} /> : (
            <div style={{ padding: '24px' }}>
              <div className="corkboard-header" style={{ marginBottom: '20px' }}><h2 className="corkboard-title">Ficha de Lugar: {activeNode.name}</h2></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="form-group"><label className="form-label">Descrição Visual e Atmosfera</label><textarea className="inspector-textarea" value={locData.description} onChange={(e) => handleLocChange('description', e.target.value)} /></div>
                <div className="form-group"><label className="form-label">História do Local</label><textarea className="inspector-textarea" value={locData.history} onChange={(e) => handleLocChange('history', e.target.value)} /></div>
                <div className="form-group"><label className="form-label">Importância Narrativa</label><textarea className="inspector-textarea" value={locData.importance} onChange={(e) => handleLocChange('importance', e.target.value)} /></div>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <PathBar showViewButtons />
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {folderView === 'corkboard' ? <Corkboard folderNode={activeNode} setActiveNodeId={setActiveNodeId} updateNode={updateNode} addNode={addNode} deleteNode={deleteNode} reorderNode={reorderNode} /> : 
         folderView === 'outliner' ? <Outliner folderNode={activeNode} setActiveNodeId={setActiveNodeId} updateNode={updateNode} /> : 
          <div style={{ flex: 1, overflowY: 'auto', padding: '40px', background: 'var(--bg-editor)' }}>
            <div style={{ maxWidth: '700px', margin: '0 auto' }}>
              <h2 style={{ fontFamily: 'var(--font-editor)', fontSize: '1.5em', marginBottom: '24px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>{activeNode.name}</h2>
              {activeNode.children.filter(c => c.type === 'scene').length === 0 ? <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Nenhuma cena nesta pasta. Adicione cenas pelo Binder.</p> : 
                activeNode.children.filter(c => c.type === 'scene').map(scene => (
                  <div key={scene.id} style={{ marginBottom: '40px', cursor: 'pointer' }} onClick={() => setActiveNodeId(scene.id)}>
                    <h3 style={{ fontFamily: 'var(--font-editor)', fontSize: '1.1em', marginBottom: '12px', color: 'var(--text-muted)' }}>{scene.name}</h3>
                    {scene.content ? <div className="ProseMirror" style={{ pointerEvents: 'none', opacity: 0.8 }} dangerouslySetInnerHTML={{ __html: scene.content }} /> : <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.9em' }}>Cena vazia — clique para editar.</p>}
                  </div>
                ))}
            </div>
          </div>
        }
      </div>
    </main>
  );
}
