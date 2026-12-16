# IISD Configuration architecture

## Purpose and scope

IISD Configuration is a set of PowerSchool SIS plugins for configurable form field ordering. See the [faculty demographics architecture](./faculty_demographics/architecture.md), [student demographics architecture](./student_demographics/architecture.md), and [student current enrollment architecture](./student_edittransfer1/architecture.md) for their separate page, data, and persistence contracts.

The plugin does not create database columns or CodeSets through the settings page, query arbitrary PowerSchool tables, or provide a generic write-back binding for related tables. Extension fields use PowerSchool's `[coreTable.extensionName]fieldname` form notation, taking `coreTable` from `<extendedTable>` and `extensionName` from `<extensionname>`; they are treated as read/write by default, with extension mappings defaulting to `DCID` as the join key. The extension schema declares a fixed set of IISD fields; verify its compatibility with the target SIS.

## Package components

| Path | Responsibility |
|---|---|
| `IISD_Configuration/` | Main plugin manifest, settings, catalogs, shared runtime scripts, and fragments that load the runtime and apply page styling. |
| `IISD_Staff_Extensions/` | Faculty plugin manifest, schema, MessageKeys, and extension-field controls. |
| `IISD_Student_Extensions/` | Student plugin manifest, schema, MessageKeys, extension-field controls, and the independent district-home fragment. |
| `IISD_Configuration/pagecataloging/iisdConfiguration.json` | Adds the IISD settings navigation under System Management customizations. Titles use MessageKey lookups without the `~[text:]` wrapper. Increment affected catalog-entry versions when changing labels or destinations. |
| `scripts/Package-IISD-Configuration.ps1` | Selects a plugin, increments its independent patch version, validates package contents, and manages per-project ZIP archives. Main-plugin builds also synchronize configured cache and documentation version references. |

Use PowerSchool's RequireJS `jquery` module and its `$j` alias for DOM selection, updates, values, and event handlers wherever possible. Native JavaScript remains appropriate for data processing and browser APIs without an equivalent jQuery purpose.

## Runtime and configuration flow

Within `web_root/admin/iisd_configuration`, settings pages retain the `settings_<module>.html` naming convention and JavaScript files reside in `scripts/`. JavaScript and default-group files use `<scope>-<purpose>`: module-specific files include the module name, while `student-settings.js`, `student-edit.js`, `staff-settings.js`, and `staff-edit.js` contain the shared settings and runtime logic. `settings-import-export.js` provides configuration import and export for all settings pages. Each configurable module has a `<module>-definition.js` containing its fields and release defaults; settings and page runtime scripts load the appropriate definition before use.

Staff pages load their module definition as `window.IISDStaffPageDefinition` before the shared staff script. It supplies the field catalog, default configuration, default-group JSON filename, row selectors, and form-table lookup; an optional normalization function handles legacy mappings. The existing staff logic also contains demographics-specific behavior such as ethnicity rows and CodeSet controls, so verify and adapt those behaviors when adding a different staff page.

Main-plugin page fragments expose the saved preferences, load the module definitions and shared field-ordering scripts, and apply page-specific styling. Extension-package fragments supply extension-specific fields and controls. Page fragments render extension labels using PowerSchool MessageKeys. Each package has a `MessageKeys/<lowercase_project_name>.US_en.properties` file with disjoint English keys; staff and student extension keys use the `iisd_staff_extensions` and `iisd_student_extensions` namespaces, respectively. Verify the renamed files load correctly on the target SIS. Add locale-specific properties files to the corresponding packages.

All plugin JavaScript should use PowerSchool's provided RequireJS `jquery` module and its `$j` alias wherever possible, rather than global jQuery/`$` or native DOM APIs. Both the settings script and studentdemographics-page script now load the module with `require(["jquery"], function ($j) { ... })` and use `$j` for selection, DOM updates, values, and event handlers. Native JavaScript remains appropriate for non-DOM operations such as JSON parsing and array/object processing.

The manifest name is `IISD Configuration`, its description is `Configurable form field ordering (native and extension).`, and its current version is `26.12.165`. JavaScript, autocomplete CSS, and default-group JSON requests include matching `?v=26.12.165` query parameters to invalidate stale browser caches after deployment. Run `.\scripts\Package-IISD-Configuration.ps1 -Project IISD_Configuration` to increment its patch component and produce `archives\IISD_Configuration\IISD_Configuration_v<version>.zip`. Inspect its side effects before running it. It marks automatic installation as required and enables automatic redeploy.

## Packaging and deployment

Run `.\scripts\Package-IISD-Configuration.ps1 -Project <project>` with `IISD_Configuration`, `IISD_Staff_Extensions`, or `IISD_Student_Extensions`; omitting `-Project` displays a multiple-choice prompt. Only the selected manifest's patch version is incremented. Each project writes `archives\<project>\<project>_v<version>.zip`, migrates its prior ZIPs from the repository root and directly from `archives\`, and independently retains the 10 most recently modified ZIPs. Main-plugin builds synchronize configured cache-busting and documentation references, including script URLs in the main page fragments. Extension packages do not need rebuilding solely because those runtime URLs changed. Extension builds leave main-plugin files and shared-script URL versions unchanged. Inspect these side effects before running it.

The main ZIP has `plugin.xml`, `pagecataloging/`, `web_root/`, and `MessageKeys/` at its root. The staff and student ZIPs each have `plugin.xml`, `user_schema_root/`, `web_root/`, and `MessageKeys/` at their root. The registration page stores selected filenames in the `iisd_registration_index` preference, using the packaged index until that preference is saved. The CPM tree is used only to discover candidates, not on normal runtime pages. See the [configuration reference](configuration-reference.md) for packaging, registration, fragment requirements, and migration precautions. Main-plugin page fragments load its runtime; extension fragments provide extension-specific controls, and registration files extend the settings catalogs without loading fragments or creating controls.

## Validation and extension guidance

- Parse changed JSON and XML and run relevant automated tests.
- Open `tests/config-transfer.test.html` in a browser to exercise configuration JSON transfers and feedback styling against the supplied `tests/powerschool_screen.css` copy. PowerSchool image assets are not included in this local test.
- Verify page cataloging, permissions, markup, form submission, and persisted values in the target PowerSchool version and district configuration.
- Keep schema declarations, settings catalogs, validation, and rendered controls consistent.
- Treat hidden or client-side read-only controls as presentation behavior, not security restrictions.
- Update project-wide and area-specific documentation when their respective contracts change.

See the [project-wide mapping guidance](./field-mappings-and-runtime.md) and the [faculty runtime contract](./faculty_demographics/field-mappings-and-runtime.md).
