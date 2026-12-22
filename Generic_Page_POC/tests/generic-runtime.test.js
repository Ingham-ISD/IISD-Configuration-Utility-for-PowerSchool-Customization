// Run with: node --test tests/generic-runtime.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname,
  "../web_root/admin/iisd_generic_poc/scripts/generic-runtime.js"), "utf8");

function run(options) {
  const state = { cleanup: 0, applied: 0, errors: [] };
  const selected = options.config || { version: 1, pages: { sample: {
    fields: [{ id: "field", mode: "readWrite", rowClass: "" }]
  } } };
  function $j(selector) {
    if (typeof selector === "function") { selector(); return; }
    if (selector === "#iisd-generic-runtime-config") {
      return { length: options.missing ? 0 : 1, val: () => JSON.stringify(selected) };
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
    return { done(callback) {
      callback({ pages: [{ id: "sample", path: "/admin/sample.html", settingsOnly: options.settingsOnly }] });
      return this;
    }, fail() { return this; } };
  };
  const window = {
    location: { pathname: options.unmatched ? "/other.html" : "/admin/sample.html" },
    IISDGenericPages: {
      validateCatalog() {},
      parseConfig(value) {
        if (options.invalid) throw new Error("Invalid configuration.");
        return JSON.parse(value);
      },
      fieldsForPage() { return []; },
      apply() { state.applied += 1; if (options.applyError) throw new Error("Missing row."); }
    },
    IISDGenericRegistrations: {
      load($, page, definition, mappings, callback) {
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

test("managed pages remove unselected templates after success and when no layout is saved", () => {
  assert.deepEqual(run({}), { cleanup: 1, applied: 1, errors: [] });
  assert.deepEqual(run({ config: { version: 1, pages: {} } }), { cleanup: 1, applied: 0, errors: [] });
  assert.deepEqual(run({ config: { version: 1, pages: { sample: { fields: [], nativeDefault: true } } } }),
    { cleanup: 1, applied: 0, errors: [] });
  assert.deepEqual(run({ unmatched: true }), { cleanup: 0, applied: 0, errors: [] });
  assert.deepEqual(run({ settingsOnly: true }), { cleanup: 0, applied: 0, errors: [] });
});

test("managed pages remove templates and report configuration, registration, and layout errors", () => {
  [{ missing: true }, { invalid: true }, { registrationError: true }, { applyError: true }].forEach((options) => {
    const state = run(options);
    assert.equal(state.cleanup, 1);
    assert.equal(state.errors.length, 1);
  });
});
