// Run with: node tests/registrations.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const main = path.join(root, "IISD_Configuration", "web_root/admin/iisd_configuration");
const context = { window: {} };

for (const name of ["staff-demographics", "student-demographics", "student-edittransfer1", "student-emergency"]) {
  vm.runInNewContext(fs.readFileSync(path.join(main, "scripts", `${name}-definition.js`), "utf8"), context);
}

const registrations = {};
const ids = new Set();
for (const plugin of ["IISD_Staff_Extensions", "IISD_Student_Extensions"]) {
  const packageRoot = path.join(root, plugin, "web_root");
  const file = path.join(packageRoot, "admin/iisd_configuration/registrations", `registration_${plugin}.json`);
  const registration = JSON.parse(fs.readFileSync(file, "utf8"));
  registrations[plugin] = registration;
  assert.strictEqual(registration.version, 1);
  assert.strictEqual(registration.plugin, plugin);
  const rows = new Set();
  for (const field of registration.fields) {
    assert(!ids.has(field.id), `Duplicate field ID: ${field.id}`);
    ids.add(field.id);
    assert(field.label && field.field && field.coreTable && Object.keys(field.rows).length);
    if (field.source === "extension") assert(field.table && field.dbTableName);
    for (const [page, row] of Object.entries(field.rows)) {
      assert(registration.pages[page], `Missing page: ${page}`);
      assert(!rows.has(`${page}:${row}`), `Duplicate row: ${page}:${row}`);
      rows.add(`${page}:${row}`);
      const fragment = fs.readFileSync(path.join(packageRoot, registration.pages[page]), "utf8");
      assert(fragment.includes(`<tr id="${row}"`), `Missing row ${row} in ${page}`);
    }
  }
}

function assertCatalog(registration, fields, page) {
  for (const entry of fields) {
    const source = entry.source || "extension";
    const matches = registration.fields.filter(field => field.source === source &&
      field.field === entry.field && (source !== "extension" || field.table === entry.table) &&
      field.coreTable === entry.coreTable && field.rows[page]);
    assert.strictEqual(matches.length, 1, `Missing or duplicate catalog field ${page}:${entry.field}`);
    if (source === "extension") assert.strictEqual(matches[0].dbTableName, entry.dbTableName);
  }
}
assert.strictEqual(context.window.IISDStaffPageDefinition.extensionFields.length, 0,
  "The faculty catalog must be empty without a plugin registration");
for (const definition of [
  context.window.IISDStudentDemographicsDefinition,
  context.window.IISDTransferDefinition,
  context.window.IISDEmergencyDefinition
]) {
  assert.strictEqual((definition.studentFields || []).length, 0,
    "The student-source catalog must be empty without a plugin registration");
  assert.strictEqual(definition.extensionFields.length, 0,
    "The student extension catalog must be empty without a plugin registration");
}
const index = JSON.parse(fs.readFileSync(path.join(main, "registrations/index.json"), "utf8"));
assert.deepStrictEqual(index.files, [
  "registration_IISD_Staff_Extensions.json", "registration_IISD_Student_Extensions.json"
]);
vm.runInNewContext(fs.readFileSync(path.join(main, "scripts/registrations.js"), "utf8"), context);
function staffDefinition() {
  vm.runInNewContext(fs.readFileSync(path.join(main, "scripts/staff-demographics-definition.js"), "utf8"), context);
  return context.window.IISDStaffPageDefinition;
}
function loadStaff(installed, callback) {
  const definition = staffDefinition();
  const $j = {
    ajax({ url }) {
      const file = url.slice(url.lastIndexOf("/") + 1);
      const data = file === "index.json" ? { version: 1, files: ["registration_IISD_Staff_Extensions.json"] } :
        installed ? registrations.IISD_Staff_Extensions : null;
      const result = {
        done(fn) { if (data) fn(data); return result; },
        fail(fn) { if (!data) fn({ status: 404 }, "error"); return result; },
        always(fn) { fn(); return result; }
      };
      return result;
    }
  };
  context.window.IISDRegistrations.load($j, "staff-edit", definition, [], errors => callback(definition, errors));
}
context.console = { warn() {}, info() {} };
loadStaff(false, (definition, errors) => {
  assert.strictEqual(definition.extensionFields.length, 0, "A missing plugin must not populate the catalog");
  assert.strictEqual(errors.length, 0, "A missing optional plugin must not generate a warning");
});
loadStaff(true, (definition, errors) => {
  assert.strictEqual(errors.length, 0);
  assert.strictEqual(definition.extensionFields.length, registrations.IISD_Staff_Extensions.fields.length,
    "Installing the staff registration must populate the catalog");
});
const staffDefinitionForMerge = staffDefinition();
const manifests = index.files.map(filename => {
  const plugin = filename.slice("registration_".length, -".json".length);
  return { filename, data: registrations[plugin] };
});
const teacherCatalog = { fields: [], studentFields: [], extensionFields: [] };
const teacherErrors = context.window.IISDRegistrations.merge(manifests, "teacher-student-demo", teacherCatalog, []);
assert.deepStrictEqual(Array.from(teacherErrors), [], "Teacher registrations must load without conflicts");
const studentProviderFields = registrations.IISD_Student_Extensions.fields.filter(field => field.rows["teacher-student-demo"]);
assert.strictEqual(teacherCatalog.studentFields.length + teacherCatalog.extensionFields.length,
  studentProviderFields.length, "Every student provider field must be available to the teacher catalog");
assert.strictEqual(teacherCatalog.extensionFields.length,
  studentProviderFields.filter(field => field.source === "extension").length,
  "All registered student extension fields must be available");
for (const [page, definition] of [
  ["staff-edit", staffDefinitionForMerge],
  ["student-demographics", context.window.IISDStudentDemographicsDefinition],
  ["student-edittransfer1", context.window.IISDTransferDefinition],
  ["student-emergency", context.window.IISDEmergencyDefinition]
]) {
  definition.studentFields = definition.studentFields || [];
  const count = definition.studentFields.length + definition.extensionFields.length;
  const errors = context.window.IISDRegistrations.merge(manifests, page, definition, []);
  assert.strictEqual(errors.length, 0, `${page}: ${errors.join(" ")}`);
  const provider = page === "staff-edit" ? registrations.IISD_Staff_Extensions : registrations.IISD_Student_Extensions;
  const registeredCount = provider.fields.filter(field => field.rows[page]).length;
  assert.strictEqual(definition.studentFields.length + definition.extensionFields.length, count + registeredCount,
    `${page}: all registered fields should be available once`);
  if (page === "staff-edit") {
    assertCatalog(registrations.IISD_Staff_Extensions, definition.extensionFields, "staff-new");
    assertCatalog(registrations.IISD_Staff_Extensions, definition.extensionFields, "staff-edit");
  } else {
    assertCatalog(provider, definition.studentFields, page);
    assertCatalog(provider, definition.extensionFields, page);
  }
}
function loadStudent(page, definitionName, fileName, manifest, savedMappings = []) {
  vm.runInNewContext(fs.readFileSync(path.join(main, "scripts", fileName), "utf8"), context);
  const definition = context.window[definitionName];
  definition.studentFields = definition.studentFields || [];
  const $j = {
    ajax({ url }) {
      const file = url.slice(url.lastIndexOf("/") + 1);
      const data = file === "index.json" ? { version: 1, files: ["registration_IISD_Student_Extensions.json"] } : manifest;
      const result = {
        done(fn) { if (data) fn(data); return result; },
        fail(fn) { if (!data) fn({ status: 404 }, "error"); return result; },
        always(fn) { fn(); return result; }
      };
      return result;
    }
  };
  let errors;
  context.window.IISDRegistrations.load($j, page, definition, savedMappings, result => { errors = result; });
  assert.strictEqual(errors.length, 0, `${page}: ${errors.join(" ")}`);
  return definition;
}
for (const [page, name, file] of [
  ["student-demographics", "IISDStudentDemographicsDefinition", "student-demographics-definition.js"],
  ["student-edittransfer1", "IISDTransferDefinition", "student-edittransfer1-definition.js"],
  ["student-emergency", "IISDEmergencyDefinition", "student-emergency-definition.js"]
]) {
  const absent = loadStudent(page, name, file, null);
  assert.strictEqual(absent.studentFields.length + absent.extensionFields.length, 0, `${page}: missing plugin`);
  assert.strictEqual(absent.makeDefaultConfig().additionalFields.length, 0, `${page}: missing plugin defaults`);
  const installed = loadStudent(page, name, file, registrations.IISD_Student_Extensions);
  assert.strictEqual(installed.studentFields.length + installed.extensionFields.length,
    registrations.IISD_Student_Extensions.fields.filter(field => field.rows[page]).length, `${page}: installed plugin`);
  if (page === "student-demographics") {
    assert.strictEqual(installed.makeDefaultConfig().additionalFields.length, 9);
    assert.strictEqual(installed.makeDefaultConfig().hiddenFields.length, 8);
    assert.strictEqual(installed.makeDefaultConfig().additionalFields.length, 9, "Reset retains registered defaults");
  }
}
const partialManifest = JSON.parse(JSON.stringify(registrations.IISD_Student_Extensions));
partialManifest.fields = partialManifest.fields.filter(field => field.field !== "School_Email" && field.field !== "home_room");
partialManifest.codeSets = partialManifest.codeSets.filter(entry => entry.field !== "home_room");
const partial = loadStudent("student-demographics", "IISDStudentDemographicsDefinition",
  "student-demographics-definition.js", partialManifest).makeDefaultConfig();
assert.strictEqual(partial.additionalFields.length, 7, "Only registered default mappings are added");
assert(!partial.order.includes("mapping:mapping-iisd-home-room"));
assert(!partial.hiddenFields.includes("mapping:mapping-iisd-school-email"));
console.log("Registration manifest checks passed.");
