#pragma once
#include <wx/panel.h>
#include <wx/richtext/richtextctrl.h>
#include <wx/timer.h>
#include <wx/choice.h>
#include <wx/tglbtn.h>

class MainFrame;

class ManuscriptEditor : public wxPanel {
private:
    MainFrame* m_mainFrame;
    wxRichTextCtrl* m_rtc;
    wxString m_activeFilePath;
    wxString m_activeNodeId;
    wxTimer m_autoSaveTimer;
    int m_lastWordCount;
    bool m_isDirty;

    // Controles da barra de formatação (estilo Scrivener)
    wxChoice* m_fontChoice;
    wxChoice* m_sizeChoice;
    wxToggleButton* m_boldBtn;
    wxToggleButton* m_italicBtn;
    wxToggleButton* m_underlineBtn;
    wxToggleButton* m_alignLeftBtn;
    wxToggleButton* m_alignCenterBtn;
    wxToggleButton* m_alignRightBtn;
    wxToggleButton* m_alignJustifyBtn;

    void CreateFormatBar(wxWindow* parent, wxSizer* sizer);

    // Eventos
    void OnTextChanged(wxCommandEvent& event);
    void OnAutoSaveTimer(wxTimerEvent& event);
    
    void OnBold(wxCommandEvent& event);
    void OnItalic(wxCommandEvent& event);
    void OnUnderline(wxCommandEvent& event);
    void OnAlignLeft(wxCommandEvent& event);
    void OnAlignCenter(wxCommandEvent& event);
    void OnAlignRight(wxCommandEvent& event);
    void OnAlignJustify(wxCommandEvent& event);
    void OnFontChanged(wxCommandEvent& event);
    void OnSizeChanged(wxCommandEvent& event);

    // Handlers de sincronização visual da barra
    void OnUpdateBold(wxUpdateUIEvent& event);
    void OnUpdateItalic(wxUpdateUIEvent& event);
    void OnUpdateUnderline(wxUpdateUIEvent& event);
    void OnUpdateAlignLeft(wxUpdateUIEvent& event);
    void OnUpdateAlignCenter(wxUpdateUIEvent& event);
    void OnUpdateAlignRight(wxUpdateUIEvent& event);
    void OnUpdateAlignJustify(wxUpdateUIEvent& event);
    void OnUpdateFontChoice(wxUpdateUIEvent& event);
    void OnUpdateSizeChoice(wxUpdateUIEvent& event);

public:
    ManuscriptEditor(wxWindow* parent, MainFrame* mf);
    ~ManuscriptEditor();
    
    void LoadDocument(const wxString& nodeId, const wxString& filePath);
    void SaveActiveDocument();
    
    int CountWords();
    wxString GetActiveNodeId() const { return m_activeNodeId; }
    void ClearEditor();
    bool IsDirty() const { return m_isDirty; }

    // Métodos delegados para manter compatibilidade com o MainFrame
    bool SaveFile(const wxString& file, int type) { return m_rtc->SaveFile(file, type); }
    wxString GetRange(long start, long end) { return m_rtc->GetRange(start, end); }
    long GetLastPosition() { return m_rtc->GetLastPosition(); }

    // Métodos delegados de edição
    void Undo() { if (m_rtc->CanUndo()) m_rtc->Undo(); }
    void Redo() { if (m_rtc->CanRedo()) m_rtc->Redo(); }
    void Cut() { m_rtc->Cut(); }
    void Copy() { m_rtc->Copy(); }
    void Paste() { m_rtc->Paste(); }
    void SelectAll() { m_rtc->SelectAll(); }
    void Deselect() { m_rtc->SelectNone(); }

    // Métodos delegados de formatação
    void ApplyBold() { m_rtc->ApplyBoldToSelection(); }
    void ApplyItalic() { m_rtc->ApplyItalicToSelection(); }
    void ApplyUnderline() { m_rtc->ApplyUnderlineToSelection(); }
    void ApplyAlignment(wxTextAttrAlignment align) { m_rtc->ApplyAlignmentToSelection(align); }
    void ApplyFont(const wxFont& font, const wxColour& colour);
};
