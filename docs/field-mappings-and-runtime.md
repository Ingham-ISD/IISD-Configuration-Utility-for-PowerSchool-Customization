# Field mappings and runtime

The [page catalog](../IISD_Configuration/web_root/admin/iisd_configuration/generic-page-catalog.json) defines supported native rows, anchors, defaults, and page paths. Provider registrations contribute fields only where their `rows` map names a supported page. Providers must render matching controls in their installed fragments; a registration alone cannot install a plugin, create a field, or make it writable.

Native fields are always included in settings, but may be hidden. Registered fields can be added or removed. Multi-row native mappings are represented as separate configurable rows; groups control ordering and layout. Provider-defined horizontal groups move as a single row, with selected members ordered individually. Unselected members remain hidden but enabled.

Rows following the configured fields retain their original order and receive vertical group borders and indentation. Existing header rows separate these trailing groups; hidden rows are excluded from the visible borders.

Read/Write leaves the original control state unchanged; it does not grant permissions. Hidden and client-side Read-only are presentation behavior, not security. Hidden enabled controls can be submitted. Additional Submit buttons invoke the original button and require it to be uniquely identifiable. Test required fields, validation, and saves in PowerSchool.

The editor does not offer row-class editing. Classes already in generic saved or imported settings are retained and applied. It supports generic import/export, not legacy module exports. Reset preserves native row order while applying group styling and headers, without adding registered fields, provider templates, or Submit buttons. Teacher 504 retains its read-only registered defaults. Reset does not reset PowerSchool preferences.

Student legal name and legacy guardianship entries are unavailable in the editor when their corresponding PowerSchool preferences disable them; saved settings are retained. Teacher fields default to Read-only. Teacher pages have no data-entry form, so Read/Write does not enable saving and Submit buttons are unavailable.

The runtime resolves catalog rows and registered templates, moves configured content, and removes unused `iisd-extension-templates` tables on managed pages. It reports invalid registrations, ambiguous or missing required rows, and unsupported layouts instead of guessing. Verify plugin ordering and inspect errors and the browser console in a non-production SIS.
