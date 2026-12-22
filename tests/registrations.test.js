// Run with: node tests/registrations.test.js
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const main = path.join(root, "IISD_Configuration", "web_root/admin/iisd_configuration");
const context = { window: {}, console };
for (const name of ["registrations.js", "generic-pages.js"]) {
  vm.runInNewContext(fs.readFileSync(path.join(main, "scripts", name), "utf8"), context);
}
const loader = context.window.IISDGenericRegistrations;
const api = context.window.IISDGenericPages;
const catalog = JSON.parse(fs.readFileSync(path.join(main, "generic-page-catalog.json"), "utf8"));
const index = JSON.parse(fs.readFileSync(path.join(main, "registrations/index.json"), "utf8"));
const ids = new Set();
const manifests = [];
for (const plugin of ["IISD_Staff_Extensions", "IISD_Student_Extensions"]) {
  const packageRoot = path.join(root, plugin, "web_root");
  const filename = `registration_${plugin}.json`;
  const registration = JSON.parse(fs.readFileSync(path.join(packageRoot,
    "admin/iisd_configuration/registrations", filename), "utf8"));
  loader.validateManifest(registration, filename);
  assert(index.files.includes(filename));
  const rows = new Set();
  for (const field of registration.fields) {
    assert(!ids.has(field.id), `Duplicate field ID: ${field.id}`);
    ids.add(field.id);
    for (const [page, row] of Object.entries(field.rows)) {
      assert(!rows.has(`${page}:${row}`), `Duplicate row: ${page}:${row}`);
      rows.add(`${page}:${row}`);
      const fragment = fs.readFileSync(path.join(packageRoot, registration.pages[page]), "utf8");
      assert(fragment.includes(`id="${row}"`), `Missing row ${row} in ${page}`);
    }
  }
  manifests.push({ filename, data: registration });
}
api.validateCatalog(catalog);
for (const page of catalog.pages.filter((item) => !item.settingsOnly)) {
  const errors = loader.merge(manifests, page.id, api.registrationDefinition(page), []);
  assert.equal(errors.length, 0, `${page.id}: ${errors.join(" ")}`);
  const fields = api.fieldsForPage(page, manifests);
  for (const entry of manifests) {
    for (const registered of entry.data.fields.filter((field) => field.rows[page.id])) {
      const builtin = page.fields.find((field) => field.registrationId === registered.id);
      assert.equal(fields.filter((field) => field.id === registered.id).length, builtin ? 0 : 1,
        `${page.id}: expected field ${registered.id} exactly once`);
    }
  }
}
console.log("Registration manifest checks passed.");
