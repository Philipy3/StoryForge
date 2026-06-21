import React, { useState, useEffect, useRef } from 'react';
import { BinderNode } from '../../types';

interface CharacterSheetProps {
  charNode: BinderNode;
  project: BinderNode;
  updateNode: (id: string, updates: Partial<BinderNode>) => void;
  setActiveNodeId: (id: string | null) => void;
  findNode: (id: string) => BinderNode | null;
}

interface VisualNode {
  id: string;
  name: string;
  x: number;
  y: number;
}

export function CharacterSheet({ charNode, project, updateNode, setActiveNodeId, findNode }: CharacterSheetProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'map' | 'scenes'>('profile');
  
  // Relations map state
  const [nodes, setNodes] = useState<VisualNode[]>([]);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Parsing helper for C++ formatted profile fields
  const parseProfile = () => {
    const raw = charNode.summary || "Aparência: \nPersonalidade: \nObjetivos: \nHistórico: ";
    
    const extract = (label: string, nextLabel?: string) => {
      const startIdx = raw.indexOf(label);
      if (startIdx === -1) return '';
      const valStart = startIdx + label.length;
      let valEnd = raw.length;
      
      if (nextLabel) {
        const nextIdx = raw.indexOf(nextLabel);
        if (nextIdx !== -1 && nextIdx > valStart) {
          valEnd = nextIdx;
        }
      }
      return raw.substring(valStart, valEnd).trim();
    };

    return {
      appearance: extract('Aparência:', 'Personalidade:'),
      personality: extract('Personalidade:', 'Objetivos:'),
      goals: extract('Objetivos:', 'Histórico:'),
      history: extract('Histórico:')
    };
  };

  const profile = parseProfile();

  const handleFieldChange = (field: string, val: string) => {
    const newAppearance = field === 'appearance' ? val : profile.appearance;
    const newPersonality = field === 'personality' ? val : profile.personality;
    const newGoals = field === 'goals' ? val : profile.goals;
    const newHistory = field === 'history' ? val : profile.history;

    const newSummary = `Aparência: ${newAppearance}\nPersonalidade: ${newPersonality}\nObjetivos: ${newGoals}\nHistórico: ${newHistory}`;
    updateNode(charNode.id, { summary: newSummary });
  };

  // Populate map nodes in a circle
  useEffect(() => {
    const charRoot = project.children.find(c => c.type === 'characters_root');
    if (!charRoot) return;

    const list = charRoot.children.filter(c => c.type !== 'trash');
    const count = list.length;
    if (count === 0) return;

    const cx = 250;
    const cy = 200;
    const radius = 120;

    const mapped = list.map((child, idx) => {
      // Circular positioning
      const angle = (2 * Math.PI * idx) / count;
      return {
        id: child.id,
        name: child.name,
        x: child.id === charNode.id ? cx : cx + radius * Math.cos(angle),
        y: child.id === charNode.id ? cy : cy + radius * Math.sin(angle)
      };
    });

    setNodes(mapped);
  }, [project, charNode.id]);

  // Drag handlers in SVG
  const handleMouseDown = (id: string) => {
    if (id === charNode.id) return; // Keep central node locked
    setDraggedNodeId(id);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggedNodeId || !svgRef.current) return;
    
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    setNodes(prev => prev.map(n => {
      if (n.id === draggedNodeId) {
        return { ...n, x: mouseX, y: mouseY };
      }
      return n;
    }));
  };

  const handleMouseUp = () => {
    setDraggedNodeId(null);
  };

  // Find scenes where character appears
  const getCharacterAppearances = () => {
    const appearances: { id: string; name: string; status: string }[] = [];
    const charName = charNode.name.toLowerCase();

    const scanNode = (node: BinderNode) => {
      if (node.type === 'scene' && node.characters) {
        const list = node.characters.split(',').map(c => c.trim().toLowerCase());
        if (list.some(c => c.includes(charName))) {
          appearances.push({ id: node.id, name: node.name, status: node.status });
        }
      }
      node.children.forEach(scanNode);
    };

    const manuscript = project.children.find(c => c.type === 'manuscript');
    if (manuscript) scanNode(manuscript);

    return appearances;
  };

  const appearances = getCharacterAppearances();
  const activeNodeInMap = nodes.find(n => n.id === charNode.id);

  return (
    <div className="editor-container" style={{ padding: '24px' }}>
      <div className="corkboard-header" style={{ marginBottom: '16px' }}>
        <h2 className="corkboard-title">Ficha de Personagem: {charNode.name}</h2>
      </div>

      {/* Tabs */}
      <div className="inspector-tabs" style={{ marginBottom: '20px', borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        <button 
          className={`inspector-tab ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          Perfil do Personagem
        </button>
        <button 
          className={`inspector-tab ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => setActiveTab('map')}
        >
          Mapa de Relações
        </button>
        <button 
          className={`inspector-tab ${activeTab === 'scenes' ? 'active' : ''}`}
          onClick={() => setActiveTab('scenes')}
        >
          Aparições ({appearances.length})
        </button>
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', flex: 1, overflowY: 'auto' }}>
          <div className="form-group">
            <label className="form-label">Aparência Física</label>
            <textarea
              className="inspector-textarea"
              value={profile.appearance}
              onChange={(e) => handleFieldChange('appearance', e.target.value)}
              placeholder="Descreva detalhes como cabelo, olhos, altura, roupas marcantes..."
            />
          </div>
          <div className="form-group">
            <label className="form-label">Personalidade e Traços</label>
            <textarea
              className="inspector-textarea"
              value={profile.personality}
              onChange={(e) => handleFieldChange('personality', e.target.value)}
              placeholder="Descreva traços de temperamento, virtudes, falhas..."
            />
          </div>
          <div className="form-group">
            <label className="form-label">Objetivos na História</label>
            <textarea
              className="inspector-textarea"
              value={profile.goals}
              onChange={(e) => handleFieldChange('goals', e.target.value)}
              placeholder="O que motiva este personagem? Qual seu maior desejo?"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Histórico (Backstory)</label>
            <textarea
              className="inspector-textarea"
              value={profile.history}
              onChange={(e) => handleFieldChange('history', e.target.value)}
              placeholder="Origem, segredos, eventos passados importantes..."
            />
          </div>
        </div>
      )}

      {/* Connection Map Tab */}
      {activeTab === 'map' && (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', position: 'relative', overflow: 'hidden' }}>
          <svg
            ref={svgRef}
            width="500"
            height="400"
            style={{ cursor: draggedNodeId ? 'grabbing' : 'default' }}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {/* Draw Relation Lines */}
            {activeNodeInMap && nodes.map((node) => {
              if (node.id === charNode.id) return null;
              return (
                <g key={`line-${node.id}`}>
                  <line
                    x1={activeNodeInMap.x}
                    y1={activeNodeInMap.y}
                    x2={node.x}
                    y2={node.y}
                    stroke="var(--text-muted)"
                    strokeWidth="2"
                    strokeDasharray="4,4"
                    opacity="0.6"
                  />
                  <text
                    x={(activeNodeInMap.x + node.x) / 2}
                    y={(activeNodeInMap.y + node.y) / 2 - 6}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="10"
                    fontStyle="italic"
                  >
                    Relação
                  </text>
                </g>
              );
            })}

            {/* Draw Circles */}
            {nodes.map((node) => {
              const isActiveChar = node.id === charNode.id;
              return (
                <g 
                  key={node.id} 
                  transform={`translate(${node.x}, ${node.y})`}
                  style={{ cursor: isActiveChar ? 'default' : 'grab' }}
                  onMouseDown={() => handleMouseDown(node.id)}
                >
                  <circle
                    r="36"
                    fill={isActiveChar ? 'var(--accent-light)' : 'var(--bg-sidebar)'}
                    stroke={isActiveChar ? 'var(--accent)' : 'var(--border-color)'}
                    strokeWidth={isActiveChar ? '3' : '2'}
                  />
                  <text
                    textAnchor="middle"
                    alignmentBaseline="middle"
                    fill="var(--text-main)"
                    fontSize="11.5"
                    fontWeight={isActiveChar ? 'bold' : 'normal'}
                  >
                    {node.name.length > 9 ? `${node.name.substring(0, 8)}...` : node.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Appearances Tab */}
      {activeTab === 'scenes' && (
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {appearances.map(app => (
            <div 
              key={app.id} 
              className="tree-item-row"
              onClick={() => setActiveNodeId(app.id)}
              style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '12px 16px', background: 'var(--bg-panel)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                <span style={{ fontWeight: 600 }}>{app.name}</span>
                <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-sidebar)', color: 'var(--text-muted)' }}>
                  {app.status}
                </span>
              </div>
            </div>
          ))}

          {appearances.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
              Este personagem não está associado a nenhuma cena ainda. 
              (Adicione o nome dele no campo "Personagens" do painel Inspetor de alguma cena).
            </div>
          )}
        </div>
      )}
    </div>
  );
}
