#include "outliner.h"
#include "main_frame.h"
#include <wx/richtext/richtextbuffer.h>

Outliner::Outliner(wxWindow* parent, ProjectManager* pm, MainFrame* mf)
    : wxListCtrl(parent, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxLC_REPORT | wxLC_SINGLE_SEL),
      m_projectManager(pm), m_mainFrame(mf) {
      
    // Adiciona as colunas do Outliner
    AppendColumn("Item (Cena/Capítulo)", wxLIST_FORMAT_LEFT, 200);
    AppendColumn("Status", wxLIST_FORMAT_LEFT, 100);
    AppendColumn("POV", wxLIST_FORMAT_LEFT, 100);
    AppendColumn("Personagens", wxLIST_FORMAT_LEFT, 150);
    AppendColumn("Local", wxLIST_FORMAT_LEFT, 100);
    AppendColumn("Palavras", wxLIST_FORMAT_RIGHT, 80);
    
    Bind(wxEVT_LIST_ITEM_ACTIVATED, &Outliner::OnItemActivated, this);
}

Outliner::~Outliner() {
    ClearItemData();
}

void Outliner::ClearItemData() {
    int count = GetItemCount();
    for (int i = 0; i < count; ++i) {
        wxUIntPtr data = GetItemData(i);
        if (data) {
            delete reinterpret_cast<wxString*>(data);
        }
    }
}

void Outliner::LoadFolder(const wxString& folderId) {
    m_activeFolderId = folderId;
    RefreshOutliner();
}

static int CountWordsInXml(const wxString& filePath) {
    if (!wxFileExists(filePath)) return 0;
    
    wxRichTextBuffer buffer;
    if (buffer.LoadFile(filePath, wxRICHTEXT_TYPE_XML)) {
        wxString text = buffer.GetTextForRange(buffer.GetRange());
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
    return 0;
}

void Outliner::RefreshOutliner() {
    ClearItemData();
    DeleteAllItems();
    if (!m_projectManager->IsProjectOpen() || m_activeFolderId.IsEmpty()) return;
    
    BinderNode* folderNode = m_projectManager->FindNode(m_activeFolderId);
    if (!folderNode) return;
    
    int index = 0;
    for (auto child : folderNode->children) {
        long itemIndex = InsertItem(index, child->name);
        
        // Associa o ID do nó ao item da lista
        SetItemPtrData(itemIndex, (wxUIntPtr)new wxString(child->id));
        
        SetItem(itemIndex, 1, child->status);
        SetItem(itemIndex, 2, child->pov);
        SetItem(itemIndex, 3, child->characters);
        SetItem(itemIndex, 4, child->location);
        
        // Contagem de palavras do arquivo físico XML se for cena
        if (child->type == "scene") {
            wxString rtfPath = m_projectManager->GetNodeFilePath(child->id);
            int words = CountWordsInXml(rtfPath);
            SetItem(itemIndex, 5, wxString::Format("%d", words));
        } else {
            SetItem(itemIndex, 5, "-");
        }
        
        index++;
    }
}

void Outliner::OnItemActivated(wxListEvent& event) {
    wxString* idPtr = (wxString*)event.GetItem().GetData();
    if (idPtr) {
        m_mainFrame->OnBinderItemActivated(*idPtr);
    }
}
