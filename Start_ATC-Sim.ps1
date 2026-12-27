<#
.SYNOPSIS
    Startet Final Vector: Air Traffic Control Strategy und öffnet das Spiel in Microsoft Edge.
.DESCRIPTION
    Installiert beim ersten Mal (und nach Änderungen an den Paketen) die Abhängigkeiten,
    startet den lokalen Server und öffnet Edge, sobald das Spiel wirklich antwortet.
    Der Server läuft, solange dieses Fenster offen ist. Beenden mit Strg+C.
#>
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$appDir = Join-Path $PSScriptRoot 'atc-sim'
# Fester Port: Spielstände und Bestwerte hängen im Browser an dieser Adresse.
$port = 5173
$url = "http://localhost:$port/"
$startTimeoutSec = 60

function Test-Game {
    try {
        $page = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
        return $page.StatusCode -eq 200 -and $page.Content -match '<title>Final Vector: '
    } catch { return $false }
}

function Open-Game {
    try { Start-Process -FilePath 'msedge' -ArgumentList $url }
    catch {
        Write-Host 'Edge wurde nicht gefunden, ich öffne den Standardbrowser.' -ForegroundColor Yellow
        try { Start-Process $url } catch { Write-Host "Bitte selbst öffnen: $url" -ForegroundColor Yellow }
    }
}

$server = $null
$failed = $false
try {
    if (-not (Test-Path (Join-Path $appDir 'package.json'))) {
        throw "Spielordner nicht gefunden: $appDir. Das Skript muss im Hauptordner des Projekts liegen."
    }

    if (Test-Game) {
        Write-Host 'Das Spiel läuft schon, ich öffne es in Edge.' -ForegroundColor Green
        Open-Game
        return
    }

    $node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $npm = Get-Command npm.cmd, npm -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $node -or -not $npm) {
        throw 'Node.js fehlt. Bitte die LTS-Version von https://nodejs.org installieren und das Skript neu starten.'
    }
    $version = [version]((& $node.Source --version).TrimStart('v').Split('-')[0])
    $versionOk = ($version.Major -eq 20 -and $version.Minor -ge 19) -or ($version.Major -eq 22 -and $version.Minor -ge 12) -or $version.Major -ge 23
    if (-not $versionOk) {
        throw "Node.js $version passt nicht. Benötigt wird 20.19+, 22.12+ oder neuer: https://nodejs.org"
    }

    Set-Location $appDir

    # npm legt diese Datei am Ende einer erfolgreichen Installation an.
    $installed = Join-Path $appDir 'node_modules/.package-lock.json'
    $lock = Join-Path $appDir 'package-lock.json'
    # Verglichen werden die Paketversionen, damit eine neue Spielversion allein keine Neuinstallation auslöst.
    $check = 'const r=f=>JSON.parse(require(`fs`).readFileSync(f,`utf8`)).packages,a=r(process.argv[1]),b=r(process.argv[2]);process.exit(Object.keys(a).every(k=>!k||(b[k]?b[k].version===a[k].version:a[k].optional))?0:1)'
    $upToDate = $false
    if (Test-Path $installed) {
        & $node.Source -e $check $lock $installed
        $upToDate = $LASTEXITCODE -eq 0
    }
    if (-not $upToDate) {
        Write-Host 'Installiere Pakete, das dauert nur beim ersten Mal oder nach Updates ...' -ForegroundColor Cyan
        & $npm.Source ci
        if ($LASTEXITCODE -ne 0) { throw 'Die Installation der Pakete ist fehlgeschlagen. Details stehen oben.' }
    }

    $gameVersion = (Get-Content (Join-Path $appDir 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
    Write-Host "Starte Final Vector $gameVersion ..." -ForegroundColor Cyan
    $server = Start-Process -FilePath $node.Source -ArgumentList 'node_modules/vite/bin/vite.js', '--port', $port, '--strictPort' -WorkingDirectory $appDir -NoNewWindow -PassThru
    $null = $server.Handle # Sonst fehlt in Windows PowerShell 5.1 später der Exitcode.

    $deadline = (Get-Date).AddSeconds($startTimeoutSec)
    while (-not (Test-Game)) {
        if ($server.HasExited) { throw "Der Server konnte nicht starten. Ist Port $port durch ein anderes Programm belegt? Details stehen oben." }
        if ((Get-Date) -gt $deadline) { throw "Der Server antwortet nach $startTimeoutSec Sekunden nicht." }
        Start-Sleep -Milliseconds 300
    }

    Open-Game
    Write-Host ''
    Write-Host "Das Spiel läuft: $url" -ForegroundColor Green
    Write-Host 'Dieses Fenster offen lassen. Beenden mit Strg+C.'
    while (-not $server.HasExited) { Start-Sleep -Milliseconds 300 }
    if ($server.ExitCode -ne 0) { throw "Der Server wurde unerwartet beendet (Code $($server.ExitCode))." }
}
catch {
    $failed = $true
    Write-Host ''
    Write-Host "Fehler: $($_.Exception.Message)" -ForegroundColor Red
}
finally {
    if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
}

if ($failed) {
    # Damit die Meldung lesbar bleibt, wenn das Skript per Rechtsklick gestartet wurde.
    [void](Read-Host 'Zum Schließen Enter drücken')
    exit 1
}
