// Run with: node --test tests/generic/generic-settings.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const scripts = path.join(__dirname, "../../IISD_Configuration/web_root/admin/iisd_configuration/scripts");
const sources = ["generic-pages.js", "generic-settings.js"].map((file) =>
  fs.readFileSync(path.join(scripts, file), "utf8"));

test("settings page loads the saved preference into the submitted configuration", () => {
  const html = fs.readFileSync(path.join(scripts, "../generic-settings.html"), "utf8");
  assert.match(html, /<textarea id="iisd-generic-config" name="\[pref\]iisd_generic_page_config"\s+hidden>~\[pref:iisd_generic_page_config\]<\/textarea>/);
  assert.doesNotMatch(html, /<th[^>]*>Row class<\/th>/);
});

test("district preference label can use the available width", () => {
  const html = fs.readFileSync(path.join(scripts, "../generic-settings.html"), "utf8");
  assert.match(html, /#iisd-generic-district-preferences label\s*\{\s*width:\s*auto;\s*max-width:\s*none;/);
  assert.match(html, /#iisd-generic-district-preferences label\s*\{\s*display:\s*inline;\s*float:\s*none;/);
});

test("navigation links to generic settings with its packaged message key", () => {
  const root = path.join(__dirname, "../../IISD_Configuration");
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "pagecataloging/iisdConfiguration.json"), "utf8"));
  const messages = fs.readFileSync(path.join(root, "MessageKeys/iisd_configuration.US_en.properties"), "utf8");
  assert.equal(catalog.pages.length, 1);
  const page = catalog.pages[0];
  assert.equal(page.parentHTMLID, "navSystemManagementCustomizations");
  assert.equal(page.pageURL, "/admin/iisd_configuration/generic-settings.html");
  assert.equal(page.districtLevelContext, 0);
  assert.ok(messages.split(/\r?\n/).some((line) => line.startsWith(page.title + "=") && line.length > page.title.length + 1));
  assert.ok(fs.existsSync(path.join(root, "web_root", page.pageURL)));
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
    toggleClass(name, enabled) {
      this[0].classes = this[0].classes || {};
      this[0].classes[name] = enabled;
      return this;
    }
    on(name, callback) { this[0].events[name] = callback; return this; }
    append(...children) {
      children.forEach((child) => {
        if (!(child instanceof Wrapper)) return;
        this[0].children.push(child[0]);
        if (this[0].tag === "select" && this[0].children.length === 1) this[0].value = child[0].value;
      });
      return this;
    }
    empty() {
      this[0].children = [];
      if (this[0].tag === "select") this[0].value = "";
      return this;
    }
    find(selector) {
      if (selector === ":input") return new Wrapper(new Element("input"));
      throw new Error("Unexpected find");
    }
  }
  const elements = {};
  function $j(selector) {
    if (selector instanceof Element) return new Wrapper(selector);
    if (selector.startsWith("<")) return new Wrapper(new Element(selector.slice(1, -1)));
    if (!elements[selector]) elements[selector] = new Element(
      ["#iisd-generic-page", "#iisd-generic-section"].includes(selector) ? "select" : "div");
    return new Wrapper(elements[selector]);
  }
  const page = (id) => ({ id, label: id, section: "student", path: "/admin/" + id + ".html", anchorRowId: "anchor",
    fields: [{ id: "first", label: "First",
      rowIds: options.composite ? ["firstRow", "anotherFirstRow"] : ["firstRow"],
      rowLabels: options.composite ? ["First part", "Another part"] : ["First"] },
      { id: "second", label: "Second", rowIds: ["secondRow"] },
      { id: "third", label: "Third", rowIds: ["thirdRow"] }] });
  const firstPage = options.district ? { id: "student-district-home", label: "District Home",
    section: "student", path: "/admin/students/district/home.html", settingsOnly: true, fields: [] } :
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
  const storage = options.storage || new Map();
  const events = {};
  const window = { confirm() { return options.confirm !== false; }, prompt() { return options.groupName === undefined ? "Test group" : options.groupName; },
    sessionStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, value); },
      removeItem(key) { storage.delete(key); }
    },
    addEventListener(name, callback) { events[name] = callback; },
    IISDGenericRegistrations: { validateManifest() {}, load($, id, definition, mappings, callback) {
      if (options.deferPage === id) options.pendingLoads.push(callback);
      else if (options.failPage === id) callback(["Registration unavailable."], null);
      else callback([], options.manifests || []);
    } } };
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
  const section = (id) => {
    elements["#iisd-generic-section"].value = id;
    trigger(elements["#iisd-generic-section"], "change");
  };
  const importSettings = (settings) => {
    const file = elements["#iisd-generic-import-file"];
    file.files = [{ contents: window.IISDGenericPages.exportConfig(settings) }];
    trigger(file, "change");
  };
  const order = () => body.children.map((item) => item.children[1].textContent.split(" (")[0]);
  return { body, available, row, groupRow, availableRow, remove, add, trigger, save, select, section,
    importSettings, order, elements, storage, events };
}

test("returning after saving restores the selected section and page", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const student = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/registration_IISD_Student_Extensions.json"), "utf8"));
  const options = { catalog, storage: new Map(),
    manifests: [{ filename: "registration_IISD_Student_Extensions.json", data: student }] };
  const ui = editor(null, options);
  ui.section("teacher");
  ui.select("teacher-student-504");
  const saved = ui.save();
  const restored = editor(saved, options);
  assert.equal(restored.elements["#iisd-generic-section"].value, "teacher");
  assert.equal(restored.elements["#iisd-generic-page"].value, "teacher-student-504");
  assert.ok(restored.row("CEP"));
  assert.equal(options.storage.size, 0);
  const fresh = editor(saved, options);
  assert.equal(fresh.elements["#iisd-generic-section"].value, "student");
  assert.equal(fresh.elements["#iisd-generic-page"].value, "student-demographics");
});

test("returning to a cached settings page clears the pending selection", () => {
  const ui = editor();
  ui.select("two");
  ui.save();
  assert.equal(ui.storage.size, 1);
  ui.events.pageshow({ persisted: true });
  assert.equal(ui.storage.size, 0);
  assert.equal(ui.elements["#iisd-generic-page"].value, "two");
});

test("returning preserves an empty section and handles a removed page", () => {
  const storage = new Map();
  const ui = editor(null, { storage });
  ui.section("staff");
  ui.save();
  const empty = editor(null, { storage });
  assert.equal(empty.elements["#iisd-generic-section"].value, "staff");
  assert.equal(empty.elements["#iisd-generic-page"].properties.disabled, true);

  ui.section("student");
  ui.select("two");
  ui.save();
  const catalog = { version: 1, pages: [{ id: "one", label: "One", section: "student",
    path: "/admin/one.html", anchorRowId: "anchor", fields: [] }] };
  const removed = editor(null, { storage, catalog });
  assert.equal(removed.elements["#iisd-generic-page"].value, "one");
});

test("sections filter pages while preserving unsaved edits and page selections", () => {
  const makePage = (id, section) => ({ id, section, label: id, path: "/admin/" + id + ".html",
    anchorRowId: "anchor", fields: [{ id: "first", label: "First", rowIds: ["firstRow"] }] });
  const catalog = { version: 1, pages: [makePage("student-one", "student"), makePage("student-two", "student"),
    makePage("staff-one", "staff"), makePage("teacher-one", "teacher")] };
  const ui = editor(null, { catalog });
  const options = () => ui.elements["#iisd-generic-page"].children.map((option) => option.value);
  assert.deepEqual(options(), ["student-one", "student-two"]);
  ui.select("student-two");
  const studentAccess = ui.row("First").children[2].children[0];
  studentAccess.value = "hidden";
  ui.trigger(studentAccess, "change");
  ui.section("staff");
  assert.deepEqual(options(), ["staff-one"]);
  assert.equal(ui.elements["#iisd-generic-page"].value, "staff-one");
  const staffAccess = ui.row("First").children[2].children[0];
  staffAccess.value = "readOnly";
  ui.trigger(staffAccess, "change");
  ui.section("teacher");
  assert.deepEqual(options(), ["teacher-one"]);
  ui.section("student");
  assert.equal(ui.elements["#iisd-generic-page"].value, "student-two");
  assert.equal(ui.row("First").children[2].children[0].value, "hidden");
  const saved = ui.save();
  assert.equal(saved.pages["student-two"].fields[0].mode, "hidden");
  assert.equal(saved.pages["staff-one"].fields[0].mode, "readOnly");
});

test("staff pages have independent settings and registered fields", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const staff = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/registration_IISD_Staff_Extensions.json"), "utf8"));
  const ui = editor(null, { catalog, manifests: [{ filename: "registration_IISD_Staff_Extensions.json", data: staff }] });
  ui.section("staff");
  assert.deepEqual(ui.elements["#iisd-generic-page"].children.map((option) => option.value), ["staff-new", "staff-edit"]);
  assert.ok(ui.groupRow("Federal Ethnicity and Race"));
  assert.ok(ui.groupRow("Address"));
  assert.ok(ui.groupRow("Phone Numbers"));
  assert.ok(ui.availableRow("Department"));
  assert.ok(ui.row("Title").children[2].children[1]);
  ui.add("Department");
  ui.select("staff-edit");
  assert.ok(ui.availableRow("Department"));
  const title = ui.row("Title").children[2].children[0];
  title.value = "readOnly";
  ui.trigger(title, "change");
  const saved = ui.save();
  assert.ok(saved.pages["staff-new"].fields.some((field) => field.id === "iisd.staff.department"));
  assert.equal(saved.pages["staff-edit"].fields.find((field) => field.id === "title").mode, "readOnly");
  assert.equal(saved.pages["staff-edit"].fields.some((field) => field.id === "iisd.staff.department"), false);
  ui.select("staff-new");
  assert.ok(ui.row("Department"));
  assert.equal(ui.row("Title").children[2].children[0].value, "readWrite");
});

test("teacher pages default to read-only, publish teacher-only metadata, and restore defaults on reset", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const student = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/registration_IISD_Student_Extensions.json"), "utf8"));
  const ui = editor(null, { catalog, manifests: [{ filename: "registration_IISD_Student_Extensions.json", data: student }] });
  ui.section("teacher");
  assert.deepEqual(ui.elements["#iisd-generic-page"].children.map((option) => option.value),
    ["teacher-student-demo", "teacher-student-504"]);
  assert.equal(ui.row("Student Name").children[2].children[0].value, "readOnly");
  assert.equal(ui.elements["#iisd-generic-add-submit"].properties.disabled, true);
  const nameAccess = ui.row("Student Name").children[2].children[0];
  nameAccess.value = "hidden";
  ui.trigger(nameAccess, "change");
  ui.add("Nickname");
  assert.equal(ui.row("Nickname").children[2].children[0].value, "readOnly");
  ui.select("teacher-student-504");
  assert.equal(ui.row("CEP").children[2].children[0].value, "readOnly");
  const saved = ui.save();
  assert.equal(saved.pages["teacher-student-demo"].fields.find((item) => item.id === "iisd.student.nickname").mode,
    "readOnly");
  const restored = editor(saved, { catalog, manifests: [{ filename: "registration_IISD_Student_Extensions.json", data: student }] });
  restored.section("teacher");
  assert.equal(restored.row("Student Name").children[2].children[0].value, "hidden");
  restored.importSettings(saved);
  assert.equal(restored.row("Student Name").children[2].children[0].value, "hidden");
  const snapshot = JSON.parse(ui.elements["#iisd-generic-teacher-snapshot"].value);
  assert.ok(snapshot.catalog.pages.every((page) => page.section === "teacher"));
  assert.ok(Object.keys(snapshot.config.pages).every((id) => id.startsWith("teacher-")));
  const published = snapshot.registrations["teacher-student-demo"][0].data;
  assert.deepEqual(Object.keys(published.pages), ["teacher-student-demo"]);
  assert.ok(published.fields.every((field) => Object.keys(field.rows).join() === "teacher-student-demo"));
  const validation = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(scripts, "registrations.js"), "utf8"), validation);
  vm.runInContext(sources[0], validation);
  snapshot.catalog.pages.forEach((page) => {
    const manifests = snapshot.registrations[page.id];
    const errors = validation.window.IISDGenericRegistrations.merge(manifests, page.id,
      validation.window.IISDGenericPages.registrationDefinition(page), []);
    assert.equal(errors.length, 0, errors.join(" "));
    assert.ok(validation.window.IISDGenericPages.fieldsForPage(page, manifests).length);
  });
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  assert.equal(ui.row("CEP").children[2].children[0].value, "readOnly");
  ui.select("teacher-student-demo");
  assert.equal(ui.row("Student Name").children[2].children[0].value, "readOnly");
  assert.ok(ui.availableRow("Nickname"));
  assert.ok(ui.availableRow("Mobile Phone"));
  const reset = ui.save();
  const resetReload = editor(reset, { catalog, manifests: [{ filename: "registration_IISD_Student_Extensions.json", data: student }] });
  resetReload.section("teacher");
  assert.ok(resetReload.availableRow("Mobile Phone"));
  resetReload.add("Mobile Phone");
  assert.equal(resetReload.row("Mobile Phone").children[2].children[0].value, "readOnly");
  resetReload.remove("Mobile Phone");
  const withoutTemplate = resetReload.save();
  const withoutTemplateReload = editor(withoutTemplate,
    { catalog, manifests: [{ filename: "registration_IISD_Student_Extensions.json", data: student }] });
  withoutTemplateReload.section("teacher");
  assert.ok(withoutTemplateReload.availableRow("Mobile Phone"));
  withoutTemplateReload.select("teacher-student-504");
  assert.equal(withoutTemplateReload.row("CEP").children[2].children[0].value, "readOnly");
});

test("empty sections retain global save, reset, and import actions", () => {
  const ui = editor();
  const access = ui.row("First").children[2].children[0];
  access.value = "hidden";
  ui.trigger(access, "change");
  ui.section("staff");
  assert.equal(ui.elements["#iisd-generic-page"].properties.disabled, true);
  assert.deepEqual(ui.elements["#iisd-generic-page"].children, []);
  assert.match(ui.elements["#iisd-generic-status"].textContent, /No pages available/);
  assert.equal(ui.elements["#iisd-generic-save"].properties.disabled, false);
  assert.equal(ui.elements["#iisd-generic-add-group"].properties.disabled, true);
  const saved = ui.save();
  assert.equal(saved.pages.one.fields[0].mode, "hidden");
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  assert.match(ui.elements["#iisd-generic-status"].textContent, /Configuration reset.*No pages available/);
  ui.importSettings(saved);
  assert.match(ui.elements["#iisd-generic-status"].textContent, /Configuration imported.*No pages available/);
  ui.section("student");
  assert.equal(ui.row("First").children[2].children[0].value, "hidden");
});

test("section and page selectors are disabled while registrations load", () => {
  const options = { deferPage: "two", pendingLoads: [] };
  const ui = editor(null, options);
  ui.select("two");
  assert.equal(ui.elements["#iisd-generic-section"].properties.disabled, true);
  assert.equal(ui.elements["#iisd-generic-page"].properties.disabled, true);
  options.pendingLoads[0]([], []);
  assert.equal(ui.elements["#iisd-generic-section"].properties.disabled, false);
  assert.equal(ui.elements["#iisd-generic-page"].properties.disabled, false);
  assert.ok(ui.row("First"));
});

test("failed import from an empty section keeps the section usable", () => {
  const options = {};
  const ui = editor(null, options);
  const saved = ui.save();
  ui.section("teacher");
  options.failPage = "one";
  ui.importSettings(saved);
  assert.match(ui.elements["#iisd-generic-status"].textContent, /Import failed: Could not load registrations/);
  assert.equal(ui.elements["#iisd-generic-page"].properties.disabled, true);
  assert.equal(ui.elements["#iisd-generic-section"].properties.disabled, false);
  ui.section("student");
  assert.ok(ui.row("First"));
});

test("catalog pages must specify a supported section", () => {
  const catalog = { version: 1, pages: [{ id: "one", label: "One", path: "/admin/one.html",
    anchorRowId: "anchor", fields: [] }] };
  const ui = editor(null, { catalog });
  assert.match(ui.elements["#iisd-generic-status"].textContent, /Invalid section on page one/);
  assert.equal(ui.elements["#iisd-generic-save"].properties.disabled, true);
});

test("configuration note collapses and expands from its icon button", () => {
  const html = fs.readFileSync(path.join(scripts, "../generic-settings.html"), "utf8");
  assert.match(html, /id="iisd-generic-note-toggle"[^>]*aria-label="Toggle configuration note"\s+aria-expanded="true" aria-controls="iisd-generic-note-content"/);
  const page = editor();
  const button = page.elements["#iisd-generic-note-toggle"];
  const content = page.elements["#iisd-generic-note-content"];
  const note = page.elements["#iisd-generic-note"];
  page.trigger(button, "click");
  assert.equal(content.properties.hidden, true);
  assert.equal(button.attributes["aria-expanded"], "false");
  assert.equal(note.classes["iisd-generic-note-collapsed"], true);
  page.trigger(button, "click");
  assert.equal(content.properties.hidden, false);
  assert.equal(button.attributes["aria-expanded"], "true");
  assert.equal(note.classes["iisd-generic-note-collapsed"], false);
});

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

test("group headers toggle settings and members together, initially collapsed", () => {
  const ui = editor(null, { release: true });
  let group = ui.groupRow("Identity");
  let title = group.children[1].children[0];
  let settings = group.children[1].children[1];
  let table = group.children[1].children[2];
  assert.equal(title.attributes["aria-expanded"], "false");
  assert.equal(title.attributes["aria-controls"], settings.attributes.id + " " + table.attributes.id);
  assert.equal(settings.tag, "div");
  assert.equal(settings.properties.hidden, true);
  assert.equal(table.properties.hidden, true);

  ui.trigger(title, "click");
  assert.equal(title.attributes["aria-expanded"], "true");
  assert.equal(settings.properties.hidden, false);
  assert.equal(table.properties.hidden, false);
  ui.trigger(group.children[0].children[0], "keydown",
    { key: "ArrowDown", preventDefault() {} });
  group = ui.groupRow("Identity");
  title = group.children[1].children[0];
  settings = group.children[1].children[1];
  table = group.children[1].children[2];
  assert.equal(title.attributes["aria-expanded"], "true");
  assert.equal(settings.properties.hidden, false);
  assert.equal(table.properties.hidden, false);

  ui.trigger(title, "click");
  assert.equal(title.attributes["aria-expanded"], "false");
  assert.equal(settings.properties.hidden, true);
  assert.equal(table.properties.hidden, true);
  assert.equal(ui.save().pages.one.groups[0].label, "Identity");
});

test("moving a field into a collapsed group focuses its header", () => {
  const ui = editor(null, { release: true });
  const select = ui.row("Second").children[3].children[0];
  select.value = "identity";
  ui.trigger(select, "change");
  const group = ui.groupRow("Identity");
  assert.equal(group.children[1].children[0].attributes["aria-expanded"], "false");
  assert.equal(group.children[1].children[0].focused, true);
  assert.equal(group.children[1].children[1].properties.hidden, true);
  assert.equal(group.children[1].children[2].properties.hidden, true);
});

test("empty groups stay available and reappear when a field is included", () => {
  const ui = editor();
  ui.trigger(ui.elements["#iisd-generic-add-group"], "click");
  const firstGroup = ui.row("First").children[3].children[0];
  const id = firstGroup.children[1].value;
  assert.equal(ui.groupRow("Test group"), undefined);
  firstGroup.value = id;
  ui.trigger(firstGroup, "change");
  assert.ok(ui.groupRow("Test group"));

  const groupedFirst = ui.row("First").children[3].children[0];
  groupedFirst.value = "";
  ui.trigger(groupedFirst, "change");
  assert.equal(ui.groupRow("Test group"), undefined);
  assert.equal(ui.save().pages.one.groups[0].id, id);

  ui.add("Registered");
  const registeredGroup = ui.row("Registered").children[3].children[0];
  registeredGroup.value = id;
  ui.trigger(registeredGroup, "change");
  const access = ui.row("Registered").children[2].children[0];
  access.value = "hidden";
  ui.trigger(access, "change");
  assert.ok(ui.groupRow("Test group"));
  ui.remove("Registered");
  assert.equal(ui.groupRow("Test group"), undefined);
  ui.add("Registered");
  assert.ok(ui.groupRow("Test group"));
  assert.equal(ui.groupRow("Test group").children[1].children[0].focused, true);
});

test("groups show members in a child table and support ordering, ungrouping and removal", () => {
  const ui = editor();
  ui.trigger(ui.elements["#iisd-generic-add-group"], "click");
  let group = ui.groupRow("Test group");
  assert.equal(group, undefined);
  assert.match(ui.elements["#iisd-generic-status"].textContent, /Assign a field/);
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
  ui.trigger(group.children[1].children[0], "click");
  const remove = settings.children[4];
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
  const legalAccess = ui.row("Legal Name").children[2].children[0];
  legalAccess.value = "hidden";
  ui.trigger(legalAccess, "change");
  legal.checked = false;
  contacts.checked = true;
  ui.trigger(legal, "change");
  ui.trigger(contacts, "change");
  assert.equal(ui.row("Legal Name"), undefined);
  assert.equal(ui.row("Legacy Guardianship"), undefined);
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

test("demographics preferences hide unavailable fields and restore their settings", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const ui = editor(null, { catalog, legal: "0", contacts: "1" });
  const legal = ui.elements["#iisd-generic-legal-enabled"];
  const contacts = ui.elements["#iisd-generic-contacts-disabled"];
  assert.equal(ui.row("Legal Name"), undefined);
  assert.equal(ui.row("Guardian Email"), undefined);
  assert.equal(ui.row("Father"), undefined);
  assert.equal(ui.groupRow("Legacy Guardianship"), undefined);
  assert.ok(ui.row("DOB"));

  legal.checked = true;
  contacts.checked = false;
  ui.trigger(legal, "change");
  ui.trigger(contacts, "change");
  assert.ok(ui.row("Legal Name"));
  assert.ok(ui.row("Guardian Email"));
  assert.ok(ui.row("Father"));
  assert.ok(ui.groupRow("Legacy Guardianship"));
  const access = ui.row("Father").children[2].children[0];
  access.value = "readOnly";
  ui.trigger(access, "change");

  legal.checked = false;
  contacts.checked = true;
  ui.trigger(legal, "change");
  ui.trigger(contacts, "change");
  assert.equal(ui.row("Legal Name"), undefined);
  assert.equal(ui.groupRow("Legacy Guardianship"), undefined);
  const savedFather = ui.save().pages["student-demographics"].fields
    .find((field) => field.id === "OldGuardianship" && field.rowId === "generalDemoPageTRFather");
  assert.equal(savedFather.mode, "readOnly");
  assert.equal(savedFather.groupId, "group-oldguardianship");
  contacts.checked = false;
  ui.trigger(contacts, "change");
  assert.equal(ui.row("Father").children[2].children[0].value, "readOnly");
});

test("ordering skips unavailable fields without removing their saved configuration", () => {
  const ui = editor(null, { demographics: true, legal: "0", contacts: "1" });
  const before = ui.save().pages["student-demographics"].fields;
  const second = ui.row("Second").children[0].children[0];
  ui.trigger(second, "keydown", { key: "ArrowUp", preventDefault() {} });
  const after = ui.save().pages["student-demographics"].fields;
  assert.deepEqual(after.map((field) => field.id), ["second", "first", "third", "LegalName", "OldGuardianship"]);
  assert.deepEqual(after.filter((field) => ["LegalName", "OldGuardianship"].includes(field.id)),
    before.filter((field) => ["LegalName", "OldGuardianship"].includes(field.id)));
});

test("reordering a group skips unavailable members and preserves their settings", () => {
  const saved = { version: 1, pages: { "student-demographics": {
    groups: [{ id: "g", label: "Group", headerMode: "new", layout: "vertical" }],
    fields: [
      { id: "first", mode: "readWrite", rowClass: "", groupId: "g" },
      { id: "OldGuardianship", mode: "readOnly", rowClass: "", groupId: "g" },
      { id: "second", mode: "readWrite", rowClass: "", groupId: "g" }
    ]
  } } };
  const ui = editor(saved, { demographics: true, contacts: "1" });
  ui.trigger(ui.row("Second").children[0].children[0], "keydown",
    { key: "ArrowUp", preventDefault() {} });
  const fields = ui.save().pages["student-demographics"].fields;
  assert.deepEqual(fields.slice(0, 3).map((field) => field.id), ["second", "OldGuardianship", "first"]);
  assert.equal(fields[1].mode, "readOnly");
  assert.equal(fields[1].groupId, "g");
});

test("configuration reset restores page defaults across visits, reloads and imports", () => {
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

test("student phone group defaults to a created header while saved choices are preserved", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const ui = editor(null, { catalog });
  assert.equal(ui.save().pages["student-demographics"].groups
    .find((group) => group.id === "group-phonenumbewrs").headerMode, "new");
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  const group = ui.groupRow("Phone Numbers");
  ui.trigger(group.children[1].children[0], "click");
  assert.equal(group.children[1].children[1].children[1].children[0].value, "new");

  const saved = { version: 1, pages: { "student-demographics": {
    groups: [{ id: "group-phonenumbewrs", label: "Phone Numbers", headerMode: "existing", layout: "vertical" }],
    fields: [{ id: "PhoneNumbers", rowId: "generalDemoPageTRHomePhone",
      mode: "readOnly", rowClass: "", groupId: "group-phonenumbewrs" }]
  } } };
  assert.equal(editor(saved, { catalog }).save().pages["student-demographics"].groups
    .find((item) => item.id === "group-phonenumbewrs").headerMode, "existing");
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
    assert.equal(ui.groupRow("Phone Numbers"), undefined);
    assert.ok(ui.row("Home Phone").children[3].children[0].children
      .some((option) => option.textContent === "Phone Numbers"));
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
  const group = ui.groupRow("Home Address");
  ui.trigger(group.children[1].children[0], "click");
  const settings = group.children[1].children[1];
  ui.trigger(settings.children[4], "click");
  const saved = ui.save();
  const reloaded = editor(saved, { catalog });
  assert.equal(reloaded.groupRow("Home Address"), undefined);
  assert.equal(reloaded.row("Home Street / Apartment").children[3].children[0].value, "");
  const updated = JSON.parse(JSON.stringify(catalog));
  updated.pages[0].defaultGroups.push({ id: "new-group", label: "New catalog group",
    headerMode: "new", layout: "vertical" });
  const withNewGroup = editor(saved, { catalog: updated });
  assert.equal(withNewGroup.groupRow("New catalog group"), undefined);
  assert.ok(withNewGroup.row("Home Street / Apartment").children[3].children[0].children
    .some((option) => option.value === "new-group"));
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

test("demographics reset excludes registered release defaults and additional Submit buttons", () => {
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
  assert.equal(old.order().includes("Submit button"), false);
  assert.ok(old.groupRow("Identity"));
  assert.equal(old.row("First").children[3].children[0].value, "identity");
});

test("reset displays catalog defaults consistently across visits, reloads and imports", () => {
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
  const access = imported.row("Registered").children[2].children[0];
  access.value = "readOnly";
  imported.trigger(access, "change");
  const edited = imported.save().pages["student-demographics"];
  assert.equal(edited.nativeDefault, undefined);
  assert.equal(edited.fields.find((field) => field.id === "registered").groupId, "identity");
  assert.equal(edited.fields.filter((field) => field.id === "first").length, 2);
});

test("reset displays cataloged student demographics groups with native members", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(scripts, "../generic-page-catalog.json"), "utf8"));
  const page = catalog.pages.find((item) => item.id === "student-demographics");
  const ui = editor(null, { catalog });
  ui.trigger(ui.elements["#iisd-generic-reset"], "click");
  page.defaultGroups.forEach((group) => {
    const expected = page.fields.filter((field) => field.defaultGroupId === group.id)
      .flatMap((field) => field.rowIds && field.rowIds.length > 1
        ? field.rowLabels : [field.label]);
    if (!expected.length) {
      assert.equal(ui.groupRow(group.label), undefined);
      return;
    }
    const members = ui.groupRow(group.label).children[1].children[2].children[1].children;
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
