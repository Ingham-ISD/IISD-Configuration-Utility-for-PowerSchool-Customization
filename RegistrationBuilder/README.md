# Registration Builder

Generate a registration from a PowerSchool plugin folder:

```powershell
.\RegistrationBuilder\New-IISDRegistration.ps1 -PluginPath C:\Plugins\MyPlugin
```

The folder must contain `plugin.xml` and `web_root`. Extension fields also require their schema XML under `user_schema_root`; a plugin that supplies only student-source fields does not need a schema. By default the script creates `web_root/admin/iisd_configuration/registrations/registration_<plugin_name>.json` within that plugin. Spaces in the manifest name become underscores; use `-PluginName` to provide a stable name containing only letters, numbers, underscores, and hyphens. The name determines generated field IDs and the filename, so keep it stable across releases. For example, use `-PluginName TSDMedical` to update `registration_TSDMedical.json` when the plugin manifest name contains a space.

Use `-OutputDirectory` to write elsewhere for review. Existing files are never replaced unless `-Force` is specified. With `-Force`, the builder preserves existing field IDs, labels, manually supplied fields and metadata, CodeSets, group IDs and labels, and other registration properties. Fields are matched by source, extension name and field; groups are matched by page and container ID. Recognized group membership and page rows are updated from the fragments. Existing fields it cannot infer are retained with a warning; review and remove obsolete entries yourself. The builder refuses invalid or conflicting existing metadata rather than replacing it, and does not replace a file changed while generation is running. Keep a backup and review the result before deployment.

## What it can infer

- **Extension fields:** schema-backed `[coreTable.extensionName]field` bindings in complete rows named `iisdExtension_<lowercase extension name>_<lowercase field>`. Faculty fields need matching rows on both New Staff Member and Staff Demographics pages.
- **Student-source fields:** student-page rows named `iisdStudent_<lowercase field>` with an unambiguous student binding, including the supported lunch-balance and attendance-letter aliases. A matching extension binding inside a student-source row is recorded as `binding`. Check inferred labels, especially when page labels are PowerSchool message tokens.
- **Provider horizontal groups:** student template rows inside an `iisd-extension-templates` table, with a unique row ID, two cells, a plain-text group label, and direct member divs whose IDs and schema-backed bindings follow the extension convention. The builder creates `columnGroups` and registers all members. A dynamic label or ambiguous member requires manual metadata; malformed group structure stops generation.
- **Options:** unambiguous `codesetoptions` textareas tied to registered fields on student Demographics, or matching extension fields on both staff pages. A student Demographics datalist is registered when its matching `<datalist>` has a literal `aria-label` or `title` describing the list. Standard staff CodeSets and datalists without a descriptive label require manual metadata.

The builder supports one fragment per configurable page and stops if registrations would be ambiguous. It reports fields, bindings, groups, or option sources it cannot infer. Bindings supplied by other plugins, dynamic controls, and unsupported pages may need manual registration. A warning means the result needs review, not that those features were registered.

Labels for extension fields come from schema comments, or field names when comments are empty; underscores become spaces. Review every field, label, binding, group, CodeSet, fragment location, generated ID, and warning before deployment. The JSON is metadata only: it does not install a schema or include a fragment. The builder does not register the file. Deploy the provider and main plugin, ask the administrator to add its filename on **IISD Config Settings > Plugin Registrations**, and verify rendering and saved values in a non-production PowerSchool instance.

## Versions

The JSON `version` is the integer **registration format version**, currently `1`; the settings loader requires version 1. Change it only when the format contract changes, and update the loader and compatibility tests at the same time. Existing version 1 registrations without generator metadata remain valid.

The JSON `generatorVersion` is the builder's semantic version, currently `3.0.0`. Increase the script's `$generatorVersion` for every change to generation behavior or output: patch for fixes, minor for backward-compatible additions, major for incompatible generation changes. Update tests and this document with each increment. The generator version is independent of the plugin version and the registration format version; generating a file again with unchanged input and builder version does not increment it.

Run `pwsh -NoProfile -File RegistrationBuilder/RegistrationBuilder.test.ps1` to exercise generation and failure cases.
