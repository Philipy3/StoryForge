#include "compile_dialog.h"
#include <wx/sizer.h>
#include <wx/stattext.h>
#include <wx/button.h>
#include <wx/filedlg.h>
#include <wx/msgdlg.h>
#include <wx/richtext/richtextbuffer.h>
#include <wx/richtext/richtextprint.h>
#include <wx/wfstream.h>

enum {
    ID_COMPILE_BTN = 2001
};

CompileDialog::CompileDialog(wxWindow* parent, ProjectManager* pm)
    : wxDialog(parent, wxID_ANY, "Compilar Manuscrito", wxDefaultPosition, wxSize(450, 400)),
      m_projectManager(pm) {
      
    wxBoxSizer* mainSizer = new wxBoxSizer(wxVERTICAL);
    
    // Instruções
    mainSizer->Add(new wxStaticText(this, wxID_ANY, "Selecione os capítulos e cenas que farão parte do rascunho compilado:"), 
                   0, wxALL | wxEXPAND, 15);
    
    // Lista de Cenas
    m_checkList = new wxCheckListBox(this, wxID_ANY);
    mainSizer->Add(m_checkList, 1, wxEXPAND | wxLEFT | wxRIGHT, 15);
    
    // Opções de Formato
    wxArrayString formats;
    formats.Add("Texto Puro (.txt)");
    formats.Add("Documento HTML (.html) - Compatível com Word/Browsers");
    formats.Add("Imprimir / PDF");
    m_formatRadio = new wxRadioBox(this, wxID_ANY, "Formato de Saída", wxDefaultPosition, wxDefaultSize, formats, 1, wxRA_SPECIFY_COLS);
    m_formatRadio->SetSelection(1); // Default RTF
    mainSizer->Add(m_formatRadio, 0, wxEXPAND | wxALL, 15);
    
    // Botões
    wxBoxSizer* btnSizer = new wxBoxSizer(wxHORIZONTAL);
    wxButton* okBtn = new wxButton(this, ID_COMPILE_BTN, "Compilar...");
    wxButton* cancelBtn = new wxButton(this, wxID_CANCEL, "Cancelar");
    btnSizer->Add(okBtn, 0, wxRIGHT, 10);
    btnSizer->Add(cancelBtn, 0);
    
    mainSizer->Add(btnSizer, 0, wxALIGN_RIGHT | wxALL, 15);
    
    SetSizer(mainSizer);
    
    PopulateScenes();
    
    okBtn->Bind(wxEVT_BUTTON, &CompileDialog::OnCompile, this);
}

void CompileDialog::PopulateScenes() {
    m_sceneIds.clear();
    m_checkList->Clear();
    
    if (!m_projectManager->IsProjectOpen()) return;
    
    std::vector<BinderNode*> scenes;
    BinderNode* manuscriptRoot = m_projectManager->FindNode("manuscript_root");
    if (manuscriptRoot) {
        CollectScenesRecursive(manuscriptRoot, scenes);
    }
    
    for (size_t i = 0; i < scenes.size(); ++i) {
        m_checkList->Append(scenes[i]->name);
        m_checkList->Check(i, true); // Por padrão, seleciona todas
        m_sceneIds.push_back(scenes[i]->id);
    }
}

void CompileDialog::CollectScenesRecursive(BinderNode* node, std::vector<BinderNode*>& scenes) {
    if (node->type == "scene") {
        scenes.push_back(node);
    }
    for (auto child : node->children) {
        CollectScenesRecursive(child, scenes);
    }
}

void CompileDialog::OnCompile(wxCommandEvent& WXUNUSED(event)) {
    // Verifica se há cenas selecionadas
    std::vector<wxString> selectedSceneIds;
    for (size_t i = 0; i < m_sceneIds.size(); ++i) {
        if (m_checkList->IsChecked(i)) {
            selectedSceneIds.push_back(m_sceneIds[i]);
        }
    }
    
    if (selectedSceneIds.empty()) {
        wxMessageBox("Nenhuma cena selecionada para compilação.", "Aviso", wxOK | wxICON_INFORMATION);
        return;
    }
    
    int selection = m_formatRadio->GetSelection();
    
    if (selection == 2) {
        // Modo Imprimir / PDF
        // Compila o conteúdo em um buffer temporário em memória e manda para a impressora
        wxRichTextBuffer targetBuffer;
        for (const auto& sceneId : selectedSceneIds) {
            wxString rtfPath = m_projectManager->GetNodeFilePath(sceneId);
            if (wxFileExists(rtfPath)) {
                wxRichTextBuffer sourceBuffer;
                sourceBuffer.LoadFile(rtfPath, wxRICHTEXT_TYPE_XML);
                targetBuffer.InsertFragment(targetBuffer.GetRange().GetEnd(), sourceBuffer);
                // Adiciona espaço entre cenas
                targetBuffer.AddParagraph(" ");
            }
        }
        
        wxRichTextPrinting printing("Compilação StoryForge", this);
        printing.GetPageSetupData()->SetMarginTopLeft(wxPoint(20, 20));
        printing.GetPageSetupData()->SetMarginBottomRight(wxPoint(20, 20));
        
        printing.PreviewBuffer(targetBuffer);
        EndModal(wxID_OK);
        return;
    }
    
    // Seletor de Arquivos para Salvar (.txt ou .html)
    wxString wildcard = (selection == 0) ? "Arquivos de Texto (*.txt)|*.txt" : "Arquivos HTML (*.html)|*.html";
    wxString defaultExt = (selection == 0) ? "txt" : "html";
    
    wxFileDialog saveFileDialog(this, "Salvar Manuscrito Compilado", "", "manuscrito_compilado", 
                                wildcard, wxFD_SAVE | wxFD_OVERWRITE_PROMPT);
                                
    if (saveFileDialog.ShowModal() == wxID_CANCEL) {
        return;
    }
    
    wxString outputPath = saveFileDialog.GetPath();
    
    // Concatena as cenas selecionadas
    wxRichTextBuffer targetBuffer;
    for (const auto& sceneId : selectedSceneIds) {
        wxString rtfPath = m_projectManager->GetNodeFilePath(sceneId);
        if (wxFileExists(rtfPath)) {
            wxRichTextBuffer sourceBuffer;
            sourceBuffer.LoadFile(rtfPath, wxRICHTEXT_TYPE_XML);
            targetBuffer.InsertFragment(targetBuffer.GetRange().GetEnd(), sourceBuffer);
            targetBuffer.AddParagraph(" "); // Espaço simples entre cenas
        }
    }
    
    bool success = false;
    if (selection == 0) {
        // Texto Puro
        wxString text = targetBuffer.GetTextForRange(targetBuffer.GetRange());
        wxFileOutputStream output(outputPath);
        if (output.IsOk()) {
            wxTextOutputStream textStream(output);
            textStream << text;
            success = true;
        }
    } else {
        // Documento HTML (.html)
        success = targetBuffer.SaveFile(outputPath, wxRICHTEXT_TYPE_HTML);
    }
    
    if (success) {
        wxMessageBox("Compilação concluída com sucesso!", "Sucesso", wxOK | wxICON_INFORMATION);
        EndModal(wxID_OK);
    } else {
        wxMessageBox("Erro ao gravar o arquivo compilado no disco.", "Erro", wxOK | wxICON_ERROR);
    }
}
