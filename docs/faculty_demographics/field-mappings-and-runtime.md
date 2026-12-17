# Faculty demographics field mappings and runtime contract

This document records the configuration shape and behavior shared by the district settings page and faculty-page script. It describes the current implementation; it is not a promise that every PowerSchool page field is persisted.

## Saved preference

The settings form stores JSON in the PowerSchool preference `iisd_staff_demographics_config`:

```json
{
  "version": 1,
  "order": ["Last_Name", "group:group-123"],
  "columnGroups": [
    {
      "groupId": "group-123",
      "label": "Contact information",
      "headerMode": "new",
      "headerRowId": "",
      "memberRowIds": {},
      "memberOrder": [
        { "fieldKey": "email_addr" },
        { "fieldKey": "Ethnicity", "rowId": "TRFedEthnicity" }
      ],
      "members": ["email_addr", "home_phone"]
    }
  ],
  "disabledDefaultGroups": [],
  "readOnlyFields": ["email_addr"],
  "hiddenFields": ["field-row:Ethnicity:TRRace"],
  "autocompleteSettings": {
    "title": { "allowFreeForm": true },
    "department": { "allowFreeForm": false },
    "program": { "allowFreeForm": false },
    "supervised_by": { "allowFreeForm": false }
  },
  "additionalFields": [
    {
      "orderId": "mapping-123",
      "label": "Program",
      "field": "Program",
      "source": "extension",
      "table": "U_IISD_Teachers",
      "coreTable": "Users",
      "alternateCoreTable": "Teachers",
      "joinKey": "DCID",
      "writeBack": ""
    }
  ]
}
```

The example is illustrative. `order` includes standard field keys, `mapping:<orderId>` keys, `group:<groupId>` keys, and `field-row:<fieldKey>:<rowId>` keys for rows detached from a multi-row field grouping. `readOnlyFields` and `hiddenFields` contain standard or `mapping:<orderId>` keys for whole fields, or `field-row:<fieldKey>:<rowId>` keys for independent grouped rows. Missing arrays default to empty; fields in neither array are editable. A mapping's `orderId` and a group's `groupId` must be unique. `columnGroups` entries store a display/header label, `headerMode` (`existing` or `new`), an array of member field keys, and ordered row-level `memberOrder` entries. Member keys can be standard field keys or `mapping:<orderId>` keys; each field can belong to only one group at a time. Grouped fields are omitted from the top-level order and represented by the group's order key, while detached rows can be ordered independently. Supported saved mapping sources are `teacher`, `table`, and `extension`. The settings script requires a non-empty label, a field name matching letters/numbers/underscore (starting with a letter), a supported source, and string `table`, `joinKey`, and `writeBack` values. Cataloged extension fields can be added in settings and default to `DCID`; previously saved mappings remain available.

The standard order keys, in their initial order, are `Last_Name`, `preferredname`, `email_addr`, `title`, `gender`, `Ethnicity`, `teachernumber`, `sif_stateprid`, `homeroom`, `homeschool`, `lunch_id`, `home_phone`, `school_phone`, `street`, `city`, `ssn`, `dob`, `StaffStatus`, and `status`. Their corresponding labels and page selectors are listed in [the architecture document](./architecture.md#standard-fields-and-page-matching). The `sif_stateprid` and `status` keys match the corresponding Teachers fields; `homeschool` locates the existing read-only display by its `homeschool` ID without requiring a data binding. Older preferences gain missing keys when loaded in settings.

Deployment-seeded groups are edited in [staff-demographics-default-column-groups.json](../../IISD_Configuration/web_root/admin/iisd_configuration/staff-demographics-default-column-groups.json). Each has a stable group ID, label, header mode and target, and ordered members. A member's `fieldKey` must identify a standard field or `mapping:<orderId>`; optional `rowIds` selects one or more exact faculty row IDs or ID suffixes. Omitting `rowIds` uses the standard field lookup. The header mode is `existing` to match an existing header by exact visible text, `existingId` to target an existing header by row ID, or `new` to create a new header row. The Ethnicity default specifies `TRFedEthnicity`, `TRRace`, and `TREthnicity` as row ID suffixes and uses an existing "Federal Ethnicity and Race" header. The Address default creates a new header with `headerMode: "new"` and groups the `street` and `city` standard fields. The Phone Numbers default creates a new header with `headerMode: "new"` and groups the `home_phone` and `school_phone` standard fields. The settings and faculty scripts fetch this file to provide current release defaults for a new empty configuration or an explicit reset. Existing saved configurations are not updated automatically; removed group IDs remain disabled until the administrator resets the configuration.

When loading saved JSON, invalid mapping entries are filtered out, invalid or duplicate order IDs are regenerated, invalid/duplicate order entries are discarded, and valid-but-unlisted orderable fields are appended. If parsing fails, the UI shows the default order and warns that saving will replace the invalid preference.

Column groups are also normalized at load: invalid groups are discarded, invalid/duplicate group IDs are replaced, unknown or duplicate member keys are removed, and fields already assigned to a group are removed from the top-level order. Each valid group missing from `order` is appended. Removing a field mapping also removes it from any group membership.

## Mapping behavior

| Source | Settings/order label | Faculty page behavior | Access status |
|---|---|---|---|
| `teacher` | Configured mapping label and field | Finds an existing PowerSchool-rendered input by field name and moves its complete containing row; it does not create controls or table cells. Missing fields are logged and skipped. | Read/Write as presented in the UI; verify the target SIS accepts and saves the field. |
| `extension` | Configured mapping label and field | Moves a complete server-rendered `<tr>` from the fragment into the faculty form so PowerSchool can resolve its `[coreTable.extensionName]fieldname` reference before JavaScript runs. Department, Program, and Supervised By templates are CodeSet-backed inputs. Extension mappings default to a `DCID` join. | Read/Write through PowerSchool's extension-field form notation. Verify the extension schema and behavior in the target SIS before production use. |
| `table` | Configured mapping label and field | Does not render a field or query/write a related table; logs that a district-specific binding is required. | Read-only/metadata-only; fixed until a binding exists. |

The faculty extension catalog is populated by the indexed plugin registrations described in the [configuration reference](../configuration-reference.md); it starts empty without a successfully loaded provider. Department, Program, and Supervised By are optional mappings and are not activated by default; administrators can add them from the staff extension's catalog. Other catalog entries can also be added to the saved configuration with `DCID` as their default join key; adding an entry does not create a schema field. Each faculty fragment has a CSS-hidden `<table><tbody>` containing one complete server-rendered `<tr>` per schema field, including the label and control cells. Rows use the stable ID `iisdExtension_<lowercase extension name>_<lowercase field>`; the runtime selects the configured row by ID and moves the intact row into the faculty form. This keeps PowerSchool-generated control names, IDs, and handlers intact. The script orders resolved rows by ID, positioning each row after the previous row with jQuery `.after()`. PowerSchool references use `[coreTable.extensionName]fieldname`, for example `[Users.U_IISD_Teachers]Department`; the extension name comes from the schema's `<extensionname>`, not `extendedTable.dbTableName`. CSS hiding rather than disabled controls allows PowerSchool to process bracketed field names. Add a corresponding row with a unique ID to both fragments whenever the extension schema/catalog gains a field. Arbitrary extension mappings without a template cannot be rendered/saved. Related-table mappings still require a district-specific data binding.

The staff extension registers `Supervised By` / `Supervised_By` in `U_IISD_Teachers` (`dbTableName` `U_IISD_SchoolStaff`), plus `Program`, `Department`, `SMARTID`, `Work Location Secondary`, `Work Location Primary`, `Mobile Carrier`, and `Mobile Phone` in `U_IISD_Teachers` (`dbTableName` `U_IISD_Users`). Each catalog item also records its core and alternate core table as listed in the [architecture document](./architecture.md#extension-schema).

Extension labels in both faculty fragments use PowerSchool `~[text:key]` MessageKeys under the `iisd_staff_extensions` namespace rather than inline wording. The current English defaults are in `IISD_Staff_Extensions/MessageKeys/iisd_staff_extensions.US_en.properties`; use matching keys in other locale-specific `.properties` files to provide translated labels.

## CodeSet-backed fields

The staff extension registers autocomplete for `Title`, `Department`, `Program`, and `Supervised By` in its registration manifest. The faculty settings page displays each registered CodeType beside its free-form checkbox, including within column groups. Both extension fragments use PowerSchool `~[x:codesetoptions;codetype=...;includeblank;value=...]` to render option values. Install the staff extension and select its manifest on the Plugin Registrations page for both the settings and faculty pages. The plugin does not create CodeSets; create these four CodeTypes in PowerSchool, then manage their values there:

| Field | CodeType |
|---|---|
| Title | `IISD Faculty Title` |
| Department | `IISD Faculty Dept` |
| Program | `IISD Faculty Program` |
| Supervised By | `IISD Faculty Sprvsr` |

The order table and each group member table show an independent Allow Free-Form checkbox for registered CodeSet fields; group rows have none. The registration's stable preference keys identify actual fields, not display labels or PowerSchool-generated input names. Older label-keyed settings remain readable, and existing mapping order IDs and group references are retained. The default is unchecked: nonblank values must match a CodeSet value, including previously saved values. Checked fields accept arbitrary values; read-only and disabled fields are exempt from validation. Validation runs even if jQuery UI autocomplete is unavailable; suggestions require that widget. Missing registrations are reported, and missing or empty options are reported beside the control and in the console. This is client-side validation, not a server-side security restriction. Verify form submission, option values, and legacy values on both target PowerSchool pages before deployment.

## Runtime implementation details

- JavaScript code should use PowerSchool's provided RequireJS `jquery` module and `$j` alias wherever possible. Avoid global jQuery/`$` and native DOM APIs for DOM selection, updates, values, and events; plain JavaScript remains appropriate for data processing and browser APIs without an equivalent jQuery purpose.
- Each field has a Read/Write, Read-only, or Hidden selection, including independent selections for grouped rows. Changes are serialized into the preference; related-table mappings stay fixed read-only because they have no rendered control or write binding. The group row summarizes access as Mixed when its members differ.
- Hidden fields hide their complete rendered rows but leave their controls enabled for form submission. A group header is also hidden when all resolved member rows are hidden; a header shared by groups remains visible if another group has visible members. Hiding is not a security restriction; other fields sharing a row are hidden too. Test required-field validation and persistence on the target SIS.
- Faculty-page controls marked read-only receive the native `readonly` property where supported. Select, checkbox, and radio controls remain enabled for PowerSchool form submission and have interaction prevented/restored rather than being disabled.
- Column Groups is displayed before Faculty Field Order. The column-group editor supports exact-text matching of an existing faculty row with the `headerRow` class (matched case-insensitively), using an existing header row ID, or explicitly creating a new group header row. A group can instead use horizontal layout, with its header text in the first cell and inline-block divs containing the original controls in the second. Grouped fields no longer appear individually in the top-level order; each group appears there as one sortable item, and its member rows have a separate sortable list. Multi-row fields such as Ethnicity show one sortable entry per configured row ID. Each row has a Remove button that detaches that specific row to the main order; it can be added to a group again from that group's Add column list. Removing a normal single-row field returns it to the top-level order; removing a group returns all remaining member rows.
- Deployment-defined defaults are loaded from `staff-demographics-default-column-groups.json`; defaults can identify header and member rows by HTML ID.
- The main-plugin faculty page fragments expose the saved preference in `#iisd-faculty-edit-config` and load `/admin/iisd_configuration/scripts/staff-edit.js`.
- The settings page and main faculty page fragments use script URL query versions matching the main plugin version (`?v=26.12.169`) to invalidate cached JavaScript after updates. The default-group JSON uses the same query version. Both main faculty fragments include the shared styles through `~[wc:iisd_configuration_styles]`, sourced from `IISD_Configuration/web_root/wildcards/iisd_configuration_styles.txt`; there is no separate CSS URL to version. After style updates, browser or server cache refresh may be needed.
- Use `.\scripts\Package-IISD-Configuration.ps1 -Project IISD_Configuration` to increment the main plugin patch version and generate `archives\IISD_Configuration\IISD_Configuration_v<version>.zip`; it synchronizes the manifest, cache-busting URLs, and documented version references before packaging. The faculty extension can be packaged independently with `-Project IISD_Staff_Extensions`; its manifest version is independent of the shared-script URL versions. Omitting `-Project` prompts for a plugin. Existing ZIPs are migrated from the repository root and directly from `archives\` into the selected project's subfolder, which retains its 10 most recently modified ZIPs.
- The shared script uses RequireJS `jquery`, waits 250 ms through the jQuery effects queue, then parses the preference.
- The main new-page fragment removes `oddRow`/`evenRow` classes from `table.linkDescList` rows. The main edit-page fragment removes those classes from `#infoTable` rows and applies `linkDescList` to `#infoTable`.
- Supported teacher and extension mappings are checked for a safe order ID and field name. Extension table names are validated before locating their fragment-authored row IDs.
- A mapping row is identified as `iisd-field-<orderId>`. Labels are inserted with text APIs and not interpreted as HTML.
- Standard field matching uses known row IDs first, with control name/ID and `data-validation` keys as fallbacks. The Ethnicity item collects the associated header and ethnicity/race rows.
- Existing group headers match normalized visible text exactly, searching for the `headerRow` class case-insensitively. New group headers are generated with the `headerrow` class and configured text. Grouped `Ethnicity` rows omit their original ethnicity header so only the selected group header moves with the columns.
- Configured default groups resolve their header and member `rowIds` directly (member IDs can be full IDs or suffixes). Keep each `fieldKey` aligned with an existing field-order key.
- Each group's `memberOrder` stores the ordered row entries as `{ fieldKey, rowId? }`; row-level reorder changes are applied in that order on faculty pages.
- Existing group headers match normalized visible text exactly. New group headers are generated with the `headerrow` class and configured text. Grouped `Ethnicity` rows omit their original ethnicity header so only the selected group header moves with the columns.
- Resolved rows are deduplicated and moved only when they share the first resolved row's parent. The first matched row remains the starting point; each subsequent complete row is selected by its ID and placed after the preceding row by ID. Unmatched fields are skipped; the script reports outcomes in the console.
- Related-table metadata is intentionally not turned into arbitrary SQL or generic writes. Implement any future binding only after the actual source table, relationship, read/write semantics, validation, and PowerSchool-supported persistence path are established. Extension fields use PowerSchool's `[coreTable.extensionName]fieldname` form notation as Read/Write by default; the schema's `<extensionname>` supplies the extension name, `<extendedTable coreTable>` supplies the core table, and `DCID` is the default join key.

## Safe extension guidance

When extending the project:

1. Keep schema declarations, the extension catalog, configuration validation, and page rendering behavior consistent.
2. Keep related-table mappings metadata-only; extension mappings use the standard read/write form notation and default `DCID` join.
3. Validate field/table identifiers before using them in selectors or form names, and build labels/content as text.
4. Test against the target PowerSchool version in a non-production instance. Confirm both the rendered value and persisted value after a save.
5. Update these docs and the README when behavior or package contents change.
