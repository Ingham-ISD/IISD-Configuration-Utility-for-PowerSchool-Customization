// Run with: node tests/registration-settings.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const scripts = path.join(__dirname, "..", "IISD_Configuration", "web_root", "admin", "iisd_configuration", "scripts");
const registrationSource = fs.readFileSync(path.join(scripts, "registrations.js"), "utf8");
const settingsSource = fs.readFileSync(path.join(scripts, "registration-settings.js"), "utf8");
const manifest = {
  version: 1, plugin: "Vendor", pages: {}, fields: []
};

function setup(saved, responses) {
  const elements = {};
  const requests = [];
  function element(tag) {
    return {
      tag, children: [], events: {}, properties: {}, attributes: {}, value: "", content: "", length: 1,
      empty() { this.children = []; this.content = ""; return this; },
      text(value) { this.content = value; return this; },
      append(...children) { this.children.push(...children); return this; },
      attr(name, value) { this.attributes[name] = value; return this; },
      prop(name, value) { this.properties[name] = value; return this; },
      on(name, callback) { this.events[name] = callback; return this; },
      val(value) { if (arguments.length) { this.value = value; return this; } return this.value; },
      trigger(name, event = {}) { this.events[name](event); }
    };
  }
  function $j(selector) {
    if (selector.startsWith("<")) return element(selector);
    if (!elements[selector]) elements[selector] = element(selector);
    return elements[selector];
  }
  $j("#registration-value").val(saved);
  $j.ajax = function (options) {
    requests.push(options);
    const response = responses(options);
    const api = {
      done(callback) { if (!response.error) callback(response.data); return api; },
      fail(callback) { if (response.error) callback({ status: response.status }, response.error); return api; },
      always(callback) { callback(); return api; }
    };
    return api;
  };
  const context = { window: {}, console, require(dependencies, callback) { callback($j); } };
  vm.runInNewContext(registrationSource, context);
  vm.runInNewContext(settingsSource, context);
  return { elements, requests };
}
function button(row) { return row.children[1]; }
const initial = JSON.stringify({ version: 1, files: ["registration_Existing.json"] });
const app = setup(initial, options => {
  if (options.url === "/ws/cpm/tree") return { data: { folder: { pages: [
    { text: "index.json" }, { text: "../registration_Bad.json" },
    { text: "registration_Vendor.json" }, { text: "registration_Invalid.json" }
  ] } } };
  if (options.url.endsWith("registration_Vendor.json")) return { data: manifest };
  if (options.url.endsWith("registration_Invalid.json")) return { data: { version: 2 } };
  throw new Error("Unexpected request: " + options.url);
});
const e = app.elements;
assert.strictEqual(app.requests.length, 0, "Saved selections should not require CPM at startup");
e["#discover-registrations"].trigger("click");
assert.strictEqual(app.requests[0].data.path, "/admin/iisd_configuration/registrations/");
assert.strictEqual(e["#available-registrations"].children.length, 2);
const [bad, good] = e["#available-registrations"].children;
assert(bad.content.includes("invalid registration"));
button(good).trigger("click");
assert.strictEqual(button(good).properties.disabled, true);
let prevented = false;
e["#registration-form"].trigger("submit", { preventDefault() { prevented = true; } });
assert(!prevented);
assert.deepStrictEqual(JSON.parse(e["#registration-value"].val()).files,
  ["registration_Existing.json", "registration_Vendor.json"]);
button(e["#selected-registrations"].children[1]).trigger("click");
assert.strictEqual(button(good).properties.disabled, false, "Removed items can be added again");
e["#registration-filename"].val("../registration_Vendor.json");
const requestCount = app.requests.length;
e["#check-registration"].trigger("click");
assert.strictEqual(app.requests.length, requestCount, "Unsafe filenames must not be requested");
e["#registration-filename"].val("registration_Vendor.json");
e["#check-registration"].trigger("click");
assert.strictEqual(app.requests.length, requestCount + 1, "Manual checking should fetch the named manifest");
button(e["#available-registrations"].children[2]).trigger("click");
e["#registration-form"].trigger("submit", { preventDefault() { throw new Error("Unexpected block"); } });
assert.deepStrictEqual(JSON.parse(e["#registration-value"].val()).files,
  ["registration_Existing.json", "registration_Vendor.json"]);

const migration = setup("", options => {
  assert(options.url.endsWith("/index.json"));
  return { data: { version: 1, files: ["registration_Existing.json"] } };
});
migration.elements["#registration-form"].trigger("submit", { preventDefault() { throw new Error("Unexpected block"); } });
assert.deepStrictEqual(JSON.parse(migration.elements["#registration-value"].val()).files, ["registration_Existing.json"]);
const failed = setup("", () => ({ error: "error", status: 403 }));
assert(failed.elements["#registration-message"].content.includes("403"));
let blocked = false;
failed.elements["#registration-form"].trigger("submit", { preventDefault() { blocked = true; } });
assert(blocked, "Failure to load the existing index must block saving");
const denied = setup(initial, () => ({ error: "error", status: 403 }));
denied.elements["#discover-registrations"].trigger("click");
assert(denied.elements["#registration-message"].content.includes("403"));
assert.strictEqual(denied.elements["#save-registrations"].properties.disabled, false);
const malformed = setup(initial, () => ({ data: { folder: {} } }));
malformed.elements["#discover-registrations"].trigger("click");
assert(malformed.elements["#registration-message"].content.includes("unexpected file list"));
const corrupt = setup("{bad", () => { throw new Error("Should not request fallback"); });
assert(corrupt.elements["#registration-message"].content.includes("invalid JSON"));
assert.notStrictEqual(corrupt.elements["#save-registrations"].properties.disabled, false);
console.log("Registration settings checks passed.");
