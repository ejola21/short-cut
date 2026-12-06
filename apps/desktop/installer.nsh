!macro customUnInstall
  ${ifNot} ${isUpdated}
    SetShellVarContext current
    IfFileExists "$APPDATA\short-cut\model-directory.txt" 0 shortcut_models_done
    FileOpen $0 "$APPDATA\short-cut\model-directory.txt" r
    IfErrors shortcut_models_done
    FileRead $0 $1
    FileClose $0
    StrCmp $1 "" shortcut_models_done
    IfFileExists "$1\ggml-medium.bin" shortcut_models_ask
    IfFileExists "$1\ggml-small.bin" shortcut_models_ask
    IfFileExists "$1\ggml-medium.bin.part" shortcut_models_ask
    IfFileExists "$1\ggml-small.bin.part" shortcut_models_ask shortcut_models_done
    shortcut_models_ask:
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "받아쓰기 모델도 지울까요? 프로젝트와 완성 파일은 남습니다." /SD IDNO IDNO shortcut_models_done
      Delete "$1\ggml-medium.bin"
      Delete "$1\ggml-small.bin"
      Delete "$1\ggml-medium.bin.part"
      Delete "$1\ggml-small.bin.part"
    shortcut_models_done:
  ${endIf}
!macroend
