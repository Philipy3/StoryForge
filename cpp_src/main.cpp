#include <wx/wxprec.h>
#ifndef WX_PRECOMP
    #include <wx/wx.h>
#endif
#include "main_frame.h"
#include <wx/richtext/richtextbuffer.h>
#include <wx/richtext/richtextxml.h>
#include <wx/richtext/richtexthtml.h>

#ifdef __WXMSW__
#include <wx/msw/ole/oleutils.h>
#endif

class StoryForgeApp : public wxApp {
public:
    virtual bool OnInit() override {
#ifdef __WXMSW__
        wxOleInitialize();
#endif
        // Inicializa controles ricos de imagem (opcional, bom para suporte a imagens)
        wxInitAllImageHandlers();
        
        // Inicializa os handlers de formato de RichText
        wxRichTextBuffer::AddHandler(new wxRichTextXMLHandler);
        wxRichTextBuffer::AddHandler(new wxRichTextHTMLHandler);
        
        MainFrame* frame = new MainFrame("StoryForge");
        frame->Show(true);
        return true;
    }
};

wxIMPLEMENT_APP(StoryForgeApp);
