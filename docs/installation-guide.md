# IISD plug-in installation guide

This guide is for a PowerSchool SIS administrator installing the IISD plug-ins for the first time. It is recommended to install and test them in a non-production environment before making changes in production.

## What the plug-ins do

| Plug-in | Purpose |
|---|---|
| **IISD Configuration** | The shared foundation. It adds settings pages for arranging fields, groups, and display options on supported staff and student pages. |
| **IISD Staff Extensions** | Adds staff extension fields and controls that IISD Configuration can make available on staff pages. |
| **IISD Student Extensions** | Adds student extension fields and controls for supported administrator and teacher pages, including a district-home layout. |

Install **IISD Configuration** first, then install the staff and student extensions. The extensions are separate plug-ins; installing the foundation does not install them.

## Before you begin

1. Sign in to the PowerSchool **administrator portal** with permission to install and enable plug-ins and manage system customizations.
2. Obtain the three matching, approved plug-in ZIP files. In this repository, packaged ZIPs are in the `archives` folder, under a folder for each plug-in:
   - `IISD_Configuration_v<version>.zip`
   - `IISD_Staff_Extensions_v<version>.zip`
   - `IISD_Student_Extensions_v<version>.zip`
3. Keep the files zipped. Confirm they are intended for your PowerSchool version and district, and schedule installation according to your district's change process.
4. If these plug-ins or their fields are already installed, treat this as an **upgrade**, not a new installation. Back up the existing configuration and registration index, verify schema ownership and data preservation, and follow the [upgrade precautions](configuration-reference.md#upgrade-precautions). Do not uninstall an existing plug-in simply to start over.

## 1. Install and enable the plug-ins

1. In the administrator portal, go to **System Management > Server > Plugin Configuration**. (Menu names or placement may vary by PowerSchool version.)
2. Select **Install**, choose the **IISD Configuration** ZIP, and select **Install** again.
3. On the plug-in list, select its **Enable/Disable** checkbox. Review the information and select **Enable**. If it is already enabled, leave it enabled. Resolve any errors before proceeding.
4. Repeat the installation and enablement steps for **IISD Staff Extensions**, then **IISD Student Extensions**.
5. Confirm all three appear in the plug-in list and are enabled. Page customizations must also be enabled for plug-ins that depend on them; coordinate with your PowerSchool administrator if necessary.

See PowerSchool's instructions for [installing](https://ps.powerschool-docs.com/pssis-admin/latest/install-plugins) and [enabling](https://ps.powerschool-docs.com/pssis-admin/latest/enable-plugins) plug-ins if your screens differ.

## 2. Register the extensions

Registration makes extension fields available to the configuration pages; it is separate from installing and enabling the plug-ins.

1. Under **System Management > Customizations**, open **IISD Config: Admin Portal > Plugin Registrations**.
2. Select **Browse registration files** and add these files to the selected list, if they are not already present:
   - `registration_IISD_Staff_Extensions.json`
   - `registration_IISD_Student_Extensions.json`
3. If browsing is unavailable, enter each exact filename, select **Check file**, and add it. Browsing requires Custom Page Management access.
4. Review the entire selected list, including any existing registrations, and select **Save registrations**. Saving replaces the stored list, so do not remove registrations used by other plug-ins.

If a file cannot be found, confirm its extension plug-in is installed and enabled and that you have the necessary access. Registration alone does not install a plug-in or add fields to an existing layout.

## 3. Visit and configure the pages

Under **System Management > Customizations**, review the applicable pages in both **IISD Config: Admin Portal** and **IISD Config: Teacher Portal**:

- **Admin Portal:** Staff Demographics, Student Demographics, Student Current Enrollment, Student Emergency, and Student District Home.
- **Teacher Portal:** Student Demographics and Student IEP Accommodations Info.

On each page your district uses, review the defaults, add desired extension fields from the available-field catalog where applicable, arrange fields and groups, choose display/access options, and save. Installing or registering an extension does not automatically add its fields to an existing saved layout. Save the teacher settings pages after changing registrations so their teacher-portal registration snapshots are refreshed.

For staff fields that use predefined choices, the plug-in does not create PowerSchool CodeSets. Set up the applicable CodeTypes and values as described in the [staff CodeSet instructions](faculty_demographics/field-mappings-and-runtime.md#codeset-backed-fields), and review the free-form options.

**Important:** Hidden and client-side read-only settings control presentation; they are not security restrictions. Use PowerSchool security and permissions to protect sensitive information.

## 4. Verify before production

1. In the test SIS, open the relevant staff and student pages and confirm the expected fields, labels, groups, and order appear.
2. With appropriate test records and permissions, enter and save representative values, reopen the records, and confirm the values persist. Test both administrator and teacher pages where applicable.
3. Check required fields, CodeSet choices, teacher access, and any other district-specific workflows. If fields or settings are missing, confirm the plug-ins are enabled, registrations were saved, and the fields were added to the relevant layout.
4. Once testing is successful, repeat the installation and configuration process in production under your district's change procedures.

For more detail, see the [configuration and integration reference](configuration-reference.md).
