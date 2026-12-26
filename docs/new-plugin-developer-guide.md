# Create a plugin for IISD Configuration

This guide is for someone creating their first PowerSchool plugin that supplies fields to IISD Configuration. The example creates a student Medical Contacts page plugin with three text fields. Two fields share a horizontal group; the third is a separate row.

Work in a **non-production PowerSchool instance** using test records. You need an administrator who can deploy plugins and manage IISD Configuration registrations.

## How the pieces fit together

- **Your plugin** owns its schema, page fragment, registration file, and any other features it needs.
- **IISD Configuration** reads the registration, lets an administrator choose fields, and moves the controls into the PowerSchool form.
- **The administrator** adds your registration in IISD Configuration and chooses which fields to show. Installing your plugin alone does not add fields to a saved layout.

The registration is a JSON description. It does not create database fields, install your fragment, or automatically add itself to the index.

## Step 1: Choose a name and a supported page

Choose names that will not conflict with another plugin or extension in the district. Keep them stable after release. This guide uses:

| Item | Example |
| --- | --- |
| Registration plugin name | `Example_Care` |
| Student extension name | `U_Example_Students` |
| Database table name | `U_Example_Students` |
| Page | Student Medical Contacts |

Use letters, numbers, underscores, and hyphens in the registration plugin name. The filename must be `registration_` followed by that exact name and `.json`; this example uses `registration_Example_Care.json`.

IISD Configuration currently recognizes these registration page keys:

| Page key | PowerSchool page |
| --- | --- |
| `student-demographics` | Student Demographics |
| `student-edittransfer1` | Student Edit Current Enrollment |
| `student-emergency` | Student Medical Contacts |
| `staff-new` | New Staff Member |
| `staff-edit` | Staff Demographics |
| `teacher-student-demo` | Teacher Student Demographics |
| `teacher-student-504` | Teacher Student 504 |

The provider-authored horizontal group in this guide is supported on **student pages**. For faculty fields, provide matching complete rows on both `staff-new` and `staff-edit`; see the [staff registration example](../IISD_Staff_Extensions/web_root/admin/iisd_configuration/registrations/registration_IISD_Staff_Extensions.json).

## Step 2: Create the plugin folder

Create a folder such as `C:\Plugins\Example_Care` with this structure:

```text
Example_Care\
  plugin.xml
  user_schema_root\
    U_Example_Students.xml
  web_root\
    admin\
      students\
        emergency.example_care.content.footer.txt
      iisd_configuration\
        registrations\
          registration_Example_Care.json
```

`plugin.xml` describes the PowerSchool plugin. Replace the publisher and contact details below with your own:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<plugin xmlns="http://plugin.powerschool.pearson.com"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://plugin.powerschool.pearson.com plugin.xsd"
        name="Example_Care"
        version="1.0.0"
        description="Example student Medical Contacts fields">
  <publisher name="Example Organization">
    <contact email="plugin-admin@example.org" />
  </publisher>
</plugin>
```

Follow your district's PowerSchool plugin packaging and versioning requirements. Add your own message keys, translations, images, or other files if your plugin needs them.

## Step 3: Define the fields

This example creates three extension fields. Save the following as `user_schema_root\U_Example_Students.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<psExtension xmlns="http://www.powerschool.com"
             xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
             xsi:schemaLocation="http://www.powerschool.com psextension.xsd">
  <extensionname>U_Example_Students</extensionname>
  <extendedTable coreTable="Students"
                 dbTableName="U_Example_Students"
                 comment="Example student fields">
    <field name="Care_Plan" type="String" length="100" comment="Care Plan" />
    <field name="Care_Contact" type="String" length="100" comment="Care Contact" />
    <field name="Care_Notes" type="String" length="100" comment="Care Notes" />
  </extendedTable>
</psExtension>
```

Before creating a schema, check that the extension name, table name, and fields do not already belong to another plugin. `extensionname` identifies the extension in form bindings; `dbTableName` is the database table name. They can differ. The example deliberately uses the same value for both.

## Step 4: Add the page controls

Save this fragment as `web_root\admin\students\emergency.example_care.content.footer.txt`. PowerSchool must include the fragment on the actual Medical Contacts page so it can resolve the field bindings before IISD Configuration runs.

```html
<table class="iisd-extension-templates" style="display:none">
  <tr id="iisdExtension_u_example_students_care_notes">
    <td class="bold"><label for="example-care-notes">Care Notes</label></td>
    <td>
      <input id="example-care-notes" type="text"
             name="[Students.U_Example_Students]Care_Notes"
             value="~([Students.U_Example_Students]Care_Notes)" maxlength="100">
    </td>
  </tr>
  <tr id="example_care_group">
    <td class="bold">Care Information</td>
    <td>
      <div id="iisdExtension_u_example_students_care_plan" style="display:inline-block">
        <label for="example-care-plan">Care Plan</label>
        <input id="example-care-plan" type="text"
               name="[Students.U_Example_Students]Care_Plan"
               value="~([Students.U_Example_Students]Care_Plan)" maxlength="100">
      </div>
      <div id="iisdExtension_u_example_students_care_contact" style="display:inline-block">
        <label for="example-care-contact">Care Contact</label>
        <input id="example-care-contact" type="text"
               name="[Students.U_Example_Students]Care_Contact"
               value="~([Students.U_Example_Students]Care_Contact)" maxlength="100">
      </div>
    </td>
  </tr>
</table>
```

Important details:

1. The hidden table has class `iisd-extension-templates`; it does not need an ID. The shared runtime removes unused template content after moving configured rows.
2. A normal field has its own complete `<tr>`. The required row ID is `iisdExtension_` followed by the lowercase extension name, `_`, and the lowercase field name. For example, `U_Example_Students` and `Care_Notes` produce `iisdExtension_u_example_students_care_notes`.
3. The horizontal group has one `<tr>` with exactly two cells: the label, then the fields. Each field is a direct child `<div>` of the second cell and uses the same ID convention as a normal field row.
4. Each group div contains its server-rendered control. The controls' resolved names must be distinct and must not duplicate controls already in the form. All group member bindings, including unselected members, must resolve successfully.
5. IDs must be unique on the page. Keep labels and control IDs accessible, and verify PowerSchool renders and safely handles the values for your field types.

The example shows the structure, not a universal checkbox implementation. Use the correct PowerSchool binding and value handling for your control type, then test both saving and reopening it.

## Step 5: Register the fields and group

Save this complete example as `web_root\admin\iisd_configuration\registrations\registration_Example_Care.json`:

```json
{
  "version": 1,
  "plugin": "Example_Care",
  "pages": {
    "student-emergency": "/admin/students/emergency.example_care.content.footer.txt"
  },
  "columnGroups": [
    {
      "id": "group-example-care",
      "page": "student-emergency",
      "label": "Care Information",
      "layout": "horizontal",
      "containerId": "example_care_group",
      "members": ["example.care_plan", "example.care_contact"]
    }
  ],
  "fields": [
    {
      "id": "example.care_plan",
      "label": "Care Plan",
      "source": "extension",
      "field": "Care_Plan",
      "table": "U_Example_Students",
      "dbTableName": "U_Example_Students",
      "coreTable": "Students",
      "rows": { "student-emergency": "iisdExtension_u_example_students_care_plan" }
    },
    {
      "id": "example.care_contact",
      "label": "Care Contact",
      "source": "extension",
      "field": "Care_Contact",
      "table": "U_Example_Students",
      "dbTableName": "U_Example_Students",
      "coreTable": "Students",
      "rows": { "student-emergency": "iisdExtension_u_example_students_care_contact" }
    },
    {
      "id": "example.care_notes",
      "label": "Care Notes",
      "source": "extension",
      "field": "Care_Notes",
      "table": "U_Example_Students",
      "dbTableName": "U_Example_Students",
      "coreTable": "Students",
      "rows": { "student-emergency": "iisdExtension_u_example_students_care_notes" }
    }
  ]
}
```

Read each part as follows:

- `version` is the registration **format** version, not your plugin version. Use `1`.
- `plugin` must match the registration filename exactly. `pages` maps a supported page key to your installed fragment's web path; use forward slashes in these web paths. Use one registered fragment per page and put that page's registered rows in it.
- Each `fields` entry needs a unique stable `id`, a label, `source`, field name, extension name in `table`, actual `dbTableName`, `coreTable`, and a `rows` entry for each supported page. The row ID must match the fragment exactly. A registration field ID is separate from the row ID.
- The group `id` must be unique and begin with `group-`. Its `page` must appear in `pages`; `containerId` must match the group `<tr>` ID. `members` lists **field registration IDs**, not necessarily div IDs. Each member must be a registered extension field on that page and may belong to only one provider group on that page.
- `columnGroups` is optional. Leave it out if every field has its own row. An administrator can still make ordinary groups in settings.

When an administrator adds either grouped field, IISD Configuration creates the horizontal group. Further added members join it. The provider-defined direction is shown but cannot be changed in settings. Members can be reordered and given individual access settings; removing a provider-group member removes its mapping. The group disappears when its last mapping is removed.

**Important:** When the group is rendered, unadded members are hidden but remain enabled and can be submitted. Configured hidden fields also remain enabled. Neither hiding nor read-only settings are security controls. Verify form submission and data preservation for all fields, including unadded members.

The optional [Registration Builder](../RegistrationBuilder/README.md) can generate a starting registration for compatible extension rows, student-source rows, provider groups, and unambiguous option sources. It preserves existing IDs and manual metadata with `-Force`, but may need help with dynamic labels, standard staff CodeSets, or other ambiguous details. Keep a backup and review the generated file and warnings.

## Step 6: Package and register the plugin

1. Create a PowerSchool plugin ZIP using your district's packaging procedure. The ZIP root must contain `plugin.xml`, `user_schema_root`, and `web_root`; do not wrap them in an extra `Example_Care` folder.
2. Have the administrator install and enable your plugin and the compatible IISD Configuration plugin in the test instance.
3. Ask the administrator to open **IISD Configuration > Plugin Registrations**, browse for `registration_Example_Care.json` or enter its exact filename, add it, and save. Your plugin should not ship a replacement for the shared index.
4. Verify that the selected registration remains present after reloading the page. The saved list is stored in a PowerSchool preference and supersedes the packaged index.
5. In **IISD Configuration**, select the Student section and Student Medical Contacts page. Find the three fields in Available fields and add the fields to show. Save the configuration. Adding one of the two group members creates the group.

<!--
![Plugin Registrations page with a registration selected](screenshots/plugin-registrations.png)
-->

If a field is missing, check the registration index, exact filename and `plugin` value, plugin installation/enabled state, and the settings page's Errors and warnings section. A missing optional registration can also be reported only in the browser console. Confirm that the fragment is included and that the browser console reports no unresolved bindings or provider-group errors.

## Step 7: Test before releasing

Using test records in a non-production SIS:

1. Add only one group member. Confirm the group label and that member appear, and the other member is invisible. Confirm the layout selector shows Horizontal and is disabled.
2. Add the second member and the separate field. Reorder the group and its members; test each access setting. Remove one mapping and then the last group mapping.
3. Enter, save, reopen, change, and clear each value. Test blank values and any special characters. For checkboxes or selects, test all states. Check that unadded and hidden controls do not unexpectedly alter data even though they remain enabled.
4. Check for duplicate controls or names, broken labels, console errors, and conflicts with other installed plugins. Confirm any plugin scripts still work after rows move.
5. Test the behavior with a saved configuration, with the plugin unavailable, and after reinstalling or upgrading in your test environment. Confirm permissions separately; UI access settings are not security restrictions.

Only deploy after the district approves the package, registration selection, and test results. For an existing plugin, follow the [conversion guide](existing-plugin-conversion-guide.md).
