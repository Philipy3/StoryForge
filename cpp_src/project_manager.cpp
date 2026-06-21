#include "project_manager.h"
#include <wx/filename.h>
#include <wx/dir.h>
#include <wx/file.h>
#include <wx/datetime.h>
#include <wx/utils.h>

ProjectManager::ProjectManager()
    : m_rootNode(nullptr), m_sessionTargetWords(500), m_sessionTimerSeconds(1500) {
}

ProjectManager::~ProjectManager() {
    Clear();
}

void ProjectManager::Clear() {
    if (m_rootNode) {
        delete m_rootNode;
        m_rootNode = nullptr;
    }
    m_projectPath.Clear();
    m_projectName.Clear();
}

wxString ProjectManager::GenerateUniqueId() {
    wxLongLong ms = wxDateTime::UNow().GetValue();
    int randVal = rand() % 1000;
    return wxString::Format("%s_%d", ms.ToString(), randVal);
}

wxString ProjectManager::GetNodeFilePath(const wxString& nodeId) {
    if (m_projectPath.IsEmpty()) return "";
    return m_projectPath + wxFileName::GetPathSeparator() + "files" + wxFileName::GetPathSeparator() + nodeId + ".xml";
}

BinderNode* ProjectManager::FindNode(const wxString& id) {
    if (!m_rootNode) return nullptr;
    if (m_rootNode->id == id) return m_rootNode;
    return FindNodeRecursive(m_rootNode, id);
}

BinderNode* ProjectManager::FindNodeRecursive(BinderNode* current, const wxString& id) {
    for (auto child : current->children) {
        if (child->id == id) return child;
        BinderNode* found = FindNodeRecursive(child, id);
        if (found) return found;
    }
    return nullptr;
}

bool ProjectManager::AddNode(const wxString& parentId, BinderNode* child) {
    BinderNode* parent = FindNode(parentId);
    if (!parent) return false;
    parent->children.push_back(child);
    
    // Se o filho for uma cena ou ficha que edita texto, cria o arquivo XML correspondente
    if (child->type == "scene" || child->type == "character" || child->type == "location" || child->type == "note") {
        wxString xmlPath = GetNodeFilePath(child->id);
        if (!wxFileExists(xmlPath)) {
            // Cria arquivo XML vazio
            wxFile file(xmlPath, wxFile::write);
            if (file.IsOpened()) {
                file.Close();
            }
        }
    }
    return true;
}

bool ProjectManager::DeleteNode(const wxString& id) {
    if (!m_rootNode) return false;
    if (m_rootNode->id == id) return false; // Não pode deletar a raiz
    return DeleteNodeRecursive(m_rootNode, id);
}

bool ProjectManager::DeleteNodeRecursive(BinderNode* parent, const wxString& id) {
    for (auto it = parent->children.begin(); it != parent->children.end(); ++it) {
        if ((*it)->id == id) {
            // Remove o arquivo XML associado
            wxString xmlPath = GetNodeFilePath(id);
            if (wxFileExists(xmlPath)) {
                wxRemoveFile(xmlPath);
            }
            
            delete *it;
            parent->children.erase(it);
            return true;
        }
        if (DeleteNodeRecursive(*it, id)) {
            return true;
        }
    }
    return false;
}

bool ProjectManager::NewProject(const wxString& folderPath, const wxString& name) {
    Clear();
    
    wxString projectDir = folderPath;
    if (!projectDir.EndsWith(".forge")) {
        projectDir = folderPath + wxFileName::GetPathSeparator() + name + ".forge";
    }
    m_projectPath = projectDir;
    m_projectName = name;
    
    // Cria os diretórios necessários
    wxFileName::Mkdir(m_projectPath, wxS_DIR_DEFAULT, wxPATH_MKDIR_FULL);
    wxFileName::Mkdir(m_projectPath + wxFileName::GetPathSeparator() + "files", wxS_DIR_DEFAULT, wxPATH_MKDIR_FULL);
    wxFileName::Mkdir(m_projectPath + wxFileName::GetPathSeparator() + "snapshots", wxS_DIR_DEFAULT, wxPATH_MKDIR_FULL);
    
    // Cria árvore de nós iniciais padrão
    m_rootNode = new BinderNode();
    m_rootNode->id = "root";
    m_rootNode->name = name;
    m_rootNode->type = "folder";
    
    // 1. Pasta Manuscrito
    BinderNode* manuscript = new BinderNode();
    manuscript->id = "manuscript_root";
    manuscript->name = "Manuscrito";
    manuscript->type = "manuscript";
    m_rootNode->children.push_back(manuscript);
    
    // 1.1 Capítulo Padrão
    BinderNode* chapter1 = new BinderNode();
    chapter1->id = "chapter_1";
    chapter1->name = "Capítulo 1";
    chapter1->type = "chapter";
    manuscript->children.push_back(chapter1);
    
    // 1.1.1 Cena Padrão
    BinderNode* scene1 = new BinderNode();
    scene1->id = GenerateUniqueId();
    scene1->name = "Cena Sem Título";
    scene1->type = "scene";
    scene1->status = "Esboço";
    scene1->pov = "POV";
    scene1->summary = "Escreva aqui o resumo desta cena para o Corkboard...";
    chapter1->children.push_back(scene1);
    
    // Cria arquivo XML inicial para a cena
    wxString xmlPath = GetNodeFilePath(scene1->id);
    wxFile file(xmlPath, wxFile::write);
    if (file.IsOpened()) {
        file.Write("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<richtext version=\"1.0.0.0\">\n  <paragraph>\n    <text>Escreva seu texto aqui...</text>\n  </paragraph>\n</richtext>");
        file.Close();
    }
    
    // 2. Pasta Personagens
    BinderNode* chars = new BinderNode();
    chars->id = "characters_root";
    chars->name = "Personagens";
    chars->type = "characters";
    m_rootNode->children.push_back(chars);
    
    // 3. Pasta Locais
    BinderNode* locs = new BinderNode();
    locs->id = "locations_root";
    locs->name = "Locais";
    locs->type = "locations";
    m_rootNode->children.push_back(locs);
    
    // 4. Pasta Pesquisa
    BinderNode* research = new BinderNode();
    research->id = "research_root";
    research->name = "Pesquisa";
    research->type = "research";
    m_rootNode->children.push_back(research);
    
    // 5. Pasta Notas
    BinderNode* notes = new BinderNode();
    notes->id = "notes_root";
    notes->name = "Notas";
    notes->type = "notes";
    m_rootNode->children.push_back(notes);
    
    return SaveProject();
}

bool ProjectManager::LoadProject(const wxString& folderPath) {
    Clear();
    m_projectPath = folderPath;
    
    // Garante que os subdiretórios existam
    wxFileName::Mkdir(m_projectPath + wxFileName::GetPathSeparator() + "files", wxS_DIR_DEFAULT, wxPATH_MKDIR_FULL);
    wxFileName::Mkdir(m_projectPath + wxFileName::GetPathSeparator() + "snapshots", wxS_DIR_DEFAULT, wxPATH_MKDIR_FULL);
    
    wxString xmlPath = m_projectPath + wxFileName::GetPathSeparator() + "project.xml";
    if (!wxFileExists(xmlPath)) {
        return false;
    }
    
    wxXmlDocument doc;
    if (!doc.Load(xmlPath)) {
        return false;
    }
    
    wxXmlNode* root = doc.GetRoot();
    if (!root || root->GetName() != "project") {
        return false;
    }
    
    m_projectName = root->GetAttribute("name", "Sem Nome");
    
    // Carrega sessões
    wxXmlNode* sessNode = root->GetChildren();
    while (sessNode) {
        if (sessNode->GetName() == "sessions") {
            wxString tw = sessNode->GetAttribute("target_words", "500");
            wxString ts = sessNode->GetAttribute("timer_seconds", "1500");
            m_sessionTargetWords = wxAtoi(tw);
            m_sessionTimerSeconds = wxAtoi(ts);
        }
        else if (sessNode->GetName() == "binder") {
            wxXmlNode* binderRootXml = sessNode->GetChildren();
            if (binderRootXml && binderRootXml->GetName() == "node") {
                m_rootNode = ParseXmlNode(binderRootXml);
            }
        }
        sessNode = sessNode->GetNext();
    }
    
    // Garante que pelo menos temos um nó raiz válido se estiver vazio
    if (!m_rootNode) {
        m_rootNode = new BinderNode();
        m_rootNode->id = "root";
        m_rootNode->name = m_projectName;
        m_rootNode->type = "folder";
    }
    
    return true;
}

BinderNode* ProjectManager::ParseXmlNode(wxXmlNode* xmlNode) {
    BinderNode* bNode = new BinderNode();
    bNode->id = xmlNode->GetAttribute("id");
    bNode->name = xmlNode->GetAttribute("name");
    bNode->type = xmlNode->GetAttribute("type");
    bNode->status = xmlNode->GetAttribute("status", "Sem Status");
    bNode->pov = xmlNode->GetAttribute("pov", "");
    bNode->characters = xmlNode->GetAttribute("characters", "");
    bNode->location = xmlNode->GetAttribute("location", "");
    bNode->date = xmlNode->GetAttribute("date", "");
    bNode->summary = xmlNode->GetAttribute("summary", "");
    
    wxXmlNode* xmlChild = xmlNode->GetChildren();
    while (xmlChild) {
        if (xmlChild->GetName() == "node") {
            bNode->children.push_back(ParseXmlNode(xmlChild));
        }
        xmlChild = xmlChild->GetNext();
    }
    
    return bNode;
}

bool ProjectManager::SaveProject() {
    if (m_projectPath.IsEmpty() || !m_rootNode) return false;
    
    wxString xmlPath = m_projectPath + wxFileName::GetPathSeparator() + "project.xml";
    
    wxXmlDocument doc;
    wxXmlNode* root = new wxXmlNode(wxXML_ELEMENT_NODE, "project");
    root->AddAttribute("name", m_projectName);
    
    // Salva metadados de sessões
    wxXmlNode* sessNode = new wxXmlNode(wxXML_ELEMENT_NODE, "sessions");
    sessNode->AddAttribute("target_words", wxString::Format("%d", m_sessionTargetWords));
    sessNode->AddAttribute("timer_seconds", wxString::Format("%d", m_sessionTimerSeconds));
    root->AddChild(sessNode);
    
    // Salva a estrutura do Binder
    wxXmlNode* binderNode = new wxXmlNode(wxXML_ELEMENT_NODE, "binder");
    binderNode->AddChild(CreateXmlNode(m_rootNode));
    root->AddChild(binderNode);
    
    doc.SetRoot(root);
    return doc.Save(xmlPath);
}

wxXmlNode* ProjectManager::CreateXmlNode(BinderNode* bNode) {
    wxXmlNode* xmlNode = new wxXmlNode(wxXML_ELEMENT_NODE, "node");
    xmlNode->AddAttribute("id", bNode->id);
    xmlNode->AddAttribute("name", bNode->name);
    xmlNode->AddAttribute("type", bNode->type);
    
    if (!bNode->status.IsEmpty()) xmlNode->AddAttribute("status", bNode->status);
    if (!bNode->pov.IsEmpty()) xmlNode->AddAttribute("pov", bNode->pov);
    if (!bNode->characters.IsEmpty()) xmlNode->AddAttribute("characters", bNode->characters);
    if (!bNode->location.IsEmpty()) xmlNode->AddAttribute("location", bNode->location);
    if (!bNode->date.IsEmpty()) xmlNode->AddAttribute("date", bNode->date);
    if (!bNode->summary.IsEmpty()) xmlNode->AddAttribute("summary", bNode->summary);
    
    for (auto child : bNode->children) {
        xmlNode->AddChild(CreateXmlNode(child));
    }
    
    return xmlNode;
}

BinderNode* ProjectManager::FindParentNode(BinderNode* current, const wxString& childId) {
    for (auto child : current->children) {
        if (child->id == childId) return current;
        BinderNode* parent = FindParentNode(child, childId);
        if (parent) return parent;
    }
    return nullptr;
}

bool ProjectManager::MoveNode(const wxString& nodeId, const wxString& newParentId) {
    if (!m_rootNode) return false;
    if (nodeId == newParentId) return false;
    
    BinderNode* nodeToMove = FindNode(nodeId);
    if (!nodeToMove) return false;
    
    // Evita mover um nó para dentro de si mesmo ou de um de seus descendentes
    if (FindNodeRecursive(nodeToMove, newParentId) != nullptr) {
        return false;
    }
    
    BinderNode* parent = (m_rootNode->id == nodeId) ? nullptr : FindParentNode(m_rootNode, nodeId);
    if (!parent) return false; // Não pode mover a raiz ou pai não encontrado
    
    // Encontra o novo pai
    BinderNode* newParent = FindNode(newParentId);
    if (!newParent) return false;
    
    // Remove o nó da lista de filhos do pai
    for (auto it = parent->children.begin(); it != parent->children.end(); ++it) {
        if ((*it)->id == nodeId) {
            parent->children.erase(it);
            break;
        }
    }
    
    newParent->children.push_back(nodeToMove);
    return true;
}

bool ProjectManager::ReorderChildren(const wxString& parentId, const wxString& childId, int newIndex) {
    BinderNode* parent = FindNode(parentId);
    if (!parent) return false;
    
    BinderNode* childToMove = nullptr;
    for (auto it = parent->children.begin(); it != parent->children.end(); ++it) {
        if ((*it)->id == childId) {
            childToMove = *it;
            parent->children.erase(it);
            break;
        }
    }
    
    if (!childToMove) return false;
    
    if (newIndex < 0) newIndex = 0;
    if (newIndex > (int)parent->children.size()) newIndex = parent->children.size();
    
    parent->children.insert(parent->children.begin() + newIndex, childToMove);
    return true;
}
