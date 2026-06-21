import React, { useRef, useState, useEffect } from 'react';
import { useProjects } from '../../hooks/useProjects';
import { generateId, BinderNode, ProjectIndexEntry } from '../../types';
import { FileText, Plus, Upload } from 'lucide-react';
import { PromptModal } from '../../core/ui/PromptModal';

interface ProjectLauncherProps {
  onSelectProject: (id: string) => void;
  projects: ProjectIndexEntry[];
  addProject: (name: string) => string;
  importProject: (id: string, name: string) => void;
  renameProject: (id: string, newName: string) => void;
  removeProject: (id: string) => void;
  removeFromRecents: (id: string) => void;
}

export function ProjectLauncher({ 
  onSelectProject, 
  projects, 
  addProject, 
  importProject,
  renameProject,
  removeProject,
  removeFromRecents
}: ProjectLauncherProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [contextMenu, setContextMenu] = useState<{ id: string, x: number, y: number } | null>(null);
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message?: string;
    defaultValue?: string;
    isConfirmOnly?: boolean;
    danger?: boolean;
    onConfirm: (value: string) => void;
  }>({
    isOpen: false,
    title: '',
    onConfirm: () => {}
  });

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleNewProject = () => {
    setModalConfig({
      isOpen: true,
      title: 'Novo Projeto',
      message: 'Nome do novo projeto:',
      defaultValue: 'Meu Novo Livro',
      onConfirm: (name) => {
        if (name) {
          const newId = addProject(name);
          onSelectProject(newId);
        }
        setModalConfig(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string) as BinderNode;
        if (parsed.id && parsed.name && parsed.children) {
          const newId = generateId();
          importProject(newId, parsed.name);
          localStorage.setItem(`storyforge_project_${newId}`, JSON.stringify(parsed));
          onSelectProject(newId);
        } else {
          alert('Arquivo de projeto inválido!');
        }
      } catch (err) {
        alert('Erro ao ler o arquivo JSON!');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg-main)',
      color: 'var(--text-main)',
      fontFamily: 'var(--font-ui)'
    }}>
      <div style={{
        display: 'flex',
        flexDirection: 'row',
        width: '800px',
        height: '500px',
        background: 'var(--bg-panel)',
        border: '1px solid var(--border-color)',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
      }}>
        {/* Sidebar Actions */}
        <div style={{
          width: '240px',
          borderRight: '1px solid var(--border-color)',
          background: 'var(--bg-sidebar)',
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{
            padding: '32px 24px',
            borderBottom: '1px solid var(--border-color)',
            marginBottom: '16px'
          }}>
            <h1 style={{ 
              fontFamily: 'var(--font-heading)', 
              fontSize: '24px', 
              color: 'var(--text-main)',
              margin: 0
            }}>
              StoryForge
            </h1>
          </div>

          <div style={{ padding: '0 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <button
              onClick={handleNewProject}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                background: 'transparent',
                color: 'var(--text-main)',
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px',
                borderRadius: '4px'
              }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--bg-sidebar-hover)'}
              onMouseOut={e => e.currentTarget.style.background = 'transparent'}
            >
              <Plus size={16} />
              Novo Projeto...
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                background: 'transparent',
                color: 'var(--text-main)',
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px',
                borderRadius: '4px'
              }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--bg-sidebar-hover)'}
              onMouseOut={e => e.currentTarget.style.background = 'transparent'}
            >
              <Upload size={16} />
              Importar Backup...
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImport} 
              accept=".json" 
              style={{ display: 'none' }} 
            />
          </div>
        </div>

        {/* Main Content: Recent Projects */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-main)'
        }}>
          <div style={{
            padding: '16px 24px',
            borderBottom: '1px solid var(--border-color)',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            Projetos Recentes
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {projects.length === 0 ? (
              <div style={{ 
                padding: '40px', 
                textAlign: 'center', 
                color: 'var(--text-muted)',
                fontSize: '14px'
              }}>
                Nenhum projeto encontrado.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', fontSize: '12px', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px 24px', fontWeight: 'normal' }}>Nome</th>
                    <th style={{ padding: '8px 24px', fontWeight: 'normal', width: '200px' }}>Modificado</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map(p => (
                    <tr
                      key={p.id}
                      onClick={() => onSelectProject(p.id)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextMenu({ id: p.id, x: e.clientX, y: e.clientY });
                      }}
                      style={{
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border-color)',
                      }}
                      onMouseOver={e => e.currentTarget.style.background = 'var(--bg-sidebar-hover)'}
                      onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <FileText size={16} color="var(--text-muted)" />
                        <span style={{ fontSize: '14px', color: 'var(--text-main)' }}>{p.name}</span>
                      </td>
                      <td style={{ padding: '12px 24px', fontSize: '12px', color: 'var(--text-muted)' }}>
                        {new Date(p.lastModified).toLocaleString('pt-BR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {contextMenu && (
        <div style={{
          position: 'fixed',
          top: contextMenu.y,
          left: contextMenu.x,
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-color)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          borderRadius: '4px',
          padding: '4px 0',
          zIndex: 1000,
          minWidth: '180px'
        }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              const p = projects.find(x => x.id === contextMenu.id);
              setModalConfig({
                isOpen: true,
                title: 'Renomear Projeto',
                defaultValue: p?.name || '',
                onConfirm: (newName) => {
                  if (newName && newName !== p?.name) {
                    renameProject(contextMenu.id, newName);
                  }
                  setModalConfig(prev => ({ ...prev, isOpen: false }));
                }
              });
              setContextMenu(null);
            }}
            className="dropdown-item"
            style={{ width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: '8px 16px', cursor: 'pointer', color: 'var(--text-main)' }}
            onMouseOver={e => e.currentTarget.style.background = 'var(--bg-sidebar-hover)'}
            onMouseOut={e => e.currentTarget.style.background = 'transparent'}
          >
            Renomear Projeto...
          </button>
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              setModalConfig({
                isOpen: true,
                title: 'Tirar dos Recentes',
                message: 'Isto removerá o projeto apenas desta lista de recentes. O arquivo continuará salvo. Continuar?',
                isConfirmOnly: true,
                onConfirm: () => {
                  removeFromRecents(contextMenu.id);
                  setModalConfig(prev => ({ ...prev, isOpen: false }));
                }
              });
              setContextMenu(null);
            }}
            className="dropdown-item"
            style={{ width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: '8px 16px', cursor: 'pointer', color: 'var(--text-main)' }}
            onMouseOver={e => e.currentTarget.style.background = 'var(--bg-sidebar-hover)'}
            onMouseOut={e => e.currentTarget.style.background = 'transparent'}
          >
            Tirar dos Recentes
          </button>
          
          <div style={{ height: '1px', background: 'var(--border-color)', margin: '4px 0' }} />

          <button
            onClick={(e) => {
              e.stopPropagation();
              setModalConfig({
                isOpen: true,
                title: 'Apagar Projeto',
                message: 'Tem certeza que deseja APAGAR este projeto? Esta ação não pode ser desfeita!',
                isConfirmOnly: true,
                danger: true,
                onConfirm: () => {
                  removeProject(contextMenu.id);
                  setModalConfig(prev => ({ ...prev, isOpen: false }));
                }
              });
              setContextMenu(null);
            }}
            className="dropdown-item"
            style={{ width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: '8px 16px', cursor: 'pointer', color: '#ef4444' }}
            onMouseOver={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
            onMouseOut={e => e.currentTarget.style.background = 'transparent'}
          >
            Apagar Projeto
          </button>
        </div>
      )}

      <PromptModal
        {...modalConfig}
        onCancel={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
