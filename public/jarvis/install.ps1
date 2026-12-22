# Installs or updates Jarvis on Windows. Paste in PowerShell:
#   irm https://acxagent.kgosimosupi305.workers.dev/jarvis/install.ps1 | iex
# Everything goes in the Jarvis folder of your user. To remove: quit Jarvis, delete that folder and the shortcut on the Desktop.
& {
  $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
  $from = if ($env:JARVIS_FROM) { $env:JARVIS_FROM } else { 'https://acxagent.kgosimosupi305.workers.dev' }
  $homeDir = Join-Path $env:USERPROFILE 'Jarvis'; $app = Join-Path $homeDir 'app'; $node = Join-Path $homeDir 'node'; $v = 'v22.23.5'; $el = '45.8.2'
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
  function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what did not work. Check the internet and paste the line again. It goes on where it stopped." } }

  Write-Host "`n1 of 5. Getting Jarvis"
  Get-Process Jarvis -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$homeDir*" } | Stop-Process -Force
  New-Item -ItemType Directory -Force $app, (Join-Path $homeDir 'shell') | Out-Null
  # Every file is checked. For a minute after an update the internet can still hand out an old or a wrong one, so it tries again.
  for ($n = 0; ; $n++) {
    $bad = 1
    try {
      Invoke-WebRequest "$from/jarvis/sums.txt" -OutFile (Join-Path $app 'sums.txt') -UseBasicParsing
      $sums = @(Get-Content (Join-Path $app 'sums.txt') | Where-Object { $_ -match '^[0-9a-f]{64}  \S+$' })
      if ($sums.Count -gt 20) {
        $bad = 0
        foreach ($l in $sums) {
          $sum, $f = $l -split '  '; $to = Join-Path $app $f; $dir = if ($f -eq 'jarvis-words.js') { 'js' } else { 'jarvis' }
          if ((Test-Path $to) -and (Get-FileHash $to -Algorithm SHA256).Hash -eq $sum) { continue }
          Invoke-WebRequest "$from/$dir/$f" -OutFile $to -UseBasicParsing
          if ((Get-FileHash $to -Algorithm SHA256).Hash -ne $sum) { $bad++ }
        }
      }
    } catch { $bad = 1 }
    if (-not $bad) { break }
    if ($n -ge 24) { throw 'The files did not come in whole. Check the internet and paste the line again.' }
    Start-Sleep 5
  }

  Write-Host "`n2 of 5. Getting what it runs on"
  $exe = Join-Path $node 'node.exe'
  if (-not (Test-Path $exe) -or (& $exe -v) -ne $v) {
    $name = "node-$v-win-$arch"; $zip = Join-Path $env:TEMP "$name.zip"
    Invoke-WebRequest "https://nodejs.org/dist/$v/$name.zip" -OutFile $zip -UseBasicParsing
    $want = ((Invoke-WebRequest "https://nodejs.org/dist/$v/SHASUMS256.txt" -UseBasicParsing).Content -split "`n" | Where-Object { $_ -match " $name\.zip$" }) -split ' ' | Select-Object -First 1
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $want) { throw 'The download was damaged. Paste the line again.' }
    if (Test-Path $node) { Remove-Item $node -Recurse -Force }
    Expand-Archive $zip $homeDir -Force; Rename-Item (Join-Path $homeDir $name) 'node'; Remove-Item $zip
  }
  $env:Path = "$node;$env:USERPROFILE\.local\bin;$env:Path"; $npm = Join-Path $node 'npm.cmd'; $quiet = '--no-audit', '--no-fund', '--loglevel=error'
  $ErrorActionPreference = 'Continue' # an old PowerShell takes any note a program prints for an error
  Push-Location $app
  & $npm install --omit=optional @quiet; $a = $LASTEXITCODE; & $npm install --no-save --omit=optional @quiet "sherpa-onnx-win-$arch@1.13.8"; $b = $LASTEXITCODE
  Pop-Location; $global:LASTEXITCODE = $a + $b; Check 'Getting the parts'
  & $npm install --prefix (Join-Path $homeDir 'codex') @quiet '@openai/codex@0.179.0'
  if ($LASTEXITCODE -ne 0) { Write-Host '   ChatGPT could not come in now. Jarvis works without it. Paste the line again later for that.' }
  # The voice needs a part of Windows that most laptops have and some do not.
  if (-not (Test-Path "$env:SystemRoot\System32\msvcp140_1.dll")) { Write-Host '   Windows asks if it may install a Microsoft part. Say yes.'; & winget install --id "Microsoft.VCRedist.2015+.$arch" -e --silent --accept-source-agreements --accept-package-agreements | Out-Null }

  Write-Host "`n3 of 5. His ears and his voice. 750 MB, so this one takes a while"
  & $exe (Join-Path $app 'get.mjs') (Join-Path $homeDir 'voice'); Check 'Getting the voice'

  Write-Host "`n4 of 5. Claude"
  if (-not (Get-Command claude -ErrorAction SilentlyContinue)) { Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression }
  & claude auth status *> $null
  if ($LASTEXITCODE -ne 0) { Write-Host '   Your browser opens now. Sign in to Claude there.'; & claude auth login }

  Write-Host "`n5 of 5. Making the app"
  $made = Join-Path $homeDir "Jarvis-win32-$arch\Jarvis.exe"; $mark = Join-Path $homeDir 'shell\made'
  if (-not (Test-Path $made) -or -not (Test-Path $mark) -or (Get-Content $mark) -ne $el) {
    Copy-Item (Join-Path $app 'shell.cjs') (Join-Path $homeDir 'shell\shell.cjs') -Force
    [IO.File]::WriteAllText((Join-Path $homeDir 'shell\package.json'), '{"name":"jarvis","productName":"Jarvis","version":"1.0.0","main":"shell.cjs"}')
    & (Join-Path $node 'npx.cmd') -y '@electron/packager@20.3.1' (Join-Path $homeDir 'shell') Jarvis --platform=win32 "--arch=$arch" "--electron-version=$el" "--out=$homeDir" --overwrite --no-asar "--icon=$(Join-Path $app 'icon.ico')" | Out-Null
    Check 'Making the app'; Set-Content $mark $el
  }
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Jarvis.lnk')); $s.TargetPath = $made; $s.Save()
  Start-Process $made
  Write-Host "`nDone. Jarvis is on your desktop and opens by itself with the laptop. Allow the microphone and follow the five quick things on the right."
}
