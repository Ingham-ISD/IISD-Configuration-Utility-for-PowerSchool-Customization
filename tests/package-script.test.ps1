$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$temporaryRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("IISD-package-tests-" + [guid]::NewGuid())
$projects = @("IISD_Configuration", "IISD_Staff_Extensions", "IISD_Student_Extensions")

function Assert-True($condition, [string]$message) {
    if (-not $condition) { throw $message }
}

function Get-Version([string]$projectName) {
    $manifest = [xml](Get-Content -LiteralPath (Join-Path $temporaryRoot "$projectName\plugin.xml") -Raw)
    return $manifest.plugin.version
}

function Assert-Fails([scriptblock]$action, [string]$expectedMessage) {
    try {
        & $action | Out-Null
    }
    catch {
        Assert-True ($_.Exception.Message -like "*$expectedMessage*") "Unexpected error: $_"
        return
    }
    throw "Expected failure: $expectedMessage"
}

try {
    New-Item -ItemType Directory -Path $temporaryRoot | Out-Null
    foreach ($name in @("scripts", "docs") + $projects) {
        Copy-Item -LiteralPath (Join-Path $root $name) -Destination $temporaryRoot -Recurse
    }
    $script = Join-Path $temporaryRoot "scripts\Package-IISD-Configuration.ps1"
    $versions = @{}
    foreach ($project in $projects) { $versions[$project] = Get-Version $project }

    $parts = $versions["IISD_Configuration"].Split(".")
    $nextMainVersion = "{0}.{1}.{2}" -f $parts[0], $parts[1], ([int]$parts[2] + 1)
    $facultyFragmentPath = Join-Path $temporaryRoot "IISD_Configuration\web_root\admin\faculty\edit.iisd_configuration.content.footer.txt"
    $facultyFragment = [System.IO.File]::ReadAllText($facultyFragmentPath)
    $currentReference = "?v=$($versions['IISD_Configuration'])"
    $nextReference = "?v=$nextMainVersion"
    $facultyFragment = $facultyFragment.Replace($nextReference, $currentReference)
    $facultyFragment = $facultyFragment.Replace("generic-runtime.js$currentReference", "generic-runtime.js$nextReference")
    [System.IO.File]::WriteAllText($facultyFragmentPath, $facultyFragment)

    $invalidFragment = $facultyFragment.Replace("generic-runtime.js$nextReference", "generic-runtime.js?v=1.2.3")
    [System.IO.File]::WriteAllText($facultyFragmentPath, $invalidFragment)
    Assert-Fails { & $script -Project "IISD_Configuration" } "Expected exactly 4 cache references"
    [System.IO.File]::WriteAllText($facultyFragmentPath, $facultyFragment + "`n<script src=`"extra.js$currentReference`"></script>")
    Assert-Fails { & $script -Project "IISD_Configuration" } "Expected exactly 4 cache references"
    [System.IO.File]::WriteAllText($facultyFragmentPath, $facultyFragment)

    $archivesRoot = Join-Path $temporaryRoot "archives"
    New-Item -ItemType Directory -Path $archivesRoot | Out-Null
    $otherArchive = Join-Path $archivesRoot "IISD_Student_Extensions_old.zip"
    [System.IO.File]::WriteAllText($otherArchive, "Leave this project alone")
    $staffArchives = Join-Path $archivesRoot "IISD_Staff_Extensions"
    New-Item -ItemType Directory -Path $staffArchives | Out-Null
    for ($index = 0; $index -lt 11; $index++) {
        $oldArchive = Join-Path $staffArchives "IISD_Staff_Extensions_old$index.zip"
        [System.IO.File]::WriteAllText($oldArchive, "Old archive")
        (Get-Item -LiteralPath $oldArchive).LastWriteTime = (Get-Date).AddDays(-30 + $index)
    }
    $rootArchive = Join-Path $temporaryRoot "IISD_Staff_Extensions_root.zip"
    $flatArchive = Join-Path $archivesRoot "IISD_Staff_Extensions_flat.zip"
    [System.IO.File]::WriteAllText($rootArchive, "Root archive")
    [System.IO.File]::WriteAllText($flatArchive, "Flat archive")

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    foreach ($project in $projects) {
        $beforeFiles = @{}
        foreach ($otherProject in $projects | Where-Object { $_ -ne $project }) {
            foreach ($file in Get-ChildItem -LiteralPath (Join-Path $temporaryRoot $otherProject) -File -Recurse) {
                $beforeFiles[$file.FullName] = (Get-FileHash -LiteralPath $file.FullName).Hash
            }
        }
        & $script -Project $project | Out-Null
        $parts = $versions[$project].Split(".")
        $expectedVersion = "{0}.{1}.{2}" -f $parts[0], $parts[1], ([int]$parts[2] + 1)
        Assert-True ((Get-Version $project) -eq $expectedVersion) "$project did not increment its own version"
        $versions[$project] = $expectedVersion
        foreach ($otherProject in $projects | Where-Object { $_ -ne $project }) {
            Assert-True ((Get-Version $otherProject) -eq $versions[$otherProject]) "$otherProject version changed"
        }
        if ($project -ne "IISD_Configuration") {
            foreach ($path in $beforeFiles.Keys) {
                Assert-True ((Get-FileHash -LiteralPath $path).Hash -eq $beforeFiles[$path]) "Extension build changed $path"
            }
        }
        $archivePath = Join-Path $archivesRoot "$project\${project}_v$expectedVersion.zip"
        $zip = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
        try {
            Assert-True ($null -ne $zip.GetEntry("plugin.xml")) "$project archive has no root manifest"
            $messageKeysEntry = "MessageKeys/$($project.ToLowerInvariant()).US_en.properties"
            Assert-True ($null -ne $zip.GetEntry($messageKeysEntry)) "$project archive is missing $messageKeysEntry"
            if ($project -ne "IISD_Configuration") {
                Assert-True ($null -eq $zip.GetEntry("MessageKeys/iisd_configuration.US_en.properties")) "$project archive contains the old MessageKeys filename"
            }
            $reader = [System.IO.StreamReader]::new($zip.GetEntry("plugin.xml").Open())
            try { $packagedManifest = [xml]$reader.ReadToEnd() }
            finally { $reader.Dispose() }
            Assert-True ($packagedManifest.plugin.version -eq $expectedVersion) "Wrong packaged version"
            foreach ($file in Get-ChildItem -LiteralPath (Join-Path $temporaryRoot $project) -File -Recurse) {
                $entryName = $file.FullName.Substring((Join-Path $temporaryRoot $project).Length + 1).Replace("\", "/")
                Assert-True ($null -ne $zip.GetEntry($entryName)) "$project archive missing $entryName"
            }
            if ($project -eq "IISD_Configuration") {
                $entry = $zip.GetEntry("web_root/admin/iisd_configuration/generic-settings.html")
                $reader = [System.IO.StreamReader]::new($entry.Open())
                try { $settings = $reader.ReadToEnd() }
                finally { $reader.Dispose() }
                Assert-True ([regex]::Matches($settings, [regex]::Escape("?v=$expectedVersion")).Count -eq 3) "Generic settings has stale script versions"
                foreach ($page in @("demo", "504")) {
                    $teacherFragment = Get-Content -LiteralPath (Join-Path $temporaryRoot "IISD_Student_Extensions\web_root\teachers\studentpages\$page.iisd_configuration.content.footer.txt") -Raw
                    Assert-True ([regex]::Matches($teacherFragment, [regex]::Escape("?v=$expectedVersion")).Count -eq 4) "$page teacher fragment has stale shared script versions"
                    foreach ($scriptName in @("registrations.js", "generic-pages.js", "group-layout.js", "generic-runtime.js")) {
                        Assert-True ($teacherFragment.Contains("$scriptName`?v=$expectedVersion")) "$page teacher fragment has an outdated $scriptName"
                    }
                }
                foreach ($page in @("edit", "new")) {
                    $entry = $zip.GetEntry("web_root/admin/faculty/$page.iisd_configuration.content.footer.txt")
                    $reader = [System.IO.StreamReader]::new($entry.Open())
                    try { $fragment = $reader.ReadToEnd() }
                    finally { $reader.Dispose() }
                    foreach ($scriptName in @("registrations.js", "generic-pages.js", "group-layout.js", "generic-runtime.js")) {
                        Assert-True ($fragment.Contains("$scriptName`?v=$expectedVersion")) "$page archive has an outdated $scriptName"
                    }
                    Assert-True ([regex]::Matches($fragment, [regex]::Escape("?v=$expectedVersion")).Count -eq 4) "$page archive has unexpected faculty script versions"
                }
                foreach ($page in @("edittransfer1", "emergency")) {
                    $entry = $zip.GetEntry("web_root/admin/students/$page.iisd_configuration.content.footer.txt")
                    $reader = [System.IO.StreamReader]::new($entry.Open())
                    try { $fragment = $reader.ReadToEnd() }
                    finally { $reader.Dispose() }
                    Assert-True ($fragment.Contains("registrations.js?v=$expectedVersion")) "$page archive has an outdated registration loader"
                    Assert-True ([regex]::Matches($fragment, [regex]::Escape("?v=$expectedVersion")).Count -eq 4) "$page archive has unexpected student script versions"
                }
                foreach ($file in Get-ChildItem -LiteralPath (Join-Path $temporaryRoot "IISD_Configuration\web_root\admin") -File -Recurse |
                    Where-Object { $_.Name -like "*.iisd_configuration.content.footer.txt" }) {
                    Assert-True ((Get-Content -LiteralPath $file.FullName -Raw).Contains("?v=$expectedVersion")) "Shared cache URL was not updated"
                }
            }
        }
        finally { $zip.Dispose() }
        if ($project -eq "IISD_Staff_Extensions") {
            Assert-True ((@(Get-ChildItem -LiteralPath $staffArchives -File -Filter "*.zip")).Count -eq 10) "Retention is not per project"
            Assert-True (-not (Test-Path -LiteralPath $rootArchive)) "Root archive was not migrated"
            Assert-True (-not (Test-Path -LiteralPath $flatArchive)) "Flat archive was not migrated"
            Assert-True (Test-Path -LiteralPath (Join-Path $staffArchives "IISD_Staff_Extensions_root.zip")) "Migrated root archive missing"
            Assert-True (Test-Path -LiteralPath (Join-Path $staffArchives "IISD_Staff_Extensions_flat.zip")) "Migrated flat archive missing"
            Assert-True (Test-Path -LiteralPath $otherArchive) "Retention affected another project"
        }
    }

    $mainVersion = Get-Version "IISD_Configuration"
    $studentVersion = Get-Version "IISD_Student_Extensions"
    $powershellExecutable = (Get-Process -Id $PID).Path
    $promptOutput = "2" | & $powershellExecutable -NoProfile -File $script 2>&1
    Assert-True ($LASTEXITCODE -eq 0) "Interactive build failed: $promptOutput"
    Assert-True ((Get-Version "IISD_Staff_Extensions") -ne $versions["IISD_Staff_Extensions"]) "Prompt did not build selected project"
    Assert-True ((Get-Version "IISD_Configuration") -eq $mainVersion) "Prompt build changed main version"
    Assert-True ((Get-Version "IISD_Student_Extensions") -eq $studentVersion) "Prompt build changed student version"
    Assert-Fails { & $script -Project "RegistrationBuilder" } "ValidateSet"

    $manifestPath = Join-Path $temporaryRoot "IISD_Staff_Extensions\plugin.xml"
    $originalManifest = [System.IO.File]::ReadAllText($manifestPath)
    Remove-Item -LiteralPath (Join-Path $temporaryRoot "IISD_Staff_Extensions\user_schema_root\U_IISD_Teachers.xml")
    Assert-Fails { & $script -Project "IISD_Staff_Extensions" } "missing required entry"
    Assert-True ([System.IO.File]::ReadAllText($manifestPath) -ceq $originalManifest) "Failed build did not restore original manifest"
    Assert-True ((@(Get-ChildItem -LiteralPath $temporaryRoot -File -Filter "*.building.zip")).Count -eq 0) "Failed build left a temporary ZIP"
    $parts = (Get-Version "IISD_Staff_Extensions").Split(".")
    $nextVersion = "{0}.{1}.{2}" -f $parts[0], $parts[1], ([int]$parts[2] + 1)
    $collisionPath = Join-Path $staffArchives "IISD_Staff_Extensions_v$nextVersion.zip"
    [System.IO.File]::WriteAllText($collisionPath, "Existing release")
    Assert-Fails { & $script -Project "IISD_Staff_Extensions" } "output archive already exists"
    Assert-True ([System.IO.File]::ReadAllText($collisionPath) -ceq "Existing release") "Existing archive was overwritten"
    Assert-True ([System.IO.File]::ReadAllText($manifestPath) -ceq $originalManifest) "Collision changed the manifest"
    Write-Output "Package script checks passed."
}
finally {
    if (Test-Path -LiteralPath $temporaryRoot) {
        Remove-Item -LiteralPath $temporaryRoot -Recurse -Force
    }
}
