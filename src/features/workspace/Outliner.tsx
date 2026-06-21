import React, { useState } from 'react';
import { BinderNode } from '../../types';
import { ChevronRight, ChevronDown, Folder, FileText, LayoutTemplate } from 'lucide-react';

interface OutlinerProps {
  folderNode: BinderNode;
  setActiveNodeId: (id: string | null) => void;
  updateNode: (id: string, updates: Partial<BinderNode>) => void;
}

export function Outliner({ folderNode, setActiveNodeId, updateNode }: OutlinerProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getWordCount = (node: BinderNode): number => {
    let count = 0;
    if (node.type === 'scene' && node.content) {
      const temp = document.createElement('div');
      temp.innerHTML = node.content;
      const text = temp.textContent || temp.innerText || '';
      count += text.trim().split(/\s+/).filter(Boolean).length;
    }
    node.children?.forEach(child => {
      count += getWordCount(child);
    });
    return count;
  };

  const getTargetWordCount = (node: BinderNode): number => {
    let target = node.targetWordCount || 0;
    node.children?.forEach(child => {
      target += getTargetWordCount(child);
    });
    return target;
  };

  const renderIcon = (type: string) => {
    // Scrivener icons are simple, usually white/light grey squares for scenes, folders for folders
    if (type === 'folder' || type === 'chapter' || type === 'manuscript' || type === 'characters_root' || type === 'locations_root' || type === 'research_root' || type === 'notes_root' || type === 'templates_root') return <Folder size={14} color="var(--text-muted)" fill="var(--text-muted)" />;
    if (type === 'template') return <LayoutTemplate size={14} color="var(--text-muted)" />;
    return <FileText size={14} color="var(--text-main)" fill="var(--text-main)" />;
  };

  const renderProgressBar = (current: number, target: number) => {
    if (!target) return null;
    const percentage = Math.min(100, Math.round((current / target) * 100));
    
    let color = '#ef4444'; // red
    if (percentage > 33) color = '#f59e0b'; // yellow
    if (percentage > 66) color = '#10b981'; // green
    if (percentage >= 100) color = '#3b82f6'; // blue (done)

    return (
      <div className="progress-bar-container">
        <div 
          className="progress-bar-fill" 
          style={{ width: `${percentage}%`, backgroundColor: color }}
        />
      </div>
    );
  };

  const renderNode = (node: BinderNode, depth: number) => {
    if (node.type === 'trash') return null;

    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedNodes.has(node.id);
    
    const currentWords = getWordCount(node);
    const targetWords = getTargetWordCount(node);

    return (
      <React.Fragment key={node.id}>
        <tr 
          onDoubleClick={() => setActiveNodeId(node.id)}
          style={{ cursor: 'pointer' }}
        >
          {/* Título & Sinopse */}
          <td style={{ paddingLeft: `${16 + (depth * 24)}px` }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <div 
                style={{ cursor: hasChildren ? 'pointer' : 'default', width: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: '2px' }}
                onClick={(e) => hasChildren && toggleExpand(node.id, e)}
              >
                {hasChildren ? (isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <span style={{width: 16}}/>}
              </div>
              <div style={{ marginTop: '2px' }}>
                {renderIcon(node.type)}
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{ 
                    fontWeight: 500, 
                    cursor: 'pointer', 
                    padding: '2px 4px', 
                    marginLeft: '-4px', 
                    borderRadius: '2px',
                    color: 'var(--text-main)',
                    fontSize: '13px'
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveNodeId(node.id);
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  {node.name}
                </div>
              </div>
            </div>
          </td>

          {/* Status */}
          <td style={{ verticalAlign: 'middle' }}>
            <select
              value={node.status || 'Sem Status'}
              className="outliner-input outliner-select"
              onChange={(e) => updateNode(node.id, { status: e.target.value as BinderNode['status'] })}
              onClick={(e) => e.stopPropagation()}
              style={{ fontWeight: 500 }}
            >
              <option value="Sem Status">Sem Status</option>
              <option value="Esboço">Esboço</option>
              <option value="Primeira Versão">Primeira Versão</option>
              <option value="Revisado">Revisado</option>
              <option value="Concluído">Concluído</option>
            </select>
          </td>

          {/* Label */}
          <td style={{ verticalAlign: 'middle' }}>
            <input
              type="text"
              value={node.pov || ''}
              className="outliner-input"
              style={{ fontSize: '12px' }}
              onChange={(e) => updateNode(node.id, { pov: e.target.value })}
              onClick={(e) => e.stopPropagation()}
              placeholder="Sem Label"
            />
          </td>

          {/* Removed Meta and Palavras columns */}
        </tr>

        {isExpanded && node.children?.map(child => renderNode(child, depth + 1))}
      </React.Fragment>
    );
  };

  return (
    <div className="outliner-container">
      <div className="corkboard-header" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-panel)' }}>
        <h2 className="corkboard-title" style={{ fontSize: '14px', fontWeight: 500 }}>Outliner: {folderNode.name}</h2>
      </div>

      <table className="outliner-table">
        <thead>
          <tr>
            <th style={{ width: '60%' }}>Title</th>
            <th style={{ width: '20%' }}>Status</th>
            <th style={{ width: '20%' }}>Label</th>
          </tr>
        </thead>
        <tbody>
          {folderNode.children
            .filter(c => c.type !== 'trash')
            .map(child => renderNode(child, 0))}

          {folderNode.children.length === 0 && (
            <tr>
              <td colSpan={3} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                Nenhum item encontrado nesta pasta. Use o painel lateral para adicionar capítulos e cenas.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
