; Takes the Electron version (0.1.x) away before this one is installed (DW-038, D-02). Its uninstaller
; removes shortcuts by name, so run later it would take this version's away. What the user made there
; stays in %APPDATA%\dayweave-desktop; this version takes it over at its first start (src/old/).

!define OLD_ID "82620c79-d50e-5907-816d-d7406b18dcdf"
!define OLD_UNINSTALLER "Uninstall Dayweave.exe"
; Everything that version puts beside its program. Its uninstaller deletes the whole folder, so with
; anything else in there it must not run.
!define OLD_FILES "|Dayweave.exe|LICENSE.electron.txt|LICENSES.chromium.html|${OLD_UNINSTALLER}|chrome_100_percent.pak|chrome_200_percent.pak|d3dcompiler_47.dll|dxcompiler.dll|dxil.dll|ffmpeg.dll|icudtl.dat|libEGL.dll|libGLESv2.dll|locales|resources|resources.pak|snapshot_blob.bin|uninstallerIcon.ico|v8_context_snapshot.bin|vk_swiftshader.dll|vk_swiftshader_icd.json|vulkan-1.dll|"

!macro OLD_STOP CHINESE ENGLISH
  ${If} $LANGUAGE == 2052
    MessageBox MB_OK|MB_ICONEXCLAMATION "${CHINESE}" /SD IDOK
  ${Else}
    MessageBox MB_OK|MB_ICONEXCLAMATION "${ENGLISH}" /SD IDOK
  ${EndIf}
  SetErrorLevel 2
  Quit
!macroend

!macro NSIS_HOOK_PREINSTALL
  Push $R0
  Push $R1
  Push $R2
  Push $R3
  ReadRegStr $R0 HKCU "Software\${OLD_ID}" "InstallLocation"
  ${If} $R0 != ""
  ${AndIf} ${FileExists} "$R0\${OLD_UNINSTALLER}"
    FindFirst $R1 $R2 "$R0\*.*"
    ${DoWhile} $R2 != ""
      ${If} $R2 != "."
      ${AndIf} $R2 != ".."
        ${StrLoc} $R3 "${OLD_FILES}" "|$R2|" ">"
        ${If} $R3 == ""
          FindClose $R1
          !insertmacro OLD_STOP "旧版 Dayweave 的文件夹里有别的东西：$\r$\n$R0\$R2$\r$\n$\r$\n请先把它移到别处，再安装。" "There is something else in the folder of the old Dayweave:$\r$\n$R0\$R2$\r$\n$\r$\nPlease move it somewhere else first."
        ${EndIf}
      ${EndIf}
      FindNext $R1 $R2
    ${Loop}
    FindClose $R1
    DetailPrint "Dayweave 0.1"
    ; From a copy, as it cannot delete itself; `--updated` puts everything back if a file is in use.
    CopyFiles /SILENT "$R0\${OLD_UNINSTALLER}" "$PLUGINSDIR\old-uninstaller.exe"
    ClearErrors
    ExecWait '"$PLUGINSDIR\old-uninstaller.exe" /S /KEEP_APP_DATA /currentuser --updated _?=$R0' $R3
    ${If} ${Errors}
    ${OrIf} $R3 != 0
      !insertmacro OLD_STOP "旧版 Dayweave 没能卸载。请先退出它，再安装。" "The old Dayweave could not be removed. Please quit it and try again."
    ${EndIf}
  ${EndIf}
  Pop $R3
  Pop $R2
  Pop $R1
  Pop $R0
!macroend
