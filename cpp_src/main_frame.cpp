#include "main_frame.h"
#include "compile_dialog.h"
#include <wx/dir.h>
#include <wx/dirdlg.h>
#include <wx/textdlg.h>
#include <wx/msgdlg.h>
#include <wx/sizer.h>
#include <wx/stattext.h>
#include <wx/artprov.h>
#include <wx/filename.h>
#include <wx/fontdlg.h>
#include <wx/richtext/richtextbuffer.h>

enum {
    ID_NEW_PROJECT = wxID_NEW,
    ID_OPEN_PROJECT = wxID_OPEN,
    ID_SAVE_PROJECT = wxID_SAVE,
    ID_CLOSE_PROJECT = wxID_CLOSE,
    ID_COMPILE = 3001,
    ID_TOGGLE_FOCUS = 3002,
    ID_TOGGLE_SPLIT = 3003,
    ID_START_SESSION = 3004,
    ID_SESSION_TIMER = 3005,
    ID_TAKE_SNAPSHOT = 3006,
    ID_RESTORE_SNAPSHOT = 3007,
    ID_DIFF_SNAPSHOT = 3008,
    ID_TOGGLE_INSPECTOR = 3009,
    
    ID_VIEW_TEXT = 3101,
    ID_VIEW_CORKBOARD = 3102,
    ID_VIEW_OUTLINER = 3103,
    
    // Novos IDs de menu
    ID_EDIT_DESELECT = 3200,
    ID_INSERT_DATE = 3201,
    ID_TOGGLE_BINDER = 3202,
    ID_PROJECT_STATS = 3203,
    ID_FORMAT_FONT = 3204,
    ID_FORMAT_BOLD = 3205,
    ID_FORMAT_ITALIC = 3206,
    ID_FORMAT_UNDERLINE = 3207,
    ID_FORMAT_ALIGN_LEFT = 3208,
    ID_FORMAT_ALIGN_CENTER = 3209,
    ID_FORMAT_ALIGN_RIGHT = 3210,
    ID_FORMAT_ALIGN_JUSTIFY = 3211,
    ID_DOC_ADD_CHAPTER = 3212,
    ID_DOC_ADD_SCENE = 3213,
    ID_DOC_ADD_CHAR = 3214,
    ID_DOC_ADD_LOC = 3215,
    ID_DOC_DELETE = 3216,

    // IDs dos campos do inspetor
    ID_INSP_SUMMARY = 4001,
    ID_INSP_STATUS = 4002,
    ID_INSP_POV = 4003,
    ID_INSP_CHARS = 4004,
    ID_INSP_LOC = 4005,
    ID_INSP_DATE = 4006
};

MainFrame::MainFrame(const wxString& title)
    : wxFrame(nullptr, wxID_ANY, title, wxDefaultPosition, wxSize(1200, 800)),
      m_focusMode(false), m_isSplitActive(false), m_splitEditor(nullptr),
      m_sessionWordsCount(0), m_sessionLastEditorWordCount(0), m_sessionTimeSeconds(0), m_sessionTimer(this, ID_SESSION_TIMER) {
      
    InitMenuBar();
    InitToolBar();
    InitLayout();
    
    // Status Bar
    CreateStatusBar(3);
    SetStatusText("Pronto", 0);
    SetStatusText("Nenhum projeto aberto", 1);
    SetStatusText("Palavras: 0", 2);
    
    Bind(wxEVT_TIMER, &MainFrame::OnSessionTimer, this, ID_SESSION_TIMER);
}

MainFrame::~MainFrame() {
    m_sessionTimer.Stop();
    if (m_snapshotsList) {
        for (unsigned int i = 0; i < m_snapshotsList->GetCount(); ++i) {
            wxString* filePtr = (wxString*)m_snapshotsList->GetClientData(i);
            delete filePtr;
        }
    }
}

void MainFrame::InitMenuBar() {
    wxMenuBar* menuBar = new wxMenuBar;
    
    // 1. Menu Arquivo
    wxMenu* fileMenu = new wxMenu;
    fileMenu->Append(ID_NEW_PROJECT, "&Novo Projeto...\tCtrl+N");
    fileMenu->Append(ID_OPEN_PROJECT, "&Abrir Projeto...\tCtrl+O");
    fileMenu->Append(ID_SAVE_PROJECT, "&Salvar Projeto\tCtrl+S");
    fileMenu->Append(ID_CLOSE_PROJECT, "&Fechar Projeto");
    fileMenu->AppendSeparator();
    fileMenu->Append(ID_COMPILE, "&Compilar Manuscrito...\tCtrl+E");
    fileMenu->AppendSeparator();
    fileMenu->Append(wxID_EXIT, "Sai&r\tAlt+F4");
    menuBar->Append(fileMenu, "&Arquivo");
    
    // 2. Menu Editar
    wxMenu* editMenu = new wxMenu;
    editMenu->Append(wxID_UNDO, "&Desfazer\tCtrl+Z");
    editMenu->Append(wxID_REDO, "&Refazer\tCtrl+Y");
    editMenu->AppendSeparator();
    editMenu->Append(wxID_CUT, "Recor&tar\tCtrl+X");
    editMenu->Append(wxID_COPY, "&Copiar\tCtrl+C");
    editMenu->Append(wxID_PASTE, "Co&lar\tCtrl+V");
    editMenu->AppendSeparator();
    
    wxMenu* selectionSubMenu = new wxMenu;
    selectionSubMenu->Append(wxID_SELECTALL, "Selecionar &Tudo\tCtrl+A");
    selectionSubMenu->Append(ID_EDIT_DESELECT, "&Desmarcar Seleção");
    editMenu->AppendSubMenu(selectionSubMenu, "Se&leção");
    menuBar->Append(editMenu, "&Editar");
    
    // 3. Menu Inserir
    wxMenu* insertMenu = new wxMenu;
    insertMenu->Append(ID_INSERT_DATE, "Data e &Hora Atual");
    menuBar->Append(insertMenu, "&Inserir");
    
    // 4. Menu Exibir
    wxMenu* viewMenu = new wxMenu;
    viewMenu->Append(ID_TOGGLE_BINDER, "Mostrar/Ocultar &Binder\tF9");
    viewMenu->Append(ID_TOGGLE_INSPECTOR, "Mostrar/Ocultar &Inspetor\tCtrl+Shift+I");
    viewMenu->AppendSeparator();
    viewMenu->Append(ID_TOGGLE_FOCUS, "Modo &Foco (Sem Distrações)\tF11");
    viewMenu->Append(ID_TOGGLE_SPLIT, "&Dividir Tela (Split View)\tCtrl+D");
    viewMenu->AppendSeparator();
    
    wxMenu* viewModeSubMenu = new wxMenu;
    viewModeSubMenu->Append(ID_VIEW_TEXT, "&Texto\tCtrl+1");
    viewModeSubMenu->Append(ID_VIEW_CORKBOARD, "&Corkboard\tCtrl+2");
    viewModeSubMenu->Append(ID_VIEW_OUTLINER, "&Outliner\tCtrl+3");
    viewMenu->AppendSubMenu(viewModeSubMenu, "&Modos de Visualização");
    menuBar->Append(viewMenu, "&Exibir");
    
    // 5. Menu Projeto
    wxMenu* projectMenu = new wxMenu;
    projectMenu->Append(ID_PROJECT_STATS, "&Estatísticas do Projeto...");
    projectMenu->Append(ID_START_SESSION, "Definir Meta de &Sessão...");
    menuBar->Append(projectMenu, "&Projeto");
    
    // 6. Menu Documentos
    wxMenu* docMenu = new wxMenu;
    docMenu->Append(ID_DOC_ADD_CHAPTER, "Adicionar &Capítulo\tCtrl+Shift+N");
    docMenu->Append(ID_DOC_ADD_SCENE, "Adicionar &Cena\tCtrl+Shift+S");
    docMenu->Append(ID_DOC_ADD_CHAR, "Adicionar &Personagem");
    docMenu->Append(ID_DOC_ADD_LOC, "Adicionar &Local");
    docMenu->AppendSeparator();
    docMenu->Append(ID_DOC_DELETE, "&Excluir Item Selecionado\tDelete");
    menuBar->Append(docMenu, "&Documentos");
    
    // 7. Menu Formatar
    wxMenu* formatMenu = new wxMenu;
    formatMenu->Append(ID_FORMAT_BOLD, "&Negrito\tCtrl+B");
    formatMenu->Append(ID_FORMAT_ITALIC, "&Itálico\tCtrl+I");
    formatMenu->Append(ID_FORMAT_UNDERLINE, "&Sublinhado\tCtrl+U");
    formatMenu->Append(ID_FORMAT_FONT, "Escolher &Fonte...");
    formatMenu->AppendSeparator();
    
    wxMenu* alignSubMenu = new wxMenu;
    alignSubMenu->Append(ID_FORMAT_ALIGN_LEFT, "Alinhar à &Esquerda\tCtrl+L");
    alignSubMenu->Append(ID_FORMAT_ALIGN_CENTER, "&Centralizado");
    alignSubMenu->Append(ID_FORMAT_ALIGN_RIGHT, "Alinhar à &Direita\tCtrl+R");
    alignSubMenu->Append(ID_FORMAT_ALIGN_JUSTIFY, "&Justificar\tCtrl+J");
    formatMenu->AppendSubMenu(alignSubMenu, "Alin&hamento");
    menuBar->Append(formatMenu, "F&ormatar");
    
    // 8. Menu Ajuda
    wxMenu* helpMenu = new wxMenu;
    helpMenu->Append(wxID_ABOUT, "S&obre o StoryForge...");
    menuBar->Append(helpMenu, "A&juda");
    
    SetMenuBar(menuBar);
    
    // Binds de Arquivo
    Bind(wxEVT_MENU, &MainFrame::OnNewProject, this, ID_NEW_PROJECT);
    Bind(wxEVT_MENU, &MainFrame::OnOpenProject, this, ID_OPEN_PROJECT);
    Bind(wxEVT_MENU, &MainFrame::OnSaveProject, this, ID_SAVE_PROJECT);
    Bind(wxEVT_MENU, &MainFrame::OnCloseProject, this, ID_CLOSE_PROJECT);
    Bind(wxEVT_MENU, &MainFrame::OnCompileProject, this, ID_COMPILE);
    Bind(wxEVT_MENU, &MainFrame::OnExit, this, wxID_EXIT);
    
    // Binds de Edição
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, wxID_UNDO);
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, wxID_REDO);
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, wxID_CUT);
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, wxID_COPY);
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, wxID_PASTE);
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, wxID_SELECTALL);
    Bind(wxEVT_MENU, &MainFrame::OnEditOperation, this, ID_EDIT_DESELECT);
    
    // Binds de Inserção
    Bind(wxEVT_MENU, &MainFrame::OnInsertDate, this, ID_INSERT_DATE);
    
    // Binds de Exibição
    Bind(wxEVT_MENU, &MainFrame::OnToggleBinder, this, ID_TOGGLE_BINDER);
    Bind(wxEVT_MENU, &MainFrame::OnToggleInspector, this, ID_TOGGLE_INSPECTOR);
    Bind(wxEVT_MENU, &MainFrame::OnToggleFocusMode, this, ID_TOGGLE_FOCUS);
    Bind(wxEVT_MENU, &MainFrame::OnToggleSplitView, this, ID_TOGGLE_SPLIT);
    Bind(wxEVT_MENU, &MainFrame::OnViewModeChanged, this, ID_VIEW_TEXT);
    Bind(wxEVT_MENU, &MainFrame::OnViewModeChanged, this, ID_VIEW_CORKBOARD);
    Bind(wxEVT_MENU, &MainFrame::OnViewModeChanged, this, ID_VIEW_OUTLINER);
    
    // Binds de Projeto
    Bind(wxEVT_MENU, &MainFrame::OnProjectStats, this, ID_PROJECT_STATS);
    Bind(wxEVT_MENU, &MainFrame::OnStartWritingSession, this, ID_START_SESSION);
    
    // Binds de Documentos
    Bind(wxEVT_MENU, &MainFrame::OnDocumentOperation, this, ID_DOC_ADD_CHAPTER);
    Bind(wxEVT_MENU, &MainFrame::OnDocumentOperation, this, ID_DOC_ADD_SCENE);
    Bind(wxEVT_MENU, &MainFrame::OnDocumentOperation, this, ID_DOC_ADD_CHAR);
    Bind(wxEVT_MENU, &MainFrame::OnDocumentOperation, this, ID_DOC_ADD_LOC);
    Bind(wxEVT_MENU, &MainFrame::OnDocumentOperation, this, ID_DOC_DELETE);
    
    // Binds de Formatação
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_BOLD);
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_ITALIC);
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_UNDERLINE);
    Bind(wxEVT_MENU, &MainFrame::OnChooseFont, this, ID_FORMAT_FONT);
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_ALIGN_LEFT);
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_ALIGN_CENTER);
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_ALIGN_RIGHT);
    Bind(wxEVT_MENU, &MainFrame::OnFormatOperation, this, ID_FORMAT_ALIGN_JUSTIFY);
    
    // UpdateUI Binds para Formatação (ativar apenas quando houver documento aberto)
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_BOLD);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_ITALIC);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_UNDERLINE);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_FONT);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_ALIGN_LEFT);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_ALIGN_CENTER);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_ALIGN_RIGHT);
    Bind(wxEVT_UPDATE_UI, &MainFrame::OnUpdateFormatMenu, this, ID_FORMAT_ALIGN_JUSTIFY);
    
    // Binds de Ajuda
    Bind(wxEVT_MENU, &MainFrame::OnAbout, this, wxID_ABOUT);
}

void MainFrame::InitToolBar() {
    m_toolBar = CreateToolBar(wxTB_HORIZONTAL | wxTB_FLAT);
    
    m_toolBar->AddTool(ID_NEW_PROJECT, "Novo", wxArtProvider::GetBitmap(wxART_NEW, wxART_TOOLBAR), "Novo Projeto");
    m_toolBar->AddTool(ID_OPEN_PROJECT, "Abrir", wxArtProvider::GetBitmap(wxART_FILE_OPEN, wxART_TOOLBAR), "Abrir Projeto");
    m_toolBar->AddTool(ID_SAVE_PROJECT, "Salvar", wxArtProvider::GetBitmap(wxART_FILE_SAVE, wxART_TOOLBAR), "Salvar Projeto");
    m_toolBar->AddSeparator();
    m_toolBar->AddTool(ID_COMPILE, "Compilar", wxArtProvider::GetBitmap(wxART_GO_HOME, wxART_TOOLBAR), "Compilar Rascunho");
    m_toolBar->AddSeparator();
    m_toolBar->AddTool(ID_TOGGLE_FOCUS, "Modo Foco", wxArtProvider::GetBitmap(wxART_HELP_SIDE_PANEL, wxART_TOOLBAR), "Ativar Modo Sem Distrações");
    m_toolBar->AddTool(ID_TOGGLE_SPLIT, "Split View", wxArtProvider::GetBitmap(wxART_LIST_VIEW, wxART_TOOLBAR), "Dividir Tela");
    
    m_toolBar->AddSeparator();
    m_toolBar->AddTool(ID_VIEW_TEXT, "Texto", wxArtProvider::GetBitmap(wxART_NORMAL_FILE, wxART_TOOLBAR), "Visualizar como Texto", wxITEM_RADIO);
    m_toolBar->AddTool(ID_VIEW_CORKBOARD, "Corkboard", wxArtProvider::GetBitmap(wxART_REPORT_VIEW, wxART_TOOLBAR), "Visualizar como Corkboard", wxITEM_RADIO);
    m_toolBar->AddTool(ID_VIEW_OUTLINER, "Outliner", wxArtProvider::GetBitmap(wxART_LIST_VIEW, wxART_TOOLBAR), "Visualizar como Planilha", wxITEM_RADIO);
    m_toolBar->AddStretchableSpace();
    m_toolBar->AddTool(ID_TOGGLE_INSPECTOR, "Inspetor", wxArtProvider::GetBitmap(wxART_INFORMATION, wxART_TOOLBAR), "Mostrar/Ocultar Inspetor");
    
    m_toolBar->Realize();
    
    Bind(wxEVT_TOOL, &MainFrame::OnViewModeChanged, this, ID_VIEW_TEXT);
    Bind(wxEVT_TOOL, &MainFrame::OnViewModeChanged, this, ID_VIEW_CORKBOARD);
    Bind(wxEVT_TOOL, &MainFrame::OnViewModeChanged, this, ID_VIEW_OUTLINER);
    Bind(wxEVT_TOOL, &MainFrame::OnToggleInspector, this, ID_TOGGLE_INSPECTOR);
}

void MainFrame::InitLayout() {
    // Splitter Principal: divide Binder (esquerda) de todo o resto
    m_mainSplitter = new wxSplitterWindow(this, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxSP_LIVE_UPDATE | wxSP_3D);
    
    // Painel do Binder (Esquerda)
    m_binderTree = new BinderTree(m_mainSplitter, &m_projectManager, this);
    
    // Splitter de Conteúdo: divide o Notebook Central do Inspetor (direita)
    m_contentSplitter = new wxSplitterWindow(m_mainSplitter, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxSP_LIVE_UPDATE | wxSP_3D);
    
    // Notebook Central (Área de Trabalho sem abas usando wxSimplebook)
    m_workspaceNotebook = new wxSimplebook(m_contentSplitter, wxID_ANY);
    
    // 1. Aba Editor de Manuscrito (com Split View interno opcional)
    wxPanel* editorPanel = new wxPanel(m_workspaceNotebook, wxID_ANY);
    wxBoxSizer* edSizer = new wxBoxSizer(wxVERTICAL);
    
    m_editorSplitter = new wxSplitterWindow(editorPanel, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxSP_LIVE_UPDATE);
    m_editor = new ManuscriptEditor(m_editorSplitter, this);
    m_editorSplitter->Initialize(m_editor);
    
    edSizer->Add(m_editorSplitter, 1, wxEXPAND);
    editorPanel->SetSizer(edSizer);
    m_workspaceNotebook->AddPage(editorPanel, "Editor");
    
    // 2. Aba Corkboard (Quadro de Fichas)
    m_corkboard = new Corkboard(m_workspaceNotebook, &m_projectManager, this);
    m_workspaceNotebook->AddPage(m_corkboard, "Corkboard");
    
    // 3. Aba Outliner (Tabela de Planejamento)
    m_outliner = new Outliner(m_workspaceNotebook, &m_projectManager, this);
    m_workspaceNotebook->AddPage(m_outliner, "Outliner");
    
    // 4. Aba Ficha de Personagem (Complexa)
    m_charSheet = new CharacterSheet(m_workspaceNotebook, &m_projectManager, this);
    m_workspaceNotebook->AddPage(m_charSheet, "Personagens");
    
    // Painel do Inspetor (Direita)
    m_inspectorPanel = new wxPanel(m_contentSplitter, wxID_ANY);
    m_inspectorPanel->SetBackgroundColour(wxColour(245, 246, 248));
    InitInspector(m_inspectorPanel);
    
    // Configura os splitters principais
    m_mainSplitter->SetSashGravity(0.0);
    m_contentSplitter->SetSashGravity(1.0);
    
    m_contentSplitter->SplitVertically(m_workspaceNotebook, m_inspectorPanel, -260);
    m_contentSplitter->SetMinimumPaneSize(150);
    
    m_mainSplitter->SplitVertically(m_binderTree, m_contentSplitter, 220);
    m_mainSplitter->SetMinimumPaneSize(100);
}

void MainFrame::InitInspector(wxWindow* parent) {
    wxBoxSizer* sizer = new wxBoxSizer(wxVERTICAL);
    
    // Seção Ficha de Sinopse (Ficha Amarela no topo)
    sizer->Add(new wxStaticText(parent, wxID_ANY, "Ficha de Sinopse (Corkboard):"), 0, wxALL, 5);
    m_summaryCtrl = new wxTextCtrl(parent, ID_INSP_SUMMARY, "", wxDefaultPosition, wxSize(-1, 120), wxTE_MULTILINE);
    m_summaryCtrl->SetBackgroundColour(wxColour(255, 252, 235)); // Amarelo clássico
    sizer->Add(m_summaryCtrl, 0, wxEXPAND | wxLEFT | wxRIGHT | wxBOTTOM, 5);
    
    // Seção Metadados
    sizer->Add(new wxStaticText(parent, wxID_ANY, "Metadados da Cena:"), 0, wxALL, 5);
    wxFlexGridSizer* fSizer = new wxFlexGridSizer(5, 2, 5, 5);
    fSizer->AddGrowableCol(1, 1);
    
    fSizer->Add(new wxStaticText(parent, wxID_ANY, "Status:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_statusChoice = new wxChoice(parent, ID_INSP_STATUS);
    m_statusChoice->Append("Sem Status");
    m_statusChoice->Append("Esboço");
    m_statusChoice->Append("Primeira Versão");
    m_statusChoice->Append("Revisado");
    m_statusChoice->Append("Concluído");
    m_statusChoice->SetSelection(0);
    fSizer->Add(m_statusChoice, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(parent, wxID_ANY, "POV:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_povCtrl = new wxTextCtrl(parent, ID_INSP_POV);
    fSizer->Add(m_povCtrl, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(parent, wxID_ANY, "Personagens:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_charactersCtrl = new wxTextCtrl(parent, ID_INSP_CHARS);
    fSizer->Add(m_charactersCtrl, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(parent, wxID_ANY, "Local:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_locationCtrl = new wxTextCtrl(parent, ID_INSP_LOC);
    fSizer->Add(m_locationCtrl, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(parent, wxID_ANY, "Data Crono:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_dateCtrl = new wxTextCtrl(parent, ID_INSP_DATE);
    fSizer->Add(m_dateCtrl, 1, wxEXPAND);
    
    sizer->Add(fSizer, 0, wxEXPAND | wxALL, 5);
    
    // Seção Snapshots
    sizer->Add(new wxStaticText(parent, wxID_ANY, "Snapshots (Cópias de Segurança):"), 0, wxALL, 5);
    m_snapshotsList = new wxListBox(parent, wxID_ANY, wxDefaultPosition, wxSize(-1, 100));
    sizer->Add(m_snapshotsList, 0, wxEXPAND | wxLEFT | wxRIGHT | wxBOTTOM, 5);
    
    wxBoxSizer* snapBtnSizer = new wxBoxSizer(wxHORIZONTAL);
    m_takeSnapshotBtn = new wxButton(parent, ID_TAKE_SNAPSHOT, "Tirar", wxDefaultPosition, wxDefaultSize, wxBU_EXACTFIT);
    m_restoreSnapshotBtn = new wxButton(parent, ID_RESTORE_SNAPSHOT, "Restaurar", wxDefaultPosition, wxDefaultSize, wxBU_EXACTFIT);
    m_diffSnapshotBtn = new wxButton(parent, ID_DIFF_SNAPSHOT, "Comparar", wxDefaultPosition, wxDefaultSize, wxBU_EXACTFIT);
    
    snapBtnSizer->Add(m_takeSnapshotBtn, 1, wxRIGHT, 2);
    snapBtnSizer->Add(m_restoreSnapshotBtn, 1, wxRIGHT, 2);
    snapBtnSizer->Add(m_diffSnapshotBtn, 1);
    sizer->Add(snapBtnSizer, 0, wxEXPAND | wxLEFT | wxRIGHT | wxBOTTOM, 5);
    
    // Estatísticas da Sessão de Escrita no final
    sizer->AddSpacer(15);
    m_sessionStatsLabel = new wxStaticText(parent, wxID_ANY, "Sessão: Sem Meta Ativa");
    m_sessionStatsLabel->SetForegroundColour(wxColour(100, 100, 100));
    sizer->Add(m_sessionStatsLabel, 0, wxALL | wxALIGN_CENTER_HORIZONTAL, 10);
    
    parent->SetSizer(sizer);
    
    // Binds de Metadados
    m_summaryCtrl->Bind(wxEVT_TEXT, &MainFrame::OnInspectorFieldChanged, this, ID_INSP_SUMMARY);
    m_statusChoice->Bind(wxEVT_CHOICE, &MainFrame::OnInspectorFieldChanged, this, ID_INSP_STATUS);
    m_povCtrl->Bind(wxEVT_TEXT, &MainFrame::OnInspectorFieldChanged, this, ID_INSP_POV);
    m_charactersCtrl->Bind(wxEVT_TEXT, &MainFrame::OnInspectorFieldChanged, this, ID_INSP_CHARS);
    m_locationCtrl->Bind(wxEVT_TEXT, &MainFrame::OnInspectorFieldChanged, this, ID_INSP_LOC);
    m_dateCtrl->Bind(wxEVT_TEXT, &MainFrame::OnInspectorFieldChanged, this, ID_INSP_DATE);
    
    // Binds de Snapshots
    m_takeSnapshotBtn->Bind(wxEVT_BUTTON, &MainFrame::OnTakeSnapshot, this, ID_TAKE_SNAPSHOT);
    m_restoreSnapshotBtn->Bind(wxEVT_BUTTON, &MainFrame::OnRestoreSnapshot, this, ID_RESTORE_SNAPSHOT);
    m_diffSnapshotBtn->Bind(wxEVT_BUTTON, &MainFrame::OnDiffSnapshot, this, ID_DIFF_SNAPSHOT);
}

void MainFrame::OnNewProject(wxCommandEvent& WXUNUSED(event)) {
    wxDirDialog dialog(this, "Escolha um diretório vazio para o novo projeto:", "", wxDD_DEFAULT_STYLE);
    if (dialog.ShowModal() == wxID_OK) {
        wxTextEntryDialog nameDlg(this, "Nome da História / Projeto:", "Novo Projeto");
        if (nameDlg.ShowModal() == wxID_OK) {
            wxString path = dialog.GetPath();
            wxString name = nameDlg.GetValue();
            
            if (m_projectManager.NewProject(path, name)) {
                SetStatusText("Projeto criado com sucesso", 0);
                SetStatusText(m_projectManager.GetProjectPath(), 1);
                m_binderTree->RefreshTree();
            } else {
                wxMessageBox("Falha ao criar a pasta do projeto.", "Erro", wxOK | wxICON_ERROR);
            }
        }
    }
}

void MainFrame::OnOpenProject(wxCommandEvent& WXUNUSED(event)) {
    wxDirDialog dialog(this, "Escolha a pasta do projeto StoryForge (.forge):", "", wxDD_DEFAULT_STYLE);
    if (dialog.ShowModal() == wxID_OK) {
        wxString path = dialog.GetPath();
        if (m_projectManager.LoadProject(path)) {
            SetStatusText("Projeto aberto: " + m_projectManager.GetProjectName(), 0);
            SetStatusText(path, 1);
            m_binderTree->RefreshTree();
        } else {
            wxMessageBox("Esta pasta não contém um projeto válido do StoryForge.", "Erro", wxOK | wxICON_ERROR);
        }
    }
}

void MainFrame::OnSaveProject(wxCommandEvent& WXUNUSED(event)) {
    if (m_editor->IsDirty()) {
        m_editor->SaveActiveDocument();
    }
    if (m_splitEditor && m_splitEditor->IsDirty()) {
        m_splitEditor->SaveActiveDocument();
    }
    if (m_projectManager.SaveProject()) {
        SetStatusText("Projeto salvo com sucesso no disco.", 0);
    }
}

void MainFrame::OnCloseProject(wxCommandEvent& WXUNUSED(event)) {
    OnBinderItemActivated("");
    m_editor->ClearEditor();
    if (m_splitEditor) {
        m_splitEditor->ClearEditor();
    }
    m_projectManager.NewProject("", ""); // Reseta
    m_binderTree->RefreshTree();
    m_corkboard->RefreshBoard();
    m_outliner->RefreshOutliner();
    SetStatusText("Nenhum projeto aberto", 1);
}

void MainFrame::OnCompileProject(wxCommandEvent& WXUNUSED(event)) {
    if (!m_projectManager.IsProjectOpen()) return;
    CompileDialog dlg(this, &m_projectManager);
    dlg.ShowModal();
}

void MainFrame::OnExit(wxCommandEvent& WXUNUSED(event)) {
    Close(true);
}

void MainFrame::OnBinderItemActivated(const wxString& nodeId) {
    m_activeNodeId = nodeId;
    BinderNode* node = m_projectManager.FindNode(nodeId);
    if (!node) {
        m_editor->ClearEditor();
        m_summaryCtrl->ChangeValue("");
        m_statusChoice->SetSelection(0);
        m_povCtrl->ChangeValue("");
        m_charactersCtrl->ChangeValue("");
        m_locationCtrl->ChangeValue("");
        m_dateCtrl->ChangeValue("");
        RefreshSnapshotsList();
        
        m_takeSnapshotBtn->Enable(false);
        m_restoreSnapshotBtn->Enable(false);
        m_diffSnapshotBtn->Enable(false);
        return;
    }
    
    // Atualiza o inspetor de metadados bloqueando eventos
    m_summaryCtrl->ChangeValue(node->summary);
    m_statusChoice->SetStringSelection(node->status.IsEmpty() ? "Sem Status" : node->status);
    m_povCtrl->ChangeValue(node->pov);
    m_charactersCtrl->ChangeValue(node->characters);
    m_locationCtrl->ChangeValue(node->location);
    m_dateCtrl->ChangeValue(node->date);
    
    RefreshSnapshotsList();
    
    bool enableSnapshots = (node->type == "scene" || node->type == "note");
    m_takeSnapshotBtn->Enable(enableSnapshots);
    m_restoreSnapshotBtn->Enable(enableSnapshots);
    m_diffSnapshotBtn->Enable(enableSnapshots);
    
    // Lógica para abrir no painel correspondente ao tipo do nó
    if (node->type == "scene" || node->type == "note") {
        m_workspaceNotebook->SetSelection(0); // Seleciona aba do Editor
        m_editor->LoadDocument(nodeId, m_projectManager.GetNodeFilePath(nodeId));
        if (m_sessionTimer.IsRunning()) {
            m_sessionLastEditorWordCount = m_editor->CountWords();
        }
        if (m_toolBar) {
            m_toolBar->ToggleTool(ID_VIEW_TEXT, true);
        }
    }
    else if (node->type == "character") {
        m_workspaceNotebook->SetSelection(3); // Seleciona aba de Personagem
        m_charSheet->LoadCharacter(nodeId);
    }
    else if (node->type == "chapter" || node->type == "part" || node->type == "manuscript" || 
             node->type == "folder" || node->type == "characters" || node->type == "locations" || 
             node->type == "research" || node->type == "notes") {
        m_workspaceNotebook->SetSelection(1); // Seleciona Corkboard
        m_corkboard->LoadFolder(nodeId);
        m_outliner->LoadFolder(nodeId);
        if (m_toolBar) {
            m_toolBar->ToggleTool(ID_VIEW_CORKBOARD, true);
        }
    }
}

void MainFrame::OnInspectorFieldChanged(wxCommandEvent& event) {
    if (m_activeNodeId.IsEmpty()) return;
    BinderNode* node = m_projectManager.FindNode(m_activeNodeId);
    if (!node) return;
    
    int id = event.GetId();
    if (id == ID_INSP_SUMMARY) {
        node->summary = m_summaryCtrl->GetValue();
    }
    else if (id == ID_INSP_STATUS) {
        node->status = m_statusChoice->GetStringSelection();
        // Atualiza o BinderTree para refletir o status no nome exibido
        m_binderTree->RefreshTree();
    }
    else if (id == ID_INSP_POV) {
        node->pov = m_povCtrl->GetValue();
    }
    else if (id == ID_INSP_CHARS) {
        node->characters = m_charactersCtrl->GetValue();
    }
    else if (id == ID_INSP_LOC) {
        node->location = m_locationCtrl->GetValue();
    }
    else if (id == ID_INSP_DATE) {
        node->date = m_dateCtrl->GetValue();
    }
    
    m_projectManager.SaveProject();
}

void MainFrame::UpdateWordCount(int count) {
    SetStatusText(wxString::Format("Palavras: %d", count), 2);
    
    // Atualiza estatísticas da sessão se houver meta
    if (m_sessionTimer.IsRunning() && m_projectManager.GetSessionTargetWords() > 0) {
        int diff = count - m_sessionLastEditorWordCount;
        if (diff > 0) {
            m_sessionWordsCount += diff;
        }
        m_sessionLastEditorWordCount = count;
        
        m_sessionStatsLabel->SetLabel(wxString::Format("Sessão: %d / %d pal.\nTempo: %d s", 
                                      m_sessionWordsCount, m_projectManager.GetSessionTargetWords(), m_sessionTimeSeconds));
    }
}

void MainFrame::OnDocumentSaved(const wxString& WXUNUSED(nodeId)) {
    // Sincroniza o outliner quando salvamos um documento
    if (m_workspaceNotebook->GetSelection() == 2) {
        m_outliner->RefreshOutliner();
    }
}

void MainFrame::RefreshBinder() {
    m_binderTree->RefreshTree();
}

// --- Split View ---

void MainFrame::OnToggleSplitView(wxCommandEvent& WXUNUSED(event)) {
    if (!m_isSplitActive) {
        m_splitEditor = new ManuscriptEditor(m_editorSplitter, this);
        m_editorSplitter->SplitVertically(m_editor, m_splitEditor, 460);
        m_isSplitActive = true;
        
        // Carrega o mesmo documento ou mantém limpo
        if (!m_activeNodeId.IsEmpty()) {
            m_splitEditor->LoadDocument(m_activeNodeId, m_projectManager.GetNodeFilePath(m_activeNodeId));
        }
    } else {
        m_editorSplitter->Unsplit(m_splitEditor);
        delete m_splitEditor;
        m_splitEditor = nullptr;
        m_isSplitActive = false;
    }
}

// --- Modo Foco ---

void MainFrame::OnToggleFocusMode(wxCommandEvent& WXUNUSED(event)) {
    if (!m_focusMode) {
        // Oculta painéis laterais
        m_mainSplitter->Unsplit(m_binderTree);
        m_contentSplitter->Unsplit(m_inspectorPanel);
        // Oculta abas do notebook deixando só o editor
        m_workspaceNotebook->SetSelection(0);
        
        ShowFullScreen(true);
        m_focusMode = true;
        SetStatusText("Modo Foco Ativado (Pressione F11 para sair)", 0);
    } else {
        // Restaura painéis
        ShowFullScreen(false);
        m_mainSplitter->SplitVertically(m_binderTree, m_contentSplitter, 220);
        m_contentSplitter->SplitVertically(m_workspaceNotebook, m_inspectorPanel, -260);
        
        m_focusMode = false;
        SetStatusText("Modo Foco Desativado", 0);
    }
}

// --- Sessões de Escrita ---

void MainFrame::OnStartWritingSession(wxCommandEvent& WXUNUSED(event)) {
    if (m_sessionTimer.IsRunning()) {
        int msgBox = wxMessageBox("Deseja encerrar a sessão de escrita atual?", "Sessão Ativa", wxYES_NO | wxICON_QUESTION);
        if (msgBox == wxID_YES) {
            m_sessionTimer.Stop();
            m_sessionStatsLabel->SetLabel("Sessão: Encerrada");
            SetStatusText("Sessão de escrita finalizada.", 0);
        }
        return;
    }
    
    wxTextEntryDialog wordsDlg(this, "Meta de palavras da sessão:", "Meta de Sessão", "500");
    if (wordsDlg.ShowModal() == wxID_OK) {
        int words = wxAtoi(wordsDlg.GetValue());
        m_projectManager.SetSessionTargetWords(words);
        
        m_sessionWordsCount = 0;
        m_sessionLastEditorWordCount = m_editor->CountWords();
        m_sessionTimeSeconds = 0;
        
        m_sessionTimer.Start(1000); // 1 tick por segundo
        m_sessionStatsLabel->SetLabel(wxString::Format("Sessão: 0 / %d pal.\nTempo: 0 s", words));
        SetStatusText("Sessão de escrita iniciada.", 0);
    }
}

void MainFrame::OnSessionTimer(wxTimerEvent& WXUNUSED(event)) {
    m_sessionTimeSeconds++;
    int current = m_editor->CountWords();
    int target = m_projectManager.GetSessionTargetWords();
    
    int diff = current - m_sessionLastEditorWordCount;
    if (diff > 0) {
        m_sessionWordsCount += diff;
    }
    m_sessionLastEditorWordCount = current;
    
    m_sessionStatsLabel->SetLabel(wxString::Format("Sessão: %d / %d pal.\nTempo: %d s", 
                                  m_sessionWordsCount, target, m_sessionTimeSeconds));
}

// --- Snapshots ---

void MainFrame::OnTakeSnapshot(wxCommandEvent& WXUNUSED(event)) {
    if (m_activeNodeId.IsEmpty()) return;
    
    wxString snapshotsFolder = m_projectManager.GetProjectPath() + wxFileName::GetPathSeparator() + "snapshots";
    if (!wxDirExists(snapshotsFolder)) {
        wxFileName::Mkdir(snapshotsFolder);
    }
    
    wxLongLong ms = wxGetLocalTimeMillis();
    wxString snapPath = snapshotsFolder + wxFileName::GetPathSeparator() + m_activeNodeId + "_" + ms.ToString() + ".xml";
    
    // Salva o estado do editor atual diretamente como snapshot
    m_editor->SaveFile(snapPath, wxRICHTEXT_TYPE_XML);
    
    wxMessageBox("Snapshot tirado com sucesso!", "Snapshot", wxOK | wxICON_INFORMATION);
    RefreshSnapshotsList();
}

void MainFrame::RefreshSnapshotsList() {
    if (m_snapshotsList) {
        for (unsigned int i = 0; i < m_snapshotsList->GetCount(); ++i) {
            wxString* filePtr = (wxString*)m_snapshotsList->GetClientData(i);
            delete filePtr;
        }
    }
    m_snapshotsList->Clear();
    if (m_activeNodeId.IsEmpty() || !m_projectManager.IsProjectOpen()) return;
    
    wxString snapshotsFolder = m_projectManager.GetProjectPath() + wxFileName::GetPathSeparator() + "snapshots";
    if (!wxDirExists(snapshotsFolder)) return;
    
    wxArrayString files;
    wxDir::GetAllFiles(snapshotsFolder, &files, m_activeNodeId + "_*.xml");
    
    for (const auto& file : files) {
        wxFileName fn(file);
        wxString name = fn.GetName(); // ex: nodeId_1725626484392
        wxString tsStr = name.Mid(m_activeNodeId.Length() + 1);
        
        wxLongLong ms;
        ms.Assign(wxStrtoll(tsStr.c_str(), nullptr, 10));
        wxDateTime dt(ms);
        
        m_snapshotsList->Append(dt.Format("%d/%m/%Y %H:%M:%S"), new wxString(file));
    }
}

void MainFrame::OnRestoreSnapshot(wxCommandEvent& WXUNUSED(event)) {
    int sel = m_snapshotsList->GetSelection();
    if (sel == wxNOT_FOUND) {
        wxMessageBox("Selecione um snapshot da lista para restaurar.", "Restaurar", wxOK | wxICON_WARNING);
        return;
    }
    
    wxString* snapFilePtr = (wxString*)m_snapshotsList->GetClientData(sel);
    if (!snapFilePtr) return;
    
    wxMessageDialog confirm(this, "Tem certeza que deseja restaurar este snapshot? As alterações atuais da cena serão perdidas se não salvas.",
                            "Restaurar Snapshot", wxYES_NO | wxICON_EXCLAMATION);
                            
    if (confirm.ShowModal() == wxID_YES) {
        m_editor->LoadDocument(m_activeNodeId, *snapFilePtr);
        // Salva imediatamente na cena principal
        m_editor->SaveActiveDocument();
        m_projectManager.SaveProject();
        wxMessageBox("Cena restaurada para a versão selecionada.", "Sucesso", wxOK | wxICON_INFORMATION);
    }
}

void MainFrame::OnDiffSnapshot(wxCommandEvent& WXUNUSED(event)) {
    int sel = m_snapshotsList->GetSelection();
    if (sel == wxNOT_FOUND) return;
    
    wxString* snapFilePtr = (wxString*)m_snapshotsList->GetClientData(sel);
    if (!snapFilePtr) return;
    
    // Lê o snapshot em memória
    wxRichTextBuffer snapBuffer;
    snapBuffer.LoadFile(*snapFilePtr, wxRICHTEXT_TYPE_XML);
    wxString snapText = snapBuffer.GetTextForRange(snapBuffer.GetRange());
    
    // Lê o editor atual
    wxString currentText = m_editor->GetRange(0, m_editor->GetLastPosition());
    
    // Diálogo de comparação simples lado a lado
    wxDialog diffDlg(this, wxID_ANY, "Comparar Snapshot", wxDefaultPosition, wxSize(650, 400), wxDEFAULT_DIALOG_STYLE | wxRESIZE_BORDER);
    wxBoxSizer* sizer = new wxBoxSizer(wxVERTICAL);
    
    wxBoxSizer* textSizer = new wxBoxSizer(wxHORIZONTAL);
    
    // Coluna Snapshot
    wxBoxSizer* col1 = new wxBoxSizer(wxVERTICAL);
    col1->Add(new wxStaticText(&diffDlg, wxID_ANY, "Versão do Snapshot:"), 0, wxALL, 5);
    wxTextCtrl* snapCtrl = new wxTextCtrl(&diffDlg, wxID_ANY, snapText, wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE | wxTE_READONLY);
    col1->Add(snapCtrl, 1, wxEXPAND | wxALL, 5);
    
    // Coluna Atual
    wxBoxSizer* col2 = new wxBoxSizer(wxVERTICAL);
    col2->Add(new wxStaticText(&diffDlg, wxID_ANY, "Cena Atual:"), 0, wxALL, 5);
    wxTextCtrl* currCtrl = new wxTextCtrl(&diffDlg, wxID_ANY, currentText, wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE | wxTE_READONLY);
    col2->Add(currCtrl, 1, wxEXPAND | wxALL, 5);
    
    textSizer->Add(col1, 1, wxEXPAND);
    textSizer->Add(col2, 1, wxEXPAND);
    
    sizer->Add(textSizer, 1, wxEXPAND);
    
    wxButton* closeBtn = new wxButton(&diffDlg, wxID_OK, "Fechar");
    sizer->Add(closeBtn, 0, wxALIGN_CENTER | wxALL, 10);
    
    diffDlg.SetSizer(sizer);
    diffDlg.ShowModal();
}

void MainFrame::OnViewModeChanged(wxCommandEvent& event) {
    int id = event.GetId();
    if (id == ID_VIEW_TEXT) {
        m_workspaceNotebook->SetSelection(0);
    } else if (id == ID_VIEW_CORKBOARD) {
        m_workspaceNotebook->SetSelection(1);
        if (!m_activeNodeId.IsEmpty()) {
            m_corkboard->LoadFolder(m_activeNodeId);
        }
    } else if (id == ID_VIEW_OUTLINER) {
        m_workspaceNotebook->SetSelection(2);
        if (!m_activeNodeId.IsEmpty()) {
            m_outliner->LoadFolder(m_activeNodeId);
        }
    }
}

void MainFrame::OnToggleInspector(wxCommandEvent& WXUNUSED(event)) {
    if (m_contentSplitter->IsSplit()) {
        m_contentSplitter->Unsplit(m_inspectorPanel);
    } else {
        m_contentSplitter->SplitVertically(m_workspaceNotebook, m_inspectorPanel, -260);
    }
    Layout();
}

ManuscriptEditor* MainFrame::GetActiveEditor() {
    if (m_isSplitActive && m_splitEditor) {
        wxWindow* focus = wxWindow::FindFocus();
        if (focus) {
            wxWindow* p = focus;
            while (p) {
                if (p == m_splitEditor) return m_splitEditor;
                if (p == m_editor) return m_editor;
                p = p->GetParent();
            }
        }
    }
    return m_editor;
}

void MainFrame::OnToggleBinder(wxCommandEvent& WXUNUSED(event)) {
    if (m_mainSplitter->IsSplit()) {
        m_mainSplitter->Unsplit(m_binderTree);
    } else {
        m_mainSplitter->SplitVertically(m_binderTree, m_contentSplitter, 220);
    }
    Layout();
}

void MainFrame::OnEditOperation(wxCommandEvent& event) {
    ManuscriptEditor* editor = GetActiveEditor();
    if (!editor) return;
    
    int id = event.GetId();
    if (id == wxID_UNDO) editor->Undo();
    else if (id == wxID_REDO) editor->Redo();
    else if (id == wxID_CUT) editor->Cut();
    else if (id == wxID_COPY) editor->Copy();
    else if (id == wxID_PASTE) editor->Paste();
    else if (id == wxID_SELECTALL) editor->SelectAll();
    else if (id == ID_EDIT_DESELECT) editor->Deselect();
}

void MainFrame::OnInsertDate(wxCommandEvent& WXUNUSED(event)) {
    // Data e hora atual: Sem funcionalidade funcional associada por solicitação do usuário.
}

void MainFrame::OnChooseFont(wxCommandEvent& WXUNUSED(event)) {
    ManuscriptEditor* editor = GetActiveEditor();
    if (!editor) return;
    
    wxFontData data;
    wxFontDialog dialog(this, data);
    if (dialog.ShowModal() == wxID_OK) {
        wxFontData retData = dialog.GetFontData();
        wxFont font = retData.GetChosenFont();
        wxColour colour = retData.GetColour();
        editor->ApplyFont(font, colour);
    }
}

void MainFrame::OnFormatOperation(wxCommandEvent& event) {
    ManuscriptEditor* editor = GetActiveEditor();
    if (!editor) return;
    
    int id = event.GetId();
    if (id == ID_FORMAT_BOLD) editor->ApplyBold();
    else if (id == ID_FORMAT_ITALIC) editor->ApplyItalic();
    else if (id == ID_FORMAT_UNDERLINE) editor->ApplyUnderline();
    else if (id == ID_FORMAT_ALIGN_LEFT) editor->ApplyAlignment(wxTEXT_ALIGNMENT_LEFT);
    else if (id == ID_FORMAT_ALIGN_CENTER) editor->ApplyAlignment(wxTEXT_ALIGNMENT_CENTRE);
    else if (id == ID_FORMAT_ALIGN_RIGHT) editor->ApplyAlignment(wxTEXT_ALIGNMENT_RIGHT);
    else if (id == ID_FORMAT_ALIGN_JUSTIFY) editor->ApplyAlignment(wxTEXT_ALIGNMENT_JUSTIFIED);
}

void MainFrame::OnDocumentOperation(wxCommandEvent& event) {
    if (!m_binderTree) return;
    
    int id = event.GetId();
    if (id == ID_DOC_ADD_CHAPTER) m_binderTree->AddChapter();
    else if (id == ID_DOC_ADD_SCENE) m_binderTree->AddScene();
    else if (id == ID_DOC_ADD_CHAR) m_binderTree->AddCharacter();
    else if (id == ID_DOC_ADD_LOC) m_binderTree->AddLocation();
    else if (id == ID_DOC_DELETE) m_binderTree->DeleteItem();
}

void MainFrame::OnUpdateFormatMenu(wxUpdateUIEvent& event) {
    ManuscriptEditor* editor = GetActiveEditor();
    bool hasActiveDoc = (editor && !editor->GetActiveNodeId().IsEmpty());
    bool inEditorTab = (m_workspaceNotebook && m_workspaceNotebook->GetSelection() == 0);
    event.Enable(hasActiveDoc && inEditorTab);
}

void MainFrame::OnAbout(wxCommandEvent& WXUNUSED(event)) {
    wxMessageBox("StoryForge v1.1\nUm editor de manuscritos inspirado no Scrivener.\n\nDesenvolvido com wxWidgets.",
                 "Sobre o StoryForge", wxOK | wxICON_INFORMATION, this);
}

void MainFrame::OnProjectStats(wxCommandEvent& WXUNUSED(event)) {
    if (!m_projectManager.IsProjectOpen()) {
        wxMessageBox("Nenhum projeto aberto.", "Estatísticas", wxOK | wxICON_WARNING, this);
        return;
    }
    
    int chapters = 0;
    int scenes = 0;
    int words = 0;
    int characters = 0;
    int charactersNoSpaces = 0;
    
    BinderNode* manuscriptRoot = m_projectManager.FindNode("manuscript_root");
    if (manuscriptRoot) {
        GetStatsRecursive(manuscriptRoot, chapters, scenes, words, characters, charactersNoSpaces);
    }
    
    wxString report = wxString::Format(
        "Estatísticas do Manuscrito:\n\n"
        "Capítulos: %d\n"
        "Cenas: %d\n\n"
        "Total de Palavras: %d\n"
        "Total de Caracteres (com espaços): %d\n"
        "Total de Caracteres (sem espaços): %d",
        chapters, scenes, words, characters, charactersNoSpaces
    );
    
    wxMessageBox(report, "Estatísticas do Projeto", wxOK | wxICON_INFORMATION, this);
}

void MainFrame::GetStatsRecursive(BinderNode* node, int& chapters, int& scenes, int& words, int& characters, int& charactersNoSpaces) {
    if (!node) return;
    
    if (node->type == "chapter") {
        chapters++;
    } else if (node->type == "scene") {
        scenes++;
        
        wxString rtfPath = m_projectManager.GetNodeFilePath(node->id);
        if (wxFileExists(rtfPath)) {
            wxRichTextBuffer buffer;
            if (buffer.LoadFile(rtfPath, wxRICHTEXT_TYPE_XML)) {
                wxString text = buffer.GetTextForRange(buffer.GetRange());
                
                bool inWord = false;
                for (size_t i = 0; i < text.length(); ++i) {
                    wxChar c = text[i];
                    if (wxIsspace(c) || wxIspunct(c)) {
                        inWord = false;
                    } else {
                        if (!inWord) {
                            words++;
                            inWord = true;
                        }
                    }
                    
                    characters++;
                    if (!wxIsspace(c)) {
                        charactersNoSpaces++;
                    }
                }
            }
        }
    }
    
    for (auto child : node->children) {
        GetStatsRecursive(child, chapters, scenes, words, characters, charactersNoSpaces);
    }
}
