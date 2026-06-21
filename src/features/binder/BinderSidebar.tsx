import React, { useState, useEffect, useRef } from 'react';
import { BinderNode } from '../../types';
import { Folder, FolderOpen, FileText, User, MapPin, BookOpen, Trash2, Plus, ChevronRight, ChevronDown, ChevronsDownUp, ChevronsUpDown, Notebook, FlaskConical, LayoutTemplate, X, FilePlus, ClipboardList, AlertTriangle } from 'lucide-react';
import { useProjectStore, findNode, findParent } from '../../store/projectStore';
import { useUIStore } from '../../store/uiStore';

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  nodeId: string;
  nodeType: BinderNode['type'];
  nodeName: string;
}

interface CreateModalState {
  open: boolean;
  parentId: string;
  type: BinderNode['type'];
  label: string;
  hasTemplate: boolean;
}

interface ConfirmModalState {
  open: boolean;
  nodeId: string;
  nodeName: string;
  isPermanent: boolean;
}

export function BinderSidebar() {
  const { 
    project, 
    activeNodeId, 
    setActiveNodeId, 
    addNode, 
    deleteNode, 
    updateNode, 
    moveNode, 
    reorderNode, 
    emptyTrash, 
    duplicateNode 
  } = useProjectStore();

  const showWordCount = useUIStore(s => s.showWordCount);

  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({ trash: true });
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  
  const handleRenameStart = (id: string, name: string) => { setEditingNodeId(id); setEditingName(name); };
  const handleRenameSubmit = () => {
    if (editingNodeId && editingName.trim()) updateNode(editingNodeId, { name: editingName.trim() });
    setEditingNodeId(null);
  };

  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>({ open: false, nodeId: '', nodeName: '', isPermanent: false });
  const handleDeleteItem = (id: string) => {
    const node = findNode(id);
    if (!node) return;
    const parent = findParent(id);
    const inTrash = parent?.id === 'trash';
    setContextMenu(prev => ({ ...prev, visible: false }));
    setConfirmModal({ open: true, nodeId: id, nodeName: node.name, isPermanent: inTrash });
  };
  const handleConfirmDelete = () => { deleteNode(confirmModal.nodeId); setConfirmModal(prev => ({ ...prev, open: false })); };
  const handleCancelDelete = () => setConfirmModal(prev => ({ ...prev, open: false }));

  const [createModal, setCreateModal] = useState<CreateModalState>({ open: false, parentId: '', type: 'scene', label: 'Cena', hasTemplate: false });
  const [createName, setCreateName] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (createModal.open && nameInputRef.current) setTimeout(() => nameInputRef.current?.focus(), 50); }, [createModal.open]);

  const openCreateModal = (parentId: string, type: BinderNode['type'], label: string, defaultName: string, hasTemplate: boolean) => {
    setCreateName(defaultName);
    setCreateModal({ open: true, parentId, type, label, hasTemplate });
    setContextMenu(prev => ({ ...prev, visible: false }));
  };

  const handleCreateConfirm = (useTemplate: boolean) => {
    const name = createName.trim();
    if (!name) return;
    addNode(createModal.parentId, createModal.type, name, useTemplate);
    setCreateModal(prev => ({ ...prev, open: false }));
  };
  const handleCreateCancel = () => setCreateModal(prev => ({ ...prev, open: false }));

  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ visible: false, x: 0, y: 0, nodeId: '', nodeType: 'root', nodeName: '' });
  const [dragOverNodeId, setDragOverNodeId] = useState<string | null>(null);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragOverPosition, setDragOverPosition] = useState<'before' | 'after' | 'inside' | null>(null);

  useEffect(() => {
    const closeMenu = () => setContextMenu(prev => ({ ...prev, visible: false }));
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  const toggleCollapse = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setCollapsedNodes(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleContextMenu = (e: React.MouseEvent, node: BinderNode) => {
    e.preventDefault(); e.stopPropagation();
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, nodeId: node.id, nodeType: node.type, nodeName: node.name });
  };

  const sidebarRef = useRef<HTMLElement>(null);
  const getVisibleNodes = (): BinderNode[] => {
    const list: BinderNode[] = [];
    const traverse = (n: BinderNode) => {
      list.push(n);
      if (n.children && !collapsedNodes[n.id]) n.children.forEach(traverse);
    };
    traverse(project);
    return list;
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (editingNodeId || !activeNodeId) return;
    const visibleNodes = getVisibleNodes();
    const idx = visibleNodes.findIndex(n => n.id === activeNodeId);
    if (idx === -1) return;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx > 0) setActiveNodeId(visibleNodes[idx - 1].id);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (idx < visibleNodes.length - 1) setActiveNodeId(visibleNodes[idx + 1].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const node = visibleNodes[idx];
      if (node.children && node.children.length > 0 && !collapsedNodes[node.id]) setCollapsedNodes(prev => ({ ...prev, [node.id]: true }));
      else { const parent = findParent(node.id); if (parent && parent.id !== 'root') setActiveNodeId(parent.id); }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      const node = visibleNodes[idx];
      if (node.children && node.children.length > 0) {
        if (collapsedNodes[node.id]) setCollapsedNodes(prev => ({ ...prev, [node.id]: false }));
        else setActiveNodeId(node.children[0].id);
      }
    } else if (e.key === 'F2') {
      e.preventDefault();
      const node = visibleNodes[idx];
      if (!['root', 'manuscript_root', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(node.id)) handleRenameStart(node.id, node.name);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const node = visibleNodes[idx];
      if (node.children && node.children.length > 0) setCollapsedNodes(prev => ({ ...prev, [node.id]: !prev[node.id] }));
    }
  };

  const handleDragStart = (e: React.DragEvent, id: string) => { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; setDraggedNodeId(id); };
  const handleDragEnd = () => { setDraggedNodeId(null); setDragOverNodeId(null); setDragOverPosition(null); };
  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (dragOverNodeId !== targetId) setDragOverNodeId(targetId);
    const rect = e.currentTarget.getBoundingClientRect();
    const relativeY = e.clientY - rect.top;
    const height = rect.height;
    let position: 'before' | 'after' | 'inside' = relativeY < height * 0.25 ? 'before' : relativeY > height * 0.75 ? 'after' : 'inside';
    const targetNode = findNode(targetId);
    if (targetNode) {
      const acceptsChildren = ['root', 'manuscript', 'part', 'chapter', 'folder', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(targetNode.type);
      if (position === 'inside') {
        const draggedNode = draggedNodeId ? findNode(draggedNodeId) : null;
        if (draggedNode && (!acceptsChildren || targetNode.type === draggedNode.type)) position = relativeY < height / 2 ? 'before' : 'after';
      }
      if (position === 'after' && acceptsChildren && !collapsedNodes[targetId]) position = 'inside';
    }
    if (dragOverPosition !== position) setDragOverPosition(position);
  };
  const handleDragLeave = () => { setDragOverNodeId(null); setDragOverPosition(null); };
  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    const draggedId = e.dataTransfer.getData('text/plain') || draggedNodeId;
    setDragOverNodeId(null); setDragOverPosition(null); setDraggedNodeId(null);
    if (!draggedId || draggedId === targetId) return;
    const draggedNode = findNode(draggedId);
    const targetNode = findNode(targetId);
    if (!draggedNode || !targetNode) return;
    if (['root', 'manuscript_root', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(draggedId)) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relativeY = e.clientY - rect.top;
    const height = rect.height;
    let position: 'before' | 'after' | 'inside' = relativeY < height * 0.25 ? 'before' : relativeY > height * 0.75 ? 'after' : 'inside';
    const acceptsChildren = ['root', 'manuscript', 'part', 'chapter', 'folder', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(targetNode.type);
    
    if (position === 'inside' && (!acceptsChildren || targetNode.type === draggedNode.type)) position = relativeY < height / 2 ? 'before' : 'after';
    const wasAfter = position === 'after';
    if (position === 'after' && acceptsChildren && !collapsedNodes[targetId]) position = 'inside';

    if (position === 'inside' && acceptsChildren) {
      const success = moveNode(draggedId, targetId);
      if (success && wasAfter) reorderNode(targetId, draggedId, 0);
    } else {
      const parent = findParent(targetId);
      if (parent) {
        const success = moveNode(draggedId, parent.id);
        if (success) {
          const parentNode = findNode(parent.id);
          if (parentNode) {
            const targetIdx = parentNode.children.findIndex(c => c.id === targetId);
            if (targetIdx !== -1) reorderNode(parent.id, draggedId, position === 'before' ? targetIdx : targetIdx + 1);
          }
        }
      }
    }
  };

  const handleAddChapter = (parentId: string) => openCreateModal(parentId, 'chapter', 'Capítulo', 'Capítulo Novo', false);
  const handleAddScene = (parentId: string) => openCreateModal(parentId, 'scene', 'Cena', 'Cena Nova', false);
  const handleAddCharacter = (parentId: string) => openCreateModal(parentId, 'character', 'Personagem', 'Personagem Novo', true);
  const handleAddLocation = (parentId: string) => openCreateModal(parentId, 'location', 'Local', 'Local Novo', true);
  const handleAddNote = (parentId: string) => openCreateModal(parentId, 'note', 'Nota', 'Nota Nova', false);

  const getNodeIcon = (node: BinderNode, isCollapsed: boolean) => {
    switch (node.type) {
      case 'manuscript': return <BookOpen size={16} style={{ color: '#4a90d9' }} />;
      case 'root': case 'chapter': case 'part': case 'folder': return isCollapsed ? <Folder size={16} /> : <FolderOpen size={16} />;
      case 'characters_root': return <User size={16} style={{ color: '#66bb6a' }} />;
      case 'locations_root': return <MapPin size={16} style={{ color: '#ffa726' }} />;
      case 'research_root': return <FlaskConical size={16} style={{ color: '#ab47bc' }} />;
      case 'notes_root': return <Notebook size={16} style={{ color: '#78909c' }} />;
      case 'templates_root': return <LayoutTemplate size={16} style={{ color: '#26a69a' }} />;
      case 'scene': return <FileText size={16} />;
      case 'character': return <User size={16} />;
      case 'location': return <MapPin size={16} />;
      case 'trash': return <Trash2 size={16} />;
      default: return <BookOpen size={16} />;
    }
  };

  const getNodeWordCount = (node: BinderNode): number => {
    let count = node.wordCount || 0;
    if (node.children) node.children.forEach(child => count += getNodeWordCount(child));
    return count;
  };

  const renderTreeNode = (node: BinderNode, depth: number = 0): React.ReactNode => {
    const hasChildren = node.children && node.children.length > 0;
    const isCollapsed = !!collapsedNodes[node.id];
    const isActive = activeNodeId === node.id;
    const isDragOver = dragOverNodeId === node.id;

    if (node.id === 'root') return <div className="tree-root">{node.children.map(child => renderTreeNode(child, 0))}</div>;

    return (
      <div key={node.id} className="tree-node-wrapper">
        <div className={`tree-item-row ${isActive ? 'active' : ''} ${isDragOver && dragOverPosition ? `drag-over drag-${dragOverPosition}` : ''}`} style={{ paddingLeft: `${depth * 14 + 8}px` }} onClick={() => setActiveNodeId(node.id)} onContextMenu={(e) => handleContextMenu(e, node)} draggable={node.id !== 'trash'} onDragStart={(e) => handleDragStart(e, node.id)} onDragEnd={handleDragEnd} onDragOver={(e) => handleDragOver(e, node.id)} onDragLeave={handleDragLeave} onDrop={(e) => handleDrop(e, node.id)}>
          <span style={{ width: '16px', display: 'flex', alignItems: 'center', cursor: 'pointer' }} onClick={(e) => hasChildren ? toggleCollapse(e, node.id) : null}>{hasChildren && (isCollapsed ? <ChevronRight size={12} className="tree-toggle-icon" /> : <ChevronDown size={12} className="tree-toggle-icon" />)}</span>
          <span className="tree-item-icon" style={{ display: 'flex', alignItems: 'center' }}>{getNodeIcon(node, isCollapsed)}</span>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }} onDoubleClick={() => { if (!['root', 'manuscript_root', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(node.id)) handleRenameStart(node.id, node.name); }}>
            {editingNodeId === node.id ? <input autoFocus className="inline-rename-input" value={editingName} onChange={e => setEditingName(e.target.value)} onBlur={handleRenameSubmit} onKeyDown={e => { if (e.key === 'Enter') handleRenameSubmit(); if (e.key === 'Escape') setEditingNodeId(null); }} onClick={e => e.stopPropagation()} /> : node.name}
          </span>
          {showWordCount && ['manuscript', 'chapter', 'part', 'folder', 'scene'].includes(node.type) && <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '8px', opacity: 0.6 }}>{getNodeWordCount(node)}</span>}
        </div>
        {hasChildren && !isCollapsed && <div className="tree-node-children">{node.children.map(child => renderTreeNode(child, depth + 1))}</div>}
      </div>
    );
  };

  const acceptsChapters = ['manuscript', 'part', 'folder'].includes(contextMenu.nodeType);
  const acceptsScenes = ['manuscript', 'part', 'chapter', 'folder'].includes(contextMenu.nodeType);
  const isCharactersRoot = contextMenu.nodeType === 'characters_root';
  const isLocationsRoot = contextMenu.nodeType === 'locations_root';
  const isNotesRoot = ['notes_root', 'research_root'].includes(contextMenu.nodeType);
  const isTrashNode = contextMenu.nodeId === 'trash';
  const canDelete = !['root', 'manuscript_root', 'characters_root', 'locations_root', 'research_root', 'notes_root', 'trash'].includes(contextMenu.nodeId);
  const canRename = canDelete;
  const canDuplicate = canDelete;

  return (
    <>
      <aside className="sidebar-binder" ref={sidebarRef} tabIndex={0} onKeyDown={handleKeyDown} style={{ outline: 'none' }}>
        <div className="binder-header">
          <span>Binder</span>
          <button title="Adicionar item na raiz selecionada" onClick={() => { const an = activeNodeId ? findNode(activeNodeId) : null; if (an) { if (['manuscript', 'chapter', 'folder'].includes(an.type)) handleAddScene(an.id); else if (an.type === 'characters_root') handleAddCharacter(an.id); else if (an.type === 'locations_root') handleAddLocation(an.id); else if (['notes_root', 'research_root'].includes(an.type)) handleAddNote(an.id); } else handleAddScene('manuscript_root'); }} style={{ padding: '4px', borderRadius: '50%', background: 'var(--bg-panel)' }}><Plus size={12} /></button>
        </div>
        <div className="tree-container">{renderTreeNode(project)}</div>
        <div className="binder-footer">
          <button className="binder-footer-btn" title="Expandir todas as pastas" onClick={() => setCollapsedNodes({})}><ChevronsUpDown size={13} /></button>
          <button className="binder-footer-btn" title="Recolher todas as pastas" onClick={() => { const allIds: Record<string, boolean> = {}; const collectIds = (n: BinderNode) => { if (n.children && n.children.length > 0) { allIds[n.id] = true; n.children.forEach(collectIds); } }; collectIds(project); setCollapsedNodes(allIds); }}><ChevronsDownUp size={13} /></button>
        </div>
        {contextMenu.visible && (
          <div className="dropdown-menu" style={{ position: 'fixed', top: `${contextMenu.y}px`, left: `${contextMenu.x}px`, display: 'block', margin: 0, boxShadow: 'var(--shadow-lg)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '6px 12px', fontSize: '11px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-color)', fontWeight: 600 }}>Opções: {contextMenu.nodeName}</div>
            {acceptsChapters && <button className="dropdown-item" onClick={() => handleAddChapter(contextMenu.nodeId)}>Adicionar Capítulo</button>}
            {acceptsScenes && <button className="dropdown-item" onClick={() => handleAddScene(contextMenu.nodeId)}>Adicionar Cena</button>}
            {isCharactersRoot && <button className="dropdown-item" onClick={() => handleAddCharacter(contextMenu.nodeId)}>Adicionar Personagem</button>}
            {isLocationsRoot && <button className="dropdown-item" onClick={() => handleAddLocation(contextMenu.nodeId)}>Adicionar Local</button>}
            {isNotesRoot && <button className="dropdown-item" onClick={() => handleAddNote(contextMenu.nodeId)}>Adicionar Nota/Pesquisa</button>}
            {isTrashNode && <button className="dropdown-item" onClick={() => { if (window.confirm('Tem certeza que deseja esvaziar a Lixeira? Tudo será apagado para sempre!')) emptyTrash(); setContextMenu(prev => ({ ...prev, visible: false })); }} style={{ color: '#ef5350' }}>Esvaziar Lixeira</button>}
            {(canRename || canDuplicate) && <><div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />{canRename && <button className="dropdown-item" onClick={() => { handleRenameStart(contextMenu.nodeId, contextMenu.nodeName); setContextMenu(prev => ({ ...prev, visible: false })); }}>Renomear</button>}{canDuplicate && <button className="dropdown-item" onClick={() => { duplicateNode(contextMenu.nodeId); setContextMenu(prev => ({ ...prev, visible: false })); }}>Duplicar</button>}</>}
            {canDelete && <>{(acceptsChapters || acceptsScenes || isCharactersRoot || isLocationsRoot || isNotesRoot) && <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />}<button className="dropdown-item" onClick={() => { const parent = findParent(contextMenu.nodeId); if (parent) { const index = parent.children.findIndex(c => c.id === contextMenu.nodeId); if (index > 0) reorderNode(parent.id, contextMenu.nodeId, index - 1); } setContextMenu(prev => ({ ...prev, visible: false })); }}>Mover para Cima</button><button className="dropdown-item" onClick={() => { const parent = findParent(contextMenu.nodeId); if (parent) { const index = parent.children.findIndex(c => c.id === contextMenu.nodeId); if (index !== -1 && index < parent.children.length - 1) reorderNode(parent.id, contextMenu.nodeId, index + 1); } setContextMenu(prev => ({ ...prev, visible: false })); }}>Mover para Baixo</button><div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} /><button className="dropdown-item" onClick={() => handleDeleteItem(contextMenu.nodeId)} style={{ color: '#ef5350' }}>Excluir Item</button></>}
          </div>
        )}
      </aside>

      {createModal.open && (
        <div className="modal-overlay" onClick={handleCreateCancel}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px', width: '90%' }}>
            <div className="modal-header"><h3 className="modal-title" style={{ fontSize: '15px' }}>Novo {createModal.label}</h3><button className="toolbar-btn" onClick={handleCreateCancel} title="Cancelar"><X size={16} /></button></div>
            <div style={{ padding: '20px 24px 0' }}><label className="form-label" style={{ marginBottom: '6px', display: 'block' }}>Nome do {createModal.label}</label><input ref={nameInputRef} type="text" className="form-input" value={createName} onChange={(e) => setCreateName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleCreateConfirm(false); if (e.key === 'Escape') handleCreateCancel(); }} style={{ width: '100%', fontSize: '14px', padding: '8px 12px' }} placeholder={`Nome do ${createModal.label.toLowerCase()}...`} /></div>
            {createModal.hasTemplate ? (
              <div style={{ padding: '20px 24px 24px', display: 'flex', flexDirection: 'column', gap: '10px' }}><p className="form-label" style={{ marginBottom: '0' }}>Tipo de documento:</p><button className="create-doc-option" onClick={() => handleCreateConfirm(false)} disabled={!createName.trim()}><div className="create-doc-option-icon"><FilePlus size={22} /></div><div className="create-doc-option-text"><span className="create-doc-option-title">Documento em Branco</span><span className="create-doc-option-desc">Começa vazio — você escreve do zero.</span></div></button><button className="create-doc-option create-doc-option--template" onClick={() => handleCreateConfirm(true)} disabled={!createName.trim()}><div className="create-doc-option-icon"><ClipboardList size={22} /></div><div className="create-doc-option-text"><span className="create-doc-option-title">Usar Rascunho Pré-pronto</span><span className="create-doc-option-desc">Inicia com campos estruturados.</span></div></button></div>
            ) : <div style={{ padding: '20px 24px 24px', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}><button className="btn-secondary" onClick={handleCreateCancel}>Cancelar</button><button className="btn-primary" onClick={() => handleCreateConfirm(false)} disabled={!createName.trim()}>Criar {createModal.label}</button></div>}
          </div>
        </div>
      )}

      {confirmModal.open && (
        <div className="modal-overlay" onClick={handleCancelDelete}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '380px', width: '90%' }}>
            <div className="modal-header" style={{ background: confirmModal.isPermanent ? 'rgba(239,83,80,0.08)' : 'var(--bg-sidebar)', borderBottom: '1px solid var(--border-color)' }}><div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><AlertTriangle size={18} style={{ color: confirmModal.isPermanent ? '#ef5350' : '#ffa726', flexShrink: 0 }} /><h3 className="modal-title" style={{ fontSize: '15px', color: confirmModal.isPermanent ? '#ef5350' : 'var(--text-main)' }}>{confirmModal.isPermanent ? 'Excluir permanentemente' : 'Mover para a Lixeira'}</h3></div><button className="toolbar-btn" onClick={handleCancelDelete} title="Cancelar"><X size={16} /></button></div>
            <div style={{ padding: '20px 24px' }}><p style={{ fontSize: '14px', color: 'var(--text-main)', marginBottom: '8px' }}>{confirmModal.isPermanent ? <>Tem certeza que deseja excluir <strong>"{confirmModal.nodeName}"</strong> permanentemente?</> : <>Deseja mover <strong>"{confirmModal.nodeName}"</strong> para a Lixeira?</>}</p><p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>{confirmModal.isPermanent ? 'Esta ação não pode ser desfeita. O documento será excluído para sempre.' : 'Você pode restaurá-lo mais tarde pela pasta Lixeira.'}</p></div>
            <div style={{ padding: '0 24px 20px', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}><button className="btn-secondary" onClick={handleCancelDelete}>Cancelar</button><button onClick={handleConfirmDelete} style={{ padding: '7px 16px', borderRadius: 'var(--radius-md)', fontSize: '13px', fontWeight: 600, background: confirmModal.isPermanent ? '#ef5350' : '#ffa726', color: '#fff', cursor: 'pointer', transition: 'opacity 0.15s' }} onMouseOver={(e) => (e.currentTarget.style.opacity = '0.85')} onMouseOut={(e) => (e.currentTarget.style.opacity = '1')}>{confirmModal.isPermanent ? 'Excluir para sempre' : 'Mover para Lixeira'}</button></div>
          </div>
        </div>
      )}
    </>
  );
}
