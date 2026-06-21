#pragma once
#include <wx/wxprec.h>
#ifndef WX_PRECOMP
    #include <wx/wx.h>
#endif
#include <wx/splitter.h>
#include <wx/simplebook.h>
#include <wx/choice.h>
#include <wx/listbox.h>
#include <wx/timer.h>

#include "project_manager.h"
#include "binder_tree.h"
#include "manuscript_editor.h"
#include "corkboard.h"
#include "outliner.h"
#include "character_sheet.h"

class MainFrame : public wxFrame {
private:
    ProjectManager m_projectManager;
    wxString m_activeNodeId;
    bool m_focusMode;

    // Splitters de Layout Principal
    wxSplitterWindow* m_mainSplitter;
    wxSplitterWindow* m_contentSplitter;
    wxToolBar* m_toolBar;

    // Componentes de Visualização
    BinderTree* m_binderTree;
    wxSimplebook* m_workspaceNotebook;
    ManuscriptEditor* m_editor;
    ManuscriptEditor* m_splitEditor; // Split View secundária
    bool m_isSplitActive;
    wxSplitterWindow* m_editorSplitter;

    Corkboard* m_corkboard;
    Outliner* m_outliner;
    CharacterSheet* m_charSheet;

    // Inspetor Direito (Metadados e Notas)
    wxPanel* m_inspectorPanel;
    wxTextCtrl* m_summaryCtrl;
    wxChoice* m_statusChoice;
    wxTextCtrl* m_povCtrl;
    wxTextCtrl* m_charactersCtrl;
    wxTextCtrl* m_locationCtrl;
    wxTextCtrl* m_dateCtrl;

    // Snapshots
    wxListBox* m_snapshotsList;
    wxButton* m_takeSnapshotBtn;
    wxButton* m_restoreSnapshotBtn;
    wxButton* m_diffSnapshotBtn;

    // Sessão de Escrita
    wxTimer m_sessionTimer;
    int m_sessionWordsCount;
    int m_sessionLastEditorWordCount;
    int m_sessionTimeSeconds;
    wxStaticText* m_sessionStatsLabel;

    void InitMenuBar();
    void InitToolBar();
    void InitLayout();
    void InitInspector(wxWindow* parent);

    // Eventos do Menu
    void OnNewProject(wxCommandEvent& event);
    void OnOpenProject(wxCommandEvent& event);
    void OnSaveProject(wxCommandEvent& event);
    void OnCloseProject(wxCommandEvent& event);
    void OnCompileProject(wxCommandEvent& event);
    void OnExit(wxCommandEvent& event);
    
    // Ferramentas / Modos
    void OnToggleFocusMode(wxCommandEvent& event);
    void OnToggleSplitView(wxCommandEvent& event);
    void OnStartWritingSession(wxCommandEvent& event);
    void OnSessionTimer(wxTimerEvent& event);
    void OnViewModeChanged(wxCommandEvent& event);
    void OnToggleInspector(wxCommandEvent& event);
    void OnToggleBinder(wxCommandEvent& event);

    // Novos Eventos da Barra de Menus
    void OnProjectStats(wxCommandEvent& event);
    void OnEditOperation(wxCommandEvent& event);
    void OnInsertDate(wxCommandEvent& event);
    void OnFormatOperation(wxCommandEvent& event);
    void OnChooseFont(wxCommandEvent& event);
    void OnDocumentOperation(wxCommandEvent& event);
    void OnAbout(wxCommandEvent& event);

    // Eventos de Atualização de UI
    void OnUpdateFormatMenu(wxUpdateUIEvent& event);

    // Eventos do Inspetor e Gravação
    void OnInspectorFieldChanged(wxCommandEvent& event);
    void OnTakeSnapshot(wxCommandEvent& event);
    void OnRestoreSnapshot(wxCommandEvent& event);
    void OnDiffSnapshot(wxCommandEvent& event);

    void RefreshSnapshotsList();
    ManuscriptEditor* GetActiveEditor();
    void GetStatsRecursive(BinderNode* node, int& chapters, int& scenes, int& words, int& characters, int& charactersNoSpaces);

public:
    MainFrame(const wxString& title);
    ~MainFrame();

    void OnBinderItemActivated(const wxString& nodeId);
    void UpdateWordCount(int count);
    void OnDocumentSaved(const wxString& nodeId);
    void RefreshBinder();
};
