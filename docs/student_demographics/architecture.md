# Student demographics architecture

## Purpose and current scope

IISD Configuration is a PowerSchool SIS plugin package for configuring the order of fields on the student Demographics page. A district settings page saves the order and additional field-mapping metadata in the PowerSchool preference `iisd_student_demographics_config`. Footer fragments on the student pages load that preference and run the shared browser script to add supported mapped controls and reorder matching form rows.

![Student Demographics settings showing field order and an additional mapping](../screenshots/student-demographics-settings.png)

## Package components
In addition to the global package components, the student demographics module adds the following package components.

| Path | Responsibility |
|---|---|
| `IISD_Student_Extensions/MessageKeys/iisd_student_extensions.US_en.properties` | Provides student field labels under the `iisd_student_extensions` namespace. Settings navigation labels are in the main plugin. |
| `IISD_Configuration/web_root/admin/iisd_configuration/adminportal/settings_student_demographics.html` | Settings UI, PowerSchool preference form, permissions gate, and references to its client script. |
| `IISD_Configuration/web_root/admin/iisd_configuration/scripts/student-demographics-definition.js` | Student demographics fields, page row selectors, and release defaults shared by settings and runtime. Additional-field catalogs come from plugin registrations. |
| `IISD_Configuration/web_root/admin/iisd_configuration/scripts/student-settings.js` | Configuration validation/normalization, field-order controls, and form serialization. |
| `IISD_Configuration/web_root/admin/iisd_configuration/student-demographics-default-column-groups.json` | Deployment-managed default groups referencing student header-row IDs and member field/row IDs. |
| `IISD_Configuration/web_root/admin/students/generaldemographics.iisd_configuration.content.footer.txt` | Reads the saved preference, loads the student definition and shared field-ordering script, and applies student-page styling. |
| `IISD_Student_Extensions/web_root/admin/students/generaldemographics.iisd_student_extensions.content.footer.txt` | Provides a hidden table of ID-addressable server-rendered student and extension rows. |
| `IISD_Student_Extensions/web_root/admin/students/district/home.iisd_student_extensions.content.footer.txt` | Applies a fixed ACT layout on the student district home page, independently of the student demographics preference and shared runtime. |
| `IISD_Configuration/web_root/admin/iisd_configuration/scripts/student-edit.js` | Locates supported student form rows by ID, moves complete server-rendered template rows, and orders rows with jQuery `.after()`. |
| `IISD_Student_Extensions/user_schema_root/U_IISD_Students.xml` | Declares the School Email, Personal Email, Nickname, Learning Setting, Pupil Code, Bus Number AM/PM, Graduation Date, and Final Class Rank extension fields; only the email fields from this schema are automatically included in the settings and runtime. |

## Runtime and configuration flow

1. A district administrator opens the cataloged settings page. The page is gated by PowerSchool's `MISCACCESS` page-modification check.
2. `student-settings.js` reads the hidden preference field and fetches `student-demographics-default-column-groups.json`. An empty preference yields the current release defaults. Stored JSON is parsed and validated without adding fields or groups introduced in later releases; administrators can explicitly restore the current release defaults with the top-of-page reset button. The current default order, groups, hidden mappings, and Legacy Guardianship row order match the supplied native PowerSchool configuration.
3. The main-plugin student fragment exposes the preference in a hidden textarea and loads `student-demographics-definition.js` before `student-edit.js`; the student extension fragment supplies the server-rendered extension controls used by that runtime.
4. The shared script waits 250 ms after DOM ready, reads the preference, finds the studentdemographics form table, moves supported ID-addressable student and extension rows out of the hidden template table, resolves each configured order entry (including groups) to one or more page rows, then uses the previous row's ID with jQuery `.after()` to position each next row.

The page catalog defines a versioned IISD Customizations submenu (`navIISDConfigSettingsAdmin`) under `navSystemManagementCustomizations`, with Student Demographics (`iisd-config-settings-student-demographics`) nested in its `children` list. Both catalog labels use MessageKeys from `IISD_Configuration/MessageKeys/iisd_configuration.US_en.properties`. In `IISD_Configuration/pagecataloging/iisdConfiguration.json`, each `title` contains the key alone (for example, `iisd_configuration.pagecataloging.settingsAdmin`), without the `~[text:]` wrapper used to render MessageKeys in studentdemographics-page fragments. The settings child points to `/admin/iisd_configuration/adminportal/settings_student_demographics.html`, with sort order `20` and district-level context `0`. The settings form stores its preference through `[pref]iisd_student_demographics_config`, submits `ac=prim`, and uses the PowerSchool submit button.

The settings form also includes PowerSchool's student legal-name checkbox, bound separately to `[pref]PSSR_StuCoreFields_LegalNameEnabled`. The default configuration includes Legal Name in its field order but starts with this checkbox unchecked, matching the supplied PowerSchool configuration. Legal Name is offered in the field-order and group editors only while this preference is checked; its saved order is retained when hidden. Verify enabling and disabling it, including its saved state after reopening the page, in a non-production SIS.

When `[pref]disable_original_contact_types` is unchecked, Legacy Guardianship is enabled and its group and fields are visible in the settings editor. For an existing saved configuration missing the group, enabling original contact types adds only the deployed Legacy Guardianship default group; other saved field and group choices remain unchanged. When checked, Legacy Guardianship is hidden in the editor but retained in saved configuration so it reappears when unchecked. The form submits an explicit `0` so the unchecked preference persists.

The top-of-page export downloads a JSON file with the current editor configuration, including unsaved edits. An `iisdExport` metadata property identifies it as a student export and records the separately stored legal-name checkbox. Import accepts only supported student exports, validates them, and asks for confirmation before submitting the existing PowerSchool preference form; the metadata is not stored in the configuration preference. Import replaces unsaved changes; verify the saved preferences and checkbox after the changes-recorded page. Faculty exports cannot be imported here.

Legal Name is independently configurable. It initially follows Name in the current release defaults, but an existing saved preference keeps its saved fields and order until explicitly changed or reset. The runtime finds its complete row via `legalLastName` and applies the same common-parent ordering rule as other fields. The footer sizes `legalSuffixTextInput` to 50 pixels and moves it immediately after `legalLastName`. Verify the rendered markup and placement in the target SIS.

The settings UI presents Column Groups before Student Demographics Field Order. Each field has a Read/Write, Read-only, or Hidden access selection; grouped rows are configured independently and a group summarizes differing selections as Mixed. Hidden rows remain enabled and submit their values; hiding is not a security restriction. Metadata-only related-table mappings remain fixed read-only until a data binding exists. Rows can be reordered by dragging or by focusing a grabber and pressing the Up/Down arrow keys; there are no Up/Down buttons. The column-group editor accepts exact visible header text or a header row ID, or can explicitly generate a new group header row and cell. Groups use a vertical header row by default; horizontal layout places the header text in the first column and inline-block field divs in the second. Horizontal groups move existing controls out of their original rows and cells; check custom scripts that depend on those ancestors. Fields can belong to only one group. Grouped fields are hidden from the top-level ordering table and represented by their group; each group's member rows have their own order, including individual row entries for multi-row fields such as Ethnicity. Removing a member returns it to the main order, while removing a group dissolves it and returns its members to the main order. Defaults in `student-demographics-default-column-groups.json` apply to a new empty preference and when an administrator explicitly resets the configuration; saved preferences are otherwise left unchanged across plug-in updates. The page also has an additional-mappings table and the extension-field catalog; saved mappings remain available, but arbitrary mappings cannot be added through the settings page. Extension mappings default their join key to `DCID`, including mappings loaded from older saved configurations without a join key. Changes update the hidden preference textarea; the actual PowerSchool save happens when the administrator submits the form.

Administrators can add, reorder, and individually remove any number of extra Submit buttons in the field-order table. Each has a unique `submit:submit-...` order key and is retained in JSON exports and imports. These controls appear on the student demographics page, not as additional settings-form submit controls. Each generated button activates the existing PowerSchool Submit control in the same form, retaining its handlers and validation. If the original cannot be identified uniquely, the additional buttons are disabled with a visible message and console error; the original remains available. Verify placement and submission in a non-production SIS.

The supplied student demographics release default includes one extra Submit button after Date of Birth and before the Ethnicity group.

School Email and Personal Email, along with the six Ethnic Code mappings, are included in fresh and reset configurations when registered by the student extension plugin and start with Hidden access to match the supplied PowerSchool configuration. Home Room is also included when registered. Saved mappings remain intact if the plugin is unavailable. Administrators can remove these mappings from saved configurations using Remove in the main field order; first remove grouped mappings from their group. Their form bindings are `[Students.U_IISD_Students]School_Email` and `[Students.U_IISD_Students]Personal_Email`.

Student-source mappings reuse an existing control on the demographics page, matching its name, ID, or `students.<field>` validation key. When no control exists, a matching server-rendered student row template is required. Home Room is included in the release defaults as a student-source mapping with order key `mapping:mapping-iisd-home-room`; it appears after Student Number and before Legacy Guardianship. The fragment provides its `home_room` template, plus optional catalog templates for `[Students]state_studentnumber`, `[Students]districtentrydate`, `[Students]student_web_id`, and the three independent lunch-related rows described below. The catalog also offers `[Students.U_IISD_Students]Nickname`, `LearningSetting`, `Pupil_Code`, `BusNumberAM`, `BusNumberPM`, `Graduation_Date`, and `Final_Class_Rank`, as well as `[Students.S_MI_STU_GC_X]residentMembership`, `FTE`, `FTE52`, `FTE53`, `immCountryOfBirth`, `residentCounty`, `residentLEA`, `operISDESA`, `ethnicIndian`, `ethnicAsian`, `ethnicBlack`, `ethnicPacific`, `ethnicWhite`, and `ethnicHispanic`; these extension fields require their corresponding extension tables. The six ethnic-code fields are included in fresh and reset configurations, and are grouped beneath the existing `tr-headerrow-ethniccodes` header by the deployed `group-ethnic-codes` group. Remove a mapping from its group to return it to the main field order, then use Remove there to delete it. Other catalog selections are optional and must be added to mappings before their template rows are rendered. The first addition of `districtentrydate`, `operISDESA`, `residentMembership`, `FTE`, `FTE52`, `FTE53`, `immCountryOfBirth`, `residentCounty`, or `residentLEA` creates a new-header `Michigan General` group; subsequent matching mappings are added to that group automatically. This group is absent until one of these fields is selected. Each extension template uses a field-reference title, and the extension schema fields use their `[Students.U_IISD_Students]fieldname` bindings. Other student fields without an existing control or template are not rendered. In a non-production SIS, verify loaded values, date and code formats, field-level permissions, edits, and persistence before using these fields in production.

Lunch Status (`lunchstatus`, template `iisdStudent_lunchstatus`), Current Balance (`balance1`, template `iisdStudent_lunchbalance`), and Attendance Letter Sent (`attendance_letter`, template `iisdStudent_attendancelettersent`) are separate optional student catalog mappings. Each moves only its own complete row and has its own order, grouping, and visibility settings. The runtime aliases the balance and attendance-letter field names to their fragment-authored template IDs while retaining the actual field names for existing-control matching. Current Balance displays `$~(balance1)` and has no editable control, regardless of access selection. The two selects retain `[01]lunchstatus` and `[01]attendance_letter` bindings. Existing Lunch Status mappings now move only the status row; add Current Balance and Attendance Letter Sent separately to show those rows. Saved preferences and release defaults are not automatically expanded.

When the last column is removed from Michigan General, the empty group and its header are removed. A saved empty Michigan General group is suppressed on the student page and removed when settings are loaded; other empty groups are unchanged.

District of Residence is an optional student-source catalog mapping using `[Students]districtOfResidence`. Its select retains the PowerSchool `lists.districts` special attribute and initializes from the stored value. Verify that PowerSchool populates the district list and that selections load and save correctly in a non-production SIS.

The student extension registration supplies option-source metadata for Country of Birth and Home Room to the settings page and student runtime, including for saved configurations. Deploy the updated main and student extension plugins together; if the registration cannot be loaded, option validation may be unavailable.

Country of Birth uses the PowerSchool `Country` CodeSet for autocomplete. The field-order and group editors show its CodeSet name and offer Allow Free-Form; unchecked (the default) accepts only CodeSet values and blank values, including for previously saved values, while checked also accepts other values. Read-only and disabled controls are exempt from validation. This preference survives export and import. A missing or empty CodeSet is reported beside the field and in the console. Verify Country values, validation, and saving in a non-production SIS.

The District Entry Date template (`iisd-student-district-entry`) uses a text input with PowerSchool's `data-validation='{"type":"date"}'` attribute, `class="psDateWidget psJSONrulesParsed hasDatePicker"`, and the original `districtentrydate` name/value binding. PowerSchool handles date validation; no custom date conversion or hidden submission field is used. Verify date-picker behavior, loading, editing, clearing, and persistence in a non-production SIS.

The Home Room template (`iisd-student-home-room`) retains its `home_room` text binding and uses a native autocomplete datalist. A server-rendered `tlist_sql` query supplies distinct teacher last names from the current student's CC records where `dateleft > SYSDATE` and `dateenrolled <= SYSDATE + 5`, ordered by last name. An additional HTML-escaped projection preserves special characters in option text. The field-order and group editors identify this list and offer Allow Free-Form. Unchecked (the default, including existing configurations without the setting) accepts only blank or listed values, including for previously saved values; checked also accepts other values. Read-only and disabled controls are exempt from validation. An empty or missing list is reported beside the field and in the console. No value is selected automatically. Verify suggestions, restrictions, and saved values in a non-production SIS.

## Student district home ACT layout

The district home footer is a separate, fixed layout customization, not a configurable demographics field group. Its hidden table contains four reference inputs, server-rendered ACT Writing label/input cells, and a four-cell ACT Date destination row. Reference inputs use `[01]LEP_exit_date`, `[01]ACT_composite`, `[01]ESL_placement`, and `[01]ACT_date` so PowerSchool processes their names with the native fields. At DOM ready, the script reads each reference's generated name, removes the reference to prevent duplicate submission, and matches native inputs by exact name equality. Do not hard-code the bracketed field references or generated identifiers in runtime selectors.

The expected native layout has LEP Exit Date and ACT Composite sharing one four-cell row, and ESL Placement and ACT Date sharing another. The ACT Date destination must also contain four direct `td` children. Missing or ambiguous controls, unexpected row relationships, or incorrect cell counts produce console warnings and skip the rearrangement.

The script first detaches and moves the complete ACT Composite label/input cells into the ESL Placement row, then moves the ACT Date cells into the destination row immediately below it. Only after those moves does it append the complete ACT Writing label/input cells to the LEP Exit Date row. This sequence preserves the native controls and avoids clearing cells that must still be moved. ACT Writing retains its server-rendered `[01]ACT_writing` binding and `~([01]ACT_writing)` value. On completion, `data-iisd-act-layout="true"` marks the LEP row.

Run `cscript //nologo tests\district-home.test.js` to check runtime name matching, reference removal, complete-cell moves, four-cell alignment, and guarded failures. The tests simulate PowerSchool-generated names; verify actual name generation, rendered layout, and saving existing, edited, and cleared ACT values in a non-production SIS.

## Standard fields and page matching

The default order uses these stored keys and labels:

| Key | Label | Known row ID | Validation key |
|---|---|---|---|
| `Name` | Last, First name | `generalDemoPageTRLastFirst` | `students.last_name` |
| `LegalName` | Legal Name | Row containing `legalLastName` | |
| `HomeAddress` | Home Address | Group selectors, including Area/Neighborhood | `students.street` |
| `MailingAddress` | Mailing Address - Copy From Home Address | Group selectors | `students.mailing_street` |
| `PhoneNumbers` | Phone Numbers | Group selectors | `students.home_phone` |
| `Age` | Age | `generalDemoPageTRAge` | `students.age` |
| `AggMembership` | Aggregate days of membership (YTD) | `generalDemoPageTRAGGMemDays` | `students.aggmembership` |
| `dob` | DOB | `generalDemoPageTRDOB` | `students.dob` |
| `Ethnicity` | Federal Ethnicity and Race | Group selectors | `students.ethnicity` |
| `gender` | Gender | `generalDemoPageTRGender` | `students.gender` |
| `GradeLevel` | Grade Level | `generalDemoPageTRGradeLevel` | `students.grade_level` |
| `GradYear` | Graduation Year | `generalDemoPageTRGradYear` | `students.studentcorefields.graduation_year` |
| `PreviousStudentId` | Previous Student ID | `generalDemoPageTRPreviousStudentId` | `students.studentcorefields.prevstudentid` |
| `ssn` | SSN | `generalDemoPageTRSSN` | `students.ssn` |
| `StudentNumber` | Student Number | `generalDemoPageTRStudentNumber` | `students.student_number` |
| `OldGuardianship` | Legacy Guardianship | Group selectors | `students.studentcorefields.guardianship` |

The one `HomeAddress` order item moves the Home Address header, Street selection, City/State/Zip selection, geocode selection, and Area/Neighborhood row together where those rows are found. Area/Neighborhood is not a separate item in new defaults because the Home Address group already contains it. The standalone `Neighborhood` key remains supported for saved configurations whose Home Address group does not include that row. Row IDs are preferred for standard fields; the script also uses form control names/IDs and PowerSchool validation metadata as fallbacks. This fallback is important on edit pages where input names may be generated identifiers.

The default `group-homeaddress` entry in `student-demographics-default-column-groups.json` groups Home Address beneath the exact `Home Address` header and explicitly selects child rows whose IDs are `generalDemoPageTRStreetApt`, `generalDemoPageTRCityStateZip`, `generalDemoPageTRGeoCode`, and `generalDemoPageTRArea`. The normal Home Address lookup also recognizes `#homeAddressSelect` as a fallback.

The one `MailingAddress` order item moves the Mailing Address - Copy from Home Address header, Mailing Street selection, Mailing City/State/Zip selection, and Mailing geocode selection together where those rows are found. Row IDs are preferred for standard fields; the script also uses form control names/IDs and PowerSchool validation metadata as fallbacks. This fallback is important on edit pages where input names may be generated identifiers.

The default `group-mailingaddress` entry in `student-demographics-default-column-groups.json` groups Mailing Address beneath the exact `Mailing Address - Copy From Home Address` header and explicitly selects child rows whose IDs are `generalDemoPageTRMailingStreetApt`, `generalDemoPageTRMailingCityStateZip`, and `generalDemoPageTRMailingGeoCode`. The normal Mailing Address lookup also recognizes `#mailingAddressSelect` as a fallback.

The one `PhoneNumbers` order item moves the Phone Numbers header, Home Phone selection, and Mobile Phone selection together where those rows are found. Row IDs are preferred for standard fields; the script also uses form control names/IDs and PowerSchool validation metadata as fallbacks. This fallback is important on edit pages where input names may be generated identifiers.

The default `group-phonenumbewrs` entry in `student-demographics-default-column-groups.json` groups Phone Numbers beneath the exact `Phone Numbers` header and explicitly selects child rows whose IDs are `generalDemoPageTRHomePhone` and `generalDemoPageTRMobilePhone`. The normal Phone Numbers lookup also recognizes `#phoneNumbersSelect` as a fallback.

The one `OldGuardianship` order item creates the Legacy Guardianship header, and moves Father's information selection, Mother's information selection, and Guardian informatino selection together where those rows are found. Row IDs are preferred for standard fields; the script also uses form control names/IDs and PowerSchool validation metadata as fallbacks. This fallback is important on edit pages where input names may be generated identifiers.

The default `group-oldguardianship` entry in `student-demographics-default-column-groups.json` groups Guardianship beneath the exact `Legacy Guardianship` header which will be created new and explicitly selects child rows whose IDs are `generalDemoPageTRFather`, `generalDemoPageTRFatherDayPhone`, `generalDemoPageTRFatherEmployer`, `generalDemoPageTRFatherHomePhone`, `generalDemoPageTRMother`, `generalDemoPageTRMotherDayPhone`, `generalDemoPageTRMotherEmployer`, `generalDemoPageTRMotherHomePhone`, `generalDemoPageTRGuardianship`, and `generalDemoPageTRGuardianEmail`. Its default member order begins with Guardian Email and Guardianship, followed by Father's and Mother's fields. The normal Guardianship lookup also recognizes `#guardianshipSelect` as a fallback.

The one `Ethnicity` order item moves the Federal Ethnicity and Race header, Ethnicity selection, race selection, and scheduling/reporting ethnicity together where those rows are found. Row IDs are preferred for standard fields; the script also uses form control names/IDs and PowerSchool validation metadata as fallbacks. This fallback is important on edit pages where input names may be generated identifiers.

The default `group-ethnicity` entry in `student-demographics-default-column-groups.json` groups Ethnicity beneath the exact `Federal Ethnicity and Race` header and explicitly selects child rows whose IDs are `generalDemoPageTREthnicity`, `generalDemoPageTRRace`, and `generalDemoPageTRSchedEthnicity`. The normal Ethnicity lookup also recognizes `#ethnicitySelect` as a fallback.

Only rows found by the page-specific selectors are reordered. Default groups in `student-demographics-default-column-groups.json` target the configured header and member row IDs directly. Manually created group headers can match normalized visible text of rows with the `headerRow` class exactly, use a configured header row ID, or create a header row with the `headerrow` class and the configured label. The class match is case-insensitive; the visible text match remains case-sensitive. Horizontal groups display the matched header's actual text, and fall back to vertical with a console error if the header contains interactive content or the rows do not share the form table body. Group headers and member rows are reordered together, subject to the existing common-table-body rule. The implementation uses a 250 ms delay to accommodate page rendering and logs parse, lookup, and match issues to the browser console. PowerSchool markup and field names may change across versions or district customizations.

Grouped headers and visible member rows share a light-gray box with 2px outer borders and 1px internal borders.

The settings script's `getGroupRowLabel` function maps default student row IDs to editable, human-readable labels. Unlisted row IDs display the field label and row ID.

### Deployment-managed default groups

Edit `IISD_Configuration/web_root/admin/iisd_configuration/student-demographics-default-column-groups.json` before packaging to seed groups automatically on the settings page and student demographics page. Each group requires a stable `groupId`, visible `label`, and ordered members. Set optional `layout` to `"horizontal"` or `"vertical"` (the default). A group can target a header by `headerRowId` (`headerMode: "existingId"`) or match an existing header by exact visible text (`headerMode: "existing"`). Each member references a field already known to the order UI by `fieldKey`; include `rowId` when the field needs an explicit target row:

```json
{
  "version": 1,
  "groups": [
    {
      "groupId": "group-oldguardianship",
      "label": "Legacy Guardianship",
      "headerMode": "new",
      "members": [
        { "fieldKey": "OldGuardianship", "rowIds": ["generalDemoPageTRFather", "generalDemoPageTRFatherDayPhone", "generalDemoPageTRFatherEmployer", "generalDemoPageTRFatherHomePhone", "generalDemoPageTRMother", "generalDemoPageTRMotherDayPhone", "generalDemoPageTRMotherEmployer", "generalDemoPageTRMotherHomePhone", "generalDemoPageTRGuardianship", "generalDemoPageTRGuardianEmail"] }
      ]
    }
  ]
}
```

Use the exact field keys in the standard fields table or `mapping:<orderId>` for an additional field mapping. `rowIds` is an ordered array of exact IDs or ID suffixes, each validated as a safe HTML identifier. A member without `rowIds` uses the normal field-row lookup. Deployed groups are added when their group ID is not already in the saved preference; existing saved group settings are preserved. Removing a deployed group in settings disables that deployed group ID for that preference. Change the group ID when intentionally introducing a new default after a prior ID was disabled. The packaging script validates this file as JSON and includes it in the install ZIP.

## Extension schema

`IISD_Student_Extensions/user_schema_root/U_IISD_Students.xml` declares:

| Schema extension name | `dbTableName` | Core table | Alternate core table | Fields |
|---|---|---|---|---|
| `U_IISD_Students` | `U_IISD_Students` | `Students` |  | `School_Email` (String, 255), `Personal_Email` (String, 255), `Nickname` (String, 50), `LearningSetting` (String, 50), `Pupil_Code` (String, 5), `BusNumberAM` (String, 13), `BusNumberPM` (String, 13), `Graduation_Date` (String, 10), `Final_Class_Rank` (String, 50) |

PowerSchool form references use `[coreTable.extensionName]fieldname`, not `[coreTable.dbTableName]fieldname`. The settings catalog stores the extension name (`U_IISD_Students`) as the mapping table; it retains each `dbTableName` only as schema metadata. Legacy saved mappings that use `U_IISD_Students` is normalized to the extension name when loaded.

The schema's extension name is `U_IISD_Students`, matching the filename `U_IISD_Students.xml`; preserve the existing declaration unless intentionally changing and validating the schema identity.

## Validation expectations

Before release, run the relevant scripts in `tests/`. Also:

- Parse `IISD_Configuration/pagecataloging/iisdConfiguration.json` and the extension XML.
- Exercise settings defaults, invalid/legacy JSON normalization, mapping add/remove, reordering, and save behavior.
- In a non-production SIS, confirm standard row order on edit pages, including the complete ethnicity/race group.
- Confirm each mapped student field and extension field is accepted and actually persists as intended. Do not treat an input appearing on the page as proof of persistence.
- Verify related-table mappings remain metadata-only unless a specifically designed, reviewed data binding is implemented.
