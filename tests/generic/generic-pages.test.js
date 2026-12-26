// Run with: node --test tests/generic/generic-pages.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.join(__dirname, "../../IISD_Configuration");
const scripts = path.join(root, "web_root/admin/iisd_configuration/scripts");
const context = vm.createContext({ window: {} });
["registrations.js", "generic-pages.js"].forEach((file) =>
  vm.runInContext(fs.readFileSync(path.join(scripts, file), "utf8"), context));
const api = context.window.IISDGenericPages;
const catalog = JSON.parse(fs.readFileSync(path.join(root,
  "web_root/admin/iisd_configuration/generic-page-catalog.json")));
const registration = JSON.parse(fs.readFileSync(path.join(__dirname,
  "fixtures/registration_IISD_Student_Extensions.json")));
const manifest = { filename: "registration_IISD_Student_Extensions.json", data: registration };
const staffRegistration = JSON.parse(fs.readFileSync(path.join(__dirname,
  "fixtures/registration_IISD_Staff_Extensions.json")));

test("standalone index loads provider registrations from their existing location", () => {
  const index = JSON.parse(fs.readFileSync(path.join(root,
    "web_root/admin/iisd_configuration/registrations/index.json")));
  const requests = [];
  let outcome;
  const $j = {
    ajax(options) {
      requests.push(options.url);
      const data = options.url === "/admin/iisd_configuration/registrations/index.json" ? index :
        options.url === "/admin/iisd_configuration/registrations/" + manifest.filename ? registration :
          options.url === "/admin/iisd_configuration/registrations/registration_IISD_Staff_Extensions.json" ?
            staffRegistration : null;
      assert.ok(data, "Unexpected URL: " + options.url);
      return {
        done(callback) { callback(data); return this; },
        fail() { return this; },
        always(callback) { callback(); return this; }
      };
    }
  };
  context.window.IISDGenericRegistrations.load($j, "student-demographics",
    { fields: [], studentFields: [], extensionFields: [] }, [], (errors, manifests) => {
      outcome = { errors, manifests };
    });
  assert.equal(outcome.errors.length, 0);
  assert.equal(outcome.manifests[1].filename, manifest.filename);
  assert.equal(requests.length, 3);
});

test("catalog uses real native rows and page-specific registrations", () => {
  api.validateCatalog(catalog);
  const fields = api.fieldsForPage(catalog.pages[0], [manifest]);
  assert.equal(catalog.pages[0].defaultGroups.find((group) => group.id === "group-phonenumbewrs").headerMode, "new");
  assert.equal(fields.find((field) => field.id === "Name").rowIds[0], "generalDemoPageTRLastFirst");
  assert.equal(fields.find((field) => field.id === "HomeAddress").rowLabels[1], "Home City / State / ZIP");
  assert.equal(fields.find((field) => field.id === "OldGuardianship").fallbackRowId, "generalDemoPageTRGuardianship");
  assert.equal(fields.find((field) => field.id === "LegalName").controlId, "legalLastName");
  assert.equal(fields.find((field) => field.id === "iisd.student.nickname").rowIds[0],
    "iisdExtension_u_iisd_students_nickname");
  assert.equal(fields.some((field) => field.id === "iisd.student.504.cep"), false);
  assert.equal(fields.find((field) => field.id === "iisd.student.country_of_birth").optionSource.codeType, "Country");
  assert.equal(fields.find((field) => field.id === "iisd.student.home_room").defaultBefore, "OldGuardianship");
  assert.equal(fields.find((field) => field.id === "iisd.student.home_room").defaultMode, "readWrite");
  assert.equal(fields.find((field) => field.id === "iisd.student.school_email").defaultMode, "hidden");
  assert.equal(fields.find((field) => field.id === "iisd.student.ethnic_indian").defaultGroupId, "group-ethnic-codes");
  assert.equal(fields.find((field) => field.id === "iisd.student.nickname").defaultIncluded, undefined);
  const transfer = catalog.pages.find((page) => page.id === "student-edittransfer1");
  assert.equal(transfer.anchorControlId, "fieldEntryDate");
  assert.equal(transfer.fields.find((field) => field.id === "ExitCode").controlId, "selectExitCode");
  const approval = api.fieldsForPage(transfer, []).find((field) => field.id === "ApprovalTime");
  assert.equal(approval.optional, true);
  assert.equal(approval.defaultGroupId, "group-transfer-district");
  const emergency = catalog.pages.find((page) => page.id === "student-emergency");
  assert.equal(emergency.fields.find((field) => field.id === "Allergies").rowIds[0], "emergencyPageTRAllergies");
  assert.equal(catalog.pages.find((page) => page.id === "student-district-home").settingsOnly, true);
});

test("staff pages load native fields and faculty registrations with CodeSets", () => {
  const staffManifest = { filename: "registration_IISD_Staff_Extensions.json", data: staffRegistration };
  ["staff-new", "staff-edit"].forEach((id) => {
    const page = catalog.pages.find((candidate) => candidate.id === id);
    const definition = api.registrationDefinition(page);
    const errors = context.window.IISDGenericRegistrations.merge([staffManifest], id, definition, []);
    assert.equal(errors.length, 0, errors.join(" "));
    const fields = api.fieldsForPage(page, [staffManifest]);
    assert.equal(fields.find((field) => field.id === "title").optionSource.codeType, "IISD Faculty Title");
    const department = fields.find((field) => field.id === "iisd.staff.department");
    assert.equal(department.rowIds[0], staffRegistration.fields.find((field) => field.id === department.id).rows[id]);
    assert.equal(department.optionSource.codeType, "IISD Faculty Dept");
    assert.equal(department.optionSource.optionsKind, "codeset");
    assert.equal(fields.find((field) => field.id === "Ethnicity").rowIdSuffix, true);
    assert.equal(fields.find((field) => field.id === "homeschool").controlId, "homeschool");
    assert.equal(page.defaultSubmitAfter, "status");
    const defaults = api.defaultConfigForPage(page, fields);
    assert.equal(defaults.fields.find((field) => field.id === "home_phone").groupId, "group-phone-numbers");
    assert.equal(defaults.fields.find((field) => field.id === "street").groupId, "group-address");
    assert.ok(defaults.groups.some((group) => group.id === "group-phone-numbers"));
    assert.ok(defaults.groups.some((group) => group.id === "group-address"));
  });
});

test("teacher pages use read-only native and registered defaults without duplicate built-ins", () => {
  const all = [manifest, { filename: "registration_IISD_Staff_Extensions.json", data: staffRegistration }];
  ["teacher-student-demo", "teacher-student-504"].forEach((id) => {
    const page = catalog.pages.find((item) => item.id === id);
    const errors = context.window.IISDGenericRegistrations.merge(all, id, api.registrationDefinition(page), []);
    assert.equal(errors.length, 0, errors.join(" "));
    const fields = api.fieldsForPage(page, all);
    const defaults = api.defaultConfigForPage(page, fields);
    assert.ok(defaults.fields.length);
    assert.ok(defaults.fields.every((item) => item.mode === "readOnly"));
    assert.ok(fields.every((field) => field.newFieldMode === "readOnly"));
    if (id === "teacher-student-demo") {
      assert.equal(fields.filter((field) => field.id === "iisd.student.school_email").length, 0);
      assert.ok(fields.find((field) => field.id === "schoolEmail").template);
      assert.ok(defaults.fields.some((item) => item.id === "iisd.student.ethnic_indian"));
      assert.equal(defaults.fields.some((item) => item.id === "iisd.student.nickname"), false);
    } else {
      assert.equal(defaults.fields.length, 22);
      assert.ok(defaults.fields.some((item) => item.id === "iisd.student.504.cep"));
    }
  });
});

test("native reset excludes registered fields, provider templates, and additional submit buttons", () => {
  const all = [manifest, { filename: "registration_IISD_Staff_Extensions.json", data: staffRegistration }];
  ["student-demographics", "staff-edit", "teacher-student-demo"].forEach((id) => {
    const page = catalog.pages.find((item) => item.id === id);
    const fields = api.fieldsForPage(page, all);
    const defaults = api.defaultConfigForPage(page, fields, true);
    assert.ok(defaults.fields.length);
    assert.ok(defaults.fields.every((item) => {
      const field = fields.find((candidate) => candidate.id === item.id);
      return field && field.source === "native" && !field.template;
    }));
    if (id === "teacher-student-demo") {
      assert.ok(defaults.fields.every((item) => item.mode === "readOnly"));
    }
  });
});

test("catalog rejects duplicate IDs and invalid rows", () => {
  const duplicate = JSON.parse(JSON.stringify(catalog));
  duplicate.pages[0].fields.push(duplicate.pages[0].fields[0]);
  assert.throws(() => api.validateCatalog(duplicate), /duplicate field/);
  const badRow = JSON.parse(JSON.stringify(catalog));
  badRow.pages[0].fields[0].rowIds = ["#not-an-id"];
  assert.throws(() => api.validateCatalog(badRow), /field/);
  const badAnchor = JSON.parse(JSON.stringify(catalog));
  badAnchor.pages[0].anchorControlId = "otherAnchor";
  assert.throws(() => api.validateCatalog(badAnchor), /page catalog/);
  const badOptional = JSON.parse(JSON.stringify(catalog));
  badOptional.pages[0].fields[0].optional = "yes";
  assert.throws(() => api.validateCatalog(badOptional), /field/);
  const badFallback = JSON.parse(JSON.stringify(catalog));
  badFallback.pages[0].fields[0].validationKey = "#invalid";
  assert.throws(() => api.validateCatalog(badFallback), /field/);
  const badLabels = JSON.parse(JSON.stringify(catalog));
  badLabels.pages[0].fields.find((field) => field.id === "HomeAddress").rowLabels.pop();
  assert.throws(() => api.validateCatalog(badLabels), /field/);
  const badFallbackRow = JSON.parse(JSON.stringify(catalog));
  badFallbackRow.pages[0].fields.find((field) => field.id === "HomeAddress").fallbackRowId = "unknown";
  assert.throws(() => api.validateCatalog(badFallbackRow), /field/);
  const badGroup = JSON.parse(JSON.stringify(catalog));
  badGroup.pages.find((page) => page.id === "student-edittransfer1").defaultGroups[0].headerMode = "bad";
  assert.throws(() => api.validateCatalog(badGroup), /group/);
  const badDefaults = JSON.parse(JSON.stringify(catalog));
  badDefaults.pages[0].defaultRegistered[0].before = "missing";
  assert.throws(() => api.validateCatalog(badDefaults), /registered default/);
  const badSuffix = JSON.parse(JSON.stringify(catalog));
  badSuffix.pages.find((page) => page.id === "staff-new").fields[0].rowIdSuffix = "yes";
  assert.throws(() => api.validateCatalog(badSuffix), /field/);
});

test("configuration validation rejects duplicates, unsupported modes, and unsafe classes", () => {
  const config = { version: 1, pages: { "student-demographics": {
    fields: [{ id: "Name", mode: "readOnly", rowClass: "bold" }]
  } } };
  assert.equal(api.parseConfig(JSON.stringify(config)).pages["student-demographics"].fields[0].id, "Name");
  config.pages["student-demographics"].fields.push(config.pages["student-demographics"].fields[0]);
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /duplicate/);
  config.pages["student-demographics"].fields.pop();
  config.pages["student-demographics"].fields[0].mode = "required";
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /field/);
  config.pages["student-demographics"].fields[0].mode = "readWrite";
  config.pages["student-demographics"].fields[0].rowClass = "two classes";
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /field/);
  config.pages["student-demographics"].fields[0].rowClass = "";
  config.pages["student-demographics"].fields[0].allowFreeForm = "yes";
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /field/);
  config.pages["student-demographics"].fields = [{ id: "submit-one", type: "submit", groupId: "group1" }];
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /submit button/);
  config.pages["student-demographics"].fields = [{ id: "submit-one", type: "submit" },
    { id: "submit-one", type: "submit" }];
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /submit button/);
  config.pages["student-demographics"].fields = [
    { id: "Name", mode: "readWrite", rowClass: "" },
    { id: "Name", rowId: "firstRow", mode: "readWrite", rowClass: "" }
  ];
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /duplicate/);
  config.pages["student-demographics"].fields = [
    { id: "Name", rowId: "firstRow", mode: "readWrite", rowClass: "" },
    { id: "Name", rowId: "firstRow", mode: "readWrite", rowClass: "" }
  ];
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /duplicate/);
});

test("native defaults cannot contain an active layout", () => {
  const config = { version: 1, pages: { sample: { fields: [], nativeDefault: true } } };
  assert.equal(api.parseConfig(JSON.stringify(config)).pages.sample.nativeDefault, true);
  config.pages.sample.fields.push({ id: "field", mode: "hidden", rowClass: "" });
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /native default/);
  config.pages.sample.fields = [];
  config.pages.sample.nativeDefault = false;
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /native default/);
  delete config.pages.sample.nativeDefault;
  config.pages.sample.knownDefaultGroups = ["group", "group"];
  assert.throws(() => api.parseConfig(JSON.stringify(config)), /known default groups/);
});

test("configuration exports round-trip and reject unknown pages or wrong export types", () => {
  const config = { version: 1, pages: { "student-demographics": {
    fields: [{ id: "Name", mode: "readOnly", rowClass: "bold", groupId: "group1" }],
    groups: [{ id: "group1", label: "Identity", headerMode: "new", layout: "vertical" }]
  } } };
  const exported = api.exportConfig(config);
  const imported = api.importConfig(exported, catalog);
  assert.equal(JSON.stringify(imported), JSON.stringify(config));
  const wrongPage = JSON.parse(exported);
  wrongPage.pages["unknown-page"] = { fields: [] };
  assert.throws(() => api.importConfig(JSON.stringify(wrongPage), catalog), /not in the catalog/);
  wrongPage.iisdExport.type = "student";
  assert.throws(() => api.importConfig(JSON.stringify(wrongPage), catalog), /not a supported/i);
  const missingGroup = JSON.parse(exported);
  missingGroup.pages["student-demographics"].groups = [];
  assert.throws(() => api.importConfig(JSON.stringify(missingGroup), catalog), /configured field/);
  assert.equal(api.importPreferences(exported), null);
  const withPreferences = api.exportConfig(config,
    { legalNameEnabled: true, disableOriginalContactTypes: false });
  assert.equal(api.importPreferences(withPreferences).legalNameEnabled, true);
  assert.equal(api.importPreferences(withPreferences).disableOriginalContactTypes, false);
  const withDistrict = api.exportConfig(config,
    { legalNameEnabled: false, disableOriginalContactTypes: false, districtHomeActWriting: true });
  assert.equal(api.importPreferences(withDistrict).districtHomeActWriting, true);
  const badPreferences = JSON.parse(withPreferences);
  badPreferences.iisdExport.powerSchoolPreferences.legalNameEnabled = "true";
  assert.throws(() => api.importPreferences(JSON.stringify(badPreferences)), /preferences/i);
  const badDistrict = JSON.parse(withDistrict);
  badDistrict.pages["student-district-home"] = { fields: [{ id: "Name", mode: "readOnly", rowClass: "" }] };
  assert.throws(() => api.importConfig(JSON.stringify(badDistrict), catalog), /settings-only/);
});

test("duplicate registration IDs are rejected rather than silently overriding a native field", () => {
  const page = JSON.parse(JSON.stringify(catalog.pages[0]));
  page.fields[0].id = "iisd.student.nickname";
  assert.throws(() => api.fieldsForPage(page, [manifest]), /Duplicate field ID/);
});

test("registrations can describe fields, groups, and option sources on another page", () => {
  const field = JSON.parse(JSON.stringify(registration.fields.find((entry) => entry.id === "iisd.student.nickname")));
  field.rows = { "admin-example": "iisdExtension_u_iisd_students_nickname" };
  const custom = {
    version: 1,
    plugin: "Example",
    pages: { "admin-example": "/admin/example.content.footer.txt" },
    fields: [field],
    columnGroups: [{
      id: "group-example", page: "admin-example", label: "Example", layout: "horizontal",
      containerId: "exampleGroup", members: [field.id]
    }],
    codeSets: [{
      page: "admin-example", key: "nickname", source: "extension", table: field.table,
      field: field.field, optionsId: "example-options", optionsKind: "codeset", codeType: "Example"
    }]
  };
  const loader = context.window.IISDGenericRegistrations;
  assert.doesNotThrow(() => loader.validateManifest(custom, "registration_Example.json"));
  const definition = { fields: [], studentFields: [], extensionFields: [] };
  assert.equal(loader.merge([{ filename: "registration_Example.json", data: custom }],
    "admin-example", definition, []).length, 0);
  assert.equal(definition.extensionFields.length, 1);
  assert.equal(definition.providerGroups[0].members[0].rowId, field.rows["admin-example"]);
  assert.equal(definition.codeSets[0].optionsId, "example-options");
  const groupedWithOptions = api.fieldsForPage({ id: "admin-example", fields: [] },
    [{ filename: "registration_Example.json", data: custom }])[0];
  assert.equal(groupedWithOptions.providerGroup.containerId, "exampleGroup");
  assert.equal(groupedWithOptions.optionSource.codeType, "Example");
  custom.codeSets = [];
  const grouped = api.fieldsForPage({ id: "admin-example", fields: [] },
    [{ filename: "registration_Example.json", data: custom }])[0];
  assert.equal(grouped.optionSource, undefined);
  assert.equal(grouped.providerGroup.members[0].rowId, field.rows["admin-example"]);

  custom.pages["../invalid"] = custom.pages["admin-example"];
  assert.throws(() => loader.validateManifest(custom, "registration_Example.json"), /Invalid page fragment/);
});
