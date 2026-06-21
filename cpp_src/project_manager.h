#pragma once
#include <wx/string.h>
#include <vector>
#include <wx/xml/xml.h>

struct BinderNode {
    wxString id;
    wxString name;
    wxString type;       // "manuscript", "part", "chapter", "scene", "character", "location", "research", "note", "folder"
    wxString status;     // "Sem Status", "Esboço", "Primeira Versão", "Revisado", "Concluído"
    wxString pov;
    wxString characters; // Nomes separados por vírgula
    wxString location;
    wxString date;       // Data cronológica para a Linha do Tempo
    wxString summary;    // Resumo/Sinopse (Index Card no Corkboard)

    std::vector<BinderNode*> children;

    ~BinderNode() {
        for (auto child : children) {
            delete child;
        }
    }
};

class ProjectManager {
private:
    wxString m_projectPath;
    wxString m_projectName;
    BinderNode* m_rootNode;

    // Sessões de escrita
    int m_sessionTargetWords;
    int m_sessionTimerSeconds;

    void Clear();
    BinderNode* ParseXmlNode(wxXmlNode* xmlNode);
    wxXmlNode* CreateXmlNode(BinderNode* binderNode);
    BinderNode* FindNodeRecursive(BinderNode* current, const wxString& id);
    bool DeleteNodeRecursive(BinderNode* parent, const wxString& id);

public:
    ProjectManager();
    ~ProjectManager();
    bool MoveNode(const wxString& nodeId, const wxString& newParentId);
    bool ReorderChildren(const wxString& parentId, const wxString& childId, int newIndex);

    bool IsProjectOpen() const { return !m_projectPath.IsEmpty(); }
    wxString GetProjectPath() const { return m_projectPath; }
    wxString GetProjectName() const { return m_projectName; }
    BinderNode* GetRootNode() { return m_rootNode; }

    bool NewProject(const wxString& folderPath, const wxString& name);
    bool LoadProject(const wxString& folderPath);
    bool SaveProject();

    BinderNode* FindNode(const wxString& id);
    bool AddNode(const wxString& parentId, BinderNode* child);
    bool DeleteNode(const wxString& id);

    wxString GetNodeFilePath(const wxString& nodeId);
    
    BinderNode* FindParentNode(BinderNode* current, const wxString& childId);
    
    int GetSessionTargetWords() const { return m_sessionTargetWords; }
    void SetSessionTargetWords(int words) { m_sessionTargetWords = words; }
    int GetSessionTimerSeconds() const { return m_sessionTimerSeconds; }
    void SetSessionTimerSeconds(int secs) { m_sessionTimerSeconds = secs; }

    wxString GenerateUniqueId();
};
