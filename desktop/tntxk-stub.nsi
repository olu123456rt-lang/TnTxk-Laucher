Unicode True
Name "TnTxk Launcher"
OutFile "staging/TnTxkLauncher.exe"
Icon "../public/tntxk-logo.ico"
SilentInstall silent
AutoCloseWindow true
RequestExecutionLevel user
SetCompressor /SOLID lzma

VIProductVersion "2.3.34.0"
VIAddVersionKey "ProductName" "TnTxk Launcher"
VIAddVersionKey "CompanyName" "luigifgiko"
VIAddVersionKey "LegalCopyright" "luigifgiko"
VIAddVersionKey "FileDescription" "TnTxk Launcher"
VIAddVersionKey "FileVersion" "2.3.34.0"
VIAddVersionKey "ProductVersion" "2.3.34"

Section "Launch"
  SetOutPath "$EXEDIR"
  Exec '"$SYSDIR\wscript.exe" //B //NoLogo "$EXEDIR\launch-tntxk.vbs"'
SectionEnd
