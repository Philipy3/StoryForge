#pragma once
#include <wx/dialog.h>
#include <wx/checklst.h>
#include <wx/radiobox.h>
#include "project_manager.h"

class CompileDialog : public wxDialog {
private:
    ProjectManager* m_projectManager;
    wxCheckListBox* m_checkList;
    wxRadioBox* m_formatRadio;
    std::vector<wxString> m_sceneIds;

    void PopulateScenes();
    void CollectScenesRecursive(BinderNode* node, std::vector<BinderNode*>& scenes);
    void OnCompile(wxCommandEvent& event);

public:
    CompileDialog(wxWindow* parent, ProjectManager* pm);
};
