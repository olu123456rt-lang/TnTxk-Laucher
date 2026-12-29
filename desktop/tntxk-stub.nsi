Unicode True
Name "TnTxk Launcher"
OutFile "staging/TnTxkLauncher.exe"
Icon "../public/tntxk-logo.ico"
SilentInstall silent
AutoCloseWindow true
RequestExecutionLevel user
SetCompressor /SOLID lzma

VIProductVersion "2.3.32.0"
VIAddVersionKey "ProductName" "TnTxk Launcher"
VIAddVersionKey "CompanyName" "luigifgiko"
VIAddVersionKey "FileDescription" "TnTxk Launcher"
VIAddVersionKey "FileVersion" "2.3.32.0"
VIAddVersionKey "ProductVersion" "2.3.32"

Section "Launch"
  SetOutPath "$EXEDIR"
  Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "$EXEDIR\launch-tntxk.ps1"'
SectionEnd
