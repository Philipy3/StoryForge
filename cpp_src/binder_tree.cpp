#include "binder_tree.h"
#include "main_frame.h"
#include <wx/menu.h>
#include <wx/textdlg.h>
#include <wx/msgdlg.h>
#include <wx/artprov.h>
#include <wx/imaglist.h>

enum {
    ID_ADD_CHAPTER = 1001,
    ID_ADD_SCENE,
    ID_ADD_CHARACTER,
    ID_ADD_LOCATION,
    ID_DELETE_NODE
};

wxBEGIN_EVENT_TABLE(BinderTree, wxTreeCtrl)
    EVT_TREE_ITEM_RIGHT_CLICK(wxID_ANY, BinderTree::OnRightClick)
    EVT_TREE_BEGIN_DRAG(wxID_ANY, BinderTree::OnBeginDrag)
    EVT_TREE_END_DRAG(wxID_ANY, BinderTree::OnEndDrag)
    EVT_TREE_SEL_CHANGED(wxID_ANY, BinderTree::OnSelectionChanged)
    
    EVT_MENU(ID_ADD_CHAPTER, BinderTree::OnAddChapter)
    EVT_MENU(ID_ADD_SCENE, BinderTree::OnAddScene)
    EVT_MENU(ID_ADD_CHARACTER, BinderTree::OnAddCharacter)
    EVT_MENU(ID_ADD_LOCATION, BinderTree::OnAddLocation)
    EVT_MENU(ID_DELETE_NODE, BinderTree::OnDelete)
wxEND_EVENT_TABLE()

BinderTree::BinderTree(wxWindow* parent, ProjectManager* pm, MainFrame* mf)
    : wxTreeCtrl(parent, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxTR_DEFAULT_STYLE | wxTR_HIDE_ROOT),
      m_projectManager(pm), m_mainFrame(mf), m_isRefreshing(false) {
      
    SetBackgroundColour(wxColour(240, 243, 248)); // Cor clara do Binder do Scrivener
    SetForegroundColour(wxColour(30, 30, 30));    // Texto escuro suave
    
    // Configura os ícones da árvore com base no ArtProvider
    wxImageList* imgList = new wxImageList(16, 16, true, 4);
    imgList->Add(wxArtProvider::GetBitmap(wxART_FOLDER, wxART_OTHER, wxSize(16, 16)));       // 0: Pasta
    imgList->Add(wxArtProvider::GetBitmap(wxART_NORMAL_FILE, wxART_OTHER, wxSize(16, 16))); // 1: Texto/Cena
    imgList->Add(wxArtProvider::GetBitmap(wxART_NEW, wxART_OTHER, wxSize(16, 16)));         // 2: Ficha/Personagem
    imgList->Add(wxArtProvider::GetBitmap(wxART_TIP, wxART_OTHER, wxSize(16, 16)));         // 3: Notas/Pesquisa
    AssignImageList(imgList);
}

void BinderTree::RefreshTree() {
    m_isRefreshing = true;
    DeleteAllItems();
    if (!m_projectManager->IsProjectOpen()) {
        m_isRefreshing = false;
        return;
    }
    
    BinderNode* root = m_projectManager->GetRootNode();
    if (!root) {
        m_isRefreshing = false;
        return;
    }
    
    wxTreeItemId rootId = AddRoot(root->name, 0, 0, new BinderItemData(root->id));
    for (auto child : root->children) {
        PopulateNode(rootId, child);
    }
    
    ExpandAll();
    m_isRefreshing = false;
}

void BinderTree::PopulateNode(wxTreeItemId parentId, BinderNode* node) {
    wxString dispName = node->name;
    if (node->type == "scene" && !node->status.IsEmpty()) {
        dispName += " (" + node->status + ")";
    }
    
    int imgIdx = 0; // Pasta por padrão
    if (node->type == "scene") {
        imgIdx = 1;
    } else if (node->type == "character" || node->type == "location") {
        imgIdx = 2;
    } else if (node->type == "note" || node->type == "research" || node->type == "notes") {
        imgIdx = 3;
    }
    
    wxTreeItemId itemId = AppendItem(parentId, dispName, imgIdx, imgIdx, new BinderItemData(node->id));
    for (auto child : node->children) {
        PopulateNode(itemId, child);
    }
}

void BinderTree::OnSelectionChanged(wxTreeEvent& event) {
    if (m_isRefreshing) {
        event.Skip();
        return;
    }
    
    wxTreeItemId selected = event.GetItem();
    if (!selected.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(selected);
    if (!data) return;
    
    m_mainFrame->OnBinderItemActivated(data->GetNodeId());
}

void BinderTree::OnRightClick(wxTreeEvent& event) {
    wxTreeItemId item = event.GetItem();
    if (!item.IsOk()) return;
    
    SelectItem(item);
    
    BinderItemData* data = (BinderItemData*)GetItemData(item);
    if (!data) return;
    
    BinderNode* node = m_projectManager->FindNode(data->GetNodeId());
    if (!node) return;
    
    wxMenu menu;
    // Habilita opções com base no tipo do nó
    if (node->type == "manuscript" || node->type == "part" || node->type == "folder") {
        menu.Append(ID_ADD_CHAPTER, "Adicionar Capítulo");
        menu.Append(ID_ADD_SCENE, "Adicionar Cena");
    }
    else if (node->type == "chapter") {
        menu.Append(ID_ADD_SCENE, "Adicionar Cena");
    }
    else if (node->type == "characters") {
        menu.Append(ID_ADD_CHARACTER, "Adicionar Personagem");
    }
    else if (node->type == "locations") {
        menu.Append(ID_ADD_LOCATION, "Adicionar Local");
    }
    else if (node->type == "scene") {
        // Cenas não podem ter filhos por padrão, mas podem ser deletadas
    }
    
    // Raízes principais não podem ser deletadas
    if (node->id != "root" && node->id != "manuscript_root" && node->id != "characters_root" && 
        node->id != "locations_root" && node->id != "research_root" && node->id != "notes_root") {
        if (menu.GetMenuItemCount() > 0) menu.AppendSeparator();
        menu.Append(ID_DELETE_NODE, "Excluir Item");
    }
    
    if (menu.GetMenuItemCount() > 0) {
        PopupMenu(&menu);
    }
}

void BinderTree::OnBeginDrag(wxTreeEvent& event) {
    wxTreeItemId item = event.GetItem();
    if (!item.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(item);
    if (!data) return;
    
    // Não permite arrastar pastas raiz principais
    wxString id = data->GetNodeId();
    if (id == "root" || id == "manuscript_root" || id == "characters_root" || 
        id == "locations_root" || id == "research_root" || id == "notes_root") {
        return;
    }
    
    m_draggedItem = item;
    event.Allow();
}

void BinderTree::OnEndDrag(wxTreeEvent& event) {
    wxPoint point = event.GetPoint();
    int flags = 0;
    wxTreeItemId target = HitTest(point, flags);
    if (!target.IsOk() || !m_draggedItem.IsOk() || target == m_draggedItem) return;
    
    BinderItemData* dragData = (BinderItemData*)GetItemData(m_draggedItem);
    BinderItemData* targetData = (BinderItemData*)GetItemData(target);
    if (!dragData || !targetData) return;
    
    BinderNode* draggedNode = m_projectManager->FindNode(dragData->GetNodeId());
    BinderNode* targetNode = m_projectManager->FindNode(targetData->GetNodeId());
    if (!draggedNode || !targetNode) return;
    
    // Lógica de Soltura Inteligente:
    bool acceptsChildren = (targetNode->type == "manuscript" || targetNode->type == "part" || 
                            targetNode->type == "chapter" || targetNode->type == "characters" || 
                            targetNode->type == "locations" || targetNode->type == "folder" || 
                            targetNode->type == "research" || targetNode->type == "notes" ||
                            targetNode->type == "notes_root" || targetNode->type == "research_root" || 
                            targetNode->type == "characters_root" || targetNode->type == "locations_root" ||
                            targetNode->type == "root");
    
    if (acceptsChildren) {
        if (m_projectManager->MoveNode(draggedNode->id, targetNode->id)) {
            m_projectManager->SaveProject();
        }
    } else {
        BinderNode* targetParent = m_projectManager->FindParentNode(m_projectManager->GetRootNode(), targetNode->id);
        if (targetParent) {
            if (m_projectManager->MoveNode(draggedNode->id, targetParent->id)) {
                int targetIdx = -1;
                for (int i = 0; i < (int)targetParent->children.size(); ++i) {
                    if (targetParent->children[i]->id == targetNode->id) {
                        targetIdx = i;
                        break;
                    }
                }
                if (targetIdx != -1) {
                    m_projectManager->ReorderChildren(targetParent->id, draggedNode->id, targetIdx + 1);
                }
                m_projectManager->SaveProject();
            }
        }
    }
    
    CallAfter(&BinderTree::RefreshTree);
    m_draggedItem = wxTreeItemId(); // Reseta
}

void BinderTree::OnAddChapter(wxCommandEvent& WXUNUSED(event)) {
    AddChapter();
}

void BinderTree::OnAddScene(wxCommandEvent& WXUNUSED(event)) {
    AddScene();
}

void BinderTree::OnAddCharacter(wxCommandEvent& WXUNUSED(event)) {
    AddCharacter();
}

void BinderTree::OnAddLocation(wxCommandEvent& WXUNUSED(event)) {
    AddLocation();
}

void BinderTree::OnDelete(wxCommandEvent& WXUNUSED(event)) {
    DeleteItem();
}

void BinderTree::AddChapter() {
    wxTreeItemId selected = GetSelection();
    if (!selected.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(selected);
    wxTextEntryDialog dialog(this, "Nome do Capítulo:", "Adicionar Capítulo", "Capítulo Novo");
    if (dialog.ShowModal() == wxID_OK) {
        BinderNode* newCap = new BinderNode();
        newCap->id = m_projectManager->GenerateUniqueId();
        newCap->name = dialog.GetValue();
        newCap->type = "chapter";
        
        m_projectManager->AddNode(data->GetNodeId(), newCap);
        m_projectManager->SaveProject();
        RefreshTree();
    }
}

void BinderTree::AddScene() {
    wxTreeItemId selected = GetSelection();
    if (!selected.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(selected);
    wxTextEntryDialog dialog(this, "Nome da Cena:", "Adicionar Cena", "Cena Nova");
    if (dialog.ShowModal() == wxID_OK) {
        BinderNode* newScene = new BinderNode();
        newScene->id = m_projectManager->GenerateUniqueId();
        newScene->name = dialog.GetValue();
        newScene->type = "scene";
        newScene->status = "Esboço";
        
        m_projectManager->AddNode(data->GetNodeId(), newScene);
        m_projectManager->SaveProject();
        RefreshTree();
    }
}

void BinderTree::AddCharacter() {
    wxTreeItemId selected = GetSelection();
    if (!selected.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(selected);
    wxTextEntryDialog dialog(this, "Nome do Personagem:", "Adicionar Personagem", "Novo Personagem");
    if (dialog.ShowModal() == wxID_OK) {
        BinderNode* newChar = new BinderNode();
        newChar->id = m_projectManager->GenerateUniqueId();
        newChar->name = dialog.GetValue();
        newChar->type = "character";
        newChar->summary = "Aparência: \nPersonalidade: \nObjetivos: \nHistórico: ";
        
        m_projectManager->AddNode(data->GetNodeId(), newChar);
        m_projectManager->SaveProject();
        RefreshTree();
    }
}

void BinderTree::AddLocation() {
    wxTreeItemId selected = GetSelection();
    if (!selected.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(selected);
    wxTextEntryDialog dialog(this, "Nome do Local:", "Adicionar Local", "Novo Local");
    if (dialog.ShowModal() == wxID_OK) {
        BinderNode* newLoc = new BinderNode();
        newLoc->id = m_projectManager->GenerateUniqueId();
        newLoc->name = dialog.GetValue();
        newLoc->type = "location";
        
        m_projectManager->AddNode(data->GetNodeId(), newLoc);
        m_projectManager->SaveProject();
        RefreshTree();
    }
}

void BinderTree::DeleteItem() {
    wxTreeItemId selected = GetSelection();
    if (!selected.IsOk()) return;
    
    BinderItemData* data = (BinderItemData*)GetItemData(selected);
    BinderNode* node = m_projectManager->FindNode(data->GetNodeId());
    if (!node) return;
    
    // Evita a exclusão de nós raiz estruturais principais do Scrivener
    if (node->id == "root" || node->id == "manuscript_root" || node->id == "characters_root" || 
        node->id == "locations_root" || node->id == "research_root" || node->id == "notes_root") {
        wxMessageBox("Não é possível excluir as pastas raiz do projeto.", "Aviso", wxOK | wxICON_WARNING);
        return;
    }
    
    wxMessageDialog dialog(this, "Tem certeza que deseja excluir '" + node->name + "'? Esta ação não pode ser desfeita.", 
                           "Excluir Item", wxYES_NO | wxNO_DEFAULT | wxICON_WARNING);
    if (dialog.ShowModal() == wxID_YES) {
        m_projectManager->DeleteNode(node->id);
        m_projectManager->SaveProject();
        RefreshTree();
        m_mainFrame->OnBinderItemActivated(""); // Fecha visualização
    }
}
