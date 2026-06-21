#pragma once
#include <wx/listctrl.h>
#include "project_manager.h"

class MainFrame;

class Outliner : public wxListCtrl {
private:
    ProjectManager* m_projectManager;
    MainFrame* m_mainFrame;
    wxString m_activeFolderId;

    void OnItemActivated(wxListEvent& event);
    void ClearItemData();

public:
    Outliner(wxWindow* parent, ProjectManager* pm, MainFrame* mf);
    virtual ~Outliner();
    void LoadFolder(const wxString& folderId);
    void RefreshOutliner();
};
