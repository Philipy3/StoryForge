import { BinderNode } from '../types';

export const exportProjectJSON = (project: BinderNode) => {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(project, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `${project.name.toLowerCase().replace(/\s+/g, '_')}_project.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
};

export const parseProjectJSON = (file: File): Promise<BinderNode> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.id && parsed.name && parsed.children) {
          resolve(parsed);
        } else {
          reject(new Error('Arquivo de projeto inválido!'));
        }
      } catch (err) {
        reject(new Error('Erro ao ler o arquivo JSON!'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
};
