// Run with: node tests/registration-loader.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const scripts = path.join(root, "IISD_Configuration/web_root/admin/iisd_configuration/scripts");
const notices = [];
const context = { window: {}, console: { warn() {}, info(message) { notices.push(message); } } };
vm.runInNewContext(fs.readFileSync(path.join(scripts, "registrations.js"), "utf8"), context);
const loader = context.window.IISDRegistrations;

function field(name, overrides) {
  return Object.assign({
    id: `vendor.${name}`, label: name, source: "extension", field: name,
    table: "U_VENDOR_Students", dbTableName: "U_VENDOR_Students", coreTable: "Students",
    rows: { "student-demographics": `iisdExtension_u_vendor_students_${name.toLowerCase()}` }
  }, overrides);
}
function manifest(fields, plugin = "Vendor") {
  return { filename: `registration_${plugin}.json`, data: {
    version: 1, plugin,
    pages: { "student-demographics": "/admin/students/generaldemographics.vendor.content.footer.txt" },
    fields
  } };
}
function definition() { return { fields: [["dob", "DOB"]], studentFields: [], extensionFields: [] }; }

const target = definition();
let errors = loader.merge([manifest([field("Extra")])], "student-demographics", target, []);
assert.strictEqual(errors.length, 0);
assert.strictEqual(target.extensionFields.length, 1);
assert.strictEqual(target.extensionFields[0].field, "Extra");
errors = loader.merge([manifest([field("Extra")])], "student-demographics", target, []);
assert.strictEqual(errors.length, 0, "Known identical catalog fields must not be added twice");
assert.strictEqual(target.extensionFields.length, 1);
errors = loader.merge([manifest([field("Extra"), field("Extra", { id: "vendor.other" })])],
  "student-demographics", definition(), []);
assert(errors.some(error => error.includes("duplicate registration")));
errors = loader.merge([manifest([field("Extra")]), manifest([field("Extra", { id: "vendor.other" })], "Vendor2")],
  "student-demographics", definition(), []);
assert(errors.some(error => error.includes("duplicate registration")));
errors = loader.merge([manifest([field("Extra", { coreTable: "Other" })])],
  "student-demographics", target, []);
assert(errors.some(error => error.includes("existing catalog field")));
const invalidTarget = definition();
errors = loader.merge([manifest([field("Bad", { rows: { "student-demographics": "unexpected" } })])],
  "student-demographics", invalidTarget, []);
assert(errors.some(error => error.includes("runtime template convention")));
assert.strictEqual(invalidTarget.extensionFields.length, 0);
errors = loader.merge([manifest([field("dob", {
  source: "student", rows: { "student-demographics": "iisdStudent_dob" }
})])], "student-demographics", definition(), []);
assert(errors.some(error => error.includes("standard field")));
errors = loader.merge([manifest([field("Extra")])], "student-demographics", definition(), [
  { source: "extension", table: "U_VENDOR_Students", field: "Extra", coreTable: "Other" }
]);
assert(errors.some(error => error.includes("saved mapping")));
errors = loader.merge([manifest([field("Good"), field("Bad", { field: "../bad" })])],
  "student-demographics", definition(), []);
assert(errors.some(error => error.includes("Invalid field registration")));

const responses = {
  "index.json": { version: 1, files: ["registration_Vendor.json", "registration_Vendor.json", "registration_Missing.json"] },
  "registration_Vendor.json": manifest([field("Extra")]).data
};
const requests = [];
const $j = {
  ajax(options) {
    const name = options.url.split("/").pop();
    requests.push(name);
    const api = {
      done(callback) { if (responses[name]) callback(responses[name]); return api; },
      fail(callback) { if (!responses[name]) callback({ status: 404 }, "error"); return api; },
      always(callback) { callback(); return api; }
    };
    return api;
  }
};
const loaded = definition();
let completed = 0;
loader.load($j, "student-demographics", loaded, [], result => {
  completed++;
  assert(result.some(error => error.includes("Duplicate filename")));
  assert(!result.some(error => error.includes("registration_Missing.json")));
});
assert.strictEqual(completed, 1);
assert.strictEqual(loaded.extensionFields.length, 1);
assert(notices.some(message => message.includes("registration_Missing.json")),
  "Missing optional plugins should remain diagnosable in the console");
assert.deepStrictEqual(requests, ["index.json", "registration_Vendor.json", "registration_Missing.json"]);

context.document = { getElementById() {
  return { value: JSON.stringify({ version: 1, files: ["registration_Vendor.json"] }) };
} };
requests.length = 0;
const preferenceTarget = definition();
loader.load($j, "student-demographics", preferenceTarget, [], result => {
  assert.strictEqual(result.length, 0);
});
assert.deepStrictEqual(requests, ["registration_Vendor.json"], "Saved selections must replace the packaged index");
assert.strictEqual(preferenceTarget.extensionFields.length, 1);
context.document.getElementById = () => ({ value: '{"version":1,"files":[]}' });
requests.length = 0;
loader.load($j, "student-demographics", definition(), [], result => assert.strictEqual(result.length, 0));
assert.strictEqual(requests.length, 0, "A saved empty list must not fall back to the packaged index");
context.document.getElementById = () => ({ value: "{bad" });
loader.load($j, "student-demographics", definition(), [], result => {
  assert(result.some(error => error.includes("invalid JSON")));
});
assert.strictEqual(requests.length, 0, "A malformed preference must not silently fall back");
context.document.getElementById = () => ({ value: '{"version":1,"files":["../bad"]}' });
loader.load($j, "student-demographics", definition(), [], result => {
  assert(result.some(error => error.includes("index is invalid")));
});
assert.strictEqual(requests.length, 0);
delete context.document;

const teacherRegistration = JSON.parse(fs.readFileSync(path.join(root, "IISD_Student_Extensions",
  "web_root", "admin", "iisd_configuration", "registrations", "registration_IISD_Student_Extensions.json"), "utf8"));
const teacherManifests = [{ filename: "registration_IISD_Student_Extensions.json", data: teacherRegistration }];
const noTeacherAjax = { ajax() { throw new Error("Teacher sessions must not request admin registration URLs"); } };
function loadTeacherSnapshot(value) {
  context.document = { getElementById(id) {
    assert.strictEqual(id, "iisd-teacher-registration-snapshot");
    return value === null ? null : { value };
  } };
  const target = definition();
  let result, calls = 0;
  loader.load(noTeacherAjax, "teacher-student-demo", target, [], errors => {
    calls++;
    result = errors;
  }, true);
  assert.strictEqual(calls, 1, "Snapshot loading must complete once without AJAX");
  return { target, errors: result };
}
const snapshotLoaded = loadTeacherSnapshot(JSON.stringify({ version: 1, manifests: teacherManifests }));
assert.strictEqual(snapshotLoaded.errors.length, 0);
assert.strictEqual(snapshotLoaded.target.extensionFields.length, 23);
assert.strictEqual(snapshotLoaded.target.studentFields.length, 9);
assert.strictEqual(snapshotLoaded.target.codeSets.length, 1, "Teacher snapshots must retain option registrations");
for (const value of [null, "", "{bad", '{"version":2,"manifests":[]}',
  '{"version":1,"manifests":[{"filename":"../bad","data":{}}]}']) {
  assert(loadTeacherSnapshot(value).errors.some(error => error.includes("open and save")),
    "Missing or invalid snapshots must explain how an administrator can refresh them");
}
assert.strictEqual(loadTeacherSnapshot('{"version":1,"manifests":[]}').errors.length, 0,
  "An explicitly saved empty provider snapshot is valid");
const invalidTeacherManifests = JSON.parse(JSON.stringify(teacherManifests));
invalidTeacherManifests[0].data.version = 2;
assert(loadTeacherSnapshot(JSON.stringify({ version: 1, manifests: invalidTeacherManifests })).errors.length,
  "Teacher snapshots must use the same manifest validation as admin loads");
context.document = { getElementById(id) {
  assert.strictEqual(id, "iisd-teacher-student-504-registration-snapshot");
  return { value: JSON.stringify({ version: 1, manifests: teacherManifests }) };
} };
const teacher504Target = definition();
loader.load(noTeacherAjax, "teacher-student-504", teacher504Target, [], errors => {
  assert.strictEqual(errors.length, 0, "504 registration snapshot should load without admin access");
}, true);
assert.strictEqual(teacher504Target.studentFields.length, 22,
  "504 snapshot must populate all 22 registered fields");
delete context.document;

for (const page of ["staff-edit", "student-demographics", "student-edittransfer1", "student-emergency"]) {
  const missingPlugins = {
    ajax(options) {
      const isIndex = options.url.endsWith("/index.json");
      const api = {
        done(callback) {
          if (isIndex) callback({ version: 1, files: [
            "registration_IISD_Staff_Extensions.json", "registration_IISD_Student_Extensions.json"
          ] });
          return api;
        },
        fail(callback) { if (!isIndex) callback({ status: 404 }, "error"); return api; },
        always(callback) { callback(); return api; }
      };
      return api;
    }
  };
  let calls = 0;
  loader.load(missingPlugins, page, definition(), [], result => {
    calls++;
    assert.strictEqual(result.length, 0, `${page}: missing optional plugins must not produce warnings`);
  });
  assert.strictEqual(calls, 1, `${page}: loading must complete once`);
}

for (const [status, textStatus] of [[403, "error"], [500, "error"], [0, "timeout"], [200, "parsererror"]]) {
  const failingAjax = {
    ajax(options) {
      const isIndex = options.url.endsWith("/index.json");
      const api = {
        done(callback) { if (isIndex) callback({ version: 1, files: ["registration_Vendor.json"] }); return api; },
        fail(callback) { if (!isIndex) callback({ status }, textStatus); return api; },
        always(callback) { callback(); return api; }
      };
      return api;
    }
  };
  loader.load(failingAjax, "student-demographics", definition(), [], result => {
    assert(result.some(error => error.includes(`HTTP ${status}`) && error.includes(textStatus)),
      `Registration failure ${status}/${textStatus} must be reported`);
  });
}
loader.load({
  ajax() {
    const api = {
      done() { return api; },
      fail(callback) { callback({ status: 404 }, "error"); return api; }
    };
    return api;
  }
}, "student-demographics", definition(), [], result => {
  assert(result.some(error => error.includes("index could not be loaded")),
    "A missing registration index must remain an error");
});

for (const script of ["student-settings.js", "staff-settings.js"]) {
  const source = fs.readFileSync(path.join(scripts, script), "utf8");
  function extract(name, nextName) {
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf(`function ${nextName}(`, start);
    assert(start >= 0 && end > start);
    return source.slice(start, end);
  }
  const fields = definition();
  loader.merge([manifest([field("Extra")])], "student-demographics", fields, []);
  const buttons = [];
  function element(tag) {
    return {
      append() { return this; }, empty() { return this; }, text() { return this; },
      attr() { return this; }, prop(name, value) { this[name] = value; return this; },
      on(name, callback) { this[name] = callback; return this; }
    };
  }
  const scope = {
    window: {},
    teacherDefinition: null,
    config: { additionalFields: [], order: [] },
    extensionFields: fields.extensionFields, studentFields: fields.studentFields,
    $catalogBody: element("tbody"), $status: element("status"),
    $j(tag) { const result = element(tag); if (tag === "<button>") buttons.push(result); return result; },
    getMappingOrderKey(mapping) { return "mapping:" + mapping.orderId; },
    renderOrder() {}, renderColumnGroups() {}, persistToField() {}, addMichiganGeneralMappingsToGroup() {},
    setStatus() {}
  };
  vm.runInNewContext(extract("addMapping", "addColumnGroup") +
    extract("renderExtensionCatalog", "addSubmitButton") +
    "renderExtensionCatalog();", scope);
  assert.strictEqual(buttons.length, 1, `${script}: registered field must be available to add`);
  buttons[0].click();
  assert.strictEqual(scope.config.additionalFields[0].field, "Extra");
  assert.strictEqual(scope.config.order.length, 1);
  assert.strictEqual(buttons[0].disabled, true);
}
console.log("Registration loader checks passed.");
