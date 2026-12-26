# Convert an existing plugin for IISD Configuration

This guide is for the author of an existing PowerSchool plugin. It explains how to let IISD Configuration place your plugin's fields without taking ownership of your plugin or its data.

For a complete working-format example of the files and JSON, see [Create a plugin for IISD Configuration](new-plugin-developer-guide.md). Make and test these changes in a **non-production PowerSchool instance** first.

## Step 1: Inventory and back up the existing plugin

1. Keep a copy of the current plugin package, source, version, registration metadata if any, and district configuration. Follow your district's backup and recovery process for the data.
2. List the pages your plugin changes, its schema and field names, PowerSchool control bindings, scripts, IDs, labels, permissions, and any existing custom groups.
3. Identify which fields IISD Configuration should manage and which features should remain entirely under your plugin's control. It supports student Demographics, Edit Current Enrollment, and Medical Contacts; New Staff Member and Staff Demographics; and Teacher Student Demographics and 504.
4. Record the extension's `<extensionname>`, each `extendedTable`'s `coreTable` and `dbTableName`, and the exact field names. These are not always the same names.

Do **not** rename, recreate, move ownership of, uninstall, or drop an existing schema or field just to integrate with IISD Configuration. Such changes can affect existing records. Plan any schema migration or plugin upgrade separately with the district and PowerSchool, and verify data preservation and rollback in test first.

## Step 2: Decide which controls to expose

For each selected field, identify the control that PowerSchool renders and submits. Keep its working binding, value handling, validation, and permissions. Do not assume a registration file creates a control or makes an arbitrary related database table writable.

Choose one presentation:

- **Separate field:** one complete server-rendered `<tr>` per field. Administrators may group these rows using the regular IISD Configuration group editor.
- **Provider-authored horizontal group:** on a supported student page, your plugin supplies one group row with a label cell and a second cell containing one direct child `<div>` for each registered field. This group uses a fixed provider-defined horizontal layout.

Use a unique ID for every field row or group-member div:

```text
iisdExtension_<lowercase extension name>_<lowercase field name>
```

For example, `U_My_Students` and `Health_Note` become `iisdExtension_u_my_students_health_note`. The `<tr>` that contains a provider-authored group needs its own unique ID, different from its member IDs. Keep existing labels and input IDs where possible, and update any plugin JavaScript or CSS that depends on the old row IDs or parent structure.

For faculty extension fields, provide compatible rows with the same required ID on **both** the New Staff Member and Staff Demographics fragments. Provider-authored shared horizontal rows are currently supported only on student pages. Native student fields and optional CodeSet metadata have separate rules; consult the [configuration reference](configuration-reference.md) and [Registration Builder guide](../RegistrationBuilder/README.md).

## Step 3: Adapt the page fragment

1. Put the controls IISD Configuration will move in a hidden table with `class="iisd-extension-templates"`. The table needs no ID.
2. For separate fields, put each original control in its own complete row with the required row ID. Keep the correct `[coreTable.extensionName]field` binding so PowerSchool renders the name and value.
3. For a provider group, use exactly two cells in its `<tr>`. Put the group label in the first cell and each registered field's named div directly inside the second cell. Each div must contain its server-rendered extension control. Use distinct resolved control names and avoid duplicating a control already present in the form.
4. Make sure the fragment is actually included on each PowerSchool page you register. The registration is metadata; it does not include the fragment for you.
5. Remove or adapt the old visible copy of each converted control so the form does not submit duplicate controls. Do not disable controls merely to hide the template. The shared runtime moves configured content and removes the remaining template table.

When a provider group is rendered, unadded member divs are hidden but their controls remain enabled and can be submitted. Verify their values are preserved on every save. Hidden and read-only UI settings are not security restrictions. Review plugin scripts and event handlers that expect the old controls, ancestors, or positions; moving original elements can change their surrounding markup.

If your plugin must also work without IISD Configuration, plan and test that behavior explicitly. Do not assume a hidden template will become visible without the main plugin.

## Step 4: Add or update the registration

Create `web_root\admin\iisd_configuration\registrations\registration_<plugin_name>.json` inside **your** plugin. The JSON `plugin` value must match the `<plugin_name>` portion of the filename exactly, and `version` must be `1`.

1. Add a `pages` entry for every supported page and its actual installed fragment web path. Use one registered fragment per page and put that page's registered rows in it.
2. Add a `fields` entry for each field: a stable unique registration `id`, `label`, `source`, field name, `table` extension name, actual `dbTableName`, `coreTable`, and the required fragment row or div ID in `rows`. Use the real schema names, not a guessed database table name.
3. If you have a provider-authored horizontal group, add a `columnGroups` entry with a unique `group-...` ID, student page key, label, `"layout": "horizontal"`, group row `containerId`, and a `members` array of that page's **field registration IDs**. Include every div member, even if an administrator may choose not to add it. A member must not belong to another provider group on the same page.
4. Check every ID and binding against the fragment. The full example in the [new-plugin guide](new-plugin-developer-guide.md#step-5-register-the-fields-and-group) shows the required JSON shape.

The optional [Registration Builder](../RegistrationBuilder/README.md) can generate entries for compatible extension rows, student-source rows, provider groups, and unambiguous option sources. It warns when details must be added manually. Regenerating with `-Force` preserves existing IDs and manual metadata, while updating inferred rows and group membership; keep a backup and review the result, including any retained obsolete entries.

## Step 5: Coordinate installation and registration

1. Build your plugin ZIP with `plugin.xml`, `user_schema_root` when applicable, and `web_root` at the ZIP root. Keep unrelated features in your plugin's package.
2. Ask the IISD Configuration administrator to install and enable the compatible plugin versions in test. The main plugin and providers must use the shared `iisd-extension-templates` cleanup contract together; older ID-only template tables are not cleaned up by the current runtime.
3. Ask the administrator to open **IISD Configuration > Plugin Registrations**, browse or enter your exact registration filename, add it, and save. Your plugin should not ship a replacement for the shared index.
4. Verify the registration remains selected after reloading. Existing saved layouts are not automatically expanded when your plugin is installed.
5. In IISD Configuration, select the relevant Section and Page, add the desired fields from Available fields, set their access and order, and save. Adding a provider-group field creates its group; the provider's layout is displayed and locked. Save after changing registrations to refresh the teacher snapshot.

<!--
![Plugin Registrations page with a registration selected](screenshots/plugin-registrations.png)
-->

If expected fields do not appear, check the index, filename, JSON `plugin` value, installation/enabled status, Errors and warnings section, and browser console. A missing optional registration can be logged only to the console. Also check that all member divs and their bindings are present and that the group row has the required two-cell structure.

## Step 6: Test the conversion and upgrade

Use test records and a safe test environment:

1. Compare the old and converted plugin for existing values, labels, validation, permissions, and unrelated features. Check that each field has only one active control.
2. Add one group member, then another; confirm only added members are visible, their order can change, and the provider layout cannot be changed. Remove members and confirm the group disappears after the last mapping is removed.
3. Save, reopen, change, and clear every field. For checkboxes, test checked and unchecked states. Specifically verify that unadded or hidden but enabled controls do not unexpectedly change stored data.
4. Test Read/Write, Read-only, and Hidden settings, but verify security permissions independently. Check the browser console and the page for registration or provider-group errors.
5. Test both a fresh and an existing saved IISD Configuration layout. Check behavior if your plugin or registration is unavailable and after it is restored.
6. Rehearse your upgrade and rollback using the district's approved procedure. Confirm the original data and schema remain intact before deploying to production.
