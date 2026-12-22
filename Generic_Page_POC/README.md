# Generic page configuration proof of concept

This folder contains a separate, opt-in plugin proof of concept: its manifest, web files, example page hook, tests, and registration test fixture. It uses one settings page, a shared preference, a native-page catalog, and provider registration files. It does not replace the original project, its module settings, or its preferences. Nothing loads the experimental runtime until a page is explicitly wired to it.

The sample [`generic-page-catalog.json`](web_root/admin/iisd_generic_poc/generic-page-catalog.json) contains mappings for Student Demographics, Current Enrollment, Medical Contacts, New Staff Member, and Staff Demographics from the existing definitions. Student District Home is a settings-only page that edits the existing Student Extensions ACT Writing preference; its layout still requires that plugin. The catalog illustrates the information needed for another page: a stable page ID, a `section` (`student`, `staff`, or `teacher`), exact URL path, a row or control inside its form as an insertion anchor, and each native field's ID, label, and either row IDs or an existing control ID. The settings editor filters pages by section; Teacher has no cataloged pages yet. Check every mapping against the target SIS version.

The two staff pages have **separate** generic configurations, unlike the original staff module's shared preference. Each starts with the existing ethnicity, phone, and address groups and an additional Submit button. Staff extension fields and their CodeSets come from the installed staff provider's registration; its fragment must remain installed on each page. The generic preference does not import the original staff settings.

Registration metadata contributes fields only to pages listed in the registration's `rows` mapping. A registration does **not** create controls or install plugins: the existing provider fragment must already render the registered row and its PowerSchool binding. No new provider fragments are generated here. The runtime moves selected existing rows or provider template rows into the target form; when a matching form control already exists, it reuses its row instead of submitting a duplicate. Unresolved extension names and ambiguous matches are rejected. After resolving a managed page, it removes unused `iisd-extension-templates` tables to avoid submitting their hidden controls, including when a configuration or registration error prevents applying the layout. Provider plugins and their controls remain separate; the registration copies under `tests/fixtures` are only test fixtures.

The copied registration loader reads the existing `iisd_registration_index` preference, when set, and loads provider registration files from `/admin/iisd_configuration/registrations/`. With no saved preference, it uses this plugin's [`registrations/index.json`](web_root/admin/iisd_generic_poc/registrations/index.json), which lists the staff and student extension examples. Registration files can name additional page IDs. Install the provider plugin to make its registration and controls available; the fixtures are not deployed. The settings page links to a registration-management page that can browse or manually add provider files.

## Test in a non-production SIS

1. Back up the current plugins and preferences. Build a test ZIP with this folder's `plugin.xml` and `web_root` at the ZIP root, then install it in the non-production SIS. The original project's packaging script does not build this plugin. Install the relevant student or staff extension provider as well if testing registered extension fields.
2. On each test form, **replace**, do not supplement, the existing IISD Configuration runtime footer with the contents of the [example hook](examples/generaldemographics.iisd_generic_poc.content.footer.txt). Leave the extension provider's fragment installed. Do not run both runtimes on the same page. The example is not deployed automatically: this is a per-page test hook, not a proven global injection mechanism. District Home instead continues to use the Student Extensions runtime.
3. Open `/admin/iisd_generic_poc/generic-settings.html` directly; it is intentionally not added to navigation. Native fields are always included and cannot be removed; choose Hidden when a native field should not be displayed. Previously omitted native fields are added as Read/Write to saved and imported page configurations when the settings are saved; existing access settings are retained. Multi-row native fields appear as individual rows, retaining their saved group, order, access, and styling. Older whole-field settings are copied to each row. Demographics also includes its registered Home Room field, hidden email and ethnicity defaults, default groups, and an additional Submit button when applicable; other registered fields start in Available fields. Current Enrollment has a default district group. Remove registered fields you do not want to change from Included fields, and use Add under Available fields to include others. Add groups beside the Submit button, assign fields through the Group dropdown, and expand a group's settings in its row. Drag the left-hand handles to order groups and fields, or focus a handle and use the up/down arrow keys. Group members are ordered within their group. Configure access, groups, option-source free-form behavior, and preferences as needed, then save. Removed registered fields remain available after reload. Reset configuration clears layout changes for all pages, restoring their unchanged PowerSchool layouts after Save; PowerSchool preferences and unsaved preference edits are not reset. Reset pages remain unchanged when revisited or exported unless their layout is subsequently edited. Included rows in an edited layout move together immediately before the catalog anchor's original position. Import/export includes the supported PowerSchool preferences and accepts older generic exports without them.
4. Open test student and staff records, including the New Staff Member page, and verify placement, labels, keyboard behavior, form submission, and persisted values. Check the browser console and any on-page error before proceeding. Confirm that read-only and hidden controls retain the expected values on submission. Restore the original footer when finished.

When updating the POC, rebuild the ZIP and update any copied test hooks to use the current script versions. An older cached `generic-pages.js` cannot validate newer catalog entries and can leave the page selector empty.

After a configuration reset, the editor shows catalog-defined groups and their native fields for reference. These groups do not alter a PowerSchool page until its generic layout is edited and saved; registered fields remain available to add.

When a catalog-defined group first becomes available, it is added to existing page configurations without changing saved field assignments, including None. Newly restored native fields use their catalog group when available. Removing a known group is remembered.

The editor hides Legal Name when student legal name fields are disabled, and hides Legacy Guardianship fields when original contact types are disabled. Their saved settings are retained and become editable again when the corresponding preference permits them.

The editor no longer exposes row classes. Classes already present in saved or imported configurations are retained and still applied.
If version 0.1.6 saved previously split rows as a single field, their earlier individual settings cannot be reconstructed; restore an export from before that save if available.

The shared preference has this shape (normally produced by the settings page):

```json
{
  "version": 1,
  "pages": {
    "student-demographics": {
      "fields": [
        { "id": "Name", "mode": "readWrite", "rowClass": "" },
        { "id": "iisd.student.nickname", "mode": "readOnly", "rowClass": "bold" },
        { "id": "dob", "mode": "hidden", "rowClass": "" }
      ]
    }
  }
}
```

## Boundaries and research needed

- This is not a drop-in replacement for the existing runtime. Generic settings are stored separately and cannot import the legacy student configuration format; existing settings must be recreated. The editor uses registered provider fields and does not create arbitrary database mappings. A read-only radio group is rejected if it also contains controls that are not configured read-only.
- Provider-defined horizontal groups move as a single row at the position of the first selected member. Selected members appear in configured order; unselected members remain hidden but enabled. Their row classes apply to the shared row. Provider-group members cannot be assigned to user-created groups.
- Only complete `tr` rows within one form table body and existing provider template rows are supported; controls that share a row are configured together. Multi-row native mappings appear as separately configurable rows. Configured existing headers must resolve uniquely; duplicate, missing required, or incompatible rows abort the operation. Current Enrollment approval controls are optional. An additional Submit button invokes the original; it is disabled with a warning if the original cannot be identified uniquely.
- Registered option sources support CodeSet autocomplete or datalist values and optional free-form input. Missing option values are reported and constrained input is validated; jQuery UI is needed for CodeSet autocomplete. Provider template select values are restored from `data-current` before they are moved.
- Read/Write leaves the control's original state unchanged; it does not grant permissions or remove native restrictions. Hidden and client-side read-only are presentation behavior, not security. Hidden required controls may affect form validation.
- This has not been tested against PowerSchool. Confirm preference persistence and permissions, the actual URLs and row IDs, provider fragment ordering, and form submissions in your test instance. Research whether a supported shared injection hook can load the runtime on arbitrary pages; until then each test page needs a hook.

Teacher Demographics/504 are not implemented in the generic POC; they need read-only defaults and teacher-accessible registration and catalog data. Automatic deployment hooks, navigation, and packaging are also not implemented. Student and staff behavior requires verification on the target PowerSchool version; the original plugins and documentation remain the reference.

From this folder, run the Node checks with `node --test tests/*.test.js`. The browser fixture `tests/generic-pages.browser.html` exercises row movement and access using jQuery; serve this folder and a local jQuery file from the same origin, and open the fixture with `?jquery=/path/to/jquery.js`. The repository's GitHub Actions workflow runs the Node checks, JavaScript syntax checks, and existing package-layout check; it does not run the browser fixture, implement missing features, or replace SIS testing. GitHub requires the workflow file to reside under the repository root's `.github/workflows/` directory.
