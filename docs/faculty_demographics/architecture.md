# Faculty demographics architecture

## Purpose and current scope

IISD Configuration is a PowerSchool SIS plugin package for configuring the order of fields on the New Staff Member and Staff Demographics pages. A district settings page saves the order and additional field-mapping metadata in the PowerSchool preference `iisd_staff_demographics_config`. Footer fragments on both pages load that preference and run the shared browser script to add supported mapped controls and reorder matching form rows.

![Staff Demographics settings showing field order, access options, and a column group](../screenshots/staff-demographics-settings.png)

## Package components
In addition to the global package components, the faculty demographics module adds the following package components.

| Path | Responsibility |
|---|---|
| `IISD_Configuration/web_root/admin/iisd_configuration/adminportal/settings_staff_demographics.html` | Settings UI, PowerSchool preference form, permissions gate, and references to its client script. |
| `IISD_Configuration/web_root/admin/iisd_configuration/scripts/staff-demographics-definition.js` | Faculty fields, mapping catalog, page row selectors, and release defaults shared by settings and runtime. |
| `IISD_Configuration/web_root/admin/iisd_configuration/scripts/staff-settings.js` | Configuration validation/normalization, field-order controls, and form serialization. |
| `IISD_Configuration/web_root/admin/iisd_configuration/staff-demographics-default-column-groups.json` | Deployment-managed default groups referencing faculty header-row IDs and member field/row IDs. |
| `IISD_Staff_Extensions/web_root/admin/faculty/new.iisd_staff_extensions.content.footer.txt` | Provides a hidden table of server-rendered extension rows and CodeSet options on New Staff Member. |
| `IISD_Staff_Extensions/web_root/admin/faculty/edit.iisd_staff_extensions.content.footer.txt` | Provides a hidden table of server-rendered extension rows and CodeSet options on Staff Demographics. |
| `IISD_Staff_Extensions/MessageKeys/iisd_staff_extensions.US_en.properties` | Provides faculty extension labels under the `iisd_staff_extensions` namespace. Settings navigation labels are in the main plugin. |
| `IISD_Configuration/web_root/admin/iisd_configuration/scripts/staff-edit.js` | Locates supported faculty form rows by ID, moves complete server-resolved extension rows, enforces CodeSet/free-form settings, and orders rows with jQuery `.after()`. |
| `IISD_Staff_Extensions/user_schema_root/U_IISD_Teachers.xml` | Declares the IISD extension tables and fields available in the settings-page catalog. |

## Runtime and configuration flow

1. A district administrator opens the cataloged settings page. The page is gated by PowerSchool's `MISCACCESS` page-modification check.
2. `staff-settings.js` reads the hidden preference field and fetches `staff-demographics-default-column-groups.json`. An empty preference yields the current release defaults; stored JSON is parsed and validated without adding fields or groups introduced in later releases. Administrators can explicitly restore the current release defaults with the top-of-page reset button.
3. The current release defaults mirror the standard faculty fields and groups; no extension mappings are active by default. Department, Program, Supervised By, and other schema fields remain available in the extension-field catalog and can be added explicitly. The administrator can change field order, set individual access, or define groups. Grouped columns disappear from the top-level order and are replaced by their group; each group's member order is stored separately. The script serializes `{ version, order, columnGroups, disabledDefaultGroups, readOnlyFields, hiddenFields, additionalFields }` to `[pref]iisd_staff_demographics_config` when the PowerSchool form is submitted.
4. The main-plugin faculty create/edit fragments expose the preference in a hidden textarea and load `staff-demographics-definition.js` before `staff-edit.js`; staff extension fragments provide extension controls and CodeSet data.
5. The shared script waits 250 ms after DOM ready, reads the preference, uses release-default groups only when no preference has been saved, finds the faculty form table, moves explicitly configured ID-addressable extension rows out of the hidden template table, resolves each configured order entry (including groups) to one or more page rows, then uses the previous row's ID with jQuery `.after()` to position each next row.

The page catalog defines a versioned IISD Customizations submenu (`navIISDConfigSettingsAdmin`) under `navSystemManagementCustomizations`, with Staff Demographics (`iisd-config-settings-staff-demographics`) nested in its `children` list. Both catalog labels use MessageKeys from `IISD_Configuration/MessageKeys/iisd_configuration.US_en.properties`. In `IISD_Configuration/pagecataloging/iisdConfiguration.json`, each `title` contains the key alone (for example, `iisd_configuration.pagecataloging.settingsAdmin`), without the `~[text:]` wrapper used to render MessageKeys in faculty-page fragments. The settings child points to `/admin/iisd_configuration/adminportal/settings_staff_demographics.html`, with sort order `10` and district-level context `0`. The settings form stores its preference through `[pref]iisd_staff_demographics_config`, submits `ac=prim`, and uses the PowerSchool submit button. The two faculty footer fragments also perform small page-specific table styling adjustments before/after loading the shared script.

The top-of-page export downloads a JSON file with the current editor configuration, including unsaved edits. An `iisdExport` metadata property identifies it as a faculty export. Import accepts only supported faculty exports, validates them, and asks for confirmation before submitting the existing PowerSchool preference form; the metadata is not stored in the configuration preference. Import replaces unsaved changes; verify the saved preference after the changes-recorded page. Student exports cannot be imported here.

The settings UI presents Column Groups before Faculty Field Order. Each field has a Read/Write, Read-only, or Hidden access selection; grouped rows are configured independently and a group summarizes differing selections as Mixed. Hidden rows remain enabled and submit their values; hiding is not a security restriction. Metadata-only related-table mappings remain fixed read-only until a data binding exists. Rows can be reordered by dragging or by focusing a grabber and pressing the Up/Down arrow keys; there are no Up/Down buttons. The column-group editor accepts exact visible header text or a header row ID, or can explicitly generate a new group header row and cell. Groups use a vertical header row by default; horizontal layout places the header text in the first column and inline-block field divs in the second. Horizontal groups move existing controls out of their original rows and cells; check custom scripts that depend on those ancestors. Fields can belong to only one group. Grouped fields are hidden from the top-level ordering table and represented by their group; each group's member rows have their own order, including individual row entries for multi-row fields such as Ethnicity. Removing a member returns it to the main order, while removing a group dissolves it and returns its members to the main order. Defaults in `staff-demographics-default-column-groups.json` apply to a new empty preference and when an administrator explicitly resets the configuration; saved preferences are otherwise left unchanged across plug-in updates. The page also has an additional-mappings table and the extension-field catalog; existing saved mappings remain available, but arbitrary mappings cannot be added through the settings page. Extension mappings default their join key to `DCID`, including mappings loaded from older saved configurations without a join key. Changes update the hidden preference textarea; the actual PowerSchool save happens when the administrator submits the form.

Administrators can add, reorder, and individually remove any number of extra Submit buttons in the field-order table. Each has a unique `submit:submit-...` order key and is retained in JSON exports and imports. These controls appear on faculty create and edit pages, not as additional settings-form submit controls. Each generated button activates the existing PowerSchool Submit control in the same form, retaining its handlers and CodeSet validation. If the original cannot be identified uniquely, the additional buttons are disabled with a visible message and console error; the original remains available. Verify placement and submission on both faculty pages in a non-production SIS.

The supplied faculty release default includes the configured ethnicity, phone, and address groups and one extra Submit button after the standard fields. A fresh faculty page uses these defaults even before the settings preference is saved; saved preferences are preserved until explicitly reset.

## Standard fields and page matching

The default order uses these stored keys and labels:

| Key | Label | Known row ID | Validation key |
|---|---|---|---|
| `Name` | Last, First name | `editPageTRName` | `teachers.last_name` |
| `preferredname` | Preferred name | `editPageTRPreferredName` | `teachers.preferredname` |
| `email_addr` | Email address | `editPageTREmail_Addr` | `teachers.email_addr` |
| `title` | Title | `editPageTRTitle` | `teachers.title` |
| `gender` | Gender | `editPageTRGender` | `teachers.gender` |
| `Ethnicity` | Ethnicity and Race (Ethnicity, Race, Reporting Ethnicity) | Group selectors | `teachers.ethnicity` |
| `teachernumber` | Teacher number | `editPageTRTeacherNumber` | `teachers.teachernumber` |
| `sif_stateprid` | StatePrId | `editPageTRSIF_StatePrId` | `teachers.sif_stateprid` |
| `homeroom` | Homeroom | `editPageTRHomeroom` | `teachers.homeroom` |
| `homeschool` | Home School | Row containing `#homeschool` | None required for the read-only display |
| `lunch_id` | Lunch ID | `editPageTRLunchId` | `teachers.lunch_id` |
| `home_phone` | Home phone | `editPageTRHome_Phone` | `teachers.home_phone` |
| `school_phone` | School phone | `editPageTRSchool_Phone` | `teachers.school_phone` |
| `street` | Street | `editPageTRStreet` | `teachers.street` |
| `city` | City / state / ZIP | `editPageTRCity` | `teachers.city` |
| `ssn` | Social Security number | `editPageTRSSN` | `teachers.ssn` |
| `dob` | Date of birth | `editPageTRDOB` | `teachers.dob` |
| `StaffStatus` | Staff type | `editPageTRStaffStatus` | `teachers.staffstatus` |
| `status` | Status | `editPageTRStatus` | `teachers.status` |

StatePrId, Home School, and Status are standard configurable fields, including ordering, grouping, and access settings. Loading an older preference appends missing field keys without replacing its existing order. The runtime reuses PowerSchool-rendered controls and does not create replacement inputs; verify matching and persistence on the target faculty pages.

Home School is a PowerSchool-provided read-only display without a required data binding. The runtime locates `#homeschool` even when it is not an input and moves its closest table row, preserving the existing display and read-only behavior. Selecting Read/Write in configuration does not make this display editable.

The one `Ethnicity` order item moves the Federal Ethnicity and Race header, Ethnicity selection, race selection, and reporting ethnicity together where those rows are found. Row IDs are preferred for standard fields; the script also uses form control names/IDs and PowerSchool validation metadata as fallbacks. This fallback is important on edit pages where input names may be generated identifiers.

The default `group-ethnicity` entry in `staff-demographics-default-column-groups.json` groups Ethnicity beneath the exact `Federal Ethnicity and Race` header and explicitly selects child rows whose IDs are `TRFedEthnicity`, `TRRace`, and `TREthnicity`. The normal Ethnicity lookup also recognizes `#ethnicitySelect` as a fallback.

Only rows found by the page-specific selectors are reordered. Default groups in `staff-demographics-default-column-groups.json` target the configured header and member row IDs directly. Manually created group headers can match normalized visible text of rows with the `headerRow` class exactly, use a configured header row ID, or create a header row with the `headerrow` class and the configured label. The class match is case-insensitive; the visible text match remains case-sensitive. Horizontal groups display the matched header's actual text, and fall back to vertical with a console error if the header contains interactive content or the rows do not share the form table body. A grouped `Ethnicity` field moves its ethnicity/race rows without bringing its original header, allowing the selected group header to represent it. Group headers and member rows are reordered together, subject to the existing common-table-body rule. The implementation uses a 500 ms delay to accommodate page rendering and logs parse, lookup, and match issues to the browser console. PowerSchool markup and field names may change across versions or district customizations.

Grouped headers and visible member rows share a light-gray box with 2px outer borders and 1px internal borders. The same styling applies to header-based Michigan rows after the last successfully resolved row in the configured ordering, following reordering and common-parent filtering, rather than after Status. Unmatched configuration entries do not move this boundary; if no configured rows resolve, trailing grouping is skipped.

### Deployment-managed default groups

Edit `IISD_Configuration/web_root/admin/iisd_configuration/staff-demographics-default-column-groups.json` before packaging to seed groups automatically on the settings page and faculty pages. Each group requires a stable `groupId`, visible `label`, and ordered members. Set optional `layout` to `"horizontal"` or `"vertical"` (the default). A group can target a header by `headerRowId` (`headerMode: "existingId"`) or match an existing header by exact visible text (`headerMode: "existing"`). Each member references a field already known to the order UI by `fieldKey`; include `rowId` when the field needs an explicit target row:

```json
{
  "version": 1,
  "groups": [
    {
      "groupId": "group-contact",
      "label": "Contact Information",
      "headerMode": "existingId",
      "headerRowId": "editPageTRContactHeader",
      "members": [
        { "fieldKey": "email_addr", "rowIds": ["editPageTREmail_Addr"] },
        { "fieldKey": "Ethnicity", "rowIds": ["TRFedEthnicity", "TRRace", "TREthnicity"] }
      ]
    }
  ]
}
```

Use the exact field keys in the standard fields table or `mapping:<orderId>` for an additional field mapping. `rowIds` is an ordered array of exact IDs or ID suffixes, each validated as a safe HTML identifier. A member without `rowIds` uses the normal field-row lookup. Deployed groups are added when their group ID is not already in the saved preference; existing saved group settings are preserved. Removing a deployed group in settings disables that deployed group ID for that preference. Change the group ID when intentionally introducing a new default after a prior ID was disabled. The packaging script validates this file as JSON and includes it in the install ZIP.

## Extension schema

`IISD_Staff_Extensions/user_schema_root/U_IISD_Teachers.xml` declares:

| Schema extension name | `dbTableName` | Core table | Alternate core table | Fields |
|---|---|---|---|---|
| `U_IISD_Teachers` | `U_IISD_SchoolStaff` | `SchoolStaff` | `Teachers` | `Supervised_By` (String, 40) |
| `U_IISD_Teachers` | `U_IISD_Users` | `Users` | `Teachers` | `Program` (String, 50), `Department` (String, 50), `SMARTID` (String, 50), `Work_Location_Secondary` (String, 40), `Work_Location_Primary` (String, 50), `mobile_carrier` (String, 250), `mobile_phone` (String, 12) |

PowerSchool form references use `[coreTable.extensionName]fieldname`, not `[coreTable.dbTableName]fieldname`. For example, Department is `[Users.U_IISD_Teachers]Department`, and Supervised By is `[SchoolStaff.U_IISD_Teachers]Supervised_By`. The settings catalog stores the extension name (`U_IISD_Teachers`) as the mapping table; it retains each `dbTableName` only as schema metadata. Legacy saved mappings that use `U_IISD_Users` or `U_IISD_SchoolStaff` are normalized to the extension name when loaded.

The schema's extension name is `U_IISD_Teachers`, matching the filename `U_IISD_Teachers.xml`; preserve the existing declaration unless intentionally changing and validating the schema identity.

## Validation expectations

There is no automated test/build configuration in the project tree. At minimum, before release:

- Parse `IISD_Configuration/pagecataloging/iisdConfiguration.json` and the extension XML.
- Check both faculty footer fragments load the same preference and script.
- Exercise settings defaults, invalid/legacy JSON normalization, mapping add/remove, reordering, and save behavior.
- In a non-production SIS, confirm standard row order on both create and edit pages, including the complete ethnicity/race group.
- Confirm each mapped teacher field and extension field is accepted and actually persists as intended. Do not treat an input appearing on the page as proof of persistence.
- Verify related-table mappings remain metadata-only unless a specifically designed, reviewed data binding is implemented.
