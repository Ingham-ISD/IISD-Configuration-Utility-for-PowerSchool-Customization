# Staff field mappings and runtime

The generic page catalog describes native staff rows for both supported pages. Provider registrations add extension controls where their page row mappings exist. Both pages are configured separately in the generic settings page; legacy module settings are not imported.

## CodeSet-backed fields

The staff provider registers its option sources. Configure the corresponding PowerSchool CodeTypes and values, then review the free-form setting for each field. Suggestions use jQuery UI where available; constrained entries are validated against the provided options. Missing provider metadata or option data must be resolved rather than assuming validation is active. Check both staff pages and persisted values in a non-production SIS.

See [field mappings and runtime](../field-mappings-and-runtime.md) and the [configuration reference](../configuration-reference.md).
