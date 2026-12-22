// Run with: node --test tests/generic-settings.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const scripts = path.join(__dirname, "../web_root/admin/iisd_generic_poc/scripts");
const sources = ["generic-pages.js", "generic-settings.js"].map((file) =>
  fs.readFileSync(path.join(scripts, file), "utf8"));

test("settings page loads the saved preference into the submitted configuration", () => {
  const html = fs.readFileSync(path.join(scripts, "../generic-settings.html"), "utf8");
  assert.match(html, /<textarea id="iisd-generic-config" name="\[pref\]iisd_generic_page_config"\s+hidden>~\[pref:iisd_generic_page_config\]<\/textarea>/);
  assert.doesNotMatch(html, /<th[^>]*>Row class<\/th>/);
});

function editor(saved, options = {}) {
  class Element {
    constructor(tag) {
      this.tag = tag;
      this.children = [];
      this.events = {};
      this.attributes = {};
      this.properties = {};
      this.value = "";
      this.textContent = "";
    }
    removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
    insertBefore(child, reference) {
      const index = reference ? this.children.indexOf(reference) : this.children.length;
      this.children.splice(index, 0, child);
    }
    getBoundingClientRect() { return { top: 0, height: 100 }; }
    focus() { this.focused = true; }
  }
  class Wrapper {
    constructor(element) { this[0] = element; this.length = 1; }
    attr(name, value) {
      if (typeof name === "object") Object.assign(this[0].attributes, name);
      else this[0].attributes[name] = value;
      return this;
    }
    prop(name, value) { this[0].properties[name] = value; return this; }
    val(value) {
      if (arguments.length === 0) return this[0].value;
      this[0].value = value;
      return this;
    }
    text(value) { this[0].textContent = value; return this; }
    addClass() { return this; }
    on(name, callback) { this[0].events[name] = callback; return this; }
    append(...children) {
      children.forEach((child) => {
        if (!(child instanceof Wrapper)) return;
        this[0].children.push(child[0]);
        if (this[0].tag === "select" && this[0].children.length === 1) this[0].value = child[0].value;
      });
      return this;
    }
    empty() { this[0].children = []; return this; }
    find(selector) {
      if (selector === ":input") return new Wrapper(new Element("input"));
      throw new Error("Unexpected find");
    }
  }
  const elements = {};
  function $j(selector) {
    if (selector instanceof Element) return new Wrapper(selector);
    if (selector.startsWith("<")) return new Wrapper(new Element(selector.slice(1, -1)));
    if (!elements[selector]) elements[selector] = new Element(selector === "#iisd-generic-page" ? "select" : "div");
    return new Wrapper(elements[selector]);
  }
  const page = (id) => ({ id, label: id, path: "/admin/" + id + ".html", anchorRowId: "anchor",
    fields: [{ id: "first", label: "First",
      rowIds: options.composite ? ["firstRow", "anotherFirstRow"] : ["firstRow"],
      rowLabels: options.composite ? ["First part", "Another part"] : ["First"] },
      { id: "second", label: "Second", rowIds: ["secondRow"] },
      { id: "third", label: "Third", rowIds: ["thirdRow"] }] });
  const firstPage = options.district ? { id: "student-district-home", label: "District Home",
    path: "/admin/students/district/home.html", settingsOnly: true, fields: [] } :
    page(options.demographics ? "student-demographics" : options.transfer ? "student-edittransfer1" : "one");
  if (options.demographics) firstPage.fields.push(
    { id: "LegalName", label: "Legal Name", controlId: "legalName" },
    { id: "OldGuardianship", label: "Legacy Guardianship", rowIds: ["guardian"] });
  if (options.release) {
    firstPage.defaultGroups = [{ id: "identity", label: "Identity", headerMode: "new", layout: "vertical" }];
    firstPage.fields[0].defaultGroupId = "identity";
    firstPage.defaultSubmitAfter = "first";
  }
  if (options.transfer) {
    firstPage.defaultGroups = [{ id: "district", label: "District", headerMode: "district", layout: "vertical" }];
    firstPage.fields[1].defaultGroupId = "district";
  }
  const catalog = options.catalog || { version: 1, pages: [firstPage, page("two")] };
  $j.ajax = () => ({ done(callback) { callback(catalog); return this; }, fail() { return this; } });
  $j("#iisd-generic-config").val(saved ? JSON.stringify(saved) : "");
  $j("#iisd-generic-legal-current").val(options.legal || "");
  $j("#iisd-generic-contacts-current").val(options.contacts || "");
  $j("#iisd-generic-act-current").val(options.act || "");
  const window = { confirm() { return options.confirm !== false; }, prompt() { return options.groupName === undefined ? "Test group" : options.groupName; },
    IISDGenericRegistrations: { load($, id, definition, mappings, callback) { callback([], []); } } };
  const context = vm.createContext({ window, require(modules, callback) { callback($j); },
    FileReader: class {
      readAsText(file) { this.result = file.contents; this.onload(); }
    } });
  vm.runInContext(sources[0], context);
  const originalFields = window.IISDGenericPages.fieldsForPage;
  window.IISDGenericPages.fieldsForPage = (page, manifests) =>
    originalFields(page, manifests).concat([{ id: "registered", label: "Registered", source: "registered",
      optionSource: { optionsKind: "codeset" }, defaultIncluded: !!options.release,
      defaultGroupId: options.registeredGroup && page.id === firstPage.id ? "identity" : undefined,
      defaultMode: options.release ? "hidden" : undefined,
      defaultBefore: options.release ? "OldGuardianship" : undefined }]);
  vm.runInContext(sources[1], context);

  const body = elements["#iisd-generic-fields"];
  const available = elements["#iisd-generic-available-fields"];
  const descendants = (element) => element.children.flatMap((child) => [child, ...descendants(child)]);
  const row = (label) => descendants(body).find((item) => item.tag === "tr" && item.children[1] &&
    item.children[1].textContent.startsWith(label + " ("));
  const groupRow = (label) => body.children.find((item) => item.children[1] && item.children[1].children[0] &&
    item.children[1].children[0].textContent === label);
  const availableRow = (label) => available.children.find((item) => item.children[0].textContent.startsWith(label + " ("));
  const trigger = (element, name, event = {}) => element.events[name].call(element, event);
  const remove = (label) => trigger(row(label).children[4].children[0], "click");
  const add = (label) => trigger(availableRow(label).children[1].children[0], "click");
  const save = () => {
    trigger(elements["#iisd-generic-form"], "submit", { preventDefault() { throw new Error("Save failed"); } });
    return JSON.parse(elements["#iisd-generic-config"].value);
  };
  const select = (id) => {
    elements["#iisd-generic-page"].value = id;
    trigger(elements["#iisd-generic-page"], "change");
  };
  const importSettings = (settings) => {
    const file = elements["#iisd-generic-import-file"];
    file.files = [{ contents: window.IISDGenericPages.exportConfig(settings) }];
    trigger(file, "change");
  };
  const order = () => body.children.map((item) => item.children[1].textContent.split(" (")[0]);
  return { body, available, row, groupRow, availableRow, remove, add, trigger, save, select, importSettings, order, elements };
}

test("native fields are always included while registered fields remain removable", () => {
  const initial = editor();
  assert.ok(initial.row("First"));
  assert.equal(initial.row("First").children.length, 5);
  assert.equal(initial.row("First").children[4].textContent, "Always included");
  assert.equal(initial.row("First").children[4].children.length, 0);
  assert.ok(initial.availableRow("Registered"));
  initial.add("Registered");
  assert.equal(initial.row("Registered").children[4].children[0].focused, true);
  initial.remove("Registered");
  assert.ok(initial.availableRow("Registered"));
  assert.equal(initial.availableRow("Registered").children[1].children[0].focused, true);
  initial.select("two");
  assert.ok(initial.row("Second"));
  initial.select("one");
  assert.ok(initial.availableRow("Registered"));
  const saved = initial.save();
  assert.deepEqual(saved.pages.one.fields.map((field) => field.id), ["first", "second", "third"]);
  const reloaded = editor(saved);
  assert.ok(reloaded.availableRow("Registered"));
  const empty = editor({ version: 1, pages: { one: { fields: [] } } });
  assert.deepEqual(empty.save().pages.one.fields.map((field) => field.id), ["first", "second", "third"]);
});

test("missing native fields are restored on saved pages without changing existing access", () => {
  const ui = editor({ version: 1, pages: {
    one: { fields: [{ id: "second", mode: "hidden", rowClass: "bold" }] },
    two: { fields: [] }
  } });
  assert.ok(ui.row("First"));
  assert.equal(ui.row("Second").children[2].children[0].value, "hidden");
  ui.add("Registered");
  ui.remove("Registered");
  const saved = ui.save();
  assert.deepEqual(saved.pages.one.fields.map((field) => field.id), ["second", "first", "third"]);
  assert.equal(saved.pages.one.fields[0].mode, "hidden");
  assert.equal(saved.pages.one.fields[0].rowClass, "bold");
  assert.deepEqual(saved.pages.two.fields.map((field) => field.id), ["first", "second", "third"]);
});

test("imported page configurations restore native fields before saving", () => {
  const ui = editor();
  ui.importSettings({ version: 1, pages: {
    one: { fields: [{ id: "first", mode: "hidden", rowClass: "bold" }] },
    two: { fields: [] }
  } });
  const saved = ui.save();
  assert.deepEqual(saved.pages.one.fields.map((field) => field.id), ["first", "second", "third"]);
  assert.equal(saved.pages.one.fields[0].mode, "hidden");
  assert.equal(saved.pages.one.fields[0].rowClass, "bold");
  assert.deepEqual(saved.pages.two.fields.map((field) => field.id), ["first", "second", "third"]);
});

test("dragging and keyboard handles reorder rows and saved fields", () => {
  const ui = editor();
  const third = ui.row("Third");
  const handle = third.children[0].children[0];
  const transfer = { setData() {} };
  ui.trigger(handle, "dragstart", { originalEvent: { dataTransfer: transfer } });
  const first = ui.row("First");
  let prevented = false;
  ui.trigger(first, "dragover", { preventDefault() { prevented = true; }, originalEvent: { dataTransfer: transfer } });
  assert.equal(prevented, true);
  ui.trigger(first, "drop", { preventDefault() {}, originalEvent: { clientY: 10 } });
  assert.deepEqual(ui.order(), ["Third", "First", "Second"]);
  ui.trigger(handle, "keydown", { key: "ArrowDown", preventDefault() {} });
  assert.equal(ui.row("Third").children[0].children[0].focused, true);
  assert.deepEqual(ui.order(), ["First", "Third", "Second"]);
  const second = ui.row("Second");
  const secondHandle = second.children[0].children[0];
  ui.trigger(secondHandle, "dragstart", { originalEvent: { dataTransfer: transfer } });
  ui.trigger(first, "drop", { preventDefault() {}, originalEvent: { clientY: 90 } });
  assert.deepEqual(ui.order(), ["First", "Second", "Third"]);
  assert.deepEqual(ui.save().pages.one.fields.map((field) => field.id), ["first", "second", "third"]);
});

test("reordering skips available fields and hidden access is retained when re-added", () => {
  const initial = { version: 1, pages: { one: { fields: [
    { id: "first", mode: "readWrite", rowClass: "" },
    { id: "registered", mode: "readWrite", rowClass: "" },
    { id: "second", mode: "readWrite", rowClass: "" },
    { id: "third", mode: "readWrite", rowClass: "" }
  ] } } };
  const ui = editor(initial);
  const access = ui.row("Registered").children[2].children[0];
  access.value = "hidden";
  ui.trigger(access, "change");
  ui.remove("Registered");
  const thirdHandle = ui.row("Third").children[0].children[0];
  ui.trigger(thirdHandle, "keydown", { key: "ArrowUp", preventDefault() {} });
  assert.deepEqual(ui.order(), ["First", "Third", "Second"]);
  assert.deepEqual(ui.save().pages.one.fields.map((field) => field.id), ["first", "third", "second"]);
  ui.add("Registered");
  assert.equal(ui.row("Registered").children[2].children[0].value, "hidden");
  assert.equal(ui.save().pages.one.fields.find((field) => field.id === "registered").mode, "hidden");

  const drag = editor(initial);
  drag.remove("Registered");
  drag.trigger(drag.row("First").children[0].children[0], "dragstart",
    { originalEvent: { dataTransfer: { setData() {} } } });
  drag.trigger(drag.row("Third"), "drop", { preventDefault() {}, originalEvent: { clientY: 90 } });
  assert.deepEqual(drag.order(), ["Second", "Third", "First"]);
  assert.deepEqual(drag.save().pages.one.fields.map((field) => field.id), ["second", "third", "first"]);
});

test("registered option fields persist their free-form setting", () => {
  const ui = editor();
  ui.add("Registered");
  const row = ui.row("Registered");
  const freeForm = row.children[2].children[1].children[0];
  freeForm.checked = true;
  ui.trigger(freeForm, "change");
  const saved = ui.save();
  assert.equal(saved.pages.one.fields.find((field) => field.id === "registered").allowFreeForm, true);
  const reloaded = editor(saved);
  assert.equal(reloaded.row("Registered").children[2].children[1].children[0].properties.checked, true);
});

test("additional submit buttons can be ordered, saved, reloaded, and removed", () => {
  const ui = editor();
  ui.trigger(ui.elements["#iisd-generic-add-submit"], "click");
  const row = ui.row("Submit button");
  const handle = row.children[0].children[0];
  ui.trigger(handle, "keydown", { key: "ArrowUp", preventDefault() {} });
  const saved = ui.save();
  assert.equal(saved.pages.one.fields[2].type, "submit");
  assert.match(saved.pages.one.fields[2].id, /^submit-/);
  const reloaded = editor(saved);
  assert.equal(reloaded.order()[2], "Submit button");
  reloaded.remove("Submit button");
  assert.equal(reloaded.save().pages.one.fields.some((field) => field.type === "submit"), false);
});

test("previously split fields preserve row settings on all pages and imports", () => {
  const saved = { version: 1, pages: {
    one: { fields: [
      { id: "first", rowId: "anotherFirstRow", mode: "hidden", rowClass: "bold", groupId: "g" },
      { id: "second", mode: "readWrite", rowClass: "" },
      { id: "first", rowId: "firstRow", mode: "readWrite", rowClass: "" }
    ], groups: [{ id: "g", label: "Group", headerMode: "new", layout: "vertical" }] },
    two: { fields: [{ id: "first", rowId: "firstRow", mode: "readOnly", rowClass: "" }] }
  } };
  const check = (ui) => {
    assert.ok(ui.row("First part"));
    assert.ok(ui.row("Another part"));
    const result = ui.save();
    assert.deepEqual(result.pages.one.fields.filter((field) => field.id === "first"),
      [{ id: "first", rowId: "anotherFirstRow", mode: "hidden", rowClass: "bold", groupId: "g" },
        { id: "first", rowId: "firstRow", mode: "readWrite", rowClass: "" }]);
    assert.equal(result.pages.two.fields[0].mode, "readOnly");
    assert.equal(result.pages.two.fields[0].rowId, "firstRow");
    assert.equal(result.pages.two.fields.find((field) => field.rowId === "anotherFirstRow").mode, "readWrite");
  };
  check(editor(saved, { composite: true }));
  const imported = editor(null, { composite: true });
  imported.importSettings(saved);
  check(imported);
});

test("multi-row defaults appear as independently configurable members of their group", () => {
  const ui = editor(null, { composite: true, release: true });
  const group = ui.groupRow("Identity");
  assert.ok(group);
  const children = group.children[1].children[2].children[1].children;
  assert.deepEqual(children.map((row) => row.children[1].textContent),
    ["First part (native)", "Another part (native)"]);
  const access = ui.row("Another part").children[2].children[0];
  access.value = "hidden";
  ui.trigger(access, "change");
  ui.trigger(ui.row("Another part").children[0].children[0], "keydown",
    { key: "ArrowUp", preventDefault() {} });
  const saved = ui.save().pages.one.fields.filter((field) => field.id === "first");
  assert.deepEqual(saved.map((field) => [field.rowId, field.mode, field.groupId]),
    [["anotherFirstRow", "hidden", "identity"], ["firstRow", "readWrite", "identity"]]);
  assert.equal(ui.save().pages.one.fields[2].type, "submit");
});

test("older whole-field settings expand without losing their access, group, or styling", () => {
  const saved = { version: 1, pages: { one: {
    groups: [{ id: "g", label: "Group", headerMode: "new", layout: "vertical" }],
    fields: [{ id: "first", mode: "readOnly", rowClass: "bold", groupId: "g" }]
  } } };
  const ui = editor(saved, { composite: true });
  const rows = ui.save().pages.one.fields.filter((field) => field.id === "first");
  assert.deepEqual(rows.map((field) => [field.rowId, field.mode, field.rowClass, field.groupId]),
    [["firstRow", "readOnly", "bold", "g"], ["anotherFirstRow", "readOnly", "bold", "g"]]);
  assert.equal(ui.groupRow("Group").children[1].children[2].children[1].children.length, 2);
});

test("groups show members in a child table and support ordering, ungrouping and removal", () => {
  const ui = editor();
  ui.trigger(ui.elements["#iisd-generic-add-group"], "click");
  let group = ui.groupRow("Test group");
  assert.ok(group);
  assert.equal(group.children[0].children[0].properties.disabled, true);
  const setGroup = (label, id) => {
    const select = ui.row(label).children[3].children[0];
    select.value = id;
    ui.trigger(select, "change");
  };
  const id = ui.row("First").children[3].children[0].children[1].value;
  setGroup("First", id);
  setGroup("Second", id);
  group = ui.groupRow("Test group");
  const childBody = group.children[1].children[2].children[1];
  assert.equal(childBody.children.length, 2);
  assert.equal(childBody.children[0], ui.row("First"));
  assert.equal(childBody.children[1], ui.row("Second"));
  ui.trigger(ui.row("Second").children[0].children[0], "keydown",
    { key: "ArrowUp", preventDefault() {} });
  ui.trigger(ui.groupRow("Test group").children[0].children[0], "keydown",
    { key: "ArrowDown", preventDefault() {} });
  let saved = ui.save();
  assert.deepEqual(saved.pages.one.fields.map((field) => field.id), ["third", "second", "first"]);
  assert.equal(saved.pages.one.fields[1].groupId, id);
  const reloaded = editor(saved);
  assert.ok(reloaded.groupRow("Test group"));
  assert.equal(reloaded.groupRow("Test group").children[1].children[2].children[1].children.length, 2);
  setGroup("First", "");
  assert.equal(ui.row("First").children[3].children[0].value, "");
  group = ui.groupRow("Test group");
  const settings = group.children[1].children[1];
  const remove = settings.children[5];
  ui.trigger(remove, "click");
  saved = ui.save();
  assert.equal(saved.pages.one.groups, undefined);
  assert.equal(saved.pages.one.fields.some((field) => field.groupId), false);
  assert.ok(ui.row("Second"));
});

test("group creation rejects blank names and cancellation without changing settings", () => {
  for (const groupName of ["  ", null, "x".repeat(81)]) {
    const ui = editor(null, { groupName });
    ui.trigger(ui.elements["#iisd-generic-add-group"], "click");
    assert.equal(ui.save().pages.one.groups, undefined);
  }
});

test("PowerSchool preference changes are submitted only when changed", () => {
  const ui = editor(null, { demographics: true, legal: "1", contacts: "0" });
  ui.save();
  assert.equal(ui.elements["#iisd-generic-legal-value"].properties.disabled, true);
  assert.equal(ui.elements["#iisd-generic-contacts-value"].properties.disabled, true);
  const legal = ui.elements["#iisd-generic-legal-enabled"];
  const contacts = ui.elements["#iisd-generic-contacts-disabled"];
  legal.checked = false;
  contacts.checked = true;
  ui.trigger(legal, "change");
  ui.trigger(contacts, "change");
  assert.equal(ui.row("Legal Name").children[4].textContent, "Always included");
  assert.equal(ui.row("Legacy Guardianship").children[4].textContent, "Always included");
  const legalAccess = ui.row("Legal Name").children[2].children[0];
  legalAccess.value = "hidden";
  ui.trigger(legalAccess, "change");
  ui.select("two");
  assert.equal(ui.save().pages["student-demographics"].fields.find((field) => field.id === "LegalName").mode, "hidden");
  assert.equal(ui.elements["#iisd-generic-legal-value"].properties.disabled, false);
  assert.equal(ui.elements["#iisd-generic-legal-value"].value, "0");
  assert.equal(ui.elements["#iisd-generic-contacts-value"].properties.disabled, false);
  assert.equal(ui.elements["#iisd-generic-contacts-value"].value, "1");
  legal.checked = true;
  ui.trigger(legal, "change");
  ui.save();
  assert.equal(ui.elements["#iisd-generic-legal-value"].properties.disabled, true);
});

test("configuration reset clears all page layouts and remains native across visits, reloads and imports", () => {
  const ui = editor({ version: 1, pages: { one: { fields: [
    { id: "first", mode: "hidden", rowClass: "" }
  ] }, two: { fields: [{ id: "second", mode: "readOnly", rowClass: "" }] } } });
  ui.add("Registered");
  ui.trigger(ui.elements["#iisd-generic-add-submit"], "click");
  ui.select("two");
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  ui.select("one");
  assert.ok(ui.row("First"));
  assert.ok(ui.row("Second"));
  assert.ok(ui.availableRow("Registered"));
  assert.equal(ui.order().includes("Submit button"), false);
  ui.select("two");
  const saved = ui.save();
  assert.deepEqual(saved.pages, {
    one: { fields: [], nativeDefault: true }, two: { fields: [], nativeDefault: true }
  });
  const reloaded = editor(saved);
  reloaded.select("two");
  assert.deepEqual(reloaded.save().pages, saved.pages);
  const imported = editor();
  imported.importSettings(saved);
  imported.select("two");
  assert.deepEqual(imported.save().pages, saved.pages);
  const access = imported.row("First").children[2].children[0];
  access.value = "hidden";
  imported.trigger(access, "change");
  const edited = imported.save();
  assert.equal(edited.pages.two.nativeDefault, undefined);
  assert.equal(edited.pages.two.fields.find((field) => field.id === "first").mode, "hidden");
  assert.deepEqual(edited.pages.one, { fields: [], nativeDefault: true });
});

test("reset cancellation preserves existing configuration", () => {
  const ui = editor(null, { confirm: false });
  ui.add("Registered");
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  assert.ok(ui.save().pages.one.fields.some((field) => field.id === "registered"));
});

test("current enrollment loads its district group for fresh and existing settings", () => {
  const ui = editor(null, { transfer: true });
  const saved = ui.save().pages["student-edittransfer1"];
  assert.equal(saved.groups[0].headerMode, "district");
  assert.equal(saved.fields.find((field) => field.id === "second").groupId, "district");
  const old = editor({ version: 1, pages: { "student-edittransfer1": { fields: [] } } }, { transfer: true });
  assert.equal(old.save().pages["student-edittransfer1"].groups[0].id, "district");
  assert.equal(old.save().pages["student-edittransfer1"].fields.find((field) => field.id === "second").groupId,
    "district");
  old.trigger(old.elements["#iisd-generic-reset"], "click");
  assert.deepEqual(old.save().pages["student-edittransfer1"], { fields: [], nativeDefault: true });
  assert.ok(old.groupRow("District"));
  assert.equal(old.row("Second").children[3].children[0].value, "district");
});

test("existing pages load catalog groups while preserving saved field assignments", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const saved = { version: 1, pages: { "student-demographics": {
    groups: [{ id: "custom", label: "Custom", headerMode: "new", layout: "vertical" },
      { id: "group-homeaddress", label: "My Address", headerMode: "existing", layout: "vertical" }],
    fields: [
      { id: "HomeAddress", mode: "hidden", rowClass: "bold" },
      { id: "PhoneNumbers", rowId: "generalDemoPageTRHomePhone", mode: "readOnly", rowClass: "", groupId: "custom" },
      { id: "PhoneNumbers", rowId: "generalDemoPageTRMobilePhone", mode: "readWrite", rowClass: "" }
    ]
  } } };
  const check = (ui) => {
    assert.ok(ui.groupRow("My Address"));
    assert.ok(ui.groupRow("Phone Numbers"));
    assert.ok(ui.groupRow("Federal Ethnicity and Race"));
    assert.equal(ui.row("Home Street / Apartment").children[3].children[0].value, "");
    assert.equal(ui.row("Home Phone").children[3].children[0].value, "custom");
    assert.equal(ui.row("Mobile Phone").children[3].children[0].value, "");
    assert.equal(ui.row("Area/Neighborhood").children[3].children[0].value, "group-homeaddress");
    assert.equal(ui.row("Ethnicity").children[3].children[0].value, "group-ethnicity");
    return ui.save();
  };
  const migrated = check(editor(saved, { catalog }));
  check(editor(migrated, { catalog }));
  const imported = editor(null, { catalog });
  imported.importSettings(saved);
  check(imported);
});

test("removed default groups stay removed while new catalog groups still load", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const ui = editor(null, { catalog });
  const settings = ui.groupRow("Home Address").children[1].children[1];
  ui.trigger(settings.children[5], "click");
  const saved = ui.save();
  const reloaded = editor(saved, { catalog });
  assert.equal(reloaded.groupRow("Home Address"), undefined);
  assert.equal(reloaded.row("Home Street / Apartment").children[3].children[0].value, "");
  const updated = JSON.parse(JSON.stringify(catalog));
  updated.pages[0].defaultGroups.push({ id: "new-group", label: "New catalog group",
    headerMode: "new", layout: "vertical" });
  const withNewGroup = editor(saved, { catalog: updated });
  assert.ok(withNewGroup.groupRow("New catalog group"));
  assert.equal(withNewGroup.groupRow("Home Address"), undefined);
});

test("available registered fields use their known group without changing saved assignments", () => {
  const saved = { version: 1, pages: { "student-demographics": { fields: [
    { id: "first", mode: "hidden", rowClass: "" }
  ] } } };
  const ui = editor(saved, { demographics: true, release: true, registeredGroup: true });
  assert.equal(ui.row("First").children[3].children[0].value, "");
  ui.add("Registered");
  assert.equal(ui.row("Registered").children[3].children[0].value, "identity");
  assert.equal(ui.save().pages["student-demographics"].fields.find((field) => field.id === "first").groupId, undefined);
});

test("demographics release defaults apply only to fresh pages, not after a configuration reset", () => {
  const ui = editor(null, { demographics: true, release: true });
  let saved = ui.save().pages["student-demographics"];
  assert.equal(saved.groups[0].id, "identity");
  assert.equal(saved.fields.find((field) => field.id === "first").groupId, "identity");
  assert.equal(saved.fields[1].type, "submit");
  assert.equal(saved.fields.find((field) => field.id === "registered").mode, "hidden");
  assert.ok(saved.fields.findIndex((field) => field.id === "registered") <
    saved.fields.findIndex((field) => field.id === "OldGuardianship"));
  const old = editor({ version: 1, pages: { "student-demographics": { fields: [] } } },
    { demographics: true, release: true });
  assert.deepEqual(old.save().pages["student-demographics"].fields.map((field) => field.id),
    ["first", "second", "third", "LegalName", "OldGuardianship"]);
  old.trigger(old.elements["#iisd-generic-reset"], "click");
  saved = old.save().pages["student-demographics"];
  assert.deepEqual(saved, { fields: [], nativeDefault: true });
  assert.ok(old.availableRow("Registered"));
  assert.ok(old.groupRow("Identity"));
  assert.equal(old.row("First").children[3].children[0].value, "identity");
});

test("reset displays catalog groups and row members without activating a layout", () => {
  const options = { demographics: true, release: true, composite: true, registeredGroup: true };
  const ui = editor(null, options);
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  function checkGroups(current) {
    const members = current.groupRow("Identity").children[1].children[2].children[1].children;
    assert.deepEqual(members.map((row) => row.children[1].textContent),
      ["First part (native)", "Another part (native)"]);
    assert.ok(current.availableRow("Registered"));
    assert.equal(current.row("First part").children[2].children[0].value, "readWrite");
    assert.deepEqual(current.save().pages["student-demographics"], { fields: [], nativeDefault: true });
  }
  checkGroups(ui);
  ui.select("two");
  ui.select("student-demographics");
  checkGroups(ui);
  const saved = ui.save();
  const reloaded = editor(saved, options);
  checkGroups(reloaded);
  const imported = editor(null, options);
  imported.importSettings(saved);
  checkGroups(imported);
  imported.add("Registered");
  assert.equal(imported.row("Registered").children[3].children[0].value, "identity");
  const edited = imported.save().pages["student-demographics"];
  assert.equal(edited.nativeDefault, undefined);
  assert.equal(edited.fields.find((field) => field.id === "registered").groupId, "identity");
  assert.equal(edited.fields.filter((field) => field.id === "first").length, 2);
});

test("reset displays every cataloged student demographics group and native member", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const page = catalog.pages.find((item) => item.id === "student-demographics");
  const ui = editor(null, { catalog });
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  page.defaultGroups.forEach((group) => {
    const members = ui.groupRow(group.label).children[1].children[2].children[1].children;
    const expected = page.fields.filter((field) => field.defaultGroupId === group.id)
      .flatMap((field) => field.rowIds && field.rowIds.length > 1
        ? field.rowLabels : [field.label]);
    assert.deepEqual(members.map((row) => row.children[1].textContent.split(" (")[0]), expected);
  });
  assert.deepEqual(ui.save().pages["student-demographics"], { fields: [], nativeDefault: true });
});

test("configuration reset leaves PowerSchool preference edits untouched", () => {
  const ui = editor(null, { demographics: true, legal: "1", contacts: "0" });
  const legal = ui.elements["#iisd-generic-legal-enabled"];
  legal.checked = false;
  ui.trigger(legal, "change");
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  ui.save();
  assert.equal(ui.elements["#iisd-generic-legal-value"].properties.disabled, false);
  assert.equal(ui.elements["#iisd-generic-legal-value"].value, "0");
  assert.equal(ui.elements["#iisd-generic-contacts-value"].properties.disabled, true);
});

test("district home preserves the existing layout and saves only changed ACT preference", () => {
  const ui = editor(null, { district: true });
  assert.equal(ui.elements["#iisd-generic-act-enabled"].properties.checked, true);
  assert.equal(ui.elements["#iisd-generic-add-submit"].properties.disabled, true);
  assert.equal(ui.elements["#iisd-generic-reset"].properties.disabled, false);
  assert.deepEqual(ui.save().pages, {});
  assert.equal(ui.elements["#iisd-generic-act-value"].properties.disabled, true);
  const checkbox = ui.elements["#iisd-generic-act-enabled"];
  checkbox.checked = false;
  ui.trigger(checkbox, "change");
  ui.save();
  assert.equal(ui.elements["#iisd-generic-act-value"].properties.disabled, false);
  assert.equal(ui.elements["#iisd-generic-act-value"].value, "false");
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  const reset = ui.save();
  assert.deepEqual(reset.pages.two, { fields: [], nativeDefault: true });
  assert.equal(ui.elements["#iisd-generic-act-value"].value, "false");
});
