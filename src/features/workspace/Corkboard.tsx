import React, { useState } from 'react';
import { BinderNode } from '../../types';
import { Trash, Plus, FileText, Folder } from 'lucide-react';

interface CorkboardProps {
  folderNode: BinderNode;
  setActiveNodeId: (id: string | null) => void;
  updateNode: (id: string, updates: Partial<BinderNode>) => void;
  addNode: (parentId: string, type: BinderNode['type'], name: string) => void;
  deleteNode: (id: string) => void;
  reorderNode: (parentId: string, nodeId: string, newIndex: number) => void;
}

export function Corkboard({
  folderNode,
  setActiveNodeId,
  updateNode,
  addNode,
  deleteNode,
  reorderNode
}: CorkboardProps) {
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedCardId(id);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (dragOverCardId !== targetId) {
      setDragOverCardId(targetId);
    }
  };

  const handleDragLeave = () => {
    setDragOverCardId(null);
  };

  const handleDrop = (e: React.DragEvent, targetId: string, targetIdx: number) => {
    e.preventDefault();
    setDragOverCardId(null);
    const draggedId = e.dataTransfer.getData('text/plain');
    if (!draggedId || draggedId === targetId) return;

    reorderNode(folderNode.id, draggedId, targetIdx);
    setDraggedCardId(null);
  };

  const handleAddCard = () => {
    const name = prompt('Nome da nova Cena:', 'Cena Nova');
    if (name) addNode(folderNode.id, 'scene', name);
  };

  return (
    <div className="corkboard-container">
      <div className="corkboard-grid">
        {/* Render Folder Children as Cards */}
        {folderNode.children
          .filter(c => c.type !== 'trash')
          .map((child, index) => {
            const isDragging = draggedCardId === child.id;
            const isDragOver = dragOverCardId === child.id;

            return (
              <div
                key={child.id}
                className={`index-card ${isDragging ? 'dragging' : ''} ${isDragOver ? 'drag-over' : ''}`}
                draggable
                onDragStart={(e) => handleDragStart(e, child.id)}
                onDragOver={(e) => handleDragOver(e, child.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, child.id, index)}
                onDragEnd={() => setDraggedCardId(null)}
                onDoubleClick={() => setActiveNodeId(child.id)}
              >
                {/* Delete Button */}
                <button
                  className="index-card-delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Deseja mover '${child.name}' para a lixeira?`)) {
                      deleteNode(child.id);
                    }
                  }}
                  title="Mover para Lixeira"
                >
                  <Trash size={10} />
                </button>

                {/* Card Header (Title with Icon) */}
                <div className="index-card-header">
                  {child.type === 'folder' || child.type === 'chapter' ? (
                    <Folder size={12} className="index-card-icon" />
                  ) : (
                    <FileText size={12} className="index-card-icon" />
                  )}
                  <input
                    type="text"
                    value={child.name}
                    className="index-card-title-input"
                    onChange={(e) => updateNode(child.id, { name: e.target.value })}
                    onClick={(e) => e.stopPropagation()}
                    placeholder="Título da Cena"
                  />
                </div>

                {/* Card Body (Synopsis/Summary changed to snippet) */}
                <div
                  className="index-card-body-textarea"
                  style={{ overflow: 'hidden', color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {(() => {
                    if (!child.content) return 'Sem conteúdo...';
                    const plainText = child.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                    if (!plainText) return 'Sem conteúdo...';
                    return plainText.length > 150 ? plainText.substring(0, 150) + '...' : plainText;
                  })()}
                </div>
              </div>
            );
          })}

        {/* Special Add Card Button */}
        {['manuscript', 'part', 'chapter', 'folder', 'notes_root', 'research_root'].includes(folderNode.type) && (
          <button className="add-card-btn" onClick={handleAddCard}>
            <Plus size={24} />
            <span style={{ fontSize: '13px', fontWeight: 600 }}>Adicionar Cena</span>
          </button>
        )}
      </div>
    </div>
  );
}
