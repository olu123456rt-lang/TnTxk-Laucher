; Mensagens em Português do Brasil para o assistente de instalação TnTxkLauncher-setup.exe
; Seguro contra redefinição no template NSIS do electron-builder.

!macro customHeader
  !ifdef MUI_WELCOMEPAGE_TITLE
    !undef MUI_WELCOMEPAGE_TITLE
  !endif
  !define MUI_WELCOMEPAGE_TITLE "Bem-vindo ao TnTxk Launcher"

  !ifdef MUI_WELCOMEPAGE_TEXT
    !undef MUI_WELCOMEPAGE_TEXT
  !endif
  !define MUI_WELCOMEPAGE_TEXT "Este assistente vai instalar o TnTxk Launcher no seu computador com tudo pronto para jogar Minecraft Java, mods e Rádio TnTxk.\r\n\r\nNão precisa de executor separado — tudo abre direto no aplicativo."

  !ifdef MUI_FINISHPAGE_TITLE
    !undef MUI_FINISHPAGE_TITLE
  !endif
  !define MUI_FINISHPAGE_TITLE "TnTxk Launcher instalado!"

  !ifdef MUI_FINISHPAGE_TEXT
    !undef MUI_FINISHPAGE_TEXT
  !endif
  !define MUI_FINISHPAGE_TEXT "Tudo pronto! O instalador terminou de preparar o TnTxk Launcher no seu computador.\r\n\r\nPosso abrir o TnTxk Launcher para você agora?"

  !ifdef MUI_FINISHPAGE_RUN_TEXT
    !undef MUI_FINISHPAGE_RUN_TEXT
  !endif
  !define MUI_FINISHPAGE_RUN_TEXT "Sim, abrir o TnTxk Launcher agora"
!macroend

!macro customInstall
  DetailPrint "Preparando TnTxk Launcher e motor interno..."
!macroend
