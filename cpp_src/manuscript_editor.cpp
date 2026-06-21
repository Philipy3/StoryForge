#include "manuscript_editor.h"
#include "main_frame.h"
#include <wx/sizer.h>
#include <wx/statline.h>
#include <wx/file.h>

ManuscriptEditor::ManuscriptEditor(wxWindow* parent, MainFrame* mf)
    : wxPanel(parent, wxID_ANY), m_mainFrame(mf), m_lastWordCount(0), 
      m_isDirty(false), m_autoSaveTimer(this) {
      
    SetBackgroundColour(wxColour(245, 245, 245)); // Fundo cinza claro para a barra externa
    
    wxBoxSizer* mainSizer = new wxBoxSizer(wxVERTICAL);
    
    // 1. Cria a Barra de Formatação de Texto
    CreateFormatBar(this, mainSizer);
    
    // Separador sutil
    mainSizer->Add(new wxStaticLine(this), 0, wxEXPAND);
    
    // 2. Cria o Controle de RichText
    m_rtc = new wxRichTextCtrl(this, wxID_ANY, wxEmptyString, wxDefaultPosition, wxDefaultSize, wxRE_MULTILINE | wxBORDER_NONE);
    
    // Configura o estilo inicial padrão (Serif Georgia, legível, estilo Scrivener)
    wxRichTextAttr attr;
    attr.SetFontFaceName("Georgia");
    attr.SetFontSize(12);
    attr.SetTextColour(wxColour(40, 40, 40)); // Escuro suave
    m_rtc->SetBasicStyle(attr);
    m_rtc->SetMargins(wxPoint(60, 40));
    m_rtc->SetBackgroundColour(wxColour(255, 255, 255)); // Fundo de papel branco
    
    mainSizer->Add(m_rtc, 1, wxEXPAND);
    
    SetSizer(mainSizer);
    
    // Binds de eventos do RichText
    m_rtc->Bind(wxEVT_TEXT, &ManuscriptEditor::OnTextChanged, this);
    Bind(wxEVT_TIMER, &ManuscriptEditor::OnAutoSaveTimer, this);
}

ManuscriptEditor::~ManuscriptEditor() {
    SaveActiveDocument();
}

void ManuscriptEditor::CreateFormatBar(wxWindow* parent, wxSizer* sizer) {
    wxPanel* bar = new wxPanel(parent, wxID_ANY);
    bar->SetBackgroundColour(wxColour(240, 242, 245)); // Cor de barra nativa
    
    wxBoxSizer* barSizer = new wxBoxSizer(wxHORIZONTAL);
    
    // Escolha de Fonte
    wxArrayString fonts;
    fonts.Add("Segoe UI");
    fonts.Add("Georgia");
    fonts.Add("Arial");
    fonts.Add("Times New Roman");
    fonts.Add("Courier New");
    m_fontChoice = new wxChoice(bar, wxID_ANY, wxDefaultPosition, wxDefaultSize, fonts);
    m_fontChoice->SetSelection(0);
    barSizer->Add(m_fontChoice, 0, wxALIGN_CENTER_VERTICAL | wxALL, 5);
    
    // Tamanho da Fonte
    wxArrayString sizes;
    sizes.Add("9");
    sizes.Add("10");
    sizes.Add("11");
    sizes.Add("12");
    sizes.Add("14");
    sizes.Add("16");
    sizes.Add("18");
    sizes.Add("20");
    sizes.Add("24");
    sizes.Add("28");
    sizes.Add("36");
    m_sizeChoice = new wxChoice(bar, wxID_ANY, wxDefaultPosition, wxDefaultSize, sizes);
    m_sizeChoice->SetSelection(3); // 12
    barSizer->Add(m_sizeChoice, 0, wxALIGN_CENTER_VERTICAL | wxALL, 5);
    
    barSizer->AddSpacer(10);
    
    // Botões de Estilo
    m_boldBtn = new wxToggleButton(bar, wxID_ANY, "B", wxDefaultPosition, wxSize(25, 25), wxBU_EXACTFIT);
    m_italicBtn = new wxToggleButton(bar, wxID_ANY, "I", wxDefaultPosition, wxSize(25, 25), wxBU_EXACTFIT);
    m_underlineBtn = new wxToggleButton(bar, wxID_ANY, "U", wxDefaultPosition, wxSize(25, 25), wxBU_EXACTFIT);
    
    // Estilo negrito nas fontes dos botões para identificá-los
    wxFont fontBold = m_boldBtn->GetFont();
    fontBold.SetWeight(wxFONTWEIGHT_BOLD);
    m_boldBtn->SetFont(fontBold);
    
    wxFont fontItalic = m_italicBtn->GetFont();
    fontItalic.SetStyle(wxFONTSTYLE_ITALIC);
    m_italicBtn->SetFont(fontItalic);
    
    wxFont fontUnderline = m_underlineBtn->GetFont();
    fontUnderline.SetUnderlined(true);
    m_underlineBtn->SetFont(fontUnderline);
    
    barSizer->Add(m_boldBtn, 0, wxALIGN_CENTER_VERTICAL | wxRIGHT, 2);
    barSizer->Add(m_italicBtn, 0, wxALIGN_CENTER_VERTICAL | wxRIGHT, 2);
    barSizer->Add(m_underlineBtn, 0, wxALIGN_CENTER_VERTICAL | wxRIGHT, 10);
    
    // Botões de Alinhamento
    m_alignLeftBtn = new wxToggleButton(bar, wxID_ANY, "Left", wxDefaultPosition, wxSize(40, 25), wxBU_EXACTFIT);
    m_alignCenterBtn = new wxToggleButton(bar, wxID_ANY, "Center", wxDefaultPosition, wxSize(50, 25), wxBU_EXACTFIT);
    m_alignRightBtn = new wxToggleButton(bar, wxID_ANY, "Right", wxDefaultPosition, wxSize(45, 25), wxBU_EXACTFIT);
    m_alignJustifyBtn = new wxToggleButton(bar, wxID_ANY, "Justify", wxDefaultPosition, wxSize(50, 25), wxBU_EXACTFIT);
    
    barSizer->Add(m_alignLeftBtn, 0, wxALIGN_CENTER_VERTICAL | wxRIGHT, 2);
    barSizer->Add(m_alignCenterBtn, 0, wxALIGN_CENTER_VERTICAL | wxRIGHT, 2);
    barSizer->Add(m_alignRightBtn, 0, wxALIGN_CENTER_VERTICAL | wxRIGHT, 2);
    barSizer->Add(m_alignJustifyBtn, 0, wxALIGN_CENTER_VERTICAL);
    
    bar->SetSizer(barSizer);
    sizer->Add(bar, 0, wxEXPAND);
    
    // Binds de Formatação
    m_boldBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnBold, this);
    m_italicBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnItalic, this);
    m_underlineBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnUnderline, this);
    m_alignLeftBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnAlignLeft, this);
    m_alignCenterBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnAlignCenter, this);
    m_alignRightBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnAlignRight, this);
    m_alignJustifyBtn->Bind(wxEVT_TOGGLEBUTTON, &ManuscriptEditor::OnAlignJustify, this);
    m_fontChoice->Bind(wxEVT_CHOICE, &ManuscriptEditor::OnFontChanged, this);
    m_sizeChoice->Bind(wxEVT_CHOICE, &ManuscriptEditor::OnSizeChanged, this);

    // Binds de Atualização da Interface (sincronização automática)
    m_boldBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateBold, this);
    m_italicBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateItalic, this);
    m_underlineBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateUnderline, this);
    m_alignLeftBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateAlignLeft, this);
    m_alignCenterBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateAlignCenter, this);
    m_alignRightBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateAlignRight, this);
    m_alignJustifyBtn->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateAlignJustify, this);
    m_fontChoice->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateFontChoice, this);
    m_sizeChoice->Bind(wxEVT_UPDATE_UI, &ManuscriptEditor::OnUpdateSizeChoice, this);
}

void ManuscriptEditor::ClearEditor() {
    SaveActiveDocument();
    m_autoSaveTimer.Stop();
    m_rtc->Clear();
    m_activeFilePath.Clear();
    m_activeNodeId.Clear();
    m_isDirty = false;
    m_lastWordCount = 0;
}

void ManuscriptEditor::LoadDocument(const wxString& nodeId, const wxString& filePath) {
    SaveActiveDocument();
    
    m_activeNodeId = nodeId;
    m_activeFilePath = filePath;
    m_isDirty = false;
    
    m_autoSaveTimer.Stop();
    
    bool loaded = false;
    if (wxFileExists(filePath)) {
        wxFile file(filePath, wxFile::read);
        if (file.IsOpened() && file.Length() > 0) {
            file.Close();
            if (m_rtc->LoadFile(filePath, wxRICHTEXT_TYPE_XML)) {
                loaded = true;
            }
        }
    }
    
    if (!loaded) {
        m_rtc->Clear();
    }
    
    m_lastWordCount = CountWords();
    m_autoSaveTimer.Start(10000); // Salva a cada 10s
}

void ManuscriptEditor::SaveActiveDocument() {
    if (m_activeFilePath.IsEmpty() || !m_isDirty) return;
    
    m_rtc->SaveFile(m_activeFilePath, wxRICHTEXT_TYPE_XML);
    m_isDirty = false;
    
    m_mainFrame->OnDocumentSaved(m_activeNodeId);
}

void ManuscriptEditor::OnTextChanged(wxCommandEvent& event) {
    m_isDirty = true;
    m_mainFrame->UpdateWordCount(CountWords());
    event.Skip();
}

void ManuscriptEditor::OnAutoSaveTimer(wxTimerEvent& WXUNUSED(event)) {
    if (m_isDirty) {
        SaveActiveDocument();
        m_mainFrame->SetStatusText("Documento auto-salvo às " + wxDateTime::Now().FormatTime());
    }
}

int ManuscriptEditor::CountWords() {
    wxString text = m_rtc->GetRange(0, m_rtc->GetLastPosition());
    int count = 0;
    bool inWord = false;
    
    for (size_t i = 0; i < text.length(); ++i) {
        wxChar c = text[i];
        if (wxIsspace(c) || wxIspunct(c)) {
            inWord = false;
        } else {
            if (!inWord) {
                count++;
                inWord = true;
            }
        }
    }
    return count;
}

// --- Funções de Formatação ---

void ManuscriptEditor::OnBold(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyBoldToSelection();
}

void ManuscriptEditor::OnItalic(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyItalicToSelection();
}

void ManuscriptEditor::OnUnderline(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyUnderlineToSelection();
}

void ManuscriptEditor::OnAlignLeft(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyAlignmentToSelection(wxTEXT_ALIGNMENT_LEFT);
}

void ManuscriptEditor::OnAlignCenter(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyAlignmentToSelection(wxTEXT_ALIGNMENT_CENTRE);
}

void ManuscriptEditor::OnAlignRight(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyAlignmentToSelection(wxTEXT_ALIGNMENT_RIGHT);
}

void ManuscriptEditor::OnAlignJustify(wxCommandEvent& WXUNUSED(event)) {
    m_rtc->ApplyAlignmentToSelection(wxTEXT_ALIGNMENT_JUSTIFIED);
}

void ManuscriptEditor::OnFontChanged(wxCommandEvent& WXUNUSED(event)) {
    wxString fontName = m_fontChoice->GetStringSelection();
    wxRichTextAttr attr;
    attr.SetFontFaceName(fontName);
    
    wxRichTextRange range = m_rtc->GetSelectionRange();
    if (range.GetLength() > 0) {
        m_rtc->SetStyle(range, attr);
    } else {
        m_rtc->SetDefaultStyle(attr);
    }
}

void ManuscriptEditor::OnSizeChanged(wxCommandEvent& WXUNUSED(event)) {
    long sizeVal;
    if (m_sizeChoice->GetStringSelection().ToLong(&sizeVal)) {
        wxRichTextAttr attr;
        attr.SetFontSize(sizeVal);
        
        wxRichTextRange range = m_rtc->GetSelectionRange();
        if (range.GetLength() > 0) {
            m_rtc->SetStyle(range, attr);
        } else {
            m_rtc->SetDefaultStyle(attr);
        }
    }
}

// Handlers de Atualização de UI para sincronização
void ManuscriptEditor::OnUpdateBold(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.HasFontWeight() && attr.GetFontWeight() == wxFONTWEIGHT_BOLD);
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateItalic(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.GetFontStyle() == wxFONTSTYLE_ITALIC);
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateUnderline(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.HasFontUnderlined() && attr.GetFontUnderlined());
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateAlignLeft(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.HasAlignment() && attr.GetAlignment() == wxTEXT_ALIGNMENT_LEFT);
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateAlignCenter(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.HasAlignment() && attr.GetAlignment() == wxTEXT_ALIGNMENT_CENTRE);
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateAlignRight(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.HasAlignment() && attr.GetAlignment() == wxTEXT_ALIGNMENT_RIGHT);
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateAlignJustify(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        event.Check(attr.HasAlignment() && attr.GetAlignment() == wxTEXT_ALIGNMENT_JUSTIFIED);
    } else {
        event.Check(false);
    }
}

void ManuscriptEditor::OnUpdateFontChoice(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        if (attr.HasFontFaceName()) {
            wxString fontName = attr.GetFontFaceName();
            int sel = m_fontChoice->FindString(fontName);
            if (sel != wxNOT_FOUND && m_fontChoice->GetSelection() != sel) {
                m_fontChoice->SetSelection(sel);
            }
        }
    }
}

void ManuscriptEditor::OnUpdateSizeChoice(wxUpdateUIEvent& event) {
    wxRichTextAttr attr;
    if (m_rtc->GetStyle(m_rtc->GetInsertionPoint(), attr)) {
        if (attr.HasFontSize()) {
            int fontSize = attr.GetFontSize();
            wxString sizeStr = wxString::Format("%d", fontSize);
            int sel = m_sizeChoice->FindString(sizeStr);
            if (sel != wxNOT_FOUND && m_sizeChoice->GetSelection() != sel) {
                m_sizeChoice->SetSelection(sel);
            }
        }
    }
}

void ManuscriptEditor::ApplyFont(const wxFont& font, const wxColour& colour) {
    wxRichTextAttr attr;
    attr.SetFlags(wxTEXT_ATTR_FONT | wxTEXT_ATTR_TEXT_COLOUR);
    attr.SetFont(font);
    attr.SetTextColour(colour);
    
    wxRichTextRange range = m_rtc->GetSelectionRange();
    if (range.GetLength() > 0) {
        m_rtc->SetStyle(range, attr);
    } else {
        m_rtc->SetDefaultStyle(attr);
    }
}
