# IISD Configuration

PowerSchool SIS plugins for configuring field order, groups, and access on staff and student pages, including New Staff Member, Staff Demographics, student Demographics, Edit Current Enrollment, and Medical Contacts.

## Getting started

For step-by-step installation and initial setup, see the [installation guide](docs/installation-guide.md).

Install the main `IISD_Configuration` plugin with the relevant staff or student extension plugin. In **IISD Config Settings > Plugin Registrations**, add and save the extension's registration file; then add its fields to the appropriate settings page. Registration does not install or enable a plugin. See the [configuration and integration reference](docs/configuration-reference.md) for registration, packaging, and deployment.

**Before upgrading:** Back up the deployed registration index and configuration. Existing current enrollment settings and exports require [migration](docs/student_edittransfer1/architecture.md#upgrading-an-existing-configuration). Verify schema ownership, data, labels, and saved settings in a non-production SIS before upgrading or uninstalling a plugin.

Hidden and client-side read-only fields are presentation controls, not security restrictions; hidden fields remain enabled and can be submitted.

## Packages

- `IISD_Configuration/` — settings, field catalogs, and shared runtime.
- `IISD_Staff_Extensions/` — faculty schema and controls.
- `IISD_Student_Extensions/` — student schema, controls, and independent district-home layout.
- [Registration Builder](RegistrationBuilder/README.md) — generates registration metadata for compatible plugins.

## Documentation

- [Configuration and integration reference](docs/configuration-reference.md) — registration, package layout, runtime behavior, and packaging.
- [Architecture](docs/architecture.md) and [field mappings and runtime](docs/field-mappings-and-runtime.md) — project-wide design and validation.
- [Faculty demographics](docs/faculty_demographics/architecture.md) and its [mapping contract](docs/faculty_demographics/field-mappings-and-runtime.md).
- [Student demographics](docs/student_demographics/architecture.md) and [current enrollment](docs/student_edittransfer1/architecture.md).
- [New plugin developer guide](docs/new-plugin-developer-guide.md) and [existing plugin conversion guide](docs/existing-plugin-conversion-guide.md).
- [Faculty autocomplete documentation](docs/autocomplete-fields/README.md).
- [Screenshot guide](docs/screenshots/README.md) — suggested captures and how to add them.
- [Repository skills](docs/skills.md) — available page-creation skills and their intended use.

## License

This project is licensed under the [MIT License](LICENSE).
