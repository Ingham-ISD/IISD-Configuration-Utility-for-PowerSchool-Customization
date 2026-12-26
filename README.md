# IISD Configuration

PowerSchool SIS plugins for configuring supported student, staff, and teacher pages. A single settings page uses a page catalog and provider registrations to arrange fields and groups and set their display modes.

Install the main plugin and the relevant extension providers together; see the [installation guide](docs/installation-guide.md). Before upgrading, back up existing settings and registrations. **Legacy module settings and exports are not migrated**: recreate those layouts in the new editor. Existing generic POC settings use the same preferences.

Hidden and client-side read-only fields are presentation controls, not security restrictions. Hidden controls can still be submitted.

## Packages and documentation

- `IISD_Configuration/`: shared catalog, settings, runtime, and administrator-page hooks.
- `IISD_Staff_Extensions/`: staff schema and provider controls.
- `IISD_Student_Extensions/`: student schema, provider controls, teacher hooks, and District Home layout.
- [Configuration and integration reference](docs/configuration-reference.md): registration, preferences, package builds, and upgrade precautions.
- [Architecture](docs/architecture.md) and [field mappings](docs/field-mappings-and-runtime.md).
- [New provider guide](docs/new-plugin-developer-guide.md), [conversion guide](docs/existing-plugin-conversion-guide.md), and [Registration Builder](RegistrationBuilder/README.md).

Validate installation, upgrade, page rendering, and data submission in a non-production PowerSchool instance before deployment.

## License

[MIT License](LICENSE).
