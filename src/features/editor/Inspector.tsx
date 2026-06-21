import React, { useState } from 'react';
import { BinderNode } from '../../types';
import { Camera, RefreshCw, Trash2, GitCompare } from 'lucide-react';
import { useProjectStore, findNode } from '../../store/projectStore';

export function Inspector() {
  const { activeNodeId, updateNode, takeSnapshot, restoreSnapshot, deleteSnapshot } = useProjectStore();
  const node = activeNodeId ? findNode(activeNodeId) : null;

  const [activeTab, setActiveTab] = useState<'synopsis' | 'metadata' | 'snapshots'>('synopsis');
  const [diffingSnapshotId, setDiffingSnapshotId] = useState<string | null>(null);

  if (!node) {
    return <aside className="sidebar-inspector"><div style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center' }}>Nenhum nó selecionado</div></aside>;
  }

  const isMetaEditable = ['scene', 'note', 'character', 'location'].includes(node.type);

  const getLineDiff = (snapshotText: string) => {
    const tempElement = document.createElement('div');
    tempElement.innerHTML = node.content || '';
    const currentText = tempElement.textContent || tempElement.innerText || '';

    const tempSnap = document.createElement('div');
    tempSnap.innerHTML = snapshotText || '';
    const snapText = tempSnap.textContent || tempSnap.innerText || '';

    const snapLines = snapText.split('\n');
    const currentLines = currentText.split('\n');
    const max = Math.max(snapLines.length, currentLines.length);

    const diffs: { type: 'add' | 'del' | 'same'; text: string }[] = [];

    for (let i = 0; i < max; i++) {
      const sLine = snapLines[i];
      const cLine = currentLines[i];

      if (sLine === cLine) {
        if (sLine !== undefined) diffs.push({ type: 'same', text: sLine });
      } else {
        if (sLine !== undefined) diffs.push({ type: 'del', text: sLine });
        if (cLine !== undefined) diffs.push({ type: 'add', text: cLine });
      }
    }

    return diffs;
  };

  const handleCreateSnapshot = () => {
    const name = prompt('Nome para esta versão (ex: Versão 1, Antes do feedback):');
    if (name !== null) {
      takeSnapshot(node.id, name || '');
    }
  };

  return (
    <aside className="sidebar-inspector">
      <div className="inspector-tabs">
        <button className={`inspector-tab ${activeTab === 'synopsis' ? 'active' : ''}`} onClick={() => setActiveTab('synopsis')}>Sinopse</button>
        <button className={`inspector-tab ${activeTab === 'metadata' ? 'active' : ''}`} onClick={() => setActiveTab('metadata')}>Metadados</button>
        {['scene', 'note'].includes(node.type) && <button className={`inspector-tab ${activeTab === 'snapshots' ? 'active' : ''}`} onClick={() => setActiveTab('snapshots')}>Snapshots</button>}
      </div>

      <div className="inspector-content">
        {activeTab === 'synopsis' && (
          <div className="form-group" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h4 className="inspector-section-title">Resumo / Sinopse</h4>
            <textarea className="inspector-textarea" style={{ flex: 1 }} value={node.summary || ''} onChange={(e) => updateNode(node.id, { summary: e.target.value })} placeholder="Escreva a sinopse rápida ou objetivos desta cena para exibir no Corkboard..." />
          </div>
        )}

        {activeTab === 'metadata' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h4 className="inspector-section-title">Metadados da Cena</h4>
            {['scene', 'note'].includes(node.type) && (
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-input" value={node.status} onChange={(e) => updateNode(node.id, { status: e.target.value as BinderNode['status'] })}>
                  <option value="Sem Status">Sem Status</option>
                  <option value="Esboço">Esboço</option>
                  <option value="Primeira Versão">Primeira Versão</option>
                  <option value="Revisado">Revisado</option>
                  <option value="Concluído">Concluído</option>
                </select>
              </div>
            )}

            {isMetaEditable ? (
              <>
                <div className="form-group"><label className="form-label">Ponto de Vista (POV)</label><input type="text" className="form-input" value={node.pov || ''} onChange={(e) => updateNode(node.id, { pov: e.target.value })} placeholder="Nome do personagem narrador" /></div>
                <div className="form-group"><label className="form-label">Personagens em Cena</label><input type="text" className="form-input" value={node.characters || ''} onChange={(e) => updateNode(node.id, { characters: e.target.value })} placeholder="Separe os nomes por vírgula" /></div>
                <div className="form-group"><label className="form-label">Localização</label><input type="text" className="form-input" value={node.location || ''} onChange={(e) => updateNode(node.id, { location: e.target.value })} placeholder="Cenário da ação" /></div>
                <div className="form-group"><label className="form-label">Data / Cronologia</label><input type="text" className="form-input" value={node.date || ''} onChange={(e) => updateNode(node.id, { date: e.target.value })} placeholder="Ex: Dia 1, Noite, 1890..." /></div>
              </>
            ) : <div style={{ color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic', textAlign: 'center', marginTop: '20px' }}>Metadados não aplicáveis a este tipo de nó.</div>}
          </div>
        )}

        {activeTab === 'snapshots' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 className="inspector-section-title">Histórico de Versões</h4>
              <button onClick={handleCreateSnapshot} className="btn-primary" style={{ padding: '4px 10px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}><Camera size={12} /> Snapshot</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', flex: 1 }}>
              {(node.snapshots || []).map((snap) => (
                <div key={snap.id} className="snapshot-item">
                  <div className="snapshot-item-header"><span style={{ fontWeight: 600 }}>{snap.name}</span><span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{snap.timestamp}</span></div>
                  <div className="snapshot-actions">
                    <button className="snapshot-btn" onClick={() => { if (window.confirm(`Restaurar o manuscrito para '${snap.name}'?`)) restoreSnapshot(node.id, snap.id); }} title="Restaurar versão"><RefreshCw size={11} /></button>
                    <button className="snapshot-btn" onClick={() => setDiffingSnapshotId(diffingSnapshotId === snap.id ? null : snap.id)} title="Comparar alterações"><GitCompare size={11} /></button>
                    <button className="snapshot-btn" onClick={() => { if (window.confirm(`Excluir permanentemente '${snap.name}'?`)) deleteSnapshot(node.id, snap.id); }} title="Excluir" style={{ color: '#ef5350' }}><Trash2 size={11} /></button>
                  </div>
                  {diffingSnapshotId === snap.id && (
                    <div className="diff-view">
                      {getLineDiff(snap.content).map((diff, dIdx) => (
                        <div key={dIdx} className={diff.type === 'add' ? 'diff-add' : diff.type === 'del' ? 'diff-del' : ''}>{diff.type === 'add' ? `+ ${diff.text}` : diff.type === 'del' ? `- ${diff.text}` : `  ${diff.text}`}</div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {(!node.snapshots || node.snapshots.length === 0) && <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px', fontStyle: 'italic', padding: '20px 0' }}>Nenhum snapshot tirado para esta cena.</div>}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
