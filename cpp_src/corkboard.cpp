#include "corkboard.h"
#include "main_frame.h"
#include <wx/stattext.h>
#include <wx/panel.h>
#include <wx/wrapsizer.h>
#include <wx/dcbuffer.h>
#include <wx/graphics.h>
#include <wx/dcgraph.h>
#include <wx/msgdlg.h>
#include <wx/textdlg.h>
#include <cmath>

// --- CorkboardCard ---

CorkboardCard::CorkboardCard(wxWindow* parent, ProjectManager* pm, MainFrame* mf, const wxString& nodeId)
    : wxPanel(parent, wxID_ANY, wxDefaultPosition, wxSize(240, 160), wxBORDER_NONE | wxFULL_REPAINT_ON_RESIZE),
      m_nodeId(nodeId), m_projectManager(pm), m_mainFrame(mf),
      m_isHovered(false), m_isCloseHovered(false), m_isDragging(false), m_hasCapture(false), m_dragStartPos(-1, -1) {
      
    SetBackgroundStyle(wxBG_STYLE_PAINT);
    
    BinderNode* node = m_projectManager->FindNode(nodeId);
    wxString name = node ? node->name : "";
    wxString summary = node ? node->summary : "";
    
    wxBoxSizer* sizer = new wxBoxSizer(wxVERTICAL);
    
    // Espaçador para o alfinete de cortiça superior e margem
    sizer->AddSpacer(26);
    
    // Título do Cartão (Editável inline, sem bordas)
    m_titleCtrl = new wxTextCtrl(this, wxID_ANY, name, wxDefaultPosition, wxSize(-1, 22), wxBORDER_NONE | wxTE_CENTRE);
    m_titleCtrl->SetBackgroundColour(wxColour(255, 254, 248)); // Mesma cor do papel creme
    wxFont titleFont(11, wxFONTFAMILY_DEFAULT, wxFONTSTYLE_NORMAL, wxFONTWEIGHT_BOLD, false, "Segoe UI");
    m_titleCtrl->SetFont(titleFont);
    
    sizer->Add(m_titleCtrl, 0, wxEXPAND | wxLEFT | wxRIGHT | wxBOTTOM, 6);
    sizer->AddSpacer(4);
    
    // Resumo/Sinopse (Sem borda)
    m_summaryCtrl = new wxTextCtrl(this, wxID_ANY, summary, wxDefaultPosition, wxDefaultSize, wxTE_MULTILINE | wxBORDER_NONE);
    m_summaryCtrl->SetBackgroundColour(wxColour(255, 254, 248)); // Mesma cor do papel creme
    wxFont summaryFont(10, wxFONTFAMILY_DEFAULT, wxFONTSTYLE_NORMAL, wxFONTWEIGHT_NORMAL, false, "Segoe UI");
    m_summaryCtrl->SetFont(summaryFont);
    
    sizer->Add(m_summaryCtrl, 1, wxEXPAND | wxLEFT | wxRIGHT | wxBOTTOM, 8);
    
    SetSizer(sizer);
    
    // Eventos de alteração de texto
    m_titleCtrl->Bind(wxEVT_TEXT, &CorkboardCard::OnTitleChanged, this);
    m_summaryCtrl->Bind(wxEVT_TEXT, &CorkboardCard::OnSummaryChanged, this);
    
    // Duplo clique para abrir no editor
    m_summaryCtrl->Bind(wxEVT_LEFT_DCLICK, [this](wxMouseEvent& WXUNUSED(e)) {
        m_mainFrame->OnBinderItemActivated(m_nodeId);
    });
    Bind(wxEVT_LEFT_DCLICK, [this](wxMouseEvent& WXUNUSED(e)) {
        m_mainFrame->OnBinderItemActivated(m_nodeId);
    });
    
    // Pintura e eventos de mouse do card
    Bind(wxEVT_PAINT, &CorkboardCard::OnPaint, this);
    Bind(wxEVT_ENTER_WINDOW, &CorkboardCard::OnMouseEnter, this);
    Bind(wxEVT_LEAVE_WINDOW, &CorkboardCard::OnMouseLeave, this);
    Bind(wxEVT_MOTION, &CorkboardCard::OnMouseMove, this);
    Bind(wxEVT_LEFT_DOWN, &CorkboardCard::OnMouseDown, this);
    Bind(wxEVT_LEFT_UP, &CorkboardCard::OnMouseUp, this);
    Bind(wxEVT_MOUSE_CAPTURE_LOST, &CorkboardCard::OnMouseCaptureLost, this);
    
    // Encaminhamento de hover dos controles internos para o card pai
    m_titleCtrl->Bind(wxEVT_ENTER_WINDOW, [this](wxMouseEvent& e) {
        m_isHovered = true;
        Refresh();
        e.Skip();
    });
    m_titleCtrl->Bind(wxEVT_LEAVE_WINDOW, [this](wxMouseEvent& e) {
        wxPoint screenPos = wxGetMousePosition();
        wxPoint clientPos = this->ScreenToClient(screenPos);
        wxSize sz = this->GetSize();
        if (clientPos.x < 0 || clientPos.y < 0 || clientPos.x >= sz.x || clientPos.y >= sz.y) {
            m_isHovered = false;
            Refresh();
        }
        e.Skip();
    });
    
    m_summaryCtrl->Bind(wxEVT_ENTER_WINDOW, [this](wxMouseEvent& e) {
        m_isHovered = true;
        Refresh();
        e.Skip();
    });
    m_summaryCtrl->Bind(wxEVT_LEAVE_WINDOW, [this](wxMouseEvent& e) {
        wxPoint screenPos = wxGetMousePosition();
        wxPoint clientPos = this->ScreenToClient(screenPos);
        wxSize sz = this->GetSize();
        if (clientPos.x < 0 || clientPos.y < 0 || clientPos.x >= sz.x || clientPos.y >= sz.y) {
            m_isHovered = false;
            Refresh();
        }
        e.Skip();
    });
}

void CorkboardCard::OnTitleChanged(wxCommandEvent& WXUNUSED(event)) {
    BinderNode* node = m_projectManager->FindNode(m_nodeId);
    if (node) {
        node->name = m_titleCtrl->GetValue();
        m_projectManager->SaveProject();
        m_mainFrame->RefreshBinder();
    }
}

void CorkboardCard::OnSummaryChanged(wxCommandEvent& WXUNUSED(event)) {
    BinderNode* node = m_projectManager->FindNode(m_nodeId);
    if (node) {
        node->summary = m_summaryCtrl->GetValue();
        m_projectManager->SaveProject();
    }
}

void CorkboardCard::OnMouseEnter(wxMouseEvent& event) {
    m_isHovered = true;
    Refresh();
    event.Skip();
}

void CorkboardCard::OnMouseLeave(wxMouseEvent& event) {
    m_isHovered = false;
    m_isCloseHovered = false;
    Refresh();
    event.Skip();
}

void CorkboardCard::OnMouseMove(wxMouseEvent& event) {
    wxPoint pos = event.GetPosition();
    int w = GetSize().GetWidth();
    
    // Verifica hover do botão de exclusão
    bool closeHovered = false;
    if (!m_isDragging) {
        int xPos = w - 24;
        int yPos = 8;
        double dist = sqrt(pow((xPos + 6) - pos.x, 2) + pow((yPos + 6) - pos.y, 2));
        if (dist <= 7) {
            closeHovered = true;
        }
    }
    
    if (closeHovered != m_isCloseHovered) {
        m_isCloseHovered = closeHovered;
        Refresh();
    }
    
    if (m_isDragging) {
        SetCursor(wxCursor(wxCURSOR_HAND));
    } else if (closeHovered) {
        SetCursor(wxCursor(wxCURSOR_HAND));
    } else {
        SetCursor(wxCursor(wxCURSOR_ARROW));
    }
    
    // Início de arrasto por arrastar qualquer parte livre do fundo
    if (m_hasCapture && event.Dragging() && event.LeftIsDown()) {
        int tolerance = 5;
        if (abs(pos.x - m_dragStartPos.x) > tolerance ||
            abs(pos.y - m_dragStartPos.y) > tolerance) {
            m_isDragging = true;
        }
    }
    
    event.Skip();
}

void CorkboardCard::OnMouseDown(wxMouseEvent& event) {
    if (m_isCloseHovered) {
        // Clicou no botão de fechar, não inicia arrasto nem captura mouse
    } else {
        m_dragStartPos = event.GetPosition();
        m_isDragging = false;
        if (!HasCapture()) {
            CaptureMouse();
            m_hasCapture = true;
        }
    }
}

void CorkboardCard::OnMouseUp(wxMouseEvent& event) {
    bool wasDragging = m_isDragging;
    
    if (m_hasCapture) {
        ReleaseMouse();
        m_hasCapture = false;
    }
    
    if (wasDragging) {
        m_isDragging = false;
        
        wxPoint screenPos = wxGetMousePosition();
        wxWindow* p = GetParent();
        Corkboard* cb = nullptr;
        while (p) {
            cb = wxDynamicCast(p, Corkboard);
            if (cb) {
                break;
            }
            p = p->GetParent();
        }
        
        if (cb) {
            wxWindow* scrollWin = cb->GetScrollWin();
            wxPoint clientPos = scrollWin->ScreenToClient(screenPos);
            cb->ProcessCardDrop(clientPos, m_nodeId);
        }
    } else if (m_isCloseHovered) {
        // Usuário soltou o mouse sobre o botão de exclusão
        BinderNode* node = m_projectManager->FindNode(m_nodeId);
        if (node) {
            wxMessageDialog confirm(this, "Tem certeza que deseja excluir '" + node->name + "'? Esta ação não pode ser desfeita.", 
                                   "Excluir Item", wxYES_NO | wxNO_DEFAULT | wxICON_WARNING);
            if (confirm.ShowModal() == wxID_YES) {
                m_projectManager->DeleteNode(node->id);
                m_projectManager->SaveProject();
                m_mainFrame->RefreshBinder();
                
                // Recarrega o quadro de forma assíncrona para evitar use-after-free do card
                wxWindow* p = GetParent();
                while (p) {
                    Corkboard* cb = wxDynamicCast(p, Corkboard);
                    if (cb) {
                        cb->CallAfter(&Corkboard::RefreshBoard);
                        break;
                    }
                    p = p->GetParent();
                }
            }
        }
    }
    
    event.Skip();
}

void CorkboardCard::OnMouseCaptureLost(wxMouseCaptureLostEvent& WXUNUSED(event)) {
    m_hasCapture = false;
    m_isDragging = false;
}

void CorkboardCard::OnPaint(wxPaintEvent& WXUNUSED(event)) {
    wxAutoBufferedPaintDC paintDC(this);
    paintDC.Clear();
    
#if wxUSE_GRAPHICS_CONTEXT
    wxGCDC dc(paintDC);
#else
    wxDC& dc = paintDC;
#endif

    wxSize sz = GetSize();
    int w = sz.GetWidth();
    int h = sz.GetHeight();
    
    // Fundo simulando cor da cortiça nos cantos recortados
    dc.SetBackground(wxBrush(wxColour(195, 162, 132)));
    dc.Clear();
    
    // 1. Desenha Sombra Projetada (Drop Shadow)
    dc.SetPen(*wxTRANSPARENT_PEN);
    dc.SetBrush(wxBrush(wxColour(80, 60, 45, 80)));
    dc.DrawRoundedRectangle(6, 6, w - 10, h - 10, 6);
    
    // 2. Desenha Corpo do Cartão (Papel Creme)
    wxColour borderColour = m_isHovered ? wxColour(240, 140, 40) : wxColour(180, 180, 180);
    int borderWidth = m_isHovered ? 2 : 1;
    dc.SetPen(wxPen(borderColour, borderWidth));
    dc.SetBrush(wxBrush(wxColour(255, 254, 248)));
    dc.DrawRoundedRectangle(2, 2, w - 8, h - 8, 6);
    
    // 3. Desenha Linhas Pautadas (Ficha clássica pautada com linhas azuis)
    dc.SetPen(wxPen(wxColour(210, 230, 245), 1));
    for (int y = 58; y < h - 12; y += 18) {
        dc.DrawLine(8, y, w - 14, y);
    }
    
    // 4. Desenha Linha do Cabeçalho
    dc.SetPen(wxPen(wxColour(210, 210, 200), 1));
    dc.DrawLine(8, 48, w - 14, 48);
    
    // 5. Desenha Carimbo de Status Diagonal (Marca d'água inclinada)
    BinderNode* node = m_projectManager->FindNode(m_nodeId);
    if (node && !node->status.IsEmpty() && node->status != "Sem Status") {
        wxFont stampFont(14, wxFONTFAMILY_DEFAULT, wxFONTSTYLE_NORMAL, wxFONTWEIGHT_BOLD, false, "Segoe UI");
        dc.SetFont(stampFont);
        dc.SetTextForeground(wxColour(120, 120, 120, 40)); // Muito translúcido
        
        wxString stamp = node->status.Upper();
        wxCoord sw, sh;
        dc.GetTextExtent(stamp, &sw, &sh);
        
        int cx = (w - 8) / 2;
        int cy = (h - 8) / 2 + 10;
        dc.DrawRotatedText(stamp, cx - sw / 2 + 10, cy - sh / 2 - 10, 15); // Rotacionado a 15 graus
    }
    
    // 6. Desenha Alfinete (Push Pin) no Topo
    int px = w / 2 - 4;
    int py = 8;
    // Sombra do alfinete
    dc.SetPen(*wxTRANSPARENT_PEN);
    dc.SetBrush(wxBrush(wxColour(80, 60, 45, 60)));
    dc.DrawEllipse(px + 4, py + 11, 5, 3);
    
    // Agulha do alfinete
    dc.SetPen(wxPen(wxColour(100, 100, 100), 2));
    dc.DrawLine(px, py + 9, px, py + 14);
    
    // Cabeça do alfinete
    wxColour pinColor = wxColour(150, 150, 150);
    if (node) {
        if (node->status == "Esboço") pinColor = wxColour(220, 60, 60);
        else if (node->status == "Primeira Versão") pinColor = wxColour(240, 130, 40);
        else if (node->status == "Revisado") pinColor = wxColour(50, 120, 210);
        else if (node->status == "Concluído") pinColor = wxColour(60, 170, 90);
    }
    dc.SetBrush(wxBrush(pinColor));
    dc.SetPen(wxPen(pinColor.ChangeLightness(80), 1));
    dc.DrawCircle(px, py + 5, 6);
    
    // Brilho 3D na cabeça
    dc.SetBrush(*wxWHITE_BRUSH);
    dc.SetPen(*wxTRANSPARENT_PEN);
    dc.DrawCircle(px - 2, py + 3, 2);
    
    // 7. Desenha Botão Vermelho de Deletar (X) em Hover
    if (m_isHovered) {
        int xPos = w - 24;
        int yPos = 8;
        if (m_isCloseHovered) {
            dc.SetBrush(wxBrush(wxColour(220, 70, 70)));
            dc.SetPen(wxPen(wxColour(180, 40, 40), 1));
        } else {
            dc.SetBrush(wxBrush(wxColour(210, 210, 210)));
            dc.SetPen(wxPen(wxColour(180, 180, 180), 1));
        }
        dc.DrawCircle(xPos + 6, yPos + 6, 7);
        dc.SetPen(wxPen(*wxWHITE, 2));
        dc.DrawLine(xPos + 3, yPos + 3, xPos + 9, yPos + 9);
        dc.DrawLine(xPos + 9, yPos + 3, xPos + 3, yPos + 9);
    }
}


// --- CorkboardAddCard ---

CorkboardAddCard::CorkboardAddCard(wxWindow* parent, ProjectManager* pm, MainFrame* mf, const wxString& folderId)
    : wxPanel(parent, wxID_ANY, wxDefaultPosition, wxSize(240, 160), wxBORDER_NONE | wxFULL_REPAINT_ON_RESIZE),
      m_projectManager(pm), m_mainFrame(mf), m_folderId(folderId), m_isHovered(false) {
      
    SetBackgroundStyle(wxBG_STYLE_PAINT);
    
    Bind(wxEVT_PAINT, &CorkboardAddCard::OnPaint, this);
    Bind(wxEVT_LEFT_UP, &CorkboardAddCard::OnClick, this);
    Bind(wxEVT_ENTER_WINDOW, &CorkboardAddCard::OnMouseEnter, this);
    Bind(wxEVT_LEAVE_WINDOW, &CorkboardAddCard::OnMouseLeave, this);
}

void CorkboardAddCard::OnMouseEnter(wxMouseEvent& event) {
    m_isHovered = true;
    SetCursor(wxCursor(wxCURSOR_HAND));
    Refresh();
    event.Skip();
}

void CorkboardAddCard::OnMouseLeave(wxMouseEvent& event) {
    m_isHovered = false;
    SetCursor(wxCursor(wxCURSOR_ARROW));
    Refresh();
    event.Skip();
}

void CorkboardAddCard::OnPaint(wxPaintEvent& WXUNUSED(event)) {
    wxAutoBufferedPaintDC paintDC(this);
    paintDC.Clear();
    
#if wxUSE_GRAPHICS_CONTEXT
    wxGCDC dc(paintDC);
#else
    wxDC& dc = paintDC;
#endif

    wxSize sz = GetSize();
    int w = sz.GetWidth();
    int h = sz.GetHeight();
    
    dc.SetBackground(wxBrush(wxColour(195, 162, 132)));
    dc.Clear();
    
    // Borda pontilhada, fundo cinza claro ou verde suave se hover
    wxColour borderColour = m_isHovered ? wxColour(50, 180, 80) : wxColour(170, 170, 170);
    wxPen borderPen(borderColour, 2, wxPENSTYLE_SHORT_DASH);
    dc.SetPen(borderPen);
    dc.SetBrush(wxBrush(m_isHovered ? wxColour(245, 255, 245) : wxColour(245, 245, 245)));
    dc.DrawRoundedRectangle(4, 4, w - 10, h - 10, 6);
    
    int cx = w / 2;
    int cy = h / 2 - 10;
    
    // Desenha sinal de "+"
    dc.SetPen(wxPen(m_isHovered ? wxColour(50, 180, 80) : wxColour(130, 130, 130), 4));
    dc.DrawLine(cx - 12, cy, cx + 12, cy);
    dc.DrawLine(cx, cy - 12, cx, cy + 12);
    
    // Texto
    wxFont font(10, wxFONTFAMILY_DEFAULT, wxFONTSTYLE_NORMAL, wxFONTWEIGHT_BOLD, false, "Segoe UI");
    dc.SetFont(font);
    dc.SetTextForeground(m_isHovered ? wxColour(40, 140, 60) : wxColour(110, 110, 110));
    wxString text = "Adicionar Cena";
    wxCoord tw, th;
    dc.GetTextExtent(text, &tw, &th);
    dc.DrawText(text, cx - tw / 2, cy + 24);
}

void CorkboardAddCard::OnClick(wxMouseEvent& WXUNUSED(event)) {
    wxTextEntryDialog dialog(this, "Nome da Nova Cena:", "Adicionar Cena", "Cena Nova");
    if (dialog.ShowModal() == wxID_OK) {
        BinderNode* newScene = new BinderNode();
        newScene->id = m_projectManager->GenerateUniqueId();
        newScene->name = dialog.GetValue();
        newScene->type = "scene";
        newScene->status = "Esboço";
        newScene->pov = "POV";
        newScene->summary = "Escreva aqui o resumo desta cena para o Corkboard...";
        
        m_projectManager->AddNode(m_folderId, newScene);
        m_projectManager->SaveProject();
        m_mainFrame->RefreshBinder();
        
        // Atualiza o quadro de cortiça pai de forma assíncrona para evitar use-after-free
        wxWindow* p = GetParent();
        while (p) {
            Corkboard* cb = wxDynamicCast(p, Corkboard);
            if (cb) {
                cb->CallAfter(&Corkboard::RefreshBoard);
                break;
            }
            p = p->GetParent();
        }
    }
}


// --- Corkboard ---

Corkboard::Corkboard(wxWindow* parent, ProjectManager* pm, MainFrame* mf)
    : wxPanel(parent, wxID_ANY), m_projectManager(pm), m_mainFrame(mf) {
    
    SetBackgroundColour(wxColour(195, 162, 132));
    
    wxBoxSizer* mainSizer = new wxBoxSizer(wxVERTICAL);
    
    // 1. Barra de Navegação Superior (Menu superior interno)
    m_navBar = new wxPanel(this, wxID_ANY, wxDefaultPosition, wxSize(-1, 35));
    m_navBar->SetBackgroundColour(wxColour(235, 220, 205));
    
    wxBoxSizer* navSizer = new wxBoxSizer(wxHORIZONTAL);
    m_backBtn = new wxButton(m_navBar, wxID_ANY, "⬅ Voltar", wxDefaultPosition, wxDefaultSize, wxBU_EXACTFIT);
    m_backBtn->SetBackgroundColour(wxColour(250, 245, 240));
    m_backBtn->Enable(false); // Inicia desativado
    
    m_folderLabel = new wxStaticText(m_navBar, wxID_ANY, "Nenhum diretório carregado");
    wxFont labelFont(10, wxFONTFAMILY_DEFAULT, wxFONTSTYLE_NORMAL, wxFONTWEIGHT_BOLD, false, "Segoe UI");
    m_folderLabel->SetFont(labelFont);
    m_folderLabel->SetForegroundColour(wxColour(80, 60, 40));
    
    navSizer->Add(m_backBtn, 0, wxALIGN_CENTER_VERTICAL | wxLEFT | wxRIGHT, 10);
    navSizer->Add(m_folderLabel, 1, wxALIGN_CENTER_VERTICAL | wxRIGHT, 10);
    m_navBar->SetSizer(navSizer);
    
    mainSizer->Add(m_navBar, 0, wxEXPAND);
    
    // Divisor fino
    wxPanel* sep = new wxPanel(this, wxID_ANY, wxDefaultPosition, wxSize(-1, 1));
    sep->SetBackgroundColour(wxColour(180, 150, 120));
    mainSizer->Add(sep, 0, wxEXPAND);
    
    // 2. Janela com Scroll para as fichas
    m_scrollWin = new wxScrolledWindow(this, wxID_ANY, wxDefaultPosition, wxDefaultSize, wxVSCROLL);
    m_scrollWin->SetBackgroundColour(wxColour(195, 162, 132));
    m_scrollWin->SetScrollRate(10, 10);
    
    wxBoxSizer* scrollSizer = new wxBoxSizer(wxVERTICAL);
    m_gridSizer = new wxWrapSizer(wxHORIZONTAL);
    scrollSizer->Add(m_gridSizer, 0, wxEXPAND | wxALL, 20);
    m_scrollWin->SetSizer(scrollSizer);
    
    mainSizer->Add(m_scrollWin, 1, wxEXPAND);
    SetSizer(mainSizer);
    
    Bind(wxEVT_SIZE, &Corkboard::OnSize, this);
    m_backBtn->Bind(wxEVT_BUTTON, &Corkboard::OnBackClick, this);
}

void Corkboard::OnSize(wxSizeEvent& event) {
    Layout();
    m_scrollWin->Layout();
    m_scrollWin->FitInside();
    event.Skip();
}

void Corkboard::OnBackClick(wxCommandEvent& WXUNUSED(event)) {
    if (m_activeFolderId.IsEmpty() || !m_projectManager->IsProjectOpen()) return;
    
    BinderNode* parentNode = m_projectManager->FindParentNode(m_projectManager->GetRootNode(), m_activeFolderId);
    if (parentNode) {
        m_mainFrame->OnBinderItemActivated(parentNode->id);
    }
}

void Corkboard::LoadFolder(const wxString& folderId) {
    m_activeFolderId = folderId;
    RefreshBoard();
}

void Corkboard::RefreshBoard() {
    m_gridSizer->Clear(true);
    
    if (!m_projectManager->IsProjectOpen() || m_activeFolderId.IsEmpty()) {
        m_folderLabel->SetLabel("Nenhum projeto ou diretório carregado");
        m_backBtn->Enable(false);
        m_scrollWin->Layout();
        m_scrollWin->FitInside();
        return;
    }
    
    BinderNode* folderNode = m_projectManager->FindNode(m_activeFolderId);
    if (!folderNode) {
        m_folderLabel->SetLabel("Diretório não encontrado");
        m_backBtn->Enable(false);
        m_scrollWin->Layout();
        m_scrollWin->FitInside();
        return;
    }
    
    // Atualiza o título do topo
    m_folderLabel->SetLabel("Pasta: " + folderNode->name);
    
    // Habilita o botão de voltar se não estivermos na raiz absoluta do projeto
    BinderNode* parentNode = m_projectManager->FindParentNode(m_projectManager->GetRootNode(), m_activeFolderId);
    m_backBtn->Enable(parentNode != nullptr && m_activeFolderId != "root");
    
    // Desenha fichas normais
    for (auto child : folderNode->children) {
        CorkboardCard* card = new CorkboardCard(m_scrollWin, m_projectManager, m_mainFrame, child->id);
        m_gridSizer->Add(card, 0, wxALL, 10);
    }
    
    // Adiciona o cartão especial "+" de adição de cena no final do grid
    if (folderNode->type == "manuscript" || folderNode->type == "chapter" || folderNode->type == "part" ||
        folderNode->type == "folder" || folderNode->type == "notes" || folderNode->type == "research" ||
        folderNode->type == "notes_root" || folderNode->type == "research_root") {
        CorkboardAddCard* addCard = new CorkboardAddCard(m_scrollWin, m_projectManager, m_mainFrame, m_activeFolderId);
        m_gridSizer->Add(addCard, 0, wxALL, 10);
    }
    
    m_scrollWin->Layout();
    m_scrollWin->FitInside();
}

bool Corkboard::ProcessCardDrop(const wxPoint& clientPos, const wxString& draggedNodeId) {
    if (m_activeFolderId.IsEmpty()) return false;
    
    int realX = clientPos.x;
    int realY = clientPos.y;
    
    std::vector<std::pair<CorkboardCard*, int>> otherCards;
    int originalIndex = -1;
    int idx = 0;
    
    wxWindowList& children = m_scrollWin->GetChildren();
    for (auto child : children) {
        CorkboardCard* card = wxDynamicCast(child, CorkboardCard);
        if (card) {
            if (card->GetNodeId() == draggedNodeId) {
                originalIndex = idx;
            } else {
                otherCards.push_back({card, idx});
            }
            idx++;
        }
    }
    
    if (otherCards.empty()) return false;
    
    CorkboardCard* closestCard = nullptr;
    int closestOriginalIdx = -1;
    double minDistanceSq = -1.0;
    
    for (const auto& pair : otherCards) {
        CorkboardCard* card = pair.first;
        wxRect rect = card->GetRect();
        double cx = rect.x + rect.width / 2.0;
        double cy = rect.y + rect.height / 2.0;
        double dx = realX - cx;
        double dy = realY - cy;
        double distSq = dx * dx + dy * dy;
        if (minDistanceSq < 0 || distSq < minDistanceSq) {
            minDistanceSq = distSq;
            closestCard = card;
            closestOriginalIdx = pair.second;
        }
    }
    
    if (closestCard) {
        int otherIdx = -1;
        for (int i = 0; i < (int)otherCards.size(); ++i) {
            if (otherCards[i].first == closestCard) {
                otherIdx = i;
                break;
            }
        }
        
        if (otherIdx != -1) {
            wxRect rect = closestCard->GetRect();
            double cx = rect.x + rect.width / 2.0;
            double cy = rect.y + rect.height / 2.0;
            
            bool isBefore = false;
            if (realY < rect.y) {
                isBefore = true;
            } else if (realY > rect.y + rect.height) {
                isBefore = false;
            } else {
                isBefore = (realX < cx);
            }
            
            int targetIndex = isBefore ? otherIdx : (otherIdx + 1);
            if (originalIndex != -1 && originalIndex == targetIndex) {
                return false;
            }
            
            if (m_projectManager->ReorderChildren(m_activeFolderId, draggedNodeId, targetIndex)) {
                m_projectManager->SaveProject();
                m_mainFrame->RefreshBinder();
                CallAfter(&Corkboard::RefreshBoard);
                return true;
            }
        }
    }
    return false;
}
