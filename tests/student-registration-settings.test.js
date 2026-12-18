// Run with: node tests/student-registration-settings.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const scripts = path.join(root, "IISD_Configuration", "web_root", "admin", "iisd_configuration", "scripts");
const registration = JSON.parse(fs.readFileSync(path.join(root, "IISD_Student_Extensions", "web_root",
  "admin", "iisd_configuration", "registrations", "registration_IISD_Student_Extensions.json"), "utf8"));
const groups = JSON.parse(fs.readFileSync(path.join(scripts, "..", "student-demographics-default-column-groups.json"), "utf8"));

function deferred() {
  let state = "pending", args;
  const callbacks = { done: [], fail: [], always: [] };
  const result = {};
  for (const kind of Object.keys(callbacks)) {
    result[kind] = fn => {
      if (state === "pending") callbacks[kind].push(fn);
      else if (kind === "always" || kind === state) fn(...args);
      return result;
    };
  }
  function finish(next, values) {
    state = next;
    args = values;
    callbacks[next].forEach(fn => fn(...args));
    callbacks.always.forEach(fn => fn(...args));
    return result;
  }
  result.resolve = (...values) => finish("done", values);
  result.reject = (...values) => finish("fail", values);
  result.promise = () => result;
  return result;
}

function page(module, saved) {
  function element(value = "") {
    return { value, attrs: {}, props: {}, handlers: {}, children: [], disabled: false };
  }
  const nodes = {
    "#student-config-form": element(),
    "#iisd-config": element(saved || ""),
    "#iisd-teacher-registration-value": element(),
    "#iisd-teacher-504-registration-value": element(),
    "#field-order tbody": element(),
    "#column-groups": element(),
    "#extension-field-catalog tbody": element(),
    "#config-status": element(),
    "#registration-status": element(),
    "#student-legal-name-enabled": element(),
    "#disableOriginalContactTypes": element(),
    "#reset-config": element(),
    "#add-column-group": element(),
    "#add-submit-button": element(),
    "#new-group-label": element(),
    "#new-group-header-mode": element("new"),
    "#new-group-header-id": element()
  };
  nodes["#student-config-form"].attrs["data-iisd-module"] = module;
  nodes["#reset-config"].props.disabled = true;
  const formInput = element();
  function wrap(items) {
    return {
      0: items[0],
      length: items.length,
      attr(name, value) {
        if (arguments.length === 1) return items[0] && items[0].attrs[name];
        items.forEach(item => { item.attrs[name] = value; });
        return this;
      },
      prop(name, value) {
        if (arguments.length === 1) return items[0] && items[0].props[name];
        items.forEach(item => { item.props[name] = value; item[name] = value; });
        return this;
      },
      val(value) {
        if (!arguments.length) return items[0] && items[0].value;
        items.forEach(item => { item.value = value; });
        return this;
      },
      text(value) { items.forEach(item => { item.text = value; }); return this; },
      addClass() { return this; },
      removeClass() { return this; },
      empty() { items.forEach(item => { item.children = []; }); return this; },
      append(...children) { items.forEach(item => item.children.push(...children)); return this; },
      appendTo(parent) { parent.append(this); return this; },
      remove() { return this; },
      find(selector) { return wrap(selector === ":input" ? [formInput] : []); },
      filter(fn) { return wrap(items.filter((item, index) => fn.call(item, index, item))); },
      on(event, selector, handler) {
        items.forEach(item => { item.handlers[event] = handler || selector; });
        return this;
      },
      trigger(event) {
        const eventObject = { prevented: false, preventDefault() { this.prevented = true; } };
        items.forEach(item => { if (item.handlers[event]) item.handlers[event].call(item, eventObject); });
        return eventObject;
      }
    };
  }
  function $j(selector) {
    if (typeof selector === "string" && selector[0] === "<") return wrap([element()]);
    return wrap(nodes[selector] ? [nodes[selector]] : []);
  }
  const requests = [];
  $j.ajax = options => {
    const request = deferred();
    requests.push({ url: options.url, request });
    return request;
  };
  $j.getJSON = url => $j.ajax({ url });
  $j.Deferred = deferred;
  let transfer;
  const window = {
    confirm: () => true,
    IISDConfigurationTransfer: {
      setStatus(target, message, severity) {
        target.text(message);
        nodes["#registration-status"].severity = severity;
      },
      setup(jquery, options) { transfer = options; }
    }
  };
  const context = { window, console: { info() {}, warn() {}, error() {} }, require(names, callback) { callback($j); } };
  const definition = module === "transfer" ? "student-edittransfer1" :
    module === "emergency" ? "student-emergency" :
      module === "teacher-504" ? "teacher-student-504" :
      module === "teacher-demo" ? "teacher-student-demo" : "student-demographics";
  for (const file of [`${definition}-definition.js`, "registrations.js", "student-settings.js"]) {
    vm.runInNewContext(fs.readFileSync(path.join(scripts, file), "utf8"), context, { filename: file });
  }
  return { nodes, requests, formInput, $j, getConfig: () => transfer.getConfig(), getTransfer: () => transfer };
}

function finishLoading(instance, installed) {
  assert.strictEqual(instance.requests.length, 1, "Defaults must wait for registration");
  assert(instance.formInput.disabled, "Settings must be disabled while registration loads");
  assert(instance.$j("#student-config-form").trigger("submit").prevented, "Early submit must be blocked");
  instance.requests[0].request.resolve({ version: 1, files: ["registration_IISD_Student_Extensions.json"] });
  assert.strictEqual(instance.requests.length, 2, "The plugin manifest must load before defaults");
  if (installed) instance.requests[1].request.resolve(registration);
  else instance.requests[1].request.reject({ status: 404 }, "error");
  if (instance.requests.length === 3) instance.requests[2].request.resolve(groups);
  assert(!instance.formInput.disabled, "Settings must be enabled after loading");
  assert(!instance.nodes["#reset-config"].props.disabled, "Reset must be available after loading");
}

for (const [module, pageName] of [
  ["demographics", "student-demographics"],
  ["transfer", "student-edittransfer1"],
  ["emergency", "student-emergency"],
  ["teacher-demo", "teacher-student-demo"],
  ["teacher-504", "teacher-student-504"]
]) {
  for (const installed of [false, true]) {
    const instance = page(module);
    finishLoading(instance, installed);
    const count = installed ? registration.fields.filter(field => field.rows[pageName]).length : 0;
    assert.strictEqual(instance.nodes["#extension-field-catalog tbody"].children.length, count,
      `${pageName}: catalog must reflect the installed registration`);
    const expectedDefaults = installed ? (module === "demographics" ? 9 : module === "teacher-demo" ? 6 :
      module === "teacher-504" ? 22 : 0) : 0;
    assert.strictEqual(instance.getConfig().additionalFields.length, expectedDefaults);
    if (module === "teacher-504") {
      assert.strictEqual(instance.getTransfer().type, "teacher-student-504");
      assert.deepStrictEqual(Array.from(instance.getConfig().readOnlyFields), Array.from(instance.getConfig().order),
        "504 default mappings must all be read-only");
      assert(!instance.$j("#student-config-form").trigger("submit").prevented,
        "504 settings must allow submission after initialization");
      const snapshot = JSON.parse(instance.nodes["#iisd-teacher-504-registration-value"].value);
      assert.strictEqual(snapshot.manifests.length, installed ? 1 : 0);
    }
    if (module === "teacher-demo") {
      const expectedGroups = groups.groups.filter(group => installed || group.groupId !== "group-ethnic-codes");
      assert.deepStrictEqual(Array.from(instance.getConfig().columnGroups, group => [group.groupId, group.label]),
        expectedGroups.map(group => [group.groupId, group.label]),
        "Teacher defaults must include admin-equivalent groups, omitting unavailable ethnic templates");
      assert(instance.getConfig().columnGroups.every(group => group.headerMode === "new" &&
        group.members.length && group.memberOrder.every(member => !member.rowId)),
      "Teacher groups must use new headers and teacher field keys, not admin row IDs");
    }
    instance.$j("#reset-config").trigger("click");
    assert.strictEqual(instance.getConfig().additionalFields.length, expectedDefaults, `${pageName}: reset defaults`);
    if (module === "teacher-504") {
      assert.deepStrictEqual(Array.from(instance.getConfig().readOnlyFields), Array.from(instance.getConfig().order),
        "Reset must restore read-only 504 defaults");
    }
  }
}

const teacher = page("teacher-demo");
finishLoading(teacher, true);
const teacher504 = page("teacher-504");
finishLoading(teacher504, true);
const saved504 = JSON.parse(JSON.stringify(teacher504.getConfig()));
saved504.order.reverse();
const writable504Key = saved504.order[0];
saved504.readOnlyFields = saved504.readOnlyFields.filter(key => key !== writable504Key);
const reordered504 = page("teacher-504", JSON.stringify(saved504));
finishLoading(reordered504, true);
assert.deepStrictEqual(Array.from(reordered504.getConfig().order), saved504.order,
  "504 saved ordering must survive settings initialization");
assert(!reordered504.getConfig().readOnlyFields.includes(writable504Key),
  "504 saved writable access must not be overwritten by new defaults");
assert(!reordered504.$j("#student-config-form").trigger("submit").prevented);
assert.deepStrictEqual(JSON.parse(reordered504.nodes["#iisd-config"].value).order, saved504.order,
  "504 submit must persist the saved field order");
const removed504 = JSON.parse(JSON.stringify(teacher504.getConfig()));
const removedMapping504 = removed504.additionalFields.shift();
const removedKey504 = "mapping:" + removedMapping504.orderId;
removed504.order = removed504.order.filter(key => key !== removedKey504);
removed504.readOnlyFields = removed504.readOnlyFields.filter(key => key !== removedKey504);
const readd504 = page("teacher-504", JSON.stringify(removed504));
finishLoading(readd504, true);
const catalog504 = registration.fields.filter(field => field.rows["teacher-student-504"]);
const removedIndex504 = catalog504.findIndex(field => field.field === removedMapping504.field);
assert(removedIndex504 >= 0, "Removed 504 field must remain available in the catalog");
const add504 = readd504.nodes["#extension-field-catalog tbody"].children[removedIndex504][0].children[4][0].children[0][0];
assert(!add504.disabled, "Removed 504 field must be addable");
add504.handlers.click.call(add504);
const added504 = readd504.getConfig().additionalFields.find(field => field.field === removedMapping504.field);
assert(added504 && readd504.getConfig().readOnlyFields.includes("mapping:" + added504.orderId),
  "Newly added 504 fields must be read-only");
function assertTeacherReadOnly(config) {
  const keys = config.order.filter(key => !key.startsWith("group:"))
    .concat(config.columnGroups.flatMap(group => group.members));
  assert(keys.every(key => config.readOnlyFields.includes(key)) &&
    keys.length === config.readOnlyFields.length,
  "Teacher defaults must keep both top-level and grouped fields read-only");
}
assertTeacherReadOnly(teacher.getConfig());
assert.deepStrictEqual(Array.from(teacher.getConfig().columnGroups.find(group => group.groupId === "group-homeaddress").members),
  ["address", "areaNeighborhood"], "Home Address must include teacher Address and Area/Neighborhood");
assert.deepStrictEqual(Array.from(teacher.getConfig().columnGroups.find(group => group.groupId === "group-phonenumbewrs").members),
  ["homePhone", "mobilePhone"], "Phone Numbers must include teacher home and mobile phones");
const ethnicDefaults = teacher.getConfig().columnGroups.find(group => group.groupId === "group-ethnic-codes");
assert(ethnicDefaults.members.length === 6 && ethnicDefaults.members.every(key =>
  teacher.getConfig().additionalFields.some(mapping => "mapping:" + mapping.orderId === key)),
"Ethnic Codes must include all six registered student ethnic fields");
const writableTeacherConfig = JSON.parse(JSON.stringify(teacher.getConfig()));
writableTeacherConfig.readOnlyFields = writableTeacherConfig.readOnlyFields.filter(key => key !== "homePhone");
const writableTeacher = page("teacher-demo", JSON.stringify(writableTeacherConfig));
finishLoading(writableTeacher, true);
assert(!writableTeacher.getConfig().readOnlyFields.includes("homePhone"),
  "Loading a saved teacher configuration must preserve explicitly writable fields");
writableTeacher.$j("#reset-config").trigger("click");
assertTeacherReadOnly(writableTeacher.getConfig());
const teacherSnapshot = JSON.parse(teacher.nodes["#iisd-teacher-registration-value"].value);
assert.strictEqual(teacherSnapshot.manifests.length, 1);
assert.deepStrictEqual(teacherSnapshot.manifests[0].data, registration,
  "Teacher settings must save validated provider metadata for the teacher runtime");
const inaccessibleTeacher = page("teacher-demo");
inaccessibleTeacher.requests[0].request.resolve({ version: 1, files: ["registration_IISD_Student_Extensions.json"] });
inaccessibleTeacher.requests[1].request.reject({ status: 200 }, "parsererror");
assert(inaccessibleTeacher.formInput.disabled &&
  inaccessibleTeacher.nodes["#config-status"].text.includes("metadata could not be refreshed") &&
  !inaccessibleTeacher.nodes["#iisd-teacher-registration-value"].value,
  "Failed registration refresh must block saving an incomplete teacher snapshot");
const registeredTeacherFields = registration.fields.filter(field => field.rows["teacher-student-demo"]);
const teacherFields = registeredTeacherFields.filter(field => field.source === "student")
  .concat(registeredTeacherFields.filter(field => field.source === "extension"));
function catalogButton(instance, fieldName) {
  const index = teacherFields.findIndex(field => field.field === fieldName);
  assert(index >= 0, `Missing teacher catalog field ${fieldName}`);
  return instance.nodes["#extension-field-catalog tbody"].children[index][0].children[4][0].children[0][0];
}
assert(catalogButton(teacher, "School_Email").disabled, "Built-in email must be clearly marked as included");
const fteButton = catalogButton(teacher, "FTE");
assert(!fteButton.disabled, "Unconfigured FTE must be available");
fteButton.handlers.click.call(fteButton);
let teacherConfig = teacher.getConfig();
let fte = teacherConfig.additionalFields.find(field => field.field === "FTE");
let michigan = teacherConfig.columnGroups.find(group => group.groupId === "group-michigan-general");
assert(fte && michigan && michigan.members.includes("mapping:" + fte.orderId) &&
  teacherConfig.order.includes("group:group-michigan-general") &&
  teacherConfig.readOnlyFields.includes("mapping:" + fte.orderId),
  "Adding FTE must create the visible Michigan General group with a read-only mapping");
assert(teacher.nodes["#column-groups"].children.some(section =>
  section[0] && section[0].attrs["data-group-id"] === "group-michigan-general"),
  "The group editor must render the automatically grouped field");
teacher.nodes["#new-group-label"].value = "My group";
teacher.$j("#add-column-group").trigger("click");
assert(teacher.getConfig().columnGroups.some(group => group.label === "My group"),
  "Teacher settings must support creating a group");
teacher.$j("#add-submit-button").trigger("click");
assert(teacher.getConfig().order.some(key => key.startsWith("submit:")),
  "Teacher settings must support additional Submit buttons");
const reloadedTeacher = page("teacher-demo", JSON.stringify(teacher.getConfig()));
finishLoading(reloadedTeacher, true);
teacherConfig = reloadedTeacher.getConfig();
fte = teacherConfig.additionalFields.find(field => field.field === "FTE");
michigan = teacherConfig.columnGroups.find(group => group.groupId === "group-michigan-general");
assert(fte && michigan && michigan.members.includes("mapping:" + fte.orderId) &&
  catalogButton(reloadedTeacher, "FTE").disabled,
  "Grouped teacher mappings must remain visible and marked added after reload");
const builtInSaved = JSON.parse(JSON.stringify(teacherConfig));
builtInSaved.order = builtInSaved.order.filter(key => key !== "homeRoom" && key !== "stateStudentNumber");
builtInSaved.readOnlyFields = builtInSaved.readOnlyFields.filter(key => key !== "stateStudentNumber");
builtInSaved.columnGroups.push({
  groupId: "group-home-room", label: "Room", headerMode: "new", members: ["homeRoom"]
});
builtInSaved.order.push("group:group-home-room");
const builtInTeacher = page("teacher-demo", JSON.stringify(builtInSaved));
finishLoading(builtInTeacher, true);
assert(catalogButton(builtInTeacher, "home_room").disabled &&
  builtInTeacher.getConfig().columnGroups.some(group => group.members.includes("homeRoom")),
  "A built-in field in a group must be marked included and remain visible in that group");
const stateButton = catalogButton(builtInTeacher, "state_studentnumber");
assert(!stateButton.disabled, "A built-in field absent from both order and groups must be addable");
stateButton.handlers.click.call(stateButton);
assert(builtInTeacher.getConfig().order.includes("stateStudentNumber") &&
  builtInTeacher.getConfig().readOnlyFields.includes("stateStudentNumber"),
  "Adding an absent built-in field must restore its native order entry with read-only access");
const legacyTeacher = {
  version: 1, order: ["homePhone", "mapping:iisdExtension_u_iisd_students_nickname"],
  readOnlyFields: ["mapping:iisdExtension_u_iisd_students_nickname"], hiddenFields: ["homePhone"],
  additionalFields: [{ label: "Nickname", rowId: "iisdExtension_u_iisd_students_nickname" }]
};
const migratedTeacher = page("teacher-demo", JSON.stringify(legacyTeacher));
finishLoading(migratedTeacher, true);
const migrated = migratedTeacher.getConfig();
const migratedKey = "mapping:" + migrated.additionalFields[0].orderId;
assert(migrated.order[0] === "homePhone" && migrated.order[1] === migratedKey &&
  migrated.readOnlyFields.includes(migratedKey) && migrated.hiddenFields.includes("homePhone"),
  "Existing teacher layouts must retain field order and access during migration");
const unavailableTeacher = page("teacher-demo", JSON.stringify(legacyTeacher));
unavailableTeacher.requests[0].request.resolve({ version: 1, files: ["registration_IISD_Student_Extensions.json"] });
unavailableTeacher.requests[1].request.reject({ status: 404 }, "error");
assert(unavailableTeacher.formInput.disabled &&
  unavailableTeacher.nodes["#iisd-config"].value === JSON.stringify(legacyTeacher) &&
  unavailableTeacher.nodes["#config-status"].text.includes("Registration is unavailable"),
  "Missing registrations must block migration without overwriting the saved configuration");
const unavailableModernTeacher = page("teacher-demo", JSON.stringify(migrated));
unavailableModernTeacher.requests[0].request.resolve({ version: 1, files: ["registration_IISD_Student_Extensions.json"] });
unavailableModernTeacher.requests[1].request.reject({ status: 404 }, "error");
assert(!unavailableModernTeacher.formInput.disabled &&
  unavailableModernTeacher.nodes["#registration-status"].text.includes("saved teacher fields are missing") &&
  unavailableModernTeacher.getConfig().additionalFields.length === 1,
  "Missing registrations must warn while preserving mappings in migrated configurations");

const saved = {
  version: 1, order: ["mapping:mapping-custom"], hiddenFields: ["mapping:mapping-custom"],
  additionalFields: [{ label: "School Email", source: "extension", table: "u_iisd_students",
    field: "school_email", orderId: "mapping-custom", writeBack: "" }]
};
for (const installed of [false, true]) {
  const instance = page("demographics", JSON.stringify(saved));
  finishLoading(instance, installed);
  const result = instance.getConfig();
  assert.strictEqual(result.additionalFields.length, 1);
  assert.strictEqual(result.additionalFields[0].orderId, "mapping-custom");
  assert.strictEqual(result.additionalFields[0].table, installed ? "U_IISD_Students" : "u_iisd_students");
  assert.strictEqual(result.hiddenFields[0], "mapping:mapping-custom");
}
const failed = page("demographics", JSON.stringify(saved));
failed.requests[0].request.resolve({ version: 1, files: ["registration_IISD_Student_Extensions.json"] });
failed.requests[1].request.reject({ status: 500 }, "error");
failed.requests[2].request.resolve(groups);
assert(failed.nodes["#registration-status"].text.includes("HTTP 500"), "Registration errors must be visible");
assert.strictEqual(failed.getConfig().additionalFields[0].orderId, "mapping-custom",
  "A registration error must not discard a saved mapping");
console.log("Student registration settings checks passed.");
