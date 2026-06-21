#pragma once
#include <wx/panel.h>
#include <wx/scrolwin.h>
#include <wx/sizer.h>
#include <wx/textctrl.h>
#include <wx/button.h>
#include <wx/stattext.h>
#include "project_manager.h"

class MainFrame;
class Corkboard;

class CorkboardCard : public wxPanel {
private:
    wxString m_nodeId;
    ProjectManager* m_projectManager;
    MainFrame* m_mainFrame;
    wxTextCtrl* m_titleCtrl;
    wxTextCtrl* m_summaryCtrl;

    bool m_isHovered;
    bool m_isCloseHovered;
    wxPoint m_dragStartPos;
    bool m_isDragging;
    bool m_hasCapture;

    void OnTitleChanged(wxCommandEvent& event);
    void OnSummaryChanged(wxCommandEvent& event);
    
    // Handlers visuais e de mouse customizados
    void OnPaint(wxPaintEvent& event);
    void OnMouseEnter(wxMouseEvent& event);
    void OnMouseLeave(wxMouseEvent& event);
    void OnMouseMove(wxMouseEvent& event);
    void OnMouseDown(wxMouseEvent& event);
    void OnMouseUp(wxMouseEvent& event);
    void OnMouseCaptureLost(wxMouseCaptureLostEvent& event);

public:
    CorkboardCard(wxWindow* parent, ProjectManager* pm, MainFrame* mf, const wxString& nodeId);
    wxString GetNodeId() const { return m_nodeId; }
};

class CorkboardAddCard : public wxPanel {
private:
    ProjectManager* m_projectManager;
    MainFrame* m_mainFrame;
    wxString m_folderId;
    bool m_isHovered;

    void OnPaint(wxPaintEvent& event);
    void OnClick(wxMouseEvent& event);
    void OnMouseEnter(wxMouseEvent& event);
    void OnMouseLeave(wxMouseEvent& event);

public:
    CorkboardAddCard(wxWindow* parent, ProjectManager* pm, MainFrame* mf, const wxString& folderId);
};

class Corkboard : public wxPanel {
private:
    ProjectManager* m_projectManager;
    MainFrame* m_mainFrame;
    
    wxPanel* m_navBar;
    wxButton* m_backBtn;
    wxStaticText* m_folderLabel;
    
    wxScrolledWindow* m_scrollWin;
    wxSizer* m_gridSizer;
    wxString m_activeFolderId;

    void OnSize(wxSizeEvent& event);
    void OnBackClick(wxCommandEvent& event);

public:
    Corkboard(wxWindow* parent, ProjectManager* pm, MainFrame* mf);
    void LoadFolder(const wxString& folderId);
    void RefreshBoard();
    bool ProcessCardDrop(const wxPoint& clientPos, const wxString& draggedNodeId);
    wxWindow* GetScrollWin() const { return m_scrollWin; }
};
