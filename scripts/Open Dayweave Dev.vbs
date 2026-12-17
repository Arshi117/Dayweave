Set shell = CreateObject("WScript.Shell")
Set files = CreateObject("Scripting.FileSystemObject")
' This launcher lives in scripts\; the project root is its parent folder.
root = files.GetParentFolderName(files.GetParentFolderName(WScript.ScriptFullName))
shell.CurrentDirectory = root
shell.Run "node.exe """ & root & "\scripts\dev-launcher.cjs""", 0, False
