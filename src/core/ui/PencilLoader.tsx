import React from 'react';
import { Pencil } from 'lucide-react';

export function PencilLoader({ message = "Carregando..." }: { message?: string }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      width: '100%',
      color: 'var(--text-muted)'
    }}>
      <style>
        {`
          @keyframes draw {
            0% { transform: translate(0, 0) rotate(0deg); }
            25% { transform: translate(10px, -10px) rotate(15deg); }
            50% { transform: translate(20px, 0) rotate(0deg); }
            75% { transform: translate(10px, 10px) rotate(-15deg); }
            100% { transform: translate(0, 0) rotate(0deg); }
          }
          .pencil-animate {
            animation: draw 1.5s infinite ease-in-out;
            color: var(--accent);
          }
        `}
      </style>
      <div className="pencil-animate" style={{ marginBottom: '16px' }}>
        <Pencil size={48} />
      </div>
      <div style={{ fontSize: '14px', fontWeight: 500 }}>
        {message}
      </div>
    </div>
  );
}
