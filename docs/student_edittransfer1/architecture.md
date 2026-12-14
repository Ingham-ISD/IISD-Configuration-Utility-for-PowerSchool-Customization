# Student current enrollment configuration

The Student Current Enrollment settings page configures PowerSchool's Edit Current Enrollment page, `admin/students/edittransfer1.html`, independently of student demographics. Its preference is `iisd_student_edittransfer1_config`; exports use the `student-edittransfer1` type and cannot be imported into the demographics settings.

![Current Enrollment settings showing the district group](../screenshots/student-current-enrollment-settings.png)

## Upgrading an existing configuration

The renamed preference is separate from the previous current enrollment preference; existing settings are not copied automatically. Older exports and registrations using the previous page key are not accepted automatically.

1. Before upgrading, export the current enrollment configuration from the existing settings page and keep an unchanged backup. If the upgrade has already happened, ask a PowerSchool administrator to recover the prior configuration using the district's approved procedure.
2. In a copy of the exported JSON, change only `iisdExport.type` to `student-edittransfer1`. Keep the original export for rollback.
3. Update third-party current enrollment registrations to use `student-edittransfer1` in `pages`, field `rows`, and any `columnGroups` page entries. Deploy the updated providers and main plugin together.
4. In a non-production SIS, import the edited copy into Student Current Enrollment settings, confirm the import, and verify that it is saved. Check the layout, access settings, field mappings, and actual Edit Current Enrollment page before deploying to production.

The default order is Entry Date, Entry Code, Entry Comment, Exit Date, Exit Code, Exit Comment, FTE, Grade Level, Track, District of Residence, and the district group. Graduation Date uses `[Students.U_IISD_Students]Graduation_Date` and is available from the catalog, but is not part of the supplied default configuration.

The district group contains Approval Status, Approved By, Approval Date, and Approval Time. It uses the existing `headerRow` whose text contains Gaining District, Losing District, or Loosing District. Administrators can reorder or remove group members, create other groups, change access, add Submit buttons, and import, export, or reset the configuration as on student demographics. Hidden and read-only settings are presentation controls, not security restrictions; hidden fields remain enabled and submit their values.

`student-edittransfer1-definition.js` shares the native fields and default configuration between the settings and runtime scripts; plugin registrations supply additional-field catalogs. The main-plugin current enrollment fragment supplies the separate preference and loads the definition and shared runtime; the student extension fragment supplies the server-rendered Graduation Date row when that mapping is configured. The shared student runtime locates native rows through the control IDs in the definition. The four approval controls may be absent; if all configured district-group members are absent approval controls, the group is skipped. Before changing the page, the runtime checks that required controls and any approval controls present occur once in distinct rows in the same table body, and that an active default district group's header is unambiguous. If those checks fail it logs an error and leaves the form unchanged.

Run `cscript //nologo tests\student-edittransfer1.test.js` along with the student demographics checks. Before production deployment, verify both district header variants, row ordering, access behavior, Submit buttons, import/export, and Graduation Date values and persistence in a non-production PowerSchool instance. The settings page does not create database fields.
