[CmdletBinding()]
param(
    [ValidateSet("IISD_Configuration", "IISD_Staff_Extensions", "IISD_Student_Extensions")]
    [string]$Project
)

$ErrorActionPreference = "Stop"

if (-not $Project) {
    $projects = @("IISD_Configuration", "IISD_Staff_Extensions", "IISD_Student_Extensions")
    $choices = for ($index = 0; $index -lt $projects.Count; $index++) {
        [System.Management.Automation.Host.ChoiceDescription]::new(
            "&$($index + 1) - $($projects[$index])"
        )
    }
    $selection = $Host.UI.PromptForChoice("Build project", "Select the plugin to package:", $choices, 0)
    if ($selection -lt 0 -or $selection -ge $projects.Count) {
        throw "No valid project was selected."
    }
    $Project = $projects[$selection]
}

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$pluginRoot = Join-Path $projectRoot $Project
$manifestPath = Join-Path $pluginRoot "plugin.xml"
$manifest = [System.IO.File]::ReadAllText($manifestPath)
$versionMatches = [regex]::Matches($manifest, 'version="(\d+)\.(\d+)\.(\d+)"')
if ($versionMatches.Count -ne 1) {
    throw "Expected exactly one three-part plugin version in plugin.xml."
}

$versionMatch = $versionMatches[0]
$currentVersion = $versionMatch.Value.Substring(9, $versionMatch.Value.Length - 10)
$parts = $currentVersion.Split(".")
$patch = [int]::Parse($parts[2], [Globalization.CultureInfo]::InvariantCulture)
$nextVersion = "{0}.{1}.{2}" -f $parts[0], $parts[1], ($patch + 1)
$legacyArchivesDirectory = Join-Path $projectRoot "archives"
$archivesDirectory = Join-Path $legacyArchivesDirectory $Project
$archivePath = Join-Path $archivesDirectory "${Project}_v$nextVersion.zip"
if (Test-Path -LiteralPath $archivePath) {
    throw "The output archive already exists: $archivePath"
}

$cacheVersionFiles = @(
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\registrations.html"; Count = 2; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\adminportal\settings_staff_demographics.html"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\scripts\staff-settings.js"; Count = 1; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\scripts\staff-edit.js"; Count = 1; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\adminportal\settings_student_demographics.html"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\adminportal\settings_student_edittransfer1.html"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\adminportal\settings_student_emergency.html"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\teacherportal\settings_student_demo.html"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\teacherportal\settings_student_504.html"; Count = 4; Packaged = $true },
    # This provider fragment references scripts owned by IISD_Configuration but is packaged separately.
    @{ Path = "IISD_Student_Extensions\web_root\teachers\studentpages\demo.iisd_configuration.content.footer.txt"; Count = 5; Packaged = $false },
    @{ Path = "IISD_Student_Extensions\web_root\teachers\studentpages\504.iisd_configuration.content.footer.txt"; Count = 4; Packaged = $false },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\scripts\student-settings.js"; Count = 1; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\iisd_configuration\scripts\student-edit.js"; Count = 1; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\students\generaldemographics.iisd_configuration.content.footer.txt"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\students\edittransfer1.iisd_configuration.content.footer.txt"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\students\emergency.iisd_configuration.content.footer.txt"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\faculty\edit.iisd_configuration.content.footer.txt"; Count = 4; Packaged = $true },
    @{ Path = "IISD_Configuration\web_root\admin\faculty\new.iisd_configuration.content.footer.txt"; Count = 4; Packaged = $true }
)
$documentationFiles = @(
    "docs\architecture.md",
    "docs\field-mappings-and-runtime.md",
    "docs\faculty_demographics\architecture.md",
    "docs\faculty_demographics\field-mappings-and-runtime.md"
)
if ($Project -ne "IISD_Configuration") {
    $cacheVersionFiles = @()
    $documentationFiles = @()
}
$updatedFiles = @{}
$originalFiles = @{}
$manifestRelativePath = "$Project\plugin.xml"
$originalFiles[$manifestRelativePath] = $manifest
$updatedFiles[$manifestRelativePath] = $manifest -replace [regex]::Escape($versionMatch.Value), "version=`"$nextVersion`""

foreach ($cacheFile in $cacheVersionFiles) {
    $relativePath = $cacheFile.Path
    $path = Join-Path $projectRoot $relativePath
    $content = [System.IO.File]::ReadAllText($path)
    $oldReference = "?v=$currentVersion"
    $nextReference = "?v=$nextVersion"
    $references = [regex]::Matches($content, '\?v=\d+\.\d+\.\d+')
    if ($references.Count -ne $cacheFile.Count -or
        @($references | Where-Object { $_.Value -ne $oldReference -and $_.Value -ne $nextReference }).Count -ne 0) {
        throw "Expected exactly $($cacheFile.Count) cache references at $oldReference or $nextReference in $relativePath."
    }
    $originalFiles[$relativePath] = $content
    $updatedFiles[$relativePath] = $content.Replace($oldReference, $nextReference)
}

foreach ($relativePath in $documentationFiles) {
    $path = Join-Path $projectRoot $relativePath
    $content = [System.IO.File]::ReadAllText($path)
    $originalFiles[$relativePath] = $content
    $updatedFiles[$relativePath] = $content.Replace($currentVersion, $nextVersion)
}

$temporaryArchivePath = Join-Path $projectRoot ".${Project}_v$nextVersion.building.zip"
if (Test-Path -LiteralPath $temporaryArchivePath) {
    throw "Temporary build archive already exists: $temporaryArchivePath"
}

$legacyArchives = @(Get-ChildItem -LiteralPath $projectRoot -File -Filter "$Project*.zip")
if (Test-Path -LiteralPath $legacyArchivesDirectory) {
    $legacyArchives += @(Get-ChildItem -LiteralPath $legacyArchivesDirectory -File -Filter "$Project*.zip")
}
$archiveNames = @{}
foreach ($legacyArchive in $legacyArchives) {
    $archiveDestination = Join-Path $archivesDirectory $legacyArchive.Name
    if ($archiveNames.ContainsKey($legacyArchive.Name) -or $legacyArchive.Name -eq "${Project}_v$nextVersion.zip") {
        throw "Cannot archive $($legacyArchive.Name); duplicate archive name."
    }
    if (Test-Path -LiteralPath $archiveDestination) {
        throw "Cannot archive $($legacyArchive.Name); destination already exists: $archiveDestination"
    }
    $archiveNames[$legacyArchive.Name] = $true
}

$packagePaths = @(".\plugin.xml", ".\web_root", ".\MessageKeys")
if ($Project -eq "IISD_Configuration") {
    $packagePaths += ".\pagecataloging"
}
else {
    $packagePaths += ".\user_schema_root"
}

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
try {
    foreach ($relativePath in $updatedFiles.Keys) {
        [System.IO.File]::WriteAllText(
            (Join-Path $projectRoot $relativePath),
            $updatedFiles[$relativePath],
            $utf8NoBom
        )
    }

    Push-Location $pluginRoot
    try {
        Compress-Archive `
            -Path $packagePaths `
            -DestinationPath $temporaryArchivePath `
            -CompressionLevel Optimal
    }
    finally {
        Pop-Location
    }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($temporaryArchivePath)
    try {
        $entries = @($archive.Entries)
        $entryNames = $entries | ForEach-Object { $_.FullName }
        $requiredEntries = @(
            "plugin.xml",
            "MessageKeys/$($Project.ToLowerInvariant()).US_en.properties",
            "pagecataloging/iisdConfiguration.json",
            "web_root/admin/iisd_configuration/registrations.html",
            "web_root/admin/iisd_configuration/adminportal/settings_staff_demographics.html",
            "web_root/admin/iisd_configuration/scripts/settings-import-export.js",
            "web_root/admin/iisd_configuration/scripts/registrations.js",
            "web_root/admin/iisd_configuration/scripts/group-layout.js",
            "web_root/admin/iisd_configuration/registrations/index.json",
            "web_root/admin/iisd_configuration/staff-demographics-default-column-groups.json",
            "web_root/admin/iisd_configuration/scripts/staff-demographics-definition.js",
            "web_root/admin/iisd_configuration/scripts/staff-settings.js",
            "web_root/admin/iisd_configuration/scripts/staff-edit.js",
            "web_root/wildcards/iisd_configuration_styles.txt",
            "web_root/admin/iisd_configuration/adminportal/settings_student_demographics.html",
            "web_root/admin/iisd_configuration/adminportal/settings_student_district_home.html",
            "web_root/admin/iisd_configuration/teacherportal/settings_student_demo.html",
            "web_root/admin/iisd_configuration/teacherportal/settings_student_504.html",
            "web_root/admin/iisd_configuration/scripts/student-demographics-definition.js",
            "web_root/admin/iisd_configuration/scripts/teacher-student-demo-definition.js",
            "web_root/admin/iisd_configuration/scripts/teacher-student-504-definition.js",
            "web_root/admin/iisd_configuration/scripts/teacher-student-demo-edit.js",
            "web_root/admin/iisd_configuration/adminportal/settings_student_edittransfer1.html",
            "web_root/admin/iisd_configuration/scripts/student-edittransfer1-definition.js",
            "web_root/admin/iisd_configuration/adminportal/settings_student_emergency.html",
            "web_root/admin/iisd_configuration/scripts/student-emergency-definition.js",
            "web_root/admin/iisd_configuration/scripts/student-settings.js",
            "web_root/admin/iisd_configuration/scripts/student-edit.js",
            "web_root/admin/iisd_configuration/student-demographics-default-column-groups.json",
            "web_root/admin/faculty/edit.iisd_configuration.content.footer.txt",
            "web_root/admin/faculty/new.iisd_configuration.content.footer.txt",
            "web_root/admin/students/generaldemographics.iisd_configuration.content.footer.txt",
            "web_root/admin/students/edittransfer1.iisd_configuration.content.footer.txt",
            "web_root/admin/students/emergency.iisd_configuration.content.footer.txt"
        )
        if ($Project -ne "IISD_Configuration") {
            $requiredEntries = @(
                "plugin.xml",
                "MessageKeys/$($Project.ToLowerInvariant()).US_en.properties",
                "web_root/admin/iisd_configuration/registrations/registration_$Project.json"
            )
            if ($Project -eq "IISD_Staff_Extensions") {
                $requiredEntries += @(
                    "user_schema_root/U_IISD_Teachers.xml",
                    "web_root/admin/faculty/edit.iisd_staff_extensions.content.footer.txt",
                    "web_root/admin/faculty/new.iisd_staff_extensions.content.footer.txt"
                )
            }
            else {
                $requiredEntries += @(
                    "user_schema_root/U_IISD_Students.xml",
                    "web_root/admin/students/generaldemographics.iisd_student_extensions.content.footer.txt",
                    "web_root/admin/students/edittransfer1.iisd_student_extensions.content.footer.txt",
                    "web_root/admin/students/emergency.iisd_student_extensions.content.footer.txt",
                    "web_root/admin/students/district/home.iisd_student_extensions.content.footer.txt",
                    "web_root/teachers/studentpages/504.html",
                    "web_root/teachers/studentpages/504.iisd_configuration.content.footer.txt"
                )
            }
        }
        foreach ($requiredEntry in $requiredEntries) {
            if ($entryNames -notcontains $requiredEntry) {
                throw "Package is missing required entry: $requiredEntry"
            }
        }

        $groupFiles = @()
        if ($Project -eq "IISD_Configuration") {
            $groupFiles = @(
                "web_root/admin/iisd_configuration/staff-demographics-default-column-groups.json",
                "web_root/admin/iisd_configuration/student-demographics-default-column-groups.json"
            )
        }
        foreach ($groupFile in $groupFiles) {
            $defaultGroupsEntry = $archive.GetEntry($groupFile)
            $defaultGroupsReader = [System.IO.StreamReader]::new($defaultGroupsEntry.Open())
            try {
                $defaultGroupsConfig = $defaultGroupsReader.ReadToEnd() | ConvertFrom-Json
            }
            finally {
                $defaultGroupsReader.Dispose()
            }
            if ($defaultGroupsConfig.version -ne 1 -or $null -eq $defaultGroupsConfig.groups) {
                throw "$groupFile must contain version 1 and a groups array."
            }
        }

        $manifestEntry = $archive.GetEntry("plugin.xml")
        $manifestReader = [System.IO.StreamReader]::new($manifestEntry.Open())
        try {
            $packagedManifest = $manifestReader.ReadToEnd()
        }
        finally {
            $manifestReader.Dispose()
        }
        if ($packagedManifest -notmatch ('version="' + [regex]::Escape($nextVersion) + '"')) {
            throw "Package manifest does not declare version $nextVersion."
        }

        foreach ($cacheFile in $cacheVersionFiles) {
            if (-not $cacheFile.Packaged) { continue }
            $relativePath = $cacheFile.Path
            $entryName = $relativePath.Substring("IISD_Configuration\".Length).Replace("\", "/")
            $entry = $archive.GetEntry($entryName)
            $reader = [System.IO.StreamReader]::new($entry.Open())
            try {
                $content = $reader.ReadToEnd()
            }
            finally {
                $reader.Dispose()
            }
            if ([regex]::Matches($content, [regex]::Escape("?v=$nextVersion")).Count -ne $cacheFile.Count) {
                throw "Package has a stale cache version in $entryName."
            }
        }
    }
    finally {
        $archive.Dispose()
    }

    if (-not (Test-Path -LiteralPath $archivesDirectory)) {
        New-Item -ItemType Directory -Path $archivesDirectory | Out-Null
    }
    foreach ($legacyArchive in $legacyArchives) {
        Move-Item -LiteralPath $legacyArchive.FullName -Destination (Join-Path $archivesDirectory $legacyArchive.Name)
    }
    Move-Item -LiteralPath $temporaryArchivePath -Destination $archivePath

    $archives = @(Get-ChildItem -LiteralPath $archivesDirectory -File -Filter "*.zip" |
        Sort-Object -Property @{ Expression = "LastWriteTime"; Descending = $true },
            @{ Expression = "Name"; Descending = $true })
    if ($archives.Count -gt 10) {
        foreach ($oldArchive in $archives | Select-Object -Skip 10) {
            Remove-Item -LiteralPath $oldArchive.FullName -Force
        }
    }

    Write-Output "Updated ${Project} plugin version: $currentVersion -> $nextVersion"
    Write-Output "Created install package: $archivePath"
    if ($Project -eq "IISD_Configuration") {
        Write-Output "Deploy with compatible extension plugins; shared script URLs are managed by IISD_Configuration."
    }
    Write-Output "Retained the 10 most recent ZIP files in $archivesDirectory"
}
catch {
    foreach ($relativePath in $updatedFiles.Keys) {
        [System.IO.File]::WriteAllText(
            (Join-Path $projectRoot $relativePath),
            $originalFiles[$relativePath],
            $utf8NoBom
        )
    }
    if (Test-Path -LiteralPath $temporaryArchivePath) {
        Remove-Item -LiteralPath $temporaryArchivePath -Force
    }
    throw
}
