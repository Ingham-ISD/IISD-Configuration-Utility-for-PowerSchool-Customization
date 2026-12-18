---
name: create-teacher-student-page
description: Create a configurable PowerSchool teacher portal student page.
---

Given a page name:

1. Inspect the existing teacherportal student page configuration and registration patterns.
2. Create the page in `IISD_Student_Extensions\web_root\teachers\studentpages` using `pageTemplates\teacher_student.html`.  Replace "Your Page Title Goes Here" with a MessageKey with a base name of "pagetitle" set to the name of the page passed into this script.
3. Add only the minimal page fragment needed for the shared base functionality. Load the existing teacher-student configuration and registration snapshot, include the shared runtime scripts, and expose only any native labels or controls required by the shared runtime. Do not copy the existing demo field catalog, register fields, or add plugin-specific extension fields.
4. Complete the IISD Configuration integration as one linked implementation. Add the settings page and preference, page definition, runtime integration, navigation entry, and registration metadata required for grouping and ordering. Where the shared registries distinguish supported student pages, add the new page key and no extension-field declarations unless they correspond to real, registered fields. Default every field to Read-only, including fields added later from registrations or groups: teacher student pages have no data-entry form by default. Preserve existing explicitly saved access settings.
5. Wire and test every integration surface in step 4; add focused tests that verify the preference, fragment, page definition, navigation, registration, runtime wiring, and Read-only defaults for initial and newly added fields. Do not stop after creating the page or fragment.
6. Report deployment and non-production verification steps.