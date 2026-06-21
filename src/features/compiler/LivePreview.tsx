import React from 'react';

interface LivePreviewProps {
  fontFamily: string;
  fontSize: number;
  lineSpacing: number;
  firstLineIndent: number;
  paragraphSpacing: number;
  alignment: 'left' | 'center' | 'right' | 'justify';
  sectionLevel1: string;
}

export const LivePreview: React.FC<LivePreviewProps> = ({
  fontFamily,
  fontSize,
  lineSpacing,
  firstLineIndent,
  paragraphSpacing,
  alignment,
  sectionLevel1
}) => {
  // Convert twips/points to a sensible CSS value for screen
  const getLineHeight = () => {
    if (lineSpacing === 240) return 1.2;
    if (lineSpacing === 276) return 1.5;
    if (lineSpacing === 360) return 1.8;
    if (lineSpacing === 480) return 2.0;
    return 1.5;
  };

  const getIndent = () => {
    if (firstLineIndent === 360) return '20px';
    if (firstLineIndent === 720) return '40px';
    return '0px';
  };

  const getSpacingAfter = () => {
    if (paragraphSpacing === 100) return '10px';
    if (paragraphSpacing === 200) return '20px';
    return '0px';
  };

  return (
    <div style={{ 
      background: '#fff', 
      color: '#000', 
      padding: '40px', 
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)', 
      borderRadius: '4px',
      fontFamily: fontFamily,
      fontSize: `${Math.max(12, fontSize - 6)}px`, // scale down a bit for screen preview
      lineHeight: getLineHeight(),
      textAlign: alignment,
      overflowY: 'auto',
      maxHeight: '300px',
      margin: '0 auto',
      width: '80%',
      border: '1px solid #ccc'
    }}>
      {sectionLevel1 === 'chapter_title' && (
        <h1 style={{ textAlign: 'center', fontSize: '1.8em', marginBottom: '1em', marginTop: '1em', fontWeight: 'bold' }}>Capítulo 1<br/>O Início</h1>
      )}
      {sectionLevel1 === 'title_only' && (
        <h1 style={{ textAlign: 'center', fontSize: '1.8em', marginBottom: '1em', marginTop: '1em', fontWeight: 'bold' }}>O Início</h1>
      )}

      <p style={{ textIndent: getIndent(), marginBottom: getSpacingAfter() }}>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
      </p>
      <p style={{ textIndent: getIndent(), marginBottom: getSpacingAfter() }}>
        Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.
      </p>
    </div>
  );
};
