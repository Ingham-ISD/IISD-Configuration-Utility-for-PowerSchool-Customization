// Run with: node --test tests/generic/generic-runtime.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname,
  "../../IISD_Configuration/web_root/admin/iisd_configuration/scripts/generic-runtime.js"), "utf8");

function run(options) {
  const state = { cleanup: 0, applied: 0, errors: [] };
  const pageId = options.pageId || "sample";
  const selected = options.config || { version: 1, pages: { [pageId]: {
    fields: [{ id: "field", mode: "readWrite", rowClass: "" }]
  } } };
  function $j(selector) {
    if (typeof selector === "function") { selector(); return; }
    if (selector === "#iisd-generic-runtime-config") {
      return { length: options.missing ? 0 : 1, val: () => JSON.stringify(selected) };
    }
    if (selector === "#iisd-generic-teacher-snapshot") {
      return { length: options.missing ? 0 : 1, val: () => options.snapshotText ||
        JSON.stringify(options.snapshot) };
    }
    if (selector === "table.iisd-extension-templates") {
      return { remove() { state.cleanup += 1; } };
    }
    if (selector === "<p>") {
      return { attr() { return this; }, text(message) { state.errors.push(message); return this; },
        prependTo() { return this; } };
    }
    throw new Error("Unexpected selector: " + selector);
  }
  $j.ajax = function () {
    if (options.onAjax) options.onAjax();
    return { done(callback) {
      callback({ pages: [{ id: pageId, path: "/admin/sample.html", settingsOnly: options.settingsOnly }] });
      return this;
    }, fail() { return this; } };
  };
  const window = {
    location: { pathname: options.teacher ? "/teachers/studentpages/demo.html" :
      options.unmatched ? "/other.html" : "/admin/sample.html" },
    IISDGenericPages: {
      validateCatalog() {},
      registrationDefinition(page) {
        return { fields: page.id.startsWith("staff-") ? [["title", "Title"]] : [],
          studentFields: [], extensionFields: [] };
      },
      parseConfig(value) {
        if (options.invalid) throw new Error("Invalid configuration.");
        return JSON.parse(value);
      },
      fieldsForPage() { return []; },
      defaultConfigForPage(page, fields, nativeOnly) {
        if (options.onDefaults) options.onDefaults(page, nativeOnly);
        return { fields: [{ id: "default", mode: "readOnly", rowClass: "" }] };
      },
      apply($, page, fields, layout, preserveOrder) {
        state.applied += 1;
        if (options.onApply) options.onApply(layout, preserveOrder);
        if (options.applyError) throw new Error("Missing row.");
      }
    },
    IISDGenericRegistrations: {
      merge() { return options.registrationError ? ["Registration error."] : []; },
      load($, page, definition, mappings, callback) {
        if (options.onLoad) options.onLoad(page, definition);
        callback(options.registrationError ? ["Registration error."] : [], []);
      }
    }
  };
  vm.runInNewContext(source, {
    window, console: { error() {} },
    require(modules, callback) { callback($j); }
  });
  return state;
}

test("teacher runtime uses published metadata and read-only defaults without admin requests", () => {
    const page = { id: "teacher-demo", section: "teacher", path: "/teachers/studentpages/demo.html" };
    const snapshot = { version: 1, catalog: { version: 1, pages: [page] },
      registrations: { "teacher-demo": [] }, config: { version: 1, pages: {} } };
    let applied;
    const state = run({ teacher: true, snapshot, onAjax() { throw new Error("Unexpected admin request"); },
      onApply(layout) { applied = layout; } });
    assert.equal(state.applied, 1);
    assert.equal(state.cleanup, 1);
    assert.equal(applied.fields[0].mode, "readOnly");
    snapshot.config.pages["teacher-demo"] = { fields: [], nativeDefault: true };
    run({ teacher: true, snapshot, onApply(layout) { assert.equal(layout.fields[0].id, "default"); } });
    snapshot.config.pages["teacher-demo"] = { fields: [{ id: "saved", mode: "hidden", rowClass: "" }] };
    run({ teacher: true, snapshot, onApply(layout) { assert.equal(layout.fields[0].mode, "hidden"); } });
});

test("teacher runtime reports missing or invalid snapshots and rejects submit buttons", () => {
    const page = { id: "teacher-demo", section: "teacher", path: "/teachers/studentpages/demo.html" };
    const snapshot = { version: 1, catalog: { version: 1, pages: [page] },
      registrations: { "teacher-demo": [] }, config: { version: 1, pages: {
        "teacher-demo": { fields: [{ id: "submit", type: "submit" }] }
      } } };
    [{ missing: true }, { snapshotText: "not json" }, { snapshot, registrationError: true }, { snapshot }]
      .forEach((options) => {
        const state = run({ teacher: true, ...options });
        assert.equal(state.applied, 0);
        assert.equal(state.cleanup, 1);
        assert.equal(state.errors.length, 1);
      });
});

test("managed pages remove unselected templates after success and when no layout is saved", () => {
  assert.deepEqual(run({}), { cleanup: 1, applied: 1, errors: [] });
  assert.deepEqual(run({ config: { version: 1, pages: {} } }), { cleanup: 1, applied: 0, errors: [] });
  assert.deepEqual(run({ config: { version: 1, pages: { sample: { fields: [] } } } }),
    { cleanup: 1, applied: 0, errors: [] });
  assert.deepEqual(run({ unmatched: true }), { cleanup: 0, applied: 0, errors: [] });
  assert.deepEqual(run({ settingsOnly: true }), { cleanup: 0, applied: 0, errors: [] });
});

test("reset staff and student layouts apply native defaults without reordering", () => {
  ["staff-edit", "student-demographics"].forEach((pageId) => {
    let loaded = false;
    let applied;
    let nativeOnly;
    let preserveOrder;
    const state = run({ pageId,
      config: { version: 1, pages: { [pageId]: { fields: [], nativeDefault: true } } },
      onLoad() { loaded = true; },
      onDefaults(page, native) { nativeOnly = native; },
      onApply(layout, preserve) { applied = layout; preserveOrder = preserve; }
    });
    assert.equal(loaded, true);
    assert.equal(state.applied, 1);
    assert.equal(state.cleanup, 1);
    assert.equal(applied.fields[0].id, "default");
    assert.equal(nativeOnly, true);
    assert.equal(preserveOrder, true);
    assert.deepEqual(state.errors, []);
  });
  const failure = run({ pageId: "staff-edit", registrationError: true,
    config: { version: 1, pages: { "staff-edit": { fields: [], nativeDefault: true } } } });
  assert.equal(failure.applied, 0);
  assert.equal(failure.cleanup, 1);
  assert.equal(failure.errors.length, 1);
});

test("reset teacher demographics uses native order while 504 keeps registered defaults", () => {
  ["teacher-student-demo", "teacher-student-504"].forEach((pageId) => {
    const page = { id: pageId, section: "teacher", path: "/teachers/studentpages/demo.html" };
    const snapshot = { version: 1, catalog: { version: 1, pages: [page] },
      registrations: { [pageId]: [] }, config: { version: 1, pages: {
        [pageId]: { fields: [], nativeDefault: true }
      } } };
    let nativeOnly;
    let preserveOrder;
    const state = run({ teacher: true, snapshot,
      onDefaults(selected, native) { nativeOnly = native; },
      onApply(layout, preserve) { preserveOrder = preserve; }
    });
    assert.equal(state.applied, 1);
    assert.equal(nativeOnly, pageId !== "teacher-student-504");
    assert.equal(preserveOrder, pageId !== "teacher-student-504");
  });
});

test("staff runtime loads registrations using the selected page and native definitions", () => {
  ["staff-new", "staff-edit"].forEach((pageId) => {
    let loaded = false;
    const state = run({ pageId, onLoad(page, definition) {
      loaded = true;
      assert.equal(page, pageId);
      assert.equal(definition.fields[0][0], "title");
    } });
    assert.equal(loaded, true);
    assert.equal(state.applied, 1);
    assert.deepEqual(state.errors, []);
  });
});

test("managed pages remove templates and report configuration, registration, and layout errors", () => {
  [{ missing: true }, { invalid: true }, { registrationError: true }, { applyError: true }].forEach((options) => {
    const state = run(options);
    assert.equal(state.cleanup, 1);
    assert.equal(state.errors.length, 1);
  });
});
