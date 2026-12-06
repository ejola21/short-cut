# 설치 묶음 서명과 공증

`pnpm build` 후 `pnpm --filter @short-cut/desktop package:local`을 실행한다. 개발 배포 설정은 macOS에서 계정 없는 애드혹 서명을 사용한다. 아래 검사에는 가입 정보가 필요 없다.

```sh
node tools/release/sign.cjs verify release/mac-arm64/short-cut.app
```

검사는 앱과 내장 실행 파일, 동적 라이브러리 서명을 확인한다. Windows에서는 SDK의 SignTool이 설치된 상태에서 `node tools/release/sign.cjs verify release/win-unpacked release/short-cut-0.1.0-x64.exe`를 실행한다. `signtool.exe` 경로가 등록되지 않았다면 `SHORTCUT_SIGNTOOL`에 절대 경로를 지정한다. 서명이 없는 Windows 개발 묶음은 검사에서 실패하는 것이 정상이다. [electron-builder v26 Windows 옵션](https://www.electron.build/v26/docs/api/app-builder-lib.interface.windowsconfiguration/)

## macOS 출시 빌드

1. Apple Developer Program 팀에서 **Developer ID Application** 인증서를 발급한다. 개인 키를 포함해 빌드 전용 키체인에 가져온다. `SHORTCUT_MAC_IDENTITY`에는 키체인에서 보이는 인증서 식별 이름 또는 해시를 지정한다.
2. 빌드 키체인에 공증용 자격 증명을 저장한다. Apple ID, 앱 전용 암호와 팀 ID 또는 공증 권한이 있는 App Store Connect API 키를 쓴다. 대화형으로 저장하려면 `xcrun notarytool store-credentials short-cut-notary`를 실행한다. `SHORTCUT_NOTARY_PROFILE=short-cut-notary`를 지정한다.
3. `SHORTCUT_RELEASE_SIGN=1`을 설정하고 설치 묶음을 만든다. 내장 ffmpeg·ffprobe·whisper-cli와 dylib를 먼저 서명한다. 앱과 Electron 자식 프로세스는 hardened runtime으로 서명하며, 앱을 공증한 뒤 티켓을 스테이플한다.
4. `node tools/release/sign.cjs verify release/mac-arm64/short-cut.app --stapled`로 서명, Gatekeeper 및 공증 티켓을 검사한다.

인증서와 개인 키, 앱 전용 암호, API 키 본문은 빌드 키체인 또는 CI 비밀 저장소에서 관리한다. 빌드 출력에는 환경 변수의 실제 값을 적지 않는다. [Apple 공증 자동화](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow)

## Windows 출시 빌드

1. Azure Artifact Signing 계정과 검증이 끝난 공개 신뢰 인증서 프로필을 준비한다. 빌드 주체에 **Artifact Signing Certificate Profile Signer** 역할을 부여한다.
2. `SHORTCUT_AZURE_ENDPOINT`에 리전 주소, `SHORTCUT_AZURE_ACCOUNT`에 계정 이름, `SHORTCUT_AZURE_PROFILE`에 인증서 프로필 이름, `SHORTCUT_AZURE_PUBLISHER`에 인증서의 게시자 이름을 정확히 지정한다.
3. CI의 워크로드 ID를 쓰거나, 서비스 주체를 쓸 경우 `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`을 CI 비밀로 주입한다. Windows SDK의 SignTool과 Microsoft 안내에 따라 Artifact Signing 도구를 준비한다.
4. `SHORTCUT_RELEASE_SIGN=1`로 빌드한다. Windows 앱 디렉터리의 EXE·DLL과 NSIS 설치 파일을 빌드 과정에서 확인한다. Windows 실기에서 사용자 단위 설치와 SmartScreen 동작을 확인한다. [Microsoft Artifact Signing 도구 연결](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations)

Windows 설치 파일은 Windows x64에서 만든다. [Windows 점검 키트](../windows-check.md)에서 확인한 `ffmpeg.exe`, `ffprobe.exe`, `whisper-cli.exe`와 해당 DLL을 `native/win32-x64/`에 두고 출처, 버전, 빌드 설정을 네이티브 매니페스트에 기록한다. MediaPipe WASM과 추적 모델도 준비한다. 매니페스트에 자리표시자를 그대로 넣지 말고, 아래 인수에 사용한 도구의 값을 넣는다.

```powershell
node tools/native/manifest.mjs native win32-x64 $WhisperVersion $WhisperSource $WhisperFlags $FfmpegVersion $FfmpegSource $FfmpegFlags
pnpm build
pnpm --filter @short-cut/desktop package:local --win nsis --x64
```

계정 없는 macOS CI는 `.github/workflows/release-verify.yml`을 수동 실행한다. 설치 묶음 서명 검사까지 실행한다.
