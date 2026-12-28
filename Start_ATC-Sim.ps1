<#
.SYNOPSIS
    Menü für Final Vector: Air Traffic Control Strategy: spielen, prüfen, bauen und Flugplatzdaten holen.
.DESCRIPTION
    Ohne Angabe erscheint ein Menü, Enter startet das Spiel. Mit -Aktion läuft genau eine Aufgabe,
    zum Beispiel für eine Verknüpfung: .\Start_ATC-Sim.ps1 -Aktion Spiel

    Fehlende Pakete werden vorher installiert. Vorhandene Flugplatzdaten werden nur nach Rückfrage
    ersetzt, der alte Stand liegt danach unter atc-sim-json\_backup neben dem Projektordner.
    Strg+C beendet das Spiel und das Skript.
.EXAMPLE
    .\Start_ATC-Sim.ps1 -Aktion Daten -Icao edle -Umkreis 100
#>
param(
    [ValidateSet('Menue', 'Spiel', 'WLAN', 'Pruefen', 'Test', 'Browsertest', 'Build', 'Vorschau', 'Uebersicht', 'Daten', 'Import', 'Itch', 'Schluessel')]
    [string]$Aktion = 'Menue',
    # Vierstelliger ICAO-Code für Daten und Import
    [string]$Icao = '',
    # Meter Umgebung außerhalb der Platzgrenze, leer = Standard des Skripts
    [string]$Umkreis = ''
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$appDir = Join-Path $PSScriptRoot 'atc-sim'
$dataDir = Join-Path (Split-Path $PSScriptRoot -Parent) 'atc-sim-json'
$profileDir = Join-Path $appDir 'scripts/airports'
$airportDir = Join-Path $appDir 'src/data/airports'
# Fester Port: Spielstände und Bestwerte hängen im Browser an dieser Adresse.
$port = 5173
$url = "http://localhost:$port/"
$startTimeoutSec = 60
$script:server = $null
$script:node = $null
$script:npm = $null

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

function Confirm-Step([string]$Question) {
    return (Read-Host "$Question (j/N)").Trim() -match '^(j|ja|y|yes)$'
}

# Prüft Node.js und installiert fehlende Pakete, einmal je Aufruf des Skripts.
function Initialize-Tools {
    if ($script:npm) { return }
    $foundNode = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $foundNpm = Get-Command npm.cmd, npm -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $foundNode -or -not $foundNpm) {
        throw 'Node.js fehlt. Bitte die LTS-Version von https://nodejs.org installieren und das Skript neu starten.'
    }
    $version = [version]((& $foundNode.Source --version).TrimStart('v').Split('-')[0])
    $versionOk = ($version.Major -eq 20 -and $version.Minor -ge 19) -or ($version.Major -eq 22 -and $version.Minor -ge 12) -or $version.Major -ge 23
    if (-not $versionOk) {
        throw "Node.js $version passt nicht. Benötigt wird 20.19+, 22.12+ oder neuer: https://nodejs.org"
    }

    # npm legt diese Datei am Ende einer erfolgreichen Installation an.
    $installed = Join-Path $appDir 'node_modules/.package-lock.json'
    $lock = Join-Path $appDir 'package-lock.json'
    # Verglichen werden die Paketversionen, damit eine neue Spielversion allein keine Neuinstallation auslöst.
    $check = 'const r=f=>JSON.parse(require(`fs`).readFileSync(f,`utf8`)).packages,a=r(process.argv[1]),b=r(process.argv[2]);process.exit(Object.keys(a).every(k=>!k||(b[k]?b[k].version===a[k].version:a[k].optional))?0:1)'
    $upToDate = $false
    if (Test-Path $installed) {
        & $foundNode.Source -e $check $lock $installed
        $upToDate = $LASTEXITCODE -eq 0
    }
    if (-not $upToDate) {
        Write-Host 'Installiere Pakete, das dauert nur beim ersten Mal oder nach Updates ...' -ForegroundColor Cyan
        & $foundNpm.Source ci
        if ($LASTEXITCODE -ne 0) { throw 'Die Installation der Pakete ist fehlgeschlagen. Details stehen oben.' }
    }
    $script:node = $foundNode.Source
    $script:npm = $foundNpm.Source
}

function Invoke-NpmScript([string]$Name, [string[]]$Arguments = @()) {
    Initialize-Tools
    $call = @('run', $Name)
    if ($Arguments.Count) { $call += '--'; $call += $Arguments }
    & $script:npm @call
    if ($LASTEXITCODE -ne 0) { throw "npm run $Name ist fehlgeschlagen. Details stehen oben." }
}

function Start-Server {
    Initialize-Tools
    $script:server = Start-Process -FilePath $script:node -ArgumentList 'node_modules/vite/bin/vite.js', '--port', $port, '--strictPort' -WorkingDirectory $appDir -NoNewWindow -PassThru
    $null = $script:server.Handle # Sonst fehlt in Windows PowerShell 5.1 später der Exitcode.
    $deadline = (Get-Date).AddSeconds($startTimeoutSec)
    while (-not (Test-Game)) {
        if ($script:server.HasExited) { throw "Der Server konnte nicht starten. Ist Port $port durch ein anderes Programm belegt? Details stehen oben." }
        if ((Get-Date) -gt $deadline) { throw "Der Server antwortet nach $startTimeoutSec Sekunden nicht." }
        Start-Sleep -Milliseconds 300
    }
}

function Stop-Server {
    if ($script:server -and -not $script:server.HasExited) { Stop-Process -Id $script:server.Id -Force -ErrorAction SilentlyContinue }
    $script:server = $null
}

function Start-Game {
    if (Test-Game) {
        Write-Host 'Das Spiel läuft schon, ich öffne es in Edge.' -ForegroundColor Green
        Open-Game
        return
    }
    Initialize-Tools
    Write-Host "Starte Final Vector $(Get-GameVersion) ..." -ForegroundColor Cyan
    Start-Server
    Open-Game
    Write-Host ''
    Write-Host "Das Spiel läuft: $url" -ForegroundColor Green
    Write-Host 'Dieses Fenster offen lassen. Beenden mit Strg+C.'
    while (-not $script:server.HasExited) { Start-Sleep -Milliseconds 300 }
    if ($script:server.ExitCode -ne 0) { throw "Der Server wurde unerwartet beendet (Code $($script:server.ExitCode))." }
}

function Get-Package { return Get-Content (Join-Path $appDir 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json }
function Get-GameVersion { return (Get-Package).version }

# Die Liste kommt aus package.json, neue Tests erscheinen also von selbst.
function Select-Test([bool]$Browser) {
    $names = @((Get-Package).scripts.PSObject.Properties.Name | Where-Object { $_ -match '(^|:)test$' -and ($_ -match '(^|:)ui:test$') -eq $Browser } | Sort-Object)
    Write-Host ''
    for ($i = 0; $i -lt $names.Count; $i++) { Write-Host ('  {0,2}  {1}' -f ($i + 1), $names[$i]) }
    $answer = (Read-Host 'Nummer des Tests, Enter = zurück').Trim()
    if ($answer -notmatch '^\d{1,3}$' -or [int]$answer -lt 1 -or [int]$answer -gt $names.Count) { return $null }
    return $names[[int]$answer - 1]
}

function Start-BrowserTest {
    $name = Select-Test $true
    if (-not $name) { return }
    $own = -not (Test-Game)
    try {
        if ($own) { Write-Host 'Starte den Server für den Test ...' -ForegroundColor Cyan; Start-Server }
        Invoke-NpmScript $name
    }
    finally { if ($own) { Stop-Server } }
}

function Start-Build {
    if ((Test-Path (Join-Path $appDir 'dist')) -and -not (Confirm-Step 'Der letzte Build in atc-sim\dist wird ersetzt. Fortfahren?')) {
        Write-Host 'Abgebrochen, es wurde nichts geändert.'
        return
    }
    Invoke-NpmScript 'build'
}

function Start-Preview {
    if (-not (Test-Path (Join-Path $appDir 'dist/index.html'))) { throw 'Es gibt noch keinen Build. Bitte zuerst „Build erstellen“ ausführen.' }
    Write-Host 'Die Adresse steht gleich unten. Beenden mit Strg+C.'
    Invoke-NpmScript 'preview'
}

function Start-ItchBuild {
    if (-not (Test-Path (Join-Path $dataDir 'save-keys.json'))) { throw 'Es fehlt ein eigener Schlüssel für die Spielstände. Bitte zuerst Punkt 12 ausführen.' }
    Invoke-NpmScript 'build:itch'
}

function New-SaveKey {
    if ((Test-Path (Join-Path $dataDir 'save-keys.json')) -and -not (Confirm-Step 'Es gibt schon einen Schlüssel. Zusätzlich einen neuen anlegen und ab jetzt benutzen?')) {
        Write-Host 'Abgebrochen, es wurde nichts geändert.'
        return
    }
    Invoke-NpmScript 'save:key'
}

function Read-Icao {
    $code = $Icao
    if (-not $code) { $code = Read-Host 'ICAO-Code des Flugplatzes, zum Beispiel edle' }
    $code = $code.Trim().ToLowerInvariant()
    if ($code -notmatch '^[a-z0-9]{4}$') { throw 'Der Code besteht aus genau vier Buchstaben oder Ziffern, zum Beispiel EDLD oder K1T7.' }
    return $code
}

function Get-AirportFiles([string]$Code) {
    return [pscustomobject]@{
        Code    = $Code.ToUpperInvariant()
        Map     = Join-Path $dataDir "$Code/osm.geojson"
        Profile = Join-Path $profileDir "$Code.profile.json"
        Game    = Join-Path $airportDir "$Code.json"
    }
}

function Show-Airports {
    $codes = @()
    if (Test-Path $dataDir) { $codes += Get-ChildItem $dataDir -Directory | Where-Object { $_.Name -match '^[a-z0-9]{4}$' } | ForEach-Object { $_.Name } }
    if (Test-Path $profileDir) { $codes += Get-ChildItem $profileDir -Filter '*.profile.json' | ForEach-Object { $_.Name -replace '\.profile\.json$', '' } }
    $codes = @($codes | ForEach-Object { $_.ToLowerInvariant() } | Sort-Object -Unique)
    if (-not $codes.Count) { Write-Host 'Es gibt noch keine Daten echter Flugplätze.'; return }
    $state = { param($path) if (Test-Path $path) { (Get-Item $path).LastWriteTime.ToString('dd.MM.yyyy HH:mm') } else { 'fehlt' } }
    Write-Host ''
    Write-Host ('  {0,-6} {1,-18} {2,-18} {3,-18}' -f 'Platz', 'Karte', 'Profil', 'Flughafendatei')
    foreach ($code in $codes) {
        $files = Get-AirportFiles $code
        Write-Host ('  {0,-6} {1,-18} {2,-18} {3,-18}' -f $files.Code, (& $state $files.Map), (& $state $files.Profile), (& $state $files.Game))
    }
    Write-Host ''
    Write-Host "Abgerufene Daten: $dataDir"
}

# Die Rückfrage vor dem Überschreiben stellt das npm-Skript, sie gilt deshalb auch ohne dieses Menü.
function Get-AirportData {
    $code = Read-Icao
    $margin = $Umkreis
    if (-not $margin -and -not $Icao) { $margin = Read-Host 'Umkreis in Metern (0 bis 5000, in Städten etwa 100), Enter = Standard' }
    $margin = $margin.Trim()
    if ($margin -and ($margin -notmatch '^\d{1,4}$' -or [int]$margin -gt 5000)) { throw 'Der Umkreis muss eine ganze Zahl von 0 bis 5000 sein.' }
    $arguments = @('--icao', $code)
    if ($margin) { $arguments += '--margin'; $arguments += $margin }
    Invoke-NpmScript 'airport:fetch' $arguments
    if (-not (Test-Path (Get-AirportFiles $code).Profile)) {
        Write-Host ''
        Write-Host "Für $($code.ToUpperInvariant()) fehlt noch das Profil: atc-sim\scripts\airports\$code.profile.json" -ForegroundColor Yellow
        Write-Host 'Muster ist edld.profile.json, die Schritte stehen in docs\CONTENT-GUIDE.md, Abschnitt 1.8.'
    }
}

function Import-Airport {
    $code = Read-Icao
    $files = Get-AirportFiles $code
    if (-not (Test-Path $files.Map)) { throw "Für $($files.Code) gibt es noch keine Karte. Bitte zuerst die Daten holen." }
    if (-not (Test-Path $files.Profile)) { throw "Für $($files.Code) fehlt das Profil: $($files.Profile). Muster ist edld.profile.json, siehe docs\CONTENT-GUIDE.md, Abschnitt 1.8." }
    # Relative Pfade: So stören Leerzeichen im Projektordner npm nicht.
    Invoke-NpmScript 'airport:import' @("../../atc-sim-json/$code/osm.geojson", "scripts/airports/$code.profile.json", "src/data/airports/$code.json")
    $index = Join-Path $airportDir 'index.ts'
    if ((Test-Path $files.Game) -and (Get-Content $index -Raw -Encoding UTF8) -notmatch [regex]::Escape("./$code.json")) {
        Write-Host "Der Platz ist noch nicht im Spiel eingetragen, siehe docs\CONTENT-GUIDE.md, Abschnitt 1.6." -ForegroundColor Yellow
    }
}

$actions = @{
    Spiel       = { Start-Game }
    WLAN        = { Write-Host 'Nur im eigenen Netz verwenden. Auf dem anderen Gerät http://<eigene-IP>:5173 öffnen, beenden mit Strg+C.' -ForegroundColor Yellow; Invoke-NpmScript 'dev:lan' }
    Pruefen     = { Invoke-NpmScript 'accept'; Write-Host 'Alle Prüfungen bestanden.' -ForegroundColor Green }
    Test        = { $name = Select-Test $false; if ($name) { Invoke-NpmScript $name } }
    Browsertest = { Start-BrowserTest }
    Build       = { Start-Build }
    Vorschau    = { Start-Preview }
    Uebersicht  = { Show-Airports }
    Daten       = { Get-AirportData }
    Import      = { Import-Airport }
    Itch        = { Start-ItchBuild }
    Schluessel  = { New-SaveKey }
}
$menu = @{ '1' = 'Spiel'; '2' = 'WLAN'; '3' = 'Pruefen'; '4' = 'Test'; '5' = 'Browsertest'; '6' = 'Build'; '7' = 'Vorschau'; '8' = 'Uebersicht'; '9' = 'Daten'; '10' = 'Import'; '11' = 'Itch'; '12' = 'Schluessel' }

function Show-Menu {
    Write-Host ''
    Write-Host "Final Vector $(Get-GameVersion)" -ForegroundColor Cyan
    Write-Host ''
    Write-Host '  Spielen'
    Write-Host '     1  Spiel starten (Enter)'
    Write-Host '     2  Spiel im eigenen WLAN freigeben'
    Write-Host '  Prüfen'
    Write-Host '     3  Alles prüfen (accept, dauert einige Minuten)'
    Write-Host '     4  Einzelnen Test ausführen'
    Write-Host '     5  Browsertest ausführen'
    Write-Host '  Veröffentlichen'
    Write-Host '     6  Build erstellen'
    Write-Host '     7  Build ansehen'
    Write-Host '    11  ZIP für itch.io erstellen'
    Write-Host '    12  Neuen Schlüssel für Spielstände anlegen'
    Write-Host '  Flugplätze'
    Write-Host '     8  Übersicht der vorhandenen Daten'
    Write-Host '     9  Daten eines Flugplatzes aus dem Internet holen'
    Write-Host '    10  Flughafendatei für das Spiel erzeugen'
    Write-Host ''
    Write-Host '     0  Beenden'
    Write-Host ''
}

$failed = $false
$startDir = Get-Location
try {
    if (-not (Test-Path (Join-Path $appDir 'package.json'))) {
        throw "Spielordner nicht gefunden: $appDir. Das Skript muss im Hauptordner des Projekts liegen."
    }
    Set-Location $appDir
    if ($Aktion -ne 'Menue') { & $actions[$Aktion] }
    else {
        while ($true) {
            Show-Menu
            $choice = (Read-Host 'Auswahl').Trim()
            if ($choice -eq '') { $choice = '1' }
            if ($choice -eq '0') { break }
            if (-not $menu.ContainsKey($choice)) { Write-Host 'Bitte eine Zahl aus dem Menü eingeben.' -ForegroundColor Yellow; continue }
            # Ein Fehler beendet nur die Aufgabe, nicht das Menü.
            try { & $actions[$menu[$choice]] }
            catch { Write-Host ''; Write-Host "Fehler: $($_.Exception.Message)" -ForegroundColor Red }
            finally { Stop-Server }
            [void](Read-Host 'Weiter mit Enter')
        }
    }
}
catch {
    $failed = $true
    Write-Host ''
    Write-Host "Fehler: $($_.Exception.Message)" -ForegroundColor Red
}
finally {
    Stop-Server
    Set-Location $startDir
}

if ($failed) {
    # Damit die Meldung lesbar bleibt, wenn das Skript per Rechtsklick gestartet wurde.
    [void](Read-Host 'Zum Schließen Enter drücken')
    exit 1
}
