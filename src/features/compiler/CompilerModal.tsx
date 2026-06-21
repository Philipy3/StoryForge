import React, { useState, useEffect } from 'react';
import { BinderNode } from '../../types';
import { Download, CheckSquare, Square, Folder, FileText, X, FileDown, Settings, AlignLeft, User, Filter, Replace } from 'lucide-react';
import { saveAs } from 'file-saver';
import { generateDocxBlob, CompilerConfig } from '../../utils/docxExport';
import { generatePdfBlob } from '../../utils/pdfExport';
import { generateEpubBlob } from '../../utils/epubExport';
import { useProjectStore } from '../../store/projectStore';

interface CompilerProps {
  onClose: () => void;
}

import { LivePreview } from './LivePreview';

export function Compiler({ onClose }: CompilerProps) {
  const { project } = useProjectStore();
  const manuscriptRoot = project.children.find(c => c.type === 'manuscript');
  
  // Tab State
  const [activeTab, setActiveTab] = useState<'content' | 'layout' | 'frontmatter' | 'filters' | 'replacements'>('content');

  // Compiler state (Content)
  const [selectedNodes, setSelectedNodes] = useState<Set<string>>(new Set());
  const [format, setFormat] = useState<'docx' | 'txt' | 'html' | 'pdf' | 'epub'>('docx');
  
  // Layouts
  // Section Types (Hierarchical Formatting)
  const [sectionLevel1, setSectionLevel1] = useState<'chapter_title' | 'title_only' | 'none'>('chapter_title');
  const [sectionLevel2, setSectionLevel2] = useState<'title_only' | 'separator' | 'none'>('separator');

  const [separator, setSeparator] = useState('***');
  const [isCompiling, setIsCompiling] = useState(false);

  // Filters State
  const [excludedStatuses, setExcludedStatuses] = useState<Set<string>>(new Set());

  // Replacements State
  const [replacements, setReplacements] = useState<{search: string, replace: string}[]>([]);

  // Layout & Typography State
  const [fontFamily, setFontFamily] = useState('Times New Roman');
  const [fontSize, setFontSize] = useState(24);
  const [lineSpacing, setLineSpacing] = useState(240);
  const [firstLineIndent, setFirstLineIndent] = useState(720);
  const [paragraphSpacing, setParagraphSpacing] = useState(0);
  const [alignment, setAlignment] = useState<'left' | 'center' | 'right' | 'justify'>('left');
  const [numberPages, setNumberPages] = useState(true);
  const [overrideFormatting, setOverrideFormatting] = useState(true);

  // Front Matter State
  const [useBinderFolder, setUseBinderFolder] = useState(false);
  const [fmFolderId, setFmFolderId] = useState<string>('');
  const [fmTitle, setFmTitle] = useState(project.name);
  const [fmSubtitle, setFmSubtitle] = useState('');
  const [fmAuthor, setFmAuthor] = useState('');
  const [fmContact, setFmContact] = useState('');

  useEffect(() => {
    const allIds = new Set<string>();
    const gatherIds = (node: BinderNode): void => {
      allIds.add(node.id);
      node.children?.forEach(gatherIds);
    };
    if (manuscriptRoot) gatherIds(manuscriptRoot);
    setSelectedNodes(allIds);
  }, [manuscriptRoot]);

  const applyPreset = (preset: 'standard' | 'paperback' | 'digital') => {
    if (preset === 'standard') {
      setFontFamily('Courier New'); setFontSize(24); setLineSpacing(480); setFirstLineIndent(720); setParagraphSpacing(0); setAlignment('left'); setSeparator('#'); setNumberPages(true);
    } else if (preset === 'paperback') {
      setFontFamily('Garamond'); setFontSize(22); setLineSpacing(276); setFirstLineIndent(720); setParagraphSpacing(0); setAlignment('justify'); setSeparator('***'); setNumberPages(true);
    } else if (preset === 'digital') {
      setFontFamily('Arial'); setFontSize(24); setLineSpacing(360); setFirstLineIndent(0); setParagraphSpacing(200); setAlignment('left'); setSeparator('***'); setNumberPages(false);
    }
  };

  const toggleNode = (nodeId: string, isSelected: boolean): void => {
    setSelectedNodes(prev => {
      const next = new Set(prev);
      const toggleRecursive = (node: BinderNode, select: boolean): void => {
        if (select) next.add(node.id); else next.delete(node.id);
        node.children?.forEach(child => toggleRecursive(child, select));
      };
      
      const findNode = (n: BinderNode): BinderNode | null => {
        if (n.id === nodeId) return n;
        for (const child of n.children || []) {
          const found = findNode(child);
          if (found) return found;
        }
        return null;
      };
      
      if (manuscriptRoot) {
        const targetNode = findNode(manuscriptRoot);
        if (targetNode) toggleRecursive(targetNode, isSelected);
      }
      return next;
    });
  };

  const toggleStatus = (status: string) => {
    setExcludedStatuses(prev => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  };

  const findNodeById = (node: BinderNode, id: string): BinderNode | null => {
    if (node.id === id) return node;
    for (const child of node.children || []) {
      const found = findNodeById(child, id);
      if (found) return found;
    }
    return null;
  };

  const stripStyles = (html: string) => {
    if (!overrideFormatting) return html;
    // Remove style attributes globally but keep other attributes (like class)
    return html.replace(/ style="[^"]*"/gi, '');
  };

  const handleCompile = async () => {
    setIsCompiling(true);
    try {
      let combinedHtml = '';
      let combinedText = '';

      let chapterCount = 0;

      // Front Matter via Binder
      if (useBinderFolder && fmFolderId) {
        const fmNode = findNodeById(project, fmFolderId);
        if (fmNode) {
          const compileFmRecursive = (node: BinderNode) => {
            if (node.content) {
              combinedHtml += `<div>${node.content}</div>\n<div style="page-break-after: always;"></div>\n`;
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML = node.content;
              combinedText += `${tempDiv.textContent || tempDiv.innerText}\n\n`;
            }
            node.children?.forEach(compileFmRecursive);
          };
          compileFmRecursive(fmNode);
        }
      } else if (!useBinderFolder && (fmTitle || fmAuthor)) {
        // Generate Front Matter as HTML for non-DOCX formats (DOCX handles it natively via config)
        if (format !== 'docx') {
          let fmHtml = `<div style="text-align: center; margin-top: 150px;">`;
          if (fmTitle) fmHtml += `<h1 style="font-size: 3em; margin-bottom: 0;">${fmTitle}</h1>`;
          if (fmSubtitle) fmHtml += `<h2 style="font-size: 1.5em; margin-bottom: 2em; font-weight: normal;">${fmSubtitle}</h2>`;
          if (fmAuthor) fmHtml += `<h3 style="font-size: 1.2em; margin-top: 4em;">por ${fmAuthor}</h3>`;
          fmHtml += `</div>`;
          
          if (fmContact) {
            const contactLines = fmContact.split('\n').map(l => `<div>${l}</div>`).join('');
            fmHtml = `<div style="text-align: left; position: absolute; top: 40px; left: 40px; font-size: 0.9em;">${contactLines}</div>` + fmHtml;
          }
          
          combinedHtml += `${fmHtml}\n<div style="page-break-after: always;"></div>\n`;
          
          combinedText += `${fmTitle}\n${fmSubtitle}\npor ${fmAuthor}\n\n${fmContact}\n\n---\n\n`;
        }
      }

      const compileRecursive = (node: BinderNode, depth: number = 0) => {
        if (!selectedNodes.has(node.id)) return;
        if (excludedStatuses.has(node.status)) return; // Filters

        // Apply Section Formatting based on Depth (Level 1 = 1, Level 2 = 2)
        if (depth === 1) {
          if (sectionLevel1 === 'chapter_title') {
            chapterCount++;
            combinedHtml += `<h1 style="text-align: center; page-break-before: always;">Capítulo ${chapterCount}<br>${node.name}</h1>\n`;
            combinedText += `\n# Capítulo ${chapterCount} - ${node.name}\n\n`;
          } else if (sectionLevel1 === 'title_only') {
            combinedHtml += `<h1 style="text-align: center; page-break-before: always;">${node.name}</h1>\n`;
            combinedText += `\n# ${node.name}\n\n`;
          }
        } else if (depth >= 2) {
          if (sectionLevel2 === 'title_only') {
            combinedHtml += `<h2 style="text-align: center;">${node.name}</h2>\n`;
            combinedText += `\n## ${node.name}\n\n`;
          }
        }

        // Add Content
        if (node.type === 'scene' || node.type === 'chapter' || node.type === 'manuscript' || node.type === 'folder') {
          if (node.content) {
            let processedContent = stripStyles(node.content);
            combinedHtml += `<div>${processedContent}</div>\n`;
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = node.content;
            combinedText += `${tempDiv.textContent || tempDiv.innerText}\n\n`;
          }
          
          if (depth >= 2 && sectionLevel2 === 'separator' && separator) {
            // We only add separator if it's not the last child or if it's the beginning? 
            // Usually separator goes BEFORE a scene unless it's the first. Let's keep it simple: separator AFTER content.
            combinedHtml += `<p style="text-align: center; margin: 20px 0;">${separator}</p>\n`;
            combinedText += `\n${separator}\n\n`;
          }
        }

        node.children?.forEach(child => compileRecursive(child, depth + 1));
      };

      if (manuscriptRoot) {
        // manuscriptRoot is depth 0. Its children are depth 1.
        manuscriptRoot.children?.forEach(child => compileRecursive(child, 1));
      }

      // Apply Replacements
      replacements.forEach(r => {
        if (!r.search) return;
        combinedHtml = combinedHtml.split(r.search).join(r.replace);
        combinedText = combinedText.split(r.search).join(r.replace);
      });

      const filename = `${project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_compiled`;

      if (format === 'html') {
        const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${project.name}</title></head><body style="font-family: ${fontFamily};">${combinedHtml}</body></html>`;
        const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        saveAs(blob, `${filename}.html`);
      } else if (format === 'txt') {
        const blob = new Blob([combinedText], { type: 'text/plain;charset=utf-8' });
        saveAs(blob, `${filename}.txt`);
      } else if (format === 'docx') {
        const fullHtml = `<!DOCTYPE html><html><body>${combinedHtml}</body></html>`;
        const config: CompilerConfig = {
          numberPages,
          fontFamily,
          fontSize,
          lineSpacing,
          firstLineIndent,
          paragraphSpacing,
          alignment,
          frontMatter: useBinderFolder ? undefined : {
            title: fmTitle,
            subtitle: fmSubtitle,
            author: fmAuthor,
            contact: fmContact
          }
        };
        const docxBlob = await generateDocxBlob(fullHtml, project.name, config);
        saveAs(docxBlob, `${filename}.docx`);
      } else if (format === 'pdf') {
        const fullHtml = `<!DOCTYPE html><html><body>${combinedHtml}</body></html>`;
        const pdfBlob = await generatePdfBlob(fullHtml, project.name);
        saveAs(pdfBlob, `${filename}.pdf`);
      } else if (format === 'epub') {
        const epubBlob = await generateEpubBlob(combinedHtml, project.name, fmAuthor || 'Autor Desconhecido');
        saveAs(epubBlob, `${filename}.epub`);
      }
    } catch (e) {
      console.error(e);
      alert('Ocorreu um erro durante a compilação.');
    } finally {
      setIsCompiling(false);
      onClose();
    }
  };

  const renderTree = (node: BinderNode, depth = 0): React.ReactNode => {
    if (node.type === 'manuscript' && depth === 0) {
      return node.children?.map(child => renderTree(child, depth));
    }

    const isSelected = selectedNodes.has(node.id);

    return (
      <div key={node.id}>
        <div 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            padding: '4px 0',
            paddingLeft: `${depth * 20}px`,
            cursor: 'pointer'
          }}
          onClick={() => toggleNode(node.id, !isSelected)}
        >
          {isSelected ? <CheckSquare size={16} color="var(--accent)" /> : <Square size={16} color="var(--text-muted)" />}
          {node.type === 'folder' || node.type === 'chapter' ? (
            <Folder size={16} color="var(--text-muted)" />
          ) : (
            <FileText size={16} color="var(--text-muted)" />
          )}
          <span style={{ fontSize: '14px', color: isSelected ? 'var(--text-main)' : 'var(--text-muted)' }}>
            {node.name}
          </span>
        </div>
        {node.children?.map(child => renderTree(child, depth + 1))}
      </div>
    );
  };

  const getAllFolders = (node: BinderNode): BinderNode[] => {
    let folders: BinderNode[] = [];
    if (node.type === 'folder' || node.type === 'manuscript' || node.type === 'root') {
      folders.push(node);
    }
    node.children?.forEach(c => {
      folders = folders.concat(getAllFolders(c));
    });
    return folders;
  };
  const folders = getAllFolders(project);

  const tabStyle = (tabId: string) => ({
    padding: '12px 16px',
    cursor: 'pointer',
    borderBottom: activeTab === tabId ? '2px solid var(--accent)' : '2px solid transparent',
    color: activeTab === tabId ? 'var(--accent)' : 'var(--text-muted)',
    fontWeight: activeTab === tabId ? 600 : 400,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px'
  });

  const inputStyle = {
    width: '100%',
    padding: '10px',
    background: 'var(--bg-main)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-main)',
    borderRadius: '4px',
    outline: 'none',
    marginBottom: '16px'
  };

  const ALL_STATUSES = ['Sem Status', 'Esboço', 'Primeira Versão', 'Revisado', 'Concluído'];

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0, 0, 0, 0.5)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999
    }}>
      <div style={{
        background: 'var(--bg-panel)',
        border: `1px solid var(--border-color)`,
        borderRadius: '8px',
        width: '90vw',
        maxWidth: '1200px',
        height: '85vh',
        maxHeight: '800px',
        boxShadow: 'var(--shadow-lg)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        animation: 'slideIn 0.2s ease-out'
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 24px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-sidebar)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <FileDown size={24} color="var(--accent)" />
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Compilar Manuscrito</h2>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={20} /></button>
        </div>

        {/* Content Area - 3 Column Layout */}
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          
          {/* LEFT COLUMN: Presets & Format (Formatos Prontos) */}
          <div style={{ width: '220px', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', background: 'var(--bg-sidebar)' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Formatos Prontos</div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button onClick={() => applyPreset('standard')} style={{ padding: '10px 16px', textAlign: 'left', background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer', color: 'var(--text-main)', fontSize: '14px', fontWeight: 600, transition: 'all 0.2s' }}>
                <div style={{ marginBottom: '4px' }}>Manuscrito Padrão</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>Courier New, Duplo</div>
              </button>
              <button onClick={() => applyPreset('paperback')} style={{ padding: '10px 16px', textAlign: 'left', background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer', color: 'var(--text-main)', fontSize: '14px', fontWeight: 600, transition: 'all 0.2s' }}>
                <div style={{ marginBottom: '4px' }}>Livro (Paperback)</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>Garamond, Justificado</div>
              </button>
              <button onClick={() => applyPreset('digital')} style={{ padding: '10px 16px', textAlign: 'left', background: 'var(--bg-panel)', border: '1px solid var(--border-color)', borderRadius: '6px', cursor: 'pointer', color: 'var(--text-main)', fontSize: '14px', fontWeight: 600, transition: 'all 0.2s' }}>
                <div style={{ marginBottom: '4px' }}>Digital / Web</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>Arial, Tela</div>
              </button>
            </div>
            {/* Export Format Select Moved Here */}
            <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Compilar para</label>
              <select value={format} onChange={e => setFormat(e.target.value as any)} style={{...inputStyle, marginBottom: 0, padding: '8px', fontSize: '14px'}}>
                <option value="docx">Word (.docx)</option>
                <option value="pdf">PDF (.pdf)</option>
                <option value="epub">E-Book (.epub)</option>
                <option value="html">Web (.html)</option>
                <option value="txt">Texto (.txt)</option>
              </select>
            </div>
          </div>

          {/* CENTER COLUMN: Settings & Live Preview */}
          <div style={{ flex: 1, background: 'var(--bg-panel)', display: 'flex', flexDirection: 'column' }}>
            {/* Live Preview Area */}
            <div style={{ padding: '24px', borderBottom: '1px solid var(--border-color)', background: '#e5e7eb', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '250px' }}>
              <div style={{ marginBottom: '12px', fontSize: '12px', color: '#6b7280', fontWeight: 600, textTransform: 'uppercase' }}>Live Preview</div>
              <LivePreview 
                fontFamily={fontFamily}
                fontSize={fontSize}
                lineSpacing={lineSpacing}
                firstLineIndent={firstLineIndent}
                paragraphSpacing={paragraphSpacing}
                alignment={alignment}
                sectionLevel1={sectionLevel1}
              />
            </div>

            {/* Tabs Header */}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-main)', flexWrap: 'wrap' }}>
              <div style={tabStyle('content')} onClick={() => setActiveTab('content')}><FileText size={16} /> Seções</div>
              <div style={tabStyle('layout')} onClick={() => setActiveTab('layout')}><AlignLeft size={16} /> Tipografia</div>
              <div style={tabStyle('frontmatter')} onClick={() => setActiveTab('frontmatter')}><User size={16} /> Metadados</div>
              <div style={tabStyle('filters')} onClick={() => setActiveTab('filters')}><Filter size={16} /> Filtros</div>
              <div style={tabStyle('replacements')} onClick={() => setActiveTab('replacements')}><Replace size={16} /> Subs</div>
            </div>

            {/* Tab Contents */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
              
              {activeTab === 'content' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Section Types (Tipos de Seção)</label>
                    <div style={{ display: 'flex', gap: '16px' }}>
                      <div style={{ flex: 1, background: 'var(--bg-main)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-main)' }}>Nível 1 (Pastas Principais)</label>
                        <select value={sectionLevel1} onChange={e => setSectionLevel1(e.target.value as any)} style={inputStyle}>
                          <option value="chapter_title">"Capítulo X" + Título (Quebra de Página)</option>
                          <option value="title_only">Apenas Título (Quebra de Página)</option>
                          <option value="none">Ocultar</option>
                        </select>
                      </div>
                      <div style={{ flex: 1, background: 'var(--bg-main)', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: 600, color: 'var(--text-main)' }}>Nível 2+ (Cenas aninhadas)</label>
                        <select value={sectionLevel2} onChange={e => setSectionLevel2(e.target.value as any)} style={inputStyle}>
                          <option value="title_only">Subtítulo (Apenas Título)</option>
                          <option value="separator">Apenas Separador (Após o texto)</option>
                          <option value="none">Contínuo (Nenhum separador)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Separador de Cenas</label>
                    <input type="text" value={separator} onChange={e => setSeparator(e.target.value)} placeholder="Ex: ***" style={inputStyle} />
                  </div>
                </div>
              )}

              {activeTab === 'layout' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Fonte</label>
                      <select value={fontFamily} onChange={e => setFontFamily(e.target.value)} style={inputStyle}>
                        <option value="Times New Roman">Times New Roman</option>
                        <option value="Courier New">Courier New</option>
                        <option value="Garamond">Garamond</option>
                        <option value="Arial">Arial</option>
                      </select>
                    </div>
                    <div style={{ width: '100px' }}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Tamanho</label>
                      <select value={fontSize} onChange={e => setFontSize(Number(e.target.value))} style={inputStyle}>
                        <option value={20}>10 pt</option><option value={22}>11 pt</option><option value={24}>12 pt</option><option value={28}>14 pt</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Alinhamento</label>
                      <select value={alignment} onChange={e => setAlignment(e.target.value as any)} style={inputStyle}>
                        <option value="left">Esquerda</option><option value="justify">Justificado</option>
                      </select>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Entre Linhas</label>
                      <select value={lineSpacing} onChange={e => setLineSpacing(Number(e.target.value))} style={inputStyle}>
                        <option value={240}>Simples</option><option value={276}>1.15</option><option value={360}>1.5</option><option value={480}>Duplo</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Recuo 1ª Linha</label>
                      <select value={firstLineIndent} onChange={e => setFirstLineIndent(Number(e.target.value))} style={inputStyle}>
                        <option value={0}>Nenhum</option><option value={360}>0.25 pol</option><option value={720}>0.5 pol</option>
                      </select>
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Entre Parágrafos</label>
                      <select value={paragraphSpacing} onChange={e => setParagraphSpacing(Number(e.target.value))} style={inputStyle}>
                        <option value={0}>0 pt</option><option value={100}>5 pt</option><option value={200}>10 pt</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ padding: '16px', background: 'var(--bg-panel)', borderRadius: '8px', border: '1px dashed var(--accent)', marginTop: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={overrideFormatting} onChange={e => setOverrideFormatting(e.target.checked)} style={{ marginTop: '4px' }} />
                      <div>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '4px' }}>Sobrescrever Formatação do Editor</span>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block' }}>Remove as fontes e cores que você usou durante a escrita, forçando o texto a seguir estritamente as regras de Tipografia definidas acima (preservando negritos e itálicos).</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {activeTab === 'frontmatter' && (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', cursor: 'pointer', padding: '12px', background: 'var(--bg-main)', borderRadius: '4px' }}>
                    <input type="checkbox" checked={useBinderFolder} onChange={e => setUseBinderFolder(e.target.checked)} />
                    <span style={{ fontSize: '14px', fontWeight: 600 }}>Usar Pasta do Binder como Pré-Textuais</span>
                  </label>

                  {useBinderFolder ? (
                    <div>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Selecione a Pasta</label>
                      <select value={fmFolderId} onChange={e => setFmFolderId(e.target.value)} style={inputStyle}>
                        <option value="">-- Selecione --</option>
                        {folders.map(f => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Todas as cenas dentro desta pasta serão coladas exatamentes como estão no início do documento (ideal para Dedicatória, Epígrafe).</p>
                    </div>
                  ) : (
                    <div>
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Título da Obra</label>
                      <input type="text" value={fmTitle} onChange={e => setFmTitle(e.target.value)} style={inputStyle} />
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Autor</label>
                      <input type="text" value={fmAuthor} onChange={e => setFmAuthor(e.target.value)} style={inputStyle} />
                      <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Contato</label>
                      <textarea value={fmContact} onChange={e => setFmContact(e.target.value)} style={{...inputStyle, height: '80px', resize: 'vertical'}} />
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'filters' && (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>Selecione os status que <b>DEVEM</b> ser incluídos na exportação final. Desmarque os que devem ser ignorados (ex: pular Rascunhos).</p>
                  
                  {ALL_STATUSES.map(status => (
                    <label key={status} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', background: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={!excludedStatuses.has(status)} 
                        onChange={() => toggleStatus(status)} 
                      />
                      <span style={{ fontSize: '14px' }}>{status}</span>
                    </label>
                  ))}
                </div>
              )}

              {activeTab === 'replacements' && (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>Adicione regras para substituir textos ou tags no momento de gerar o arquivo (ex: trocar [NOME] por João).</p>
                  
                  {replacements.map((r, i) => (
                    <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                      <input type="text" placeholder="Procurar por..." value={r.search} onChange={e => {
                        const next = [...replacements]; next[i].search = e.target.value; setReplacements(next);
                      }} style={{...inputStyle, marginBottom: 0}} />
                      <input type="text" placeholder="Substituir por..." value={r.replace} onChange={e => {
                        const next = [...replacements]; next[i].replace = e.target.value; setReplacements(next);
                      }} style={{...inputStyle, marginBottom: 0}} />
                      <button onClick={() => setReplacements(replacements.filter((_, idx) => idx !== i))} style={{ background: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0 12px', color: 'var(--text-muted)' }}><X size={16} /></button>
                    </div>
                  ))}
                  
                  <button onClick={() => setReplacements([...replacements, { search: '', replace: '' }])} style={{ alignSelf: 'flex-start', padding: '8px 16px', background: 'transparent', border: '1px dashed var(--border-color)', color: 'var(--text-main)', borderRadius: '4px', cursor: 'pointer', marginTop: '8px', fontSize: '13px' }}>
                    + Adicionar Regra
                  </button>
                </div>
              )}

            </div>
          </div>
          
          {/* RIGHT COLUMN: Tree */}
          <div style={{ width: '280px', borderLeft: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', background: 'var(--bg-main)' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Conteúdo Incluído</div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
              {manuscriptRoot ? renderTree(manuscriptRoot) : <div style={{ color: 'var(--text-muted)' }}>Manuscrito vazio.</div>}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'flex-end',
          background: 'var(--bg-main)'
        }}>
          <button onClick={handleCompile} disabled={isCompiling} style={{ padding: '10px 24px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: isCompiling ? 'not-allowed' : 'pointer', opacity: isCompiling ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isCompiling ? 'Compilando...' : 'Exportar Manuscrito'}
            {!isCompiling && <FileDown size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
