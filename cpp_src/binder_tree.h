#pragma once
#include <wx/treectrl.h>
#include "project_manager.h"

class BinderItemData : public wxTreeItemData {
private:
    wxString m_nodeId;
public:
    BinderItemData(const wxString& nodeId) : m_nodeId(nodeId) {}
    wxString GetNodeId() const { return m_nodeId; }
};

class MainFrame;

class BinderTree : public wxTreeCtrl {
private:
    ProjectManager* m_projectManager;
    MainFrame* m_mainFrame;
    wxTreeItemId m_draggedItem;
    bool m_isRefreshing;

    void PopulateNode(wxTreeItemId parentId, BinderNode* node);
    void OnRightClick(wxTreeEvent& event);
    void OnBeginDrag(wxTreeEvent& event);
    void OnEndDrag(wxTreeEvent& event);
    void OnSelectionChanged(wxTreeEvent& event);

    void OnAddChapter(wxCommandEvent& event);
    void OnAddScene(wxCommandEvent& event);
    void OnAddCharacter(wxCommandEvent& event);
    void OnAddLocation(wxCommandEvent& event);
    void OnDelete(wxCommandEvent& event);

    wxDECLARE_EVENT_TABLE();

public:
    BinderTree(wxWindow* parent, ProjectManager* pm, MainFrame* mf);
    void RefreshTree();

    void AddChapter();
    void AddScene();
    void AddCharacter();
    void AddLocation();
    void DeleteItem();
};
