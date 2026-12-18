#requires -Version 5.1
[CmdletBinding()]
param([switch]$SkipTrayPrompts)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$report = [ordered]@{
    formatVersion = 1
    startedAt = [DateTime]::UtcNow.ToString('o')
    expectedMacFFmpeg = '8.1.1'
    windowsFFmpeg = '8.1.4'
    steps = [ordered]@{}
}
$state = @{}
$assets = @(
    @{ Name = 'cmake-3.31.8-windows-x86_64.zip'; Url = 'https://github.com/Kitware/CMake/releases/download/v3.31.8/cmake-3.31.8-windows-x86_64.zip'; Hash = '81aa9964dbabd71fe02e7ec50472fd3ad56138c49944515ece9001efbff8d719' }
    @{ Name = 'whisper-v1.9.6.tar.gz'; Url = 'https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v1.9.6'; Hash = '7ab15dc88022d2425ad94dcffd8abbf1b6d7018089b4e48d6b40780738e0b445' }
    @{ Name = 'ffmpeg-n8.1.4-win64-lgpl-shared-8.1.zip'; Url = 'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-2026-12-03-12-48/ffmpeg-n8.1.4-win64-lgpl-shared-8.1.zip'; Hash = '9b5b520180e6b356a4b8d56ec350fb48d6bb648caaedc5a156dfdbba8a0b5f1f' }
    @{ Name = 'ggml-small.bin'; Url = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small.bin'; Hash = '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b' }
    @{ Name = 'ggml-medium.bin'; Url = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-medium.bin'; Hash = '6c14d5adee5f86394037b4e4e8b59f1673b6cee10e3cf0b11bbdbee79c156208' }
    @{ Name = 'face.tflite'; Url = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'; Hash = 'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f' }
    @{ Name = 'selfie.tflite'; Url = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite'; Hash = '191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b' }
)

function Test-Ascii([string]$Value) { return $Value -match '^[\x20-\x7e]+$' }

function Invoke-Check {
    param([string]$Name, [string]$Label, [string[]]$Requires = @(), [scriptblock]$Action)
    $step = [ordered]@{ label = $Label; status = 'pass'; data = [ordered]@{}; commands = [System.Collections.Generic.List[object]]::new() }
    $report.steps[$Name] = $step
    $timer = [Diagnostics.Stopwatch]::StartNew()
    Write-Host $Label
    try {
        $missing = @($Requires | Where-Object { $report.steps[$_].status -ne 'pass' })
        if ($missing.Count) {
            $step.status = 'skip'
            $step.reason = '먼저 통과해야 하는 검사 ' + ($missing -join ', ')
        } else {
            & $Action $step
        }
    } catch {
        $step.status = 'fail'
        $step.error = $_.ToString()
        if ($_.ErrorDetails) { $step.errorDetails = $_.ErrorDetails.Message }
        $step.exception = $_.Exception.ToString()
        $step.stack = $_.ScriptStackTrace
    } finally {
        $step.seconds = [Math]::Round($timer.Elapsed.TotalSeconds, 3)
        Write-Host ('  {0} ({1}초)' -f $step.status, $step.seconds)
        if ($step.error) { Write-Host $step.error }
    }
}

function Invoke-Tool {
    param($Step, [string]$File, [string[]]$Arguments, [string]$Directory = $state.Work)
    $timer = [Diagnostics.Stopwatch]::StartNew()
    if (!(Test-Path -LiteralPath $File -PathType Leaf)) { throw "실행 파일을 찾을 수 없습니다. $File" }
    $old = $ErrorActionPreference
    Push-Location -LiteralPath $Directory
    try {
        # Windows PowerShell 5.1은 stderr를 ErrorRecord로 반환할 수 있다.
        $ErrorActionPreference = 'Continue'
        $lines = @(& $File @Arguments 2>&1 | ForEach-Object { $_.ToString() })
        $exitCode = $LASTEXITCODE
        $entry = [ordered]@{
            executable = $File; arguments = $Arguments; exitCode = $exitCode
            seconds = [Math]::Round($timer.Elapsed.TotalSeconds, 3); output = $lines -join "`n"
        }
        $Step.commands.Add($entry)
        if ($exitCode -ne 0) { throw ('{0} 종료 코드 {1}' -f $File, $exitCode) }
        return $entry
    } finally {
        $ErrorActionPreference = $old
        Pop-Location
    }
}

function Confirm-Hash([string]$Path, [string]$Expected) {
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
    if ($actual -ne $Expected) { throw "SHA-256 불일치. 파일 $Path, 기대값 $Expected, 실제값 $actual" }
    return $actual
}

function Receive-Asset($Step, [string]$Name) {
    $asset = $assets | Where-Object { $_.Name -eq $Name }
    if (!$asset) { throw "등록되지 않은 다운로드 $Name" }
    $file = Join-Path $state.Cache $Name
    $part = "$file.part"
    if (!(Test-Path -LiteralPath $file)) {
        try {
            Write-Host "  다운로드 중 $Name"
            Invoke-WebRequest -UseBasicParsing -Uri $asset.Url -OutFile $part -TimeoutSec 3600
            Confirm-Hash $part $asset.Hash | Out-Null
            Move-Item -LiteralPath $part -Destination $file
        } finally {
            if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
        }
    }
    $Step.data[$Name] = @{ sha256 = (Confirm-Hash $file $asset.Hash); bytes = (Get-Item -LiteralPath $file).Length; url = $asset.Url }
    return $file
}

function New-Directory([string]$Path) {
    New-Item -ItemType Directory -Path $Path -Force | Out-Null
}

function Invoke-NativeBuild($Step, [string]$Backend) {
    $build = Join-Path $state.Native ("whisper-$Backend-build")
    $enabled = if ($Backend -eq 'vulkan') { 'ON' } else { 'OFF' }
    $configure = @('-S', $state.WhisperSource, '-B', $build, '-G', 'Visual Studio 17 2022', '-A', 'x64',
        "-DCMAKE_GENERATOR_INSTANCE=$($state.Vs)", '-DBUILD_SHARED_LIBS=OFF', '-DGGML_NATIVE=OFF',
        '-DWHISPER_BUILD_TESTS=OFF', "-DGGML_VULKAN=$enabled")
    Invoke-Tool $Step $state.CMake $configure | Out-Null
    Invoke-Tool $Step $state.CMake @('--build', $build, '--config', 'Release', '--target', 'whisper-cli', '--parallel', '4') | Out-Null
    $binary = Get-ChildItem -LiteralPath $build -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
    if (!$binary) { throw 'whisper-cli.exe를 찾을 수 없습니다.' }
    $Step.data.buildOptions = $configure
    $Step.data.sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $binary.FullName).Hash.ToLowerInvariant()
    Invoke-Tool $Step $binary.FullName @('--help') | Out-Null
    $state["Whisper_$Backend"] = $binary.FullName
}

function Start-CheckApp([string]$DataPath, $Step) {
    $exe = Join-Path $state.Checkout 'apps\desktop\node_modules\electron\dist\electron.exe'
    if (!(Test-Path -LiteralPath $exe)) { throw 'Electron 실행 파일을 찾을 수 없습니다.' }
    New-Directory $DataPath
    $app = Join-Path $state.Checkout 'apps\desktop'
    $process = Start-Process -FilePath $exe -ArgumentList ('"{0}" --background --user-data-dir="{1}"' -f $app, $DataPath) -WorkingDirectory $app -PassThru
    $state.App = $process
    $Step.data.backgroundArguments = @('--background', "--user-data-dir=$DataPath")
    $file = Join-Path $DataPath 'engine.json'
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    while ([DateTime]::UtcNow -lt $deadline) {
        if ($process.HasExited) { throw "Electron 종료 코드 $($process.ExitCode)" }
        if (Test-Path -LiteralPath $file) {
            $info = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($info.pid -eq $process.Id) { return $info }
        }
        Start-Sleep -Milliseconds 200
    }
    throw '45초 안에 현재 Electron 프로세스의 engine.json이 생성되지 않았습니다.'
}

function Stop-CheckApp {
    if ($state.App) {
        if (!$state.App.HasExited) { Stop-Process -InputObject $state.App -Force }
        $state.App.Dispose()
        $state.Remove('App')
    }
}

function Invoke-JobApi {
    param($Info, [string]$Path, [string]$Method = 'GET', $Body)
    $request = @{
        Uri = "http://127.0.0.1:$($Info.port)/v1/$Path"; Method = $Method
        Headers = @{ Authorization = "Bearer $($Info.token)" }; TimeoutSec = 10
    }
    if ($Method -eq 'POST') {
        $request.ContentType = 'application/json; charset=utf-8'
        $request.Body = [Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Depth 10 -Compress))
    }
    return Invoke-RestMethod @request
}

function Test-FastStart([string]$Path) {
    $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($Path))
    try {
        while ($reader.BaseStream.Position + 8 -le $reader.BaseStream.Length) {
            $position = $reader.BaseStream.Position
            $sizeBytes = $reader.ReadBytes(4)
            [Array]::Reverse($sizeBytes)
            $size = [BitConverter]::ToUInt32($sizeBytes, 0)
            $atom = [Text.Encoding]::ASCII.GetString($reader.ReadBytes(4))
            if ($atom -eq 'moov') { return $true }
            if ($atom -eq 'mdat' -or $size -lt 8) { return $false }
            $reader.BaseStream.Position = $position + $size
        }
        return $false
    } finally {
        $reader.Dispose()
    }
}

function Read-CheckAnswer([string]$Question) {
    do {
        $answer = Read-Host "$Question (예/아니오)"
    } until ($answer -in @('예', '아니오', 'y', 'n'))
    return $answer -in @('예', 'y')
}

try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-Check -Name system -Label 'Windows와 계정 정보를 확인합니다.' -Action {
        param($Step)
        $Step.data.userName = $env:USERNAME
        $Step.data.USERPROFILE = $env:USERPROFILE
        $Step.data.LOCALAPPDATA = $env:LOCALAPPDATA
        $Step.data.nonAscii = @{ userName = !(Test-Ascii $env:USERNAME); profile = !(Test-Ascii $env:USERPROFILE); localAppData = !(Test-Ascii $env:LOCALAPPDATA) }
        $os = Get-CimInstance Win32_OperatingSystem
        $pc = Get-CimInstance Win32_ComputerSystem
        $Step.data.os = $os | Select-Object -Property @('Caption', 'Version', 'BuildNumber', 'OSArchitecture')
        $Step.data.cpu = @(Get-CimInstance Win32_Processor | Select-Object -Property @('Name', 'NumberOfCores', 'NumberOfLogicalProcessors'))
        $Step.data.gpu = @(Get-CimInstance Win32_VideoController | Select-Object -Property @('Name', 'DriverVersion'))
        $Step.data.machineType = $pc.SystemType
        Write-Host ('  {0} / {1} / 빌드 {2}' -f $os.Caption, $pc.SystemType, $os.BuildNumber)
        Write-Host ('  CPU {0}' -f ($Step.data.cpu.Name -join ', '))
        Write-Host ('  GPU {0}' -f ($Step.data.gpu.Name -join ', '))
        foreach ($name in @('userName', 'USERPROFILE', 'LOCALAPPDATA')) {
            Write-Host ('  {0} = {1} (비 ASCII: {2})' -f $name, $Step.data[$name], $Step.data.nonAscii[$name.Replace('USERPROFILE', 'profile').Replace('LOCALAPPDATA', 'localAppData')])
        }
        if ($os.ProductType -ne 1 -or [int]$os.BuildNumber -lt 22000 -or $pc.SystemType -notmatch 'x64') {
            throw '이 키트는 Windows 11 x64에서 실행해 주세요.'
        }
    }

    Invoke-Check -Name workspace -Label 'ASCII 작업 위치와 쓰기 권한을 확인합니다.' -Requires system -Action {
        param($Step)
        $fallback = !$env:LOCALAPPDATA -or !(Test-Ascii $env:USERPROFILE) -or !(Test-Ascii $env:LOCALAPPDATA)
        if ($fallback) {
            $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
            $sha = [Security.Cryptography.SHA256]::Create()
            try { $key = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($sid)))).Replace('-', '').Substring(0, 16).ToLowerInvariant() }
            finally { $sha.Dispose() }
            $base = Join-Path 'C:\ProgramData\ShortCut' $key
        } else {
            $base = Join-Path $env:LOCALAPPDATA 'ShortCut'
        }
        $Step.data.path = $base
        $Step.data.fallback = $fallback
        $Step.data.writable = $false
        if (!(Test-Ascii $base)) { throw "ASCII 작업 경로를 만들 수 없습니다. $base" }
        $state.Work = Join-Path $base ('windows-kit\run-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
        New-Directory $state.Work
        [IO.File]::WriteAllText((Join-Path $state.Work 'write-probe.txt'), 'ok')
        $Step.data.writable = $true
        $Step.data.runPath = $state.Work
        $state.Cache = Join-Path $base 'windows-kit\downloads'
        $state.Native = Join-Path $state.Work 'native'
        New-Directory $state.Cache
        New-Directory $state.Native
        $env:TEMP = $state.Work
        $env:TMP = $state.Work
        $env:TMPDIR = $state.Work
        $env:COREPACK_HOME = Join-Path $base 'windows-kit\corepack'
        $env:ELECTRON_CACHE = Join-Path $base 'windows-kit\electron-cache'
        $env:COREPACK_ENABLE_DOWNLOAD_PROMPT = '0'
    }

    Invoke-Check -Name checkout -Label '검사할 커밋의 추적 파일만 ASCII 경로로 복사합니다.' -Requires workspace -Action {
        param($Step)
        $git = (Get-Command git.exe).Source
        $Step.data.commit = (Invoke-Tool $Step $git @('rev-parse', 'HEAD') $repo).output.Trim()
        $archive = Join-Path $state.Work 'checkout.tar'
        Invoke-Tool $Step $git @('archive', '--format=tar', "--output=$archive", 'HEAD') $repo | Out-Null
        $state.Checkout = Join-Path $state.Work 'repo'
        New-Directory $state.Checkout
        Invoke-Tool $Step (Get-Command tar.exe).Source @('-xf', $archive, '-C', $state.Checkout) | Out-Null
    }

    Invoke-Check -Name packages -Label 'Node.js 22와 고정된 pnpm 의존성을 준비합니다.' -Requires checkout -Action {
        param($Step)
        $node = (Get-Command node.exe).Source
        $version = (Invoke-Tool $Step $node @('--version')).output.Trim().TrimStart('v')
        if ([version]$version -lt [version]'22.13' -or ([version]$version).Major -ne 22) { throw 'Node.js 22 LTS(22.13 이상)를 설치해 주세요.' }
        $state.Corepack = (Get-Command corepack.cmd).Source
        Invoke-Tool $Step $state.Corepack @('pnpm', '--version') $state.Checkout | Out-Null
        $store = Join-Path (Split-Path $state.Cache) 'pnpm-store'
        Invoke-Tool $Step $state.Corepack @('pnpm', 'install', '--frozen-lockfile', '--store-dir', $store) $state.Checkout | Out-Null
    }

    Invoke-Check -Name ffmpeg -Label 'LGPL FFmpeg 8.1.4와 인코더를 확인합니다.' -Requires workspace -Action {
        param($Step)
        $zip = Receive-Asset $Step 'ffmpeg-n8.1.4-win64-lgpl-shared-8.1.zip'
        $directory = Join-Path $state.Native 'ffmpeg'
        Expand-Archive -LiteralPath $zip -DestinationPath $directory
        $binary = Get-ChildItem -LiteralPath $directory -Recurse -Filter ffmpeg.exe | Select-Object -First 1
        if (!$binary) { throw 'FFmpeg 압축에서 ffmpeg.exe를 찾을 수 없습니다.' }
        $license = (Invoke-Tool $Step $binary.FullName @('-L')).output
        $conf = (Invoke-Tool $Step $binary.FullName @('-buildconf')).output
        if ($license -notmatch 'Lesser General Public License' -or $conf -match '--enable-(gpl|nonfree|libx264|libx265)\b') {
            throw 'FFmpeg의 LGPL 라이선스 또는 빌드 플래그 검증에 실패했습니다.'
        }
        if ($conf -notmatch '\b8\.1\.4\b' -or $conf -notmatch '--enable-shared\b') { throw 'FFmpeg 8.1.4 공유 빌드가 필요합니다.' }
        # 사전 빌드만 사용한다. dav1d가 없으면 위 assets의 LGPL 공유 ZIP URL과 SHA-256을
        # libdav1d 포함 빌드로 함께 갱신해야 한다. GPL/nonfree 빌드로 대체하지 않는다.
        # DLL은 ffmpeg.exe 옆에 모두 보관한다. 소스·dav1d 버전·COPYING도 배포 출처에 보관한다.
        $node = (Get-Command node -ErrorAction Stop).Source
        Invoke-Tool $Step $node @((Join-Path $repo 'tools\native\check-ffmpeg.mjs'), $binary.FullName) | Out-Null
        $encoders = (Invoke-Tool $Step $binary.FullName @('-hide_banner', '-encoders')).output
        if ($encoders -match '(?m)^\s*V\S*\s+libx264') { throw 'GPL libx264 인코더가 발견되었습니다.' }
        $Step.data.h264_mf = $encoders -match '(?m)^\s*V\S*\s+h264_mf\s'
        $Step.data.libopenh264 = $encoders -match '(?m)^\s*V\S*\s+libopenh264\s'
        $probe = Join-Path $binary.DirectoryName 'ffprobe.exe'
        Invoke-Tool $Step $probe @('-version') | Out-Null
        $state.FFmpeg = $binary.FullName
        $state.FFprobe = $probe
    }

    Invoke-Check -Name compiler -Label 'Visual Studio 2022의 x64 C++ 도구와 CMake를 확인합니다.' -Requires workspace -Action {
        param($Step)
        $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
        if (!(Test-Path -LiteralPath $vswhere)) { throw 'Visual Studio 2022 Build Tools를 찾을 수 없습니다. docs/windows-check.md의 설치 방법을 참고해 주세요.' }
        $state.Vs = (Invoke-Tool $Step $vswhere @('-latest', '-products', '*', '-version', '[17.0,18.0)',
            '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath')).output.Trim()
        if (!$state.Vs) { throw 'Visual Studio 2022의 MSVC v143 x64/x86 구성 요소를 찾을 수 없습니다.' }
        $cmake = Get-Command cmake.exe -ErrorAction SilentlyContinue
        if ($cmake) { $state.CMake = $cmake.Source }
        else {
            $zip = Receive-Asset $Step 'cmake-3.31.8-windows-x86_64.zip'
            Expand-Archive -LiteralPath $zip -DestinationPath $state.Native
            $state.CMake = Join-Path $state.Native 'cmake-3.31.8-windows-x86_64\bin\cmake.exe'
        }
        Invoke-Tool $Step $state.CMake @('--version') | Out-Null
        $source = Receive-Asset $Step 'whisper-v1.9.6.tar.gz'
        Invoke-Tool $Step (Get-Command tar.exe).Source @('-xf', $source, '-C', $state.Native) | Out-Null
        $state.WhisperSource = Join-Path $state.Native 'whisper.cpp-1.9.6'
        $languagePatch = Join-Path $state.Checkout 'tools\native\patch-whisper-languages.mjs'
        Invoke-Tool $Step (Get-Command node.exe).Source @($languagePatch, $state.WhisperSource) | Out-Null
    }

    Invoke-Check -Name whisperCpu -Label 'whisper.cpp v1.9.6 CPU 빌드를 만듭니다.' -Requires compiler -Action {
        param($Step)
        Invoke-NativeBuild $Step 'cpu'
    }

    Invoke-Check -Name whisperVulkan -Label 'Vulkan SDK가 있으면 whisper.cpp Vulkan 빌드를 만듭니다.' -Requires compiler -Action {
        param($Step)
        $candidates = @($env:VULKAN_SDK)
        if (Test-Path -LiteralPath 'C:\VulkanSDK') {
            $candidates += @(Get-ChildItem -LiteralPath 'C:\VulkanSDK' -Directory | Sort-Object Name -Descending | Select-Object -ExpandProperty FullName)
        }
        foreach ($sdk in $candidates) {
            if ($sdk -and (Test-Path -LiteralPath (Join-Path $sdk 'Bin\glslc.exe')) -and
                (Test-Path -LiteralPath (Join-Path $sdk 'Lib\vulkan-1.lib')) -and
                (Test-Path -LiteralPath (Join-Path $sdk 'Include\vulkan\vulkan.h'))) {
                $env:VULKAN_SDK = $sdk
                $Step.data.sdk = $sdk
                Invoke-NativeBuild $Step 'vulkan'
                return
            }
        }
        $Step.status = 'skip'
        $Step.reason = 'x64 Vulkan SDK를 찾지 못했습니다. CPU 빌드만 시험합니다.'
    }

    Invoke-Check -Name modelSmall -Label '받아쓰기 small 모델의 SHA-256을 확인합니다.' -Requires workspace -Action {
        param($Step)
        Receive-Asset $Step 'ggml-small.bin' | Out-Null
    }
    Invoke-Check -Name modelMedium -Label '받아쓰기 medium 모델의 SHA-256을 확인합니다.' -Requires workspace -Action {
        param($Step)
        Receive-Asset $Step 'ggml-medium.bin' | Out-Null
    }

    Invoke-Check -Name trackingAssets -Label '오프라인 MediaPipe 모델과 WASM의 SHA-256을 확인합니다.' -Requires packages -Action {
        param($Step)
        $native = Join-Path $state.Checkout 'native'
        $models = Join-Path $native 'models'
        $vision = Join-Path $native 'vision'
        New-Directory $models
        New-Directory (Join-Path $vision 'wasm')
        foreach ($name in @('face.tflite', 'selfie.tflite')) {
            Copy-Item -LiteralPath (Receive-Asset $Step $name) -Destination (Join-Path $models $name)
        }
        $visionPackage = Join-Path $state.Checkout 'apps\desktop\node_modules\@mediapipe\tasks-vision'
        $visionFiles = [ordered]@{
            'vision_bundle.mjs' = '3fafd86d571630b39ca04db9b4c86e78b08cee5aade8896f67e6adc806c058f6'
            'wasm\vision_wasm_internal.js' = '63ccda62678e13d5070d638e067406717c299a6e72936979d7c6efc4ae9c272d'
            'wasm\vision_wasm_internal.wasm' = 'c17c385bfc0000852dacf350f92c19a0e4bc353c2e17d96a866259bc9f68fe8e'
            'wasm\vision_wasm_module_internal.js' = '60f92fa181c2f69b390936f1ecc8951279ecfb77758fe523be4963b600b11bb7'
            'wasm\vision_wasm_module_internal.wasm' = 'd3c2e60a107080fe70d88992e7e688f26c4c549d7114ade2a72911957040a747'
        }
        foreach ($name in $visionFiles.Keys) {
            $source = Join-Path $visionPackage $name
            $Step.data[$name] = Confirm-Hash $source $visionFiles[$name]
            Copy-Item -LiteralPath $source -Destination (Join-Path $vision $name)
        }
        $env:SHORTCUT_TRACKING_MODELS_DIR = $models
    }

    Invoke-Check -Name synthetic -Label '톤과 무음, 움직이는 무늬로 합성 영상을 만듭니다.' -Requires ffmpeg -Action {
        param($Step)
        $state.Video = Join-Path $state.Work 'synthetic.mkv'
        $tone = 'aevalsrc=if(lt(mod(t\,2)\,1)\,0.2*sin(2*PI*440*t)\,0):sample_rate=48000:d=6'
        Invoke-Tool $Step $state.FFmpeg @('-nostdin', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=60:duration=6',
            '-f', 'lavfi', '-i', $tone, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'ffv1', '-c:a', 'pcm_s16le', $state.Video) | Out-Null
        $dir = Join-Path $state.Work '한글 입력'
        New-Directory $dir
        $state.KoreanVideo = Join-Path $dir '합성 영상.mkv'
        Copy-Item -LiteralPath $state.Video -Destination $state.KoreanVideo
        $Step.data.source = @{ width = 640; height = 360; fps = 60; durationSec = 6 }
    }

    Invoke-Check -Name silences -Label 'FFmpeg로 3개 무음 구간과 걸린 시간을 확인합니다.' -Requires synthetic -Action {
        param($Step)
        $result = Invoke-Tool $Step $state.FFmpeg @('-nostdin', '-nostats', '-i', $state.Video, '-vn',
            '-af', 'silencedetect=noise=-35dB:d=0.25', '-f', 'null', '-')
        $starts = @([regex]::Matches($result.output, 'silence_start:\s*([\d.]+)') | ForEach-Object { [double]::Parse($_.Groups[1].Value, [Globalization.CultureInfo]::InvariantCulture) })
        $ends = @([regex]::Matches($result.output, 'silence_end:\s*([\d.]+)') | ForEach-Object { [double]::Parse($_.Groups[1].Value, [Globalization.CultureInfo]::InvariantCulture) })
        $Step.data.startsSec = $starts
        $Step.data.endsSec = $ends
        $Step.data.wallSec = $result.seconds
        if ($starts.Count -ne 3 -or $ends.Count -ne 3) { throw '예상한 무음이 3개가 아닙니다.' }
        for ($i = 0; $i -lt 3; $i++) {
            if ([Math]::Abs($starts[$i] - (1 + 2 * $i)) -gt 0.05 -or [Math]::Abs($ends[$i] - (2 + 2 * $i)) -gt 0.05) {
                throw '무음 경계가 기대 시각과 50 ms보다 크게 다릅니다.'
            }
        }
    }

    Invoke-Check -Name speech -Label 'Windows 음성으로 공개 가능한 시험 문장을 합성합니다.' -Requires ffmpeg -Action {
        param($Step)
        Add-Type -AssemblyName System.Speech
        $synth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
        $rawSpeech = Join-Path $state.Work 'tts.wav'
        try {
            $voices = @($synth.GetInstalledVoices() | Where-Object Enabled)
            $voice = $voices | Where-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'ko' } | Select-Object -First 1
            $line = '파란 종이를 책상 위에 올립니다. 창문 쪽을 보고 천천히 손을 들어 올립니다. 마지막으로 시간을 확인합니다.'
            if (!$voice) {
                $voice = $voices | Where-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1
                $line = 'Put the blue paper on the desk. Look toward the window and slowly raise your hand. Finally, check the time.'
            }
            if (!$voice) { throw 'System.Speech에서 한국어 또는 영어 음성을 찾을 수 없습니다.' }
            $synth.SelectVoice($voice.VoiceInfo.Name)
            $Step.data.voice = $voice.VoiceInfo.Name
            $Step.data.language = $voice.VoiceInfo.Culture.TwoLetterISOLanguageName
            $synth.SetOutputToWaveFile($rawSpeech)
            $synth.Speak($line)
        } finally {
            $synth.Dispose()
        }
        $state.SpeechLanguage = $Step.data.language
        $state.Speech = Join-Path $state.Work 'speech.wav'
        Invoke-Tool $Step $state.FFmpeg @('-nostdin', '-y', '-v', 'error', '-i', $rawSpeech, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', $state.Speech) | Out-Null
        $length = Invoke-Tool $Step $state.FFprobe @('-v', 'error', '-show_entries', 'format=duration', '-of', 'json', $state.Speech)
        $Step.data.durationSec = ($length.output | ConvertFrom-Json).format.duration
    }

    foreach ($backend in @('cpu', 'vulkan')) {
        foreach ($size in @('small', 'medium')) {
            Invoke-Check -Name "speech-${backend}-$size" -Label "whisper $backend / $size 받아쓰기 시간을 확인합니다." -Requires @("whisper$backend", "model$size", 'speech') -Action {
                param($Step)
                $model = Join-Path $state.Cache "ggml-$size.bin"
                $binary = $state["Whisper_$backend"]
                $opts = @('-m', $model, '-l', $state.SpeechLanguage, '-t', '4', '-f', $state.Speech, '-ojf',
                    '-of', (Join-Path $state.Work "speech-${backend}-$size"))
                if ($backend -eq 'cpu') { $opts += '-ng' }
                $result = Invoke-Tool $Step $binary $opts
                $Step.data.wallSec = $result.seconds
                $Step.data.audioSec = $report.steps.speech.data.durationSec
                $Step.data.realTimeFactor = if ([double]$Step.data.audioSec -gt 0) {
                    $result.seconds / [double]$Step.data.audioSec
                }
                if ($backend -eq 'vulkan') {
                    $Step.data.vulkanDeviceDetected = $result.output -match '(?im)^ggml_vulkan:.*(device|gpu)'
                    $Step.data.vulkanUsed = $result.output -match '(?im)^whisper_backend_init_gpu:.*(Vulkan|vulkan[0-9])'
                    if (!$Step.data.vulkanUsed) { throw 'whisper.cpp 로그에서 Vulkan 대신 CPU로 실행되었는지 확인해 주세요. Vulkan 위임을 확인하지 못했습니다.' }
                }
            }
        }
    }

    foreach ($encoder in @('h264_mf', 'libopenh264')) {
        Invoke-Check -Name "encode-$encoder" -Label "$encoder 인코더로 컷 영상을 만듭니다." -Requires synthetic -Action {
            param($Step)
            if (!$report.steps.ffmpeg.data[$encoder]) { throw "이 FFmpeg 빌드에서 $encoder 인코더를 찾지 못했습니다." }
            $file = Join-Path $state.Work "$encoder.mp4"
            $opts = @('-nostdin', '-y', '-v', 'error', '-ss', '0.5', '-i', $state.Video, '-t', '4',
                '-map', '0:v:0', '-map', '0:a:0', '-c:v', $encoder, '-pix_fmt', 'yuv420p', '-b:v', '2M',
                '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart')
            if ($encoder -eq 'h264_mf') { $opts += @('-hw_encoding', '1') }
            $result = Invoke-Tool $Step $state.FFmpeg ($opts + $file)
            $probe = Invoke-Tool $Step $state.FFprobe @('-v', 'error', '-show_streams', '-show_format', '-of', 'json', $file)
            $Step.data.wallSec = $result.seconds
            $Step.data.bytes = (Get-Item -LiteralPath $file).Length
            $Step.data.probe = $probe.output | ConvertFrom-Json
            $Step.data.faststart = Test-FastStart $file
            $video = $Step.data.probe.streams | Where-Object { $_.codec_type -eq 'video' }
            $audio = $Step.data.probe.streams | Where-Object { $_.codec_type -eq 'audio' }
            if (!$Step.data.faststart -or $audio.codec_name -ne 'aac' -or $audio.sample_rate -ne '48000') {
                throw '컷 영상의 faststart 또는 AAC 48 kHz 오디오를 확인하지 못했습니다.'
            }
            if ($video.codec_name -ne 'h264' -or $video.pix_fmt -ne 'yuv420p' -or $video.avg_frame_rate -ne '60/1' -or
                [Math]::Abs([double]$Step.data.probe.format.duration - 4) -gt (1.0 / 60)) { throw '컷 영상의 코덱, 픽셀 형식, FPS 또는 길이가 예상과 다릅니다.' }
        }
    }

    $env:SHORTCUT_FFMPEG = $state.FFmpeg
    $env:SHORTCUT_FFPROBE = $state.FFprobe
    $env:SHORTCUT_WHISPER = if ($state.Whisper_cpu) { $state.Whisper_cpu } else { $state.Whisper_vulkan }
    $env:SHORTCUT_MODELS_DIR = $state.Cache

    Invoke-Check -Name tests -Label '앱의 pnpm test를 실행합니다.' -Requires packages -Action {
        param($Step)
        Invoke-Tool $Step $state.Corepack @('pnpm', 'test') $state.Checkout | Out-Null
    }
    Invoke-Check -Name build -Label 'Electron 앱을 빌드합니다.' -Requires packages -Action {
        param($Step)
        Invoke-Tool $Step $state.Corepack @('pnpm', 'build') $state.Checkout | Out-Null
    }

    Invoke-Check -Name healthMissing -Label '도구가 없는 상태에서 백그라운드 시작과 health를 확인합니다.' -Requires build -Action {
        param($Step)
        $names = @('SHORTCUT_FFMPEG', 'SHORTCUT_FFPROBE', 'SHORTCUT_WHISPER', 'SHORTCUT_MODELS_DIR')
        $previous = @{}
        $absent = Join-Path $state.Work 'absent'
        try {
            foreach ($name in $names) {
                $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
                [Environment]::SetEnvironmentVariable($name, (Join-Path $absent "$name.exe"), 'Process')
            }
            $info = Start-CheckApp (Join-Path $state.Work 'electron-missing') $Step
            $health = Invoke-JobApi $info 'health'
            $Step.data.health = $health
            if ($health.runtime.tools.ffmpeg -ne 'missing' -or $health.runtime.tools.whisper -ne 'missing' -or
                $health.runtime.models.whisperSmall -ne 'missing' -or $health.runtime.models.whisperMedium -ne 'missing') {
                throw '비어 있는 실행 경로에서 도구와 모델이 모두 missing이어야 합니다.'
            }
        } finally {
            try { Stop-CheckApp } finally {
                foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
            }
        }
    }

    Invoke-Check -Name healthReady -Label '준비된 도구로 백그라운드 시작과 health를 확인합니다.' -Requires build -Action {
        param($Step)
        $state.AppData = Join-Path $state.Work 'electron-ready'
        $state.Info = Start-CheckApp $state.AppData $Step
        $health = Invoke-JobApi $state.Info 'health'
        $Step.data.health = $health
        $expected = @{
            ffmpeg = if ($report.steps.ffmpeg.status -eq 'pass') { 'ready' } else { 'missing' }
            whisper = if ($env:SHORTCUT_WHISPER) { 'ready' } else { 'missing' }
            whisperSmall = if ($report.steps.modelSmall.status -eq 'pass') { 'ready' } else { 'missing' }
            whisperMedium = if ($report.steps.modelMedium.status -eq 'pass') { 'ready' } else { 'missing' }
        }
        $Step.data.expected = $expected
        if ($health.runtime.tools.ffmpeg -ne $expected.ffmpeg -or $health.runtime.tools.whisper -ne $expected.whisper -or
            $health.runtime.models.whisperSmall -ne $expected.whisperSmall -or $health.runtime.models.whisperMedium -ne $expected.whisperMedium) {
            throw 'health의 도구·모델 상태가 준비 결과와 다릅니다.'
        }
    }

    Invoke-Check -Name analyze -Label '한글 경로 합성 영상으로 앱의 분석 작업을 실행합니다.' -Requires @('healthReady', 'synthetic', 'modelMedium', 'trackingAssets') -Action {
        param($Step)
        if (!$env:SHORTCUT_WHISPER) {
            $Step.status = 'skip'
            $Step.reason = '사용할 수 있는 whisper.cpp 빌드가 없습니다.'
            return
        }
        $project = Invoke-JobApi $state.Info 'projects' 'POST' @{ kind = 'reel'; title = '윈도우 합성 영상 검사'; sourcePath = $state.KoreanVideo }
        $projectDir = Join-Path (Join-Path $state.AppData 'projects') $project.id
        $imported = Join-Path $projectDir 'inputs\source.mkv'
        $Step.data.asciiImport = (Test-Ascii $imported) -and (Test-Path -LiteralPath $imported)
        if (!$Step.data.asciiImport -or (Get-FileHash -LiteralPath $imported).Hash -ne (Get-FileHash -LiteralPath $state.Video).Hash) {
            throw '한글 경로의 합성 영상이 ASCII 이름으로 올바르게 들어오지 않았습니다.'
        }
        $timer = [Diagnostics.Stopwatch]::StartNew()
        $job = Invoke-JobApi $state.Info 'jobs' 'POST' @{ projectId = $project.id; type = 'analyze'; input = @{} }
        $jobId = $job.id
        do {
            Start-Sleep -Milliseconds 300
            $job = Invoke-JobApi $state.Info "jobs/$jobId"
        } while ($job.status -eq 'working' -and $timer.Elapsed.TotalMinutes -lt 10)
        $Step.data.wallSec = [Math]::Round($timer.Elapsed.TotalSeconds, 3)
        $Step.data.job = $job
        if ($job.status -ne 'completed') {
            if ($job.status -eq 'working') { Invoke-JobApi $state.Info "jobs/$jobId/cancel" 'POST' @{} | Out-Null }
            throw ('분석 작업이 완료되지 않았습니다. ' + ($job.error | ConvertTo-Json -Compress))
        }
        $analysis = Join-Path $projectDir 'analysis'
        $Step.data.result = Invoke-JobApi $state.Info "jobs/$jobId/result"
        $Step.data.files = @(Get-ChildItem -LiteralPath $analysis -File | Select-Object -Property @('Name', 'Length'))
        $cut = Join-Path $analysis 'cut.mp4'
        $mask = Join-Path $analysis 'mask.mkv'
        $cutProbe = Invoke-Tool $Step $state.FFprobe @('-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', $cut)
        $maskProbe = Invoke-Tool $Step $state.FFprobe @('-v', 'error', '-count_packets', '-select_streams', 'v:0',
            '-show_entries', 'stream=nb_read_packets,avg_frame_rate,pix_fmt', '-of', 'json', $mask)
        $cutInfo = $cutProbe.output | ConvertFrom-Json
        $video = $cutInfo.streams | Where-Object { $_.codec_type -eq 'video' }
        $maskInfo = ($maskProbe.output | ConvertFrom-Json).streams[0]
        $track = Get-Content -LiteralPath (Join-Path $analysis 'track.json') -Raw -Encoding UTF8 | ConvertFrom-Json
        $Step.data.faststart = Test-FastStart $cut
        $Step.data.cutDurationSec = [double]$cutInfo.format.duration
        $Step.data.trackToVideoRatio = $job.timings.track / $Step.data.cutDurationSec
        $Step.data.frames = @{ cut = [int]$video.nb_read_packets; track = $track.frames.Count; mask = [int]$maskInfo.nb_read_packets; fps = $track.fps }
        $paths = @(Get-ChildItem -LiteralPath (Join-Path $state.AppData 'logs') -Filter 'engine-*.jsonl')
        $records = foreach ($log in $paths) {
            Get-Content -LiteralPath $log.FullName -Encoding UTF8 | ForEach-Object { $_ | ConvertFrom-Json }
        }
        $Step.data.trackerEvents = @($records | Where-Object { $_.jobId -eq $jobId -and $_.event -like 'tracker_*' } | Select-Object -ExpandProperty event)
        if ($Step.data.frames.cut -ne $Step.data.frames.track -or $Step.data.frames.mask -ne $Step.data.frames.track -or
            $track.fps -ne 60 -or $maskInfo.avg_frame_rate -ne '60/1' -or $maskInfo.pix_fmt -ne 'gray') {
            throw '컷 영상·추적·마스크의 프레임 수 또는 형식이 일치하지 않습니다.'
        }
        if (!$Step.data.faststart) { throw '분석 결과 cut.mp4에 faststart가 적용되지 않았습니다.' }
        if ($Step.data.trackToVideoRatio -gt 1) { throw '추적 시간이 컷 영상 길이보다 깁니다.' }
    }

    Invoke-Check -Name tray -Label '시스템 트레이에서 창 열기, 창 닫기, 종료를 확인합니다.' -Requires healthReady -Action {
        param($Step)
        if ($SkipTrayPrompts) {
            $Step.status = 'skip'
            $Step.reason = '트레이 수동 확인 생략 옵션을 사용했습니다.'
            return
        }
        Write-Host '오른쪽 아래 숨겨진 아이콘(^)도 확인해 주세요.'
        $Step.data.opens = Read-CheckAnswer 'short-cut 아이콘의 메뉴에서 창 열기를 눌렀을 때 창이 열렸나요?'
        $Step.data.stays = Read-CheckAnswer '창의 X를 눌러 닫았을 때 트레이 아이콘이 남았나요?'
        try { $Step.data.healthAfterClose = Invoke-JobApi $state.Info 'health' }
        catch { $Step.data.healthAfterCloseError = $_.ToString() }
        $Step.data.quits = Read-CheckAnswer '트레이 메뉴에서 종료를 눌렀을 때 아이콘이 사라졌나요?'
        $Step.data.processExited = $state.App.WaitForExit(10000)
        $Step.data.engineFileRemoved = !(Test-Path -LiteralPath (Join-Path $state.AppData 'engine.json'))
        if (!$Step.data.opens -or !$Step.data.stays -or !$Step.data.quits -or
            !$Step.data.processExited -or !$Step.data.engineFileRemoved -or $Step.data.healthAfterCloseError) { throw '트레이 수명 주기의 일부가 통과하지 못했습니다.' }
    }
} catch {
    $report.fatalError = $_.ToString()
} finally {
    try { Stop-CheckApp } catch { $report.cleanupError = $_.ToString() }
    $report.finishedAt = [DateTime]::UtcNow.ToString('o')
    $result = Join-Path $repo 'windows-check-result.json'
    $summary = Join-Path $repo 'windows-check-result.txt'
    $report | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $result -Encoding UTF8
    $lines = @('short-cut Windows 검사 요약', '보낼 파일 windows-check-result.json', '')
    foreach ($key in $report.steps.Keys) {
        $step = $report.steps[$key]
        $lines += ('{0} | {1} | {2}초' -f $step.status, $step.label, $step.seconds)
        if ($step.reason) { $lines += "  $($step.reason)" }
        if ($step.error) { $lines += "  $($step.error)" }
    }
    if ($report.fatalError) { $lines += $report.fatalError }
    $lines | Set-Content -LiteralPath $summary -Encoding UTF8
    Write-Host '검사를 마쳤습니다. 아래 JSON 파일을 보내 주세요.'
    Write-Host $result
}
