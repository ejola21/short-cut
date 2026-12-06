# Windows 11에서 쇼트컷이 잘 되는지 확인하기

쇼트컷은 릴리컷을 더 쉽고 좋게 업그레이드한 앱이에요. 이 안내는 Windows에서 앱이 열리고 영상을 만들 수 있는지 확인하는 방법이에요. 준비 과정에 나오는 프로그램 이름은 그대로 따라 설치하면 돼요. 확인에는 예시 영상이 쓰여요.

1. 검사를 할 Windows 11 x64 PC에 로그인합니다. 한글 이름 계정이 있다면 그 계정으로 로그인합니다. 계정 이름과 실제 사용자 폴더 경로는 서로 다를 수 있으며, 검사에서 둘 다 확인합니다.
2. Git for Windows와 Node.js **22 LTS(22.13 이상, x64)**를 설치합니다. Node 설치 화면에 **Corepack manager**가 있으면 포함합니다. 설치 후 새 Windows PowerShell 창에서 `corepack.cmd --version`으로 확인합니다. 검사 스크립트가 Corepack을 통해 저장소에 지정된 pnpm 11.28.2를 실행하므로 pnpm을 따로 설치할 필요는 없습니다. [Git for Windows](https://git-scm.com/install/windows) · [Node.js 22 공식 설치 파일](https://nodejs.org/download/release/latest-v22.x/) · [Corepack](https://github.com/nodejs/corepack)
3. 받아쓰기까지 시험하려면 **Visual Studio 2022용 Build Tools**가 필요합니다. 이미 있으면 이 단계를 건너뜁니다. Visual Studio Installer에서 Build Tools 2022를 설치하거나 기존 설치의 **수정**을 누른 뒤 **C++를 사용한 데스크톱 개발** 워크로드를 선택합니다. **개별 구성 요소**에서 아래 세 항목이 선택돼 있는지 확인합니다. 이 준비 단계에서 Windows가 관리자 권한을 요청할 수 있습니다. 실제 검사 명령은 일반 PowerShell에서 실행합니다. [Visual Studio 2022 Build Tools](https://learn.microsoft.com/en-us/visualstudio/releases/2022/release-history) · [구성 요소 이름 및 ID](https://learn.microsoft.com/en-us/visualstudio/install/workload-component-id-vs-build-tools?view=visualstudio)

   - **MSVC v143 - VS 2022 C++ x64/x86 빌드 도구(최신)** (`Microsoft.VisualStudio.Component.VC.Tools.x86.x64`)
   - **Windows 11 SDK (10.0.26100.0)** (`Microsoft.VisualStudio.Component.Windows11SDK.26100`)
   - **MSBuild** (`Microsoft.Component.MSBuild`, 워크로드에 포함)

   CMake가 없으면 키트가 별도 설치 없이 공식 휴대용 버전을 받습니다. Vulkan 비교는 x64 SDK가 이미 설치돼 있을 때만 실행합니다. Vulkan도 시험하려면 LunarG의 Windows SDK를 먼저 설치하고 PowerShell을 다시 엽니다. SDK가 없으면 CPU 결과만 기록됩니다. [LunarG Vulkan SDK](https://vulkan.lunarg.com/sdk/home#windows)
4. Windows PowerShell에서 아래 명령으로 저장소를 내려받고 들어갑니다. 이미 받은 경우 검사 키트가 들어 있는 체크아웃 폴더에서 PowerShell을 열면 됩니다.

   ```powershell
   git clone https://github.com/ejola21/short-cut.git
   cd short-cut
   ```

   내려받은 저장소에 `tools/windows/check.ps1`이 있는지 확인합니다. 담당자가 검사 브랜치를 지정했다면 그 브랜치의 커밋을 사용합니다.
5. 저장소 폴더에서 아래 **한 명령**을 붙여넣습니다. 이 명령의 실행 정책 설정은 지금 시작하는 PowerShell 프로세스에만 적용됩니다.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\windows\check.ps1
   ```

   검사 자체는 첫 실행에 약 **20–60분**과 **8 GB**의 여유 공간을 예상합니다. 다운로드 속도와 Vulkan 빌드에 따라 더 걸릴 수 있습니다. Visual Studio Build Tools와 SDK 설치 공간은 별도입니다. 개인 영상이나 음성을 고를 필요는 없습니다.
6. 트레이 확인 질문이 나오면 작업 표시줄 오른쪽 아래의 `^`에서도 **short-cut** 아이콘을 찾습니다. 아이콘을 오른쪽 클릭하고 **창 열기**를 선택합니다. 창의 **X**를 눌러 닫은 뒤 아이콘이 남아 있는지 확인하고, 마지막으로 트레이 메뉴의 **종료**를 선택합니다. 화면에 나온 각 질문에 **예** 또는 **아니오**로 답합니다.
7. 종료 후 저장소 폴더에 생기는 **`windows-check-result.json` 한 파일만** 보내 주세요. `windows-check-result.txt`는 화면 결과를 쉽게 보는 요약입니다. JSON에 Windows 빌드와 CPU·GPU, 계정 이름, 사용자 폴더 경로, 검사 시간과 오류가 들어갑니다. 합성 영상이나 작업 폴더는 첨부하지 않습니다.

Build Tools가 없어도 FFmpeg와 앱 시작 등 가능한 검사는 계속합니다. 한글 프로필을 위해 지정한 `C:\ProgramData\ShortCut\<사용자 해시>\`에 쓸 수 없으면 그 권한 오류 자체가 검사 결과입니다. 이 경우에도 생성된 JSON을 먼저 보내 주세요.

Windows 인코더 시험용 FFmpeg는 해시를 고정한 BtbN 8.1.4 LGPL 공유 빌드입니다. 기존 macOS 시험의 8.1.1과 버전 차이를 결과에 기록합니다. 받아쓰기는 공식 whisper.cpp v1.9.6 소스로 빌드합니다. [Windows용 FFmpeg 릴리스](https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/tag/autobuild-2026-12-03-12-48) · [whisper.cpp v1.9.6](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.9.6)
