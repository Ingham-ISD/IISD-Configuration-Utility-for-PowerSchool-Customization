---
name: create-admin-student-page
description: Create a configurable PowerSchool admin portal student page.
---

Given a page name:

1. Inspect the existing adminportal student page configuration and registration patterns.
2. Create the page in `IISD_Student_Extensions\web_root\admin\students` using `pageTemplates\admin_student.html`.
3. Add only the minimal page fragment needed for the shared base functionality. Load the existing admin-student configuration and registration index, include the shared runtime scripts, and expose only any native labels or controls required by the shared runtime. Do not copy an existing field catalog, register fields, or add plugin-specific extension fields.
4. Complete the IISD Configuration integration as one linked implementation. Add the settings page and preference, page definition, runtime integration, navigation entry, and registration metadata required for grouping and ordering. Where the shared registries distinguish supported student pages, add the new page key and no extension-field declarations unless they correspond to real, registered fields.
5. Wire and test every integration surface in step 4; add focused tests that verify the preference, fragment, page definition, navigation, registration, and runtime wiring. Do not stop after creating the page or fragment.
6. Report deployment and non-production verification steps.