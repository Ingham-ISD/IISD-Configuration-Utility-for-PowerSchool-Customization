# Generic page configuration proof of concept

This folder contains a separate, opt-in plugin proof of concept: its manifest, web files, example page hook, tests, and registration test fixture. It uses one settings page, a shared preference, a native-page catalog, and provider registration files. It does not replace the original project, its module settings, or its preferences. Nothing loads the experimental runtime until a page is explicitly wired to it.

The sample [`generic-page-catalog.json`](web_root/admin/iisd_generic_poc/generic-page-catalog.json) contains mappings for Student Demographics, Current Enrollment, and Medical Contacts from the existing definitions. It illustrates the information needed for another page: a stable page ID, exact URL path, a row or control inside its form as an insertion anchor, and each native field's ID, label, and either row IDs or an existing control ID. The prior suggested `iisdStudent_first_name` and `iisdStudent_last_name` IDs were not verified native IDs; the existing definition uses `generalDemoPageTRLastFirst` for the combined name row. Check every mapping against the target SIS version.

Registration metadata contributes fields only to pages listed in the registration's `rows` mapping. A registration does **not** create controls or install plugins: the existing provider fragment must already render the registered row and its PowerSchool binding. No new provider fragments are generated here. The runtime moves selected existing rows or provider template rows into the target form; when a matching form control already exists, it reuses its row instead of submitting a duplicate. Unresolved extension names and ambiguous matches are rejected. After resolving a managed page, it removes unused `iisd-extension-templates` tables to avoid submitting their hidden controls, including when a configuration or registration error prevents applying the layout. Provider plugins and their controls remain separate; the registration copies under `tests/fixtures` are only test fixtures.

The copied registration loader reads the existing `iisd_registration_index` preference, when set, and loads provider registration files from `/admin/iisd_configuration/registrations/`. With no saved preference, it uses this plugin's [`registrations/index.json`](web_root/admin/iisd_generic_poc/registrations/index.json), which lists the staff and student extension examples. Registration files can name additional page IDs. Install the provider plugin to make its registration and controls available; the fixtures are not deployed. The settings page links to a registration-management page that can browse or manually add provider files.

## Test in a non-production SIS

1. Back up the current plugins and preferences. Build a test ZIP with this folder's `plugin.xml` and `web_root` at the ZIP root, then install it in the non-production SIS. The original project's packaging script does not build this plugin. Install the existing student extension provider as well if testing registered extension fields.
2. On the test page, **replace**, do not supplement, the existing IISD Configuration runtime footer with the contents of the [example hook](examples/generaldemographics.iisd_generic_poc.content.footer.txt). Leave the extension provider's fragment installed. Do not run both runtimes on the same page. The example is not deployed automatically: this is a per-page test hook, not a proven global injection mechanism.
3. Open `/admin/iisd_generic_poc/generic-settings.html` directly; it is intentionally not added to navigation. Select a few known rows and, if its provider is installed, a simple registered field such as Nickname. Choose their order and access, and save. Unselected rows are left alone. All selected rows move together immediately before the catalog anchor's original position; a row class is added when supplied. The settings page supports import/export and user-created vertical or horizontal groups, with new or existing headers.
4. Open a test student record and verify placement, labels, keyboard behavior, form submission, and persisted values. Check the browser console and any on-page error before proceeding. Confirm that read-only and hidden controls retain the expected values on submission. Restore the original footer when finished.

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

- This is not a drop-in replacement for the existing runtime. Individual-row group ordering, additional submit buttons, autocomplete/CodeSet initialization, fallback selectors, native page-specific behavior, and teacher registration snapshots are not implemented. Registered fields with option sources are unavailable in this experiment. A read-only radio group is rejected if it also contains controls that are not configured read-only.
- Provider-defined horizontal groups move as a single row at the position of the first selected member. Selected members appear in configured order; unselected members remain hidden but enabled. Their row classes apply to the shared row. Provider-group members cannot be assigned to user-created groups.
- Only complete `tr` rows within one form table body and existing provider template rows are supported. Composite mappings move their listed rows together, without moving or generating their section headers. Every listed row must be present, including optional rows; missing, duplicate, or incompatible rows abort the whole page operation and produce an error.
- Read/Write leaves the control's original state unchanged; it does not grant permissions or remove native restrictions. Hidden and client-side read-only are presentation behavior, not security. Hidden required controls may affect form validation.
- This has not been tested against PowerSchool. Confirm preference persistence and permissions, the actual URLs and row IDs, provider fragment ordering, and form submissions in your test instance. Research whether a supported shared injection hook can load the runtime on arbitrary pages; until then each test page needs a hook.

To reach replacement parity, the single generic engine and editor still need staff New/Edit, teacher Demographics and 504, and Student District Home support; staff pages share a configuration, and teacher pages require read-only defaults and teacher-accessible registration and catalog data. Also implement remaining grouping and page-specific options, default/reset behavior, submit buttons, deployment hooks, navigation, and packaging without requiring providers to recreate their existing controls. The original plugins and documentation remain the reference for behavior; administrators may configure the replacement from scratch, but existing SIS data and provider plugins must be preserved.

From this folder, run the Node checks with `node --test tests/*.test.js`. The browser fixture `tests/generic-pages.browser.html` exercises row movement and access using jQuery; serve this folder and a local jQuery file from the same origin, and open the fixture with `?jquery=/path/to/jquery.js`. The repository's GitHub Actions workflow runs the Node checks, JavaScript syntax checks, and existing package-layout check; it does not run the browser fixture, implement missing features, or replace SIS testing. GitHub requires the workflow file to reside under the repository root's `.github/workflows/` directory.
