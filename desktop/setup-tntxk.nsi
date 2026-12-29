Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"

!define APP_NAME "TnTxk Launcher"
!define APP_VERSION "2.3.34"
!define APP_PUBLISHER "luigifgiko"
!define APP_EXE "TnTxkLauncher.exe"

Name "${APP_NAME} v${APP_VERSION}"
OutFile "../installers/TnTxkLauncher-${APP_VERSION}-setup.exe"
InstallDir "$LOCALAPPDATA\TnTxk Launcher"
InstallDirRegKey HKCU "Software\TnTxkLauncher" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma

VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName" "${APP_NAME}"
VIAddVersionKey "CompanyName" "${APP_PUBLISHER}"
VIAddVersionKey "LegalCopyright" "${APP_PUBLISHER}"
VIAddVersionKey "FileDescription" "Instalador do ${APP_NAME}"
VIAddVersionKey "FileVersion" "${APP_VERSION}.0"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"

!define MUI_ICON "../public/tntxk-logo.ico"
!define MUI_UNICON "../public/tntxk-logo.ico"
!define MUI_ABORTWARNING

; Tela 1: Boas-vindas (PT-BR)
!define MUI_WELCOMEPAGE_TITLE "Bem-vindo ao TnTxk Launcher"
!define MUI_WELCOMEPAGE_TEXT "Este assistente vai instalar o TnTxk Launcher v${APP_VERSION} no seu computador.$\r$\n$\r$\nTudo já vem incluso no instalador: launcher completo, editor de skins, mods Modrinth/CurseForge, Rádio TnTxk e motor interno embutido (Node.js) — sem precisar de executor separado."
!insertmacro MUI_PAGE_WELCOME

; Tela 2: Escolha da pasta
!insertmacro MUI_PAGE_DIRECTORY

; Tela 3: Barra de carregamento / instalação
!define MUI_INSTFILESPAGE_FINISHHEADER_TEXT "Instalação concluída!"
!define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "Todos os arquivos do TnTxk Launcher foram instalados."
!insertmacro MUI_PAGE_INSTFILES

; Tela 4: Pergunta final para abrir o launcher (igual ao SKLauncher)
!define MUI_FINISHPAGE_TITLE "TnTxk Launcher instalado!"
!define MUI_FINISHPAGE_TEXT "Tudo pronto! O instalador terminou de preparar o TnTxk Launcher no seu computador.$\r$\n$\r$\nPosso abrir o TnTxk Launcher para você agora?"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Sim, abrir o TnTxk Launcher agora"
!insertmacro MUI_PAGE_FINISH

; Desinstalador
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "PortugueseBR"

Section "Instalar TnTxk Launcher" SecMain
  SectionIn RO

  ; Fecha instância anterior caso esteja atualizando
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM TnTxkLauncher.exe'

  SetOutPath "$INSTDIR"

  DetailPrint "Copiando executável principal e ícone oficial..."
  File "staging/TnTxkLauncher.exe"
  File "launch-tntxk.vbs"
  File "launch-tntxk.ps1"
  File "../public/tntxk-logo.ico"
  File "../public/version.json"

  DetailPrint "Instalando motor JavaScript embutido (Node.js 20)..."
  SetOutPath "$INSTDIR\runtime"
  File "vendor/node.exe"

  DetailPrint "Instalando servidor interno do TnTxk Launcher..."
  SetOutPath "$INSTDIR\app-server"
  File /r "staging/app-server/*.*"

  DetailPrint "Instalando interface e Rádio TnTxk..."
  SetOutPath "$INSTDIR\app-dist"
  File /r "staging/app-dist/*.*"

  SetOutPath "$INSTDIR"

  DetailPrint "Criando atalhos na Área de Trabalho e Menu Iniciar..."
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\tntxk-logo.ico" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\Desinstalar ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\tntxk-logo.ico" 0
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\tntxk-logo.ico" 0

  WriteRegStr HKCU "Software\TnTxkLauncher" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "DisplayIcon" "$INSTDIR\tntxk-logo.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher" "NoRepair" 1

  WriteUninstaller "$INSTDIR\Uninstall.exe"
  DetailPrint "TnTxk Launcher pronto para abrir!"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APP_NAME}"
  RMDir /r "$INSTDIR\app-dist"
  RMDir /r "$INSTDIR\app-server"
  RMDir /r "$INSTDIR\runtime"
  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\launch-tntxk.vbs"
  Delete "$INSTDIR\launch-tntxk.ps1"
  Delete "$INSTDIR\tntxk-logo.ico"
  Delete "$INSTDIR\version.json"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\TnTxkLauncher"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\TnTxkLauncher"
SectionEnd
