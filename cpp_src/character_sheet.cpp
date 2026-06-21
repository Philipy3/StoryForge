#include "character_sheet.h"
#include "main_frame.h"
#include <wx/dcbuffer.h>
#include <wx/stattext.h>
#include <wx/graphics.h>
#include <wx/dcgraph.h>
#include <vector>
#include <cmath>

// --- CharacterConnectionMap ---

CharacterConnectionMap::CharacterConnectionMap(wxWindow* parent, ProjectManager* pm)
    : wxPanel(parent, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxFULL_REPAINT_ON_RESIZE),
      m_projectManager(pm), m_draggedNodeIdx(-1) {
      
    SetBackgroundStyle(wxBG_STYLE_PAINT);
    
    Bind(wxEVT_PAINT, &CharacterConnectionMap::OnPaint, this);
    Bind(wxEVT_LEFT_DOWN, &CharacterConnectionMap::OnMouseDown, this);
    Bind(wxEVT_LEFT_UP, &CharacterConnectionMap::OnMouseUp, this);
    Bind(wxEVT_MOTION, &CharacterConnectionMap::OnMouseMove, this);
}

void CharacterConnectionMap::SetCharacter(const wxString& charId) {
    m_activeCharId = charId;
    PopulateNodes();
    Refresh();
}

void CharacterConnectionMap::PopulateNodes() {
    m_nodes.clear();
    if (!m_projectManager->IsProjectOpen()) return;
    
    BinderNode* root = m_projectManager->FindNode("characters_root");
    if (!root) return;
    
    // Posiciona os nós em círculo para exibição inicial
    int idx = 0;
    int count = root->children.size();
    if (count == 0) return;
    
    int cx = GetSize().GetWidth() / 2;
    int cy = GetSize().GetHeight() / 2;
    if (cx <= 0) cx = 150;
    if (cy <= 0) cy = 150;
    int radius = wxMin(cx, cy) - 50;
    if (radius < 30) radius = 80;
    
    for (auto child : root->children) {
        double angle = 2 * M_PI * idx / count;
        VisualNode node;
        node.name = child->name;
        node.id = child->id;
        node.x = cx + radius * cos(angle);
        node.y = cy + radius * sin(angle);
        m_nodes.push_back(node);
        idx++;
    }
}

void CharacterConnectionMap::OnPaint(wxPaintEvent& WXUNUSED(event)) {
    wxAutoBufferedPaintDC paintDC(this);
    paintDC.Clear();
    
#if wxUSE_GRAPHICS_CONTEXT
    wxGCDC dc(paintDC);
#else
    wxDC& dc = paintDC;
#endif

    // Configura fonte moderna
    wxFont labelFont(9, wxFONTFAMILY_DEFAULT, wxFONTSTYLE_NORMAL, wxFONTWEIGHT_NORMAL, false, "Segoe UI");
    dc.SetFont(labelFont);
    
    // Desenha conexões (linhas entre o personagem ativo e os outros)
    dc.SetPen(wxPen(wxColour(140, 160, 180), 2, wxPENSTYLE_SHORT_DASH));
    dc.SetTextForeground(wxColour(100, 110, 120));
    
    int activeIdx = -1;
    for (size_t i = 0; i < m_nodes.size(); ++i) {
        if (m_nodes[i].id == m_activeCharId) {
            activeIdx = i;
            break;
        }
    }
    
    if (activeIdx != -1) {
        for (size_t i = 0; i < m_nodes.size(); ++i) {
            if ((int)i != activeIdx) {
                dc.DrawLine(m_nodes[activeIdx].x, m_nodes[activeIdx].y, m_nodes[i].x, m_nodes[i].y);
                
                // Desenha rótulo centralizado no meio da linha
                wxString label = "Relacionado";
                wxCoord lw, lh;
                dc.GetTextExtent(label, &lw, &lh);
                int mx = (m_nodes[activeIdx].x + m_nodes[i].x) / 2;
                int my = (m_nodes[activeIdx].y + m_nodes[i].y) / 2;
                dc.DrawText(label, mx - lw / 2, my - lh / 2);
            }
        }
    }
    
    // Desenha os nós (círculos dos personagens)
    for (size_t i = 0; i < m_nodes.size(); ++i) {
        if (m_nodes[i].id == m_activeCharId) {
            dc.SetBrush(wxBrush(wxColour(255, 190, 190))); // Vermelho claro para o ativo
            dc.SetPen(wxPen(wxColour(255, 80, 80), 3));
            dc.SetTextForeground(wxColour(120, 30, 30));
        } else {
            dc.SetBrush(wxBrush(wxColour(230, 240, 255))); // Azul claro para os outros
            dc.SetPen(wxPen(wxColour(120, 160, 220), 2));
            dc.SetTextForeground(wxColour(30, 60, 100));
        }
        
        dc.DrawCircle(m_nodes[i].x, m_nodes[i].y, 35);
        
        // Desenha o nome do personagem centralizado
        wxCoord nw, nh;
        dc.GetTextExtent(m_nodes[i].name, &nw, &nh);
        dc.DrawText(m_nodes[i].name, m_nodes[i].x - nw / 2, m_nodes[i].y - nh / 2);
    }
}

void CharacterConnectionMap::OnMouseDown(wxMouseEvent& event) {
    wxPoint pos = event.GetPosition();
    for (size_t i = 0; i < m_nodes.size(); ++i) {
        double dist = sqrt(pow(m_nodes[i].x - pos.x, 2) + pow(m_nodes[i].y - pos.y, 2));
        if (dist <= 35) {
            m_draggedNodeIdx = i;
            CaptureMouse();
            break;
        }
    }
}

void CharacterConnectionMap::OnMouseUp(wxMouseEvent& WXUNUSED(event)) {
    if (m_draggedNodeIdx != -1) {
        m_draggedNodeIdx = -1;
        ReleaseMouse();
    }
}

void CharacterConnectionMap::OnMouseMove(wxMouseEvent& event) {
    if (m_draggedNodeIdx != -1 && event.Dragging()) {
        m_nodes[m_draggedNodeIdx].x = event.GetPosition().x;
        m_nodes[m_draggedNodeIdx].y = event.GetPosition().y;
        Refresh();
    }
}


// --- CharacterSheet ---

CharacterSheet::CharacterSheet(wxWindow* parent, ProjectManager* pm, MainFrame* mf)
    : wxPanel(parent, wxID_ANY), m_projectManager(pm), m_mainFrame(mf) {
    
    wxBoxSizer* mainSizer = new wxBoxSizer(wxVERTICAL);
    
    wxNotebook* notebook = new wxNotebook(this, wxID_ANY);
    
    // --- Aba Perfil ---
    wxPanel* profilePanel = new wxPanel(notebook, wxID_ANY);
    wxFlexGridSizer* fSizer = new wxFlexGridSizer(4, 2, 10, 10);
    fSizer->AddGrowableCol(1, 1);
    fSizer->AddGrowableRow(0, 1);
    fSizer->AddGrowableRow(1, 1);
    fSizer->AddGrowableRow(2, 1);
    fSizer->AddGrowableRow(3, 1);
    
    fSizer->Add(new wxStaticText(profilePanel, wxID_ANY, "Aparência:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_appearanceCtrl = new wxTextCtrl(profilePanel, wxID_ANY, "", wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE);
    fSizer->Add(m_appearanceCtrl, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(profilePanel, wxID_ANY, "Personalidade:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_personalityCtrl = new wxTextCtrl(profilePanel, wxID_ANY, "", wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE);
    fSizer->Add(m_personalityCtrl, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(profilePanel, wxID_ANY, "Objetivos:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_goalsCtrl = new wxTextCtrl(profilePanel, wxID_ANY, "", wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE);
    fSizer->Add(m_goalsCtrl, 1, wxEXPAND);
    
    fSizer->Add(new wxStaticText(profilePanel, wxID_ANY, "Histórico:"), 0, wxALIGN_RIGHT | wxALIGN_CENTER_VERTICAL);
    m_historyCtrl = new wxTextCtrl(profilePanel, wxID_ANY, "", wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE);
    fSizer->Add(m_historyCtrl, 1, wxEXPAND);
    
    wxBoxSizer* pSizer = new wxBoxSizer(wxVERTICAL);
    pSizer->Add(fSizer, 1, wxALL | wxEXPAND, 15);
    profilePanel->SetSizer(pSizer);
    notebook->AddPage(profilePanel, "Perfil do Personagem");
    
    // --- Aba Mapa de Conexões ---
    m_mapPanel = new CharacterConnectionMap(notebook, m_projectManager);
    notebook->AddPage(m_mapPanel, "Mapa de Relações");
    
    // --- Aba Aparições ---
    wxPanel* scenesPanel = new wxPanel(notebook, wxID_ANY);
    wxBoxSizer* scSizer = new wxBoxSizer(wxVERTICAL);
    scSizer->Add(new wxStaticText(scenesPanel, wxID_ANY, "Cenas em que este personagem aparece:"), 0, wxALL, 10);
    m_scenesList = new wxListBox(scenesPanel, wxID_ANY);
    scSizer->Add(m_scenesList, 1, wxEXPAND | wxALL, 10);
    scenesPanel->SetSizer(scSizer);
    notebook->AddPage(scenesPanel, "Aparições em Cenas");
    
    mainSizer->Add(notebook, 1, wxEXPAND);
    SetSizer(mainSizer);
    
    // Eventos de alteração dos campos para salvar automaticamente
    m_appearanceCtrl->Bind(wxEVT_TEXT, &CharacterSheet::OnFieldValueChanged, this);
    m_personalityCtrl->Bind(wxEVT_TEXT, &CharacterSheet::OnFieldValueChanged, this);
    m_goalsCtrl->Bind(wxEVT_TEXT, &CharacterSheet::OnFieldValueChanged, this);
    m_historyCtrl->Bind(wxEVT_TEXT, &CharacterSheet::OnFieldValueChanged, this);
}

static wxString ExtractField(const wxString& text, const wxString& label, const std::vector<wxString>& otherLabels) {
    int startIdx = text.Find(label);
    if (startIdx == wxNOT_FOUND) return "";
    
    int valStart = startIdx + label.Length();
    int valEnd = text.Length();
    
    for (const auto& other : otherLabels) {
        int idx = text.Find(other);
        if (idx != wxNOT_FOUND && idx >= valStart && idx < valEnd) {
            valEnd = idx;
        }
    }
    
    wxString val = text.Mid(valStart, valEnd - valStart);
    val.Trim(true).Trim(false);
    return val;
}

void CharacterSheet::LoadCharacter(const wxString& charId) {
    m_charId = charId;
    BinderNode* node = m_projectManager->FindNode(charId);
    if (!node) return;
    
    // Carrega dados da ficha de forma robusta
    wxString raw = node->summary;
    if (raw.IsEmpty() || raw.Find("Aparência:") == wxNOT_FOUND) {
        raw = "Aparência: \nPersonalidade: \nObjetivos: \nHistórico: ";
        node->summary = raw;
        m_projectManager->SaveProject();
    }
    
    std::vector<wxString> allLabels = {"Aparência:", "Personalidade:", "Objetivos:", "Histórico:"};
    wxString app = ExtractField(raw, "Aparência:", allLabels);
    wxString pers = ExtractField(raw, "Personalidade:", allLabels);
    wxString goals = ExtractField(raw, "Objetivos:", allLabels);
    wxString hist = ExtractField(raw, "Histórico:", allLabels);
    
    // Bloqueia eventos temporariamente para evitar loops de salvamento
    m_appearanceCtrl->ChangeValue(app);
    m_personalityCtrl->ChangeValue(pers);
    m_goalsCtrl->ChangeValue(goals);
    m_historyCtrl->ChangeValue(hist);
    
    m_mapPanel->SetCharacter(charId);
    PopulateScenesList();
}

void CharacterSheet::OnFieldValueChanged(wxCommandEvent& WXUNUSED(event)) {
    BinderNode* node = m_projectManager->FindNode(m_charId);
    if (node) {
        // Junta os campos em uma string única estruturada
        node->summary = wxString::Format("Aparência: %s\nPersonalidade: %s\nObjetivos: %s\nHistórico: %s",
                                        m_appearanceCtrl->GetValue(),
                                        m_personalityCtrl->GetValue(),
                                        m_goalsCtrl->GetValue(),
                                        m_historyCtrl->GetValue());
        m_projectManager->SaveProject();
    }
}

void CharacterSheet::PopulateScenesList() {
    m_scenesList->Clear();
    BinderNode* charNode = m_projectManager->FindNode(m_charId);
    if (!charNode || !m_projectManager->IsProjectOpen()) return;
    
    wxString charName = charNode->name;
    std::vector<wxString> scenesFound;
    
    BinderNode* manuscriptRoot = m_projectManager->FindNode("manuscript_root");
    if (manuscriptRoot) {
        FindScenesRecursive(manuscriptRoot, charName, scenesFound);
    }
    
    for (const auto& scene : scenesFound) {
        m_scenesList->Append(scene);
    }
}

void CharacterSheet::FindScenesRecursive(BinderNode* node, const wxString& charName, std::vector<wxString>& scenesFound) {
    if (node->type == "scene") {
        // Verifica se o personagem está listado nos metadados de personagens da cena
        // Usamos busca de substring case-insensitive básica
        if (node->characters.Lower().Contains(charName.Lower())) {
            scenesFound.push_back(node->name + " (Status: " + node->status + ")");
        }
    }
    for (auto child : node->children) {
        FindScenesRecursive(child, charName, scenesFound);
    }
}
