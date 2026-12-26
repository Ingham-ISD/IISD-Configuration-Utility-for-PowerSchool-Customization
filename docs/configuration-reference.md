# Configuration and integration reference

## Supported pages

Under **System Management > Customizations > IISD Configuration**, choose a Section and Page. Supported pages are Student Demographics, Current Enrollment, Medical Contacts, and District Home; New Staff Member and Staff Demographics; and Teacher Student Demographics and Student 504. District Home exposes its ACT Writing preference; its layout remains in the student provider.

After saving, returning from the confirmation page restores the selected Section and Page in the same browser tab.

Configure field order, groups, display modes, and supported option-source behavior, then save. Native fields cannot be removed, only hidden. Registered fields can be added or removed. Group headers and settings expand together and start collapsed. The settings editor does not provide row-class editing.

Reset restores the original native row order with group styling and headers. If a group's rows are not consecutive in the native order, its rows are left unstyled. Registered fields, provider templates, and additional Submit buttons are excluded. Teacher 504 retains its read-only registered defaults because its provider-created page has no native fields. Save to apply the reset; PowerSchool preferences are not reset. Editing a reset layout activates the editor's configured order.

## Registration and preferences

Open **IISD Configuration**, then its **Plugin Registrations** link. Browse for provider files or enter an exact filename and check it; browsing requires Custom Page Management access. Save the selected list without removing other providers in use. Registration does not install or enable a plugin.

The selected filenames are stored in `iisd_registration_index`; until that preference is saved, the packaged `registrations/index.json` is used. A saved empty list also replaces the packaged index. Missing optional files may be logged in the browser console; other loading or validation errors are shown in settings. Install and enable the provider and ensure its registration and fragment are present if expected fields are missing.

`iisd_generic_page_config` stores generic layouts. Saving settings publishes `iisd_generic_teacher_snapshot`, containing the teacher catalog, layouts, and relevant provider metadata. Teacher pages use this snapshot instead of requesting administrator-only JSON. Save generic settings after changing registrations or catalog metadata; a missing or invalid snapshot requires an administrator to save settings again. Teacher pages have no data-entry form and default to Read-only.

The District Home setting uses `iisd_student_district_home_act_writing`. Its Student Extensions fragment continues to provide the ACT/LEP/ESL layout. Registration and layout preferences are independent of plugin installation.

## Provider contract

Each provider owns its schema, page fragments, and `web_root/admin/iisd_configuration/registrations/registration_<plugin_name>.json`. Its `pages` and field `rows` identify the supported page and server-rendered controls. Hidden template tables must use `iisd-extension-templates`; the runtime removes unused templates after moving configured content. Extension rows use `iisdExtension_<lowercase extension name>_<lowercase field>` IDs. Provider-authored student horizontal groups use a two-cell row with direct member divs identified in `columnGroups`; unselected members are hidden but remain enabled.

Optional registration `codeSets` describe CodeSet or datalist option sources. Configure the corresponding PowerSchool CodeTypes separately. The shared runtime uses registered option data for suggestions and validation; free-form behavior can be configured per supported field. See the [provider guide](new-plugin-developer-guide.md) and [Registration Builder](../RegistrationBuilder/README.md) for examples and limitations.

## Upgrade precautions

Back up installed plugin packages, data, existing configurations, and the registration index using your district's approved procedures. **Legacy module preferences and exports are not migrated or imported.** Recreate legacy layouts in the generic editor and verify them before production. Existing POC generic preferences use the same names and are retained; review them after upgrade.

Install compatible versions of the main plugin and providers together. In particular, Teacher Demographics and 504 hooks are packaged in IISD Student Extensions and load the shared main-plugin scripts. Do not retain the old runtimes or install the separate POC plugin alongside them. Save the generic settings to publish the teacher snapshot. Verify data, schema ownership, labels, registration selection, page rendering, and submission in a non-production SIS; this repository's tests do not replace live upgrade testing.

## Packaging

Each package has its own `plugin.xml`. The main package includes the catalog, settings, registrations editor, shared scripts, and administrator hooks. Staff and student packages supply their own schemas, controls, registrations, and labels.

```powershell
.\scripts\Package-IISD-Configuration.ps1 -Project IISD_Configuration
.\scripts\Package-IISD-Configuration.ps1 -Project IISD_Staff_Extensions
.\scripts\Package-IISD-Configuration.ps1 -Project IISD_Student_Extensions
```

Each build increments the selected plugin's patch version and creates `archives\<project>\<project>_v<version>.zip`. Main-plugin builds also update cache versions in its page hooks and in the two student-provider teacher hooks. Build the main package first and then rebuild and deploy the student provider when those hooks change; the provider hooks are not inside the main ZIP. The script retains the 10 most recently modified archives per project and moves older root-level project archives into the appropriate subfolder. Inspect its changes before deployment.

Run `.\tests\package-script.test.ps1` for package regression checks using temporary copies. Run `node --test tests/generic/*.test.js` and `node tests/package-layout.test.js` for generic and package-layout checks. The browser fixture at `tests/generic/generic-pages.browser.html` requires the repository served from one origin and a same-origin jQuery URL passed as `?jquery=/path/to/jquery.js`.
