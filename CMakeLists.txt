cmake_minimum_required(VERSION 3.15)
project(StoryForge VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_POLICY_VERSION_MINIMUM "3.5")
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Configurações do wxWidgets
set(wxBUILD_SHARED OFF CACHE BOOL "Build wxWidgets as static libraries" FORCE)
set(wxBUILD_SAMPLES OFF CACHE BOOL "Disable wxWidgets samples" FORCE)
set(wxBUILD_TESTS OFF CACHE BOOL "Disable wxWidgets tests" FORCE)
set(wxBUILD_DEMOS OFF CACHE BOOL "Disable wxWidgets demos" FORCE)
set(wxBUILD_INSTALL OFF CACHE BOOL "Disable wxWidgets install target" FORCE)

# Desativa módulos pesados e não utilizados para acelerar a compilação
set(wxUSE_WEBVIEW OFF CACHE BOOL "Disable webview" FORCE)
set(wxUSE_MEDIACTRL OFF CACHE BOOL "Disable media player" FORCE)
set(wxUSE_HTML ON CACHE BOOL "Enable html" FORCE)
set(wxUSE_QA OFF CACHE BOOL "Disable QA" FORCE)
set(wxUSE_RIBBON OFF CACHE BOOL "Disable ribbon" FORCE)
set(wxUSE_PROPGRID OFF CACHE BOOL "Disable property grid" FORCE)
set(wxUSE_STC OFF CACHE BOOL "Disable styled text ctrl" FORCE)
set(wxUSE_RICHTEXT ON CACHE BOOL "Enable RichText editor" FORCE)
set(wxUSE_XML ON CACHE BOOL "Enable XML" FORCE)

# Download automático do wxWidgets via FetchContent
include(FetchContent)
FetchContent_Declare(
    wxWidgets
    URL https://github.com/wxWidgets/wxWidgets/releases/download/v3.2.5/wxWidgets-3.2.5.zip
)

message(STATUS "Fazendo download/configuração do wxWidgets (isso pode demorar um pouco na primeira execução)...")
FetchContent_MakeAvailable(wxWidgets)
message(STATUS "wxWidgets configurado com sucesso!")

# Buscar arquivos fontes na pasta src/
file(GLOB SOURCES 
    "src/*.cpp"
    "src/*.h"
)

# Adicionar o executável (WIN32 para não abrir tela de terminal no Windows)
add_executable(StoryForge WIN32 ${SOURCES})

# Incluir o diretório src/ nas buscas de header
target_include_directories(StoryForge PRIVATE src)

# Linkar as bibliotecas do wxWidgets necessárias
target_link_libraries(StoryForge PRIVATE
    wx::richtext
    wx::core
    wx::xml
    wx::base
)

# Configurações adicionais de otimização para o compilador do MSVC
if(MSVC)
    target_compile_options(StoryForge PRIVATE /W3 /O2 /utf-8)
endif()
