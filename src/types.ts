export interface Snapshot {
  id: string;
  timestamp: string;
  name: string;
  content: string;
}

export interface BinderNode {
  id: string;
  name: string;
  type: 
    | 'root'
    | 'manuscript'
    | 'part'
    | 'chapter'
    | 'scene'
    | 'character'
    | 'location'
    | 'research'
    | 'note'
    | 'folder'
    | 'characters_root'
    | 'locations_root'
    | 'research_root'
    | 'notes_root'
    | 'templates_root'
    | 'trash';
  status: 'Sem Status' | 'Esboço' | 'Primeira Versão' | 'Revisado' | 'Concluído';
  pov: string;
  characters: string;
  location: string;
  date: string;
  summary: string;
  content: string;
  wordCount?: number;
  targetWordCount?: number;
  snapshots: Snapshot[];
  children: BinderNode[];
}

export interface ProjectIndexEntry {
  id: string;
  name: string;
  lastModified: number;
}

export const generateId = () => Math.random().toString(36).substr(2, 9);

export function generateDefaultProject(): BinderNode {
  return {
    id: 'root',
    name: 'StoryForge Project',
    type: 'root',
    status: 'Sem Status',
    pov: '',
    characters: '',
    location: '',
    date: '',
    summary: 'Projeto principal do StoryForge',
    content: '',
    wordCount: 0,
    targetWordCount: 0,
    snapshots: [],
    children: [
      {
        id: 'manuscript_root',
        name: 'Manuscrito',
        type: 'manuscript',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Pasta contendo o manuscrito principal do livro',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: []
      },
      {
        id: 'characters_root',
        name: 'Personagens',
        type: 'characters_root',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Fichas de personagens da história',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: []
      },
      {
        id: 'locations_root',
        name: 'Lugares',
        type: 'locations_root',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Descrição dos lugares e cenários',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: []
      },
      {
        id: 'research_root',
        name: 'Pesquisa',
        type: 'research_root',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Material de referência e pesquisa',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: []
      },
      {
        id: 'notes_root',
        name: 'Notas',
        type: 'notes_root',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Notas rápidas e ideias soltas',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: []
      },
      {
        id: 'templates_root',
        name: 'Modelos de Ficha',
        type: 'templates_root',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Modelos padrão para novas fichas',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: [
          {
            id: 'template_character',
            name: 'Esboço de Personagem',
            type: 'note',
            status: 'Sem Status',
            pov: '',
            characters: '',
            location: '',
            date: '',
            summary: 'Modelo de ficha para novos personagens',
            content: '<h3>Esboço de Personagem</h3><p><b>Aparência Física:</b> </p><p><b>Personalidade & Traços:</b> </p><p><b>Principais Motivações & Desejos:</b> </p><p><b>Histórico de Vida:</b> </p>',
            wordCount: 0,
            targetWordCount: 0,
            snapshots: [],
            children: []
          },
          {
            id: 'template_location',
            name: 'Esboço de Lugar',
            type: 'note',
            status: 'Sem Status',
            pov: '',
            characters: '',
            location: '',
            date: '',
            summary: 'Modelo de ficha para novos cenários',
            content: '<h3>Esboço de Lugar</h3><p><b>Descrição Visual:</b> </p><p><b>História & Origens:</b> </p><p><b>Relevância na Trama:</b> </p>',
            wordCount: 0,
            targetWordCount: 0,
            snapshots: [],
            children: []
          }
        ]
      },
      {
        id: 'trash',
        name: 'Lixeira',
        type: 'trash',
        status: 'Sem Status',
        pov: '',
        characters: '',
        location: '',
        date: '',
        summary: 'Itens excluídos',
        content: '',
        wordCount: 0,
        targetWordCount: 0,
        snapshots: [],
        children: []
      }
    ]
  };
}
