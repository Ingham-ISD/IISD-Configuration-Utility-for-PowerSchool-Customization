# IISD Configuration architecture

The main plugin supplies one settings page, `generic-page-catalog.json`, a shared runtime, and hooks for the supported administrator student and staff pages. The catalog describes page URLs, native fields, anchors, and defaults; provider registrations describe additional fields and their existing controls.

The staff and student extension plugins own their schemas, fragments, and registrations. The student extension also owns the Teacher Demographics and 504 hooks and the independent District Home layout. The generic runtime moves existing rows or provider template rows; registration metadata does not create controls or database fields.

Layouts for all catalog pages are stored in `iisd_generic_page_config`. Saving settings also publishes the teacher catalog, layouts, and relevant registrations in `iisd_generic_teacher_snapshot`, so teacher sessions need not fetch administrator-only JSON. The shared `iisd_registration_index` preference selects provider registrations. District Home continues to use `iisd_student_district_home_act_writing`.

The catalog and runtime are tied to the supported PowerSchool markup and explicit page hooks, not an automatic global injection mechanism. Deploy compatible main and provider packages together and validate them on the target SIS. See the [configuration reference](configuration-reference.md) and [field mappings](field-mappings-and-runtime.md).
