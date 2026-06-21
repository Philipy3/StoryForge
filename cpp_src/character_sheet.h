#pragma once
#include <wx/panel.h>
#include <wx/notebook.h>
#include <wx/textctrl.h>
#include <wx/listbox.h>
#include <wx/sizer.h>
#include "project_manager.h"

class MainFrame;

class CharacterConnectionMap : public wxPanel {
private:
    ProjectManager* m_projectManager;
    wxString m_activeCharId;

    struct VisualNode {
        wxString name;
        int x, y;
        wxString id;
    };

    std::vector<VisualNode> m_nodes;
    int m_draggedNodeIdx;

    void OnPaint(wxPaintEvent& event);
    void OnMouseDown(wxMouseEvent& event);
    void OnMouseUp(wxMouseEvent& event);
    void OnMouseMove(wxMouseEvent& event);

public:
    CharacterConnectionMap(wxWindow* parent, ProjectManager* pm);
    void SetCharacter(const wxString& charId);
    void PopulateNodes();
};

class CharacterSheet : public wxPanel {
private:
    ProjectManager* m_projectManager;
    MainFrame* m_mainFrame;
    wxString m_charId;

    wxTextCtrl* m_appearanceCtrl;
    wxTextCtrl* m_personalityCtrl;
    wxTextCtrl* m_goalsCtrl;
    wxTextCtrl* m_historyCtrl;

    wxListBox* m_scenesList;
    CharacterConnectionMap* m_mapPanel;

    void OnFieldValueChanged(wxCommandEvent& event);
    void PopulateScenesList();
    void FindScenesRecursive(BinderNode* node, const wxString& charName, std::vector<wxString>& scenesFound);

public:
    CharacterSheet(wxWindow* parent, ProjectManager* pm, MainFrame* mf);
    void LoadCharacter(const wxString& charId);
};
