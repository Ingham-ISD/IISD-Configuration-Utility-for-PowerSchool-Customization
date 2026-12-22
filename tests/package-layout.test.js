// Run with: node tests/package-layout.test.js
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const packages = ["IISD_Configuration", "IISD_Staff_Extensions", "IISD_Student_Extensions"];
const keysByPackage = {};
const allKeys = new Set();
function read(packageName, relativePath) {
  return fs.readFileSync(path.join(root, packageName, relativePath), "utf8");
}

for (const name of packages) {
  const prefix = name.toLowerCase();
  assert(read(name, "plugin.xml").includes(`name="${name.replace(/_/g, " ")}"`));
  const keys = new Set();
  for (const line of read(name, `MessageKeys/${prefix}.US_en.properties`).split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const key = line.slice(0, line.indexOf("="));
    assert(!allKeys.has(key), `Duplicate MessageKey: ${key}`);
    if (name !== "IISD_Configuration") {
      assert(new RegExp(`^${prefix}\\.html\\.[a-z0-9_]+\\.[a-z0-9_]+\\.[a-z0-9_.]+$`).test(key),
        `Nonconforming page MessageKey: ${key}`);
    }
    keys.add(key);
    allKeys.add(key);
  }
  keysByPackage[name] = keys;
}

const catalog = JSON.parse(read("IISD_Configuration", "pagecataloging/iisdConfiguration.json"));
assert.equal(catalog.pages.length, 1);
const nav = catalog.pages[0];
assert.equal(nav.parentHTMLID, "navSystemManagementCustomizations");
assert.equal(nav.pageURL, "/admin/iisd_configuration/generic-settings.html");
assert.equal(nav.districtLevelContext, 0);
assert(keysByPackage.IISD_Configuration.has(nav.title));
assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", nav.pageURL)));

const runtimeScripts = ["registrations.js", "generic-pages.js", "group-layout.js", "generic-runtime.js"];
const adminFragments = [
  "admin/faculty/edit.iisd_configuration.content.footer.txt",
  "admin/faculty/new.iisd_configuration.content.footer.txt",
  "admin/students/generaldemographics.iisd_configuration.content.footer.txt",
  "admin/students/edittransfer1.iisd_configuration.content.footer.txt",
  "admin/students/emergency.iisd_configuration.content.footer.txt"
];
function checkRuntime(fragment, file, preference) {
  assert(fragment.includes(`~[pref:${preference}]`), `${file}: missing runtime preference`);
  let previous = -1;
  for (const script of runtimeScripts) {
    const index = fragment.indexOf(`/admin/iisd_configuration/scripts/${script}?v=`);
    assert(index > previous, `${file}: missing or out-of-order ${script}`);
    assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", "admin", "iisd_configuration", "scripts", script)));
    previous = index;
  }
  assert(!/staff-edit\.js|student-edit\.js|teacher-student-.*-definition\.js/.test(fragment),
    `${file}: legacy runtime must not run with the generic runtime`);
}
for (const file of adminFragments) {
  const fragment = read("IISD_Configuration", `web_root/${file}`);
  checkRuntime(fragment, file, "iisd_generic_page_config");
  assert(fragment.includes("~[pref:iisd_registration_index]"), `${file}: missing registration preference`);
}
for (const page of ["demo", "504"]) {
  const file = `teachers/studentpages/${page}.iisd_configuration.content.footer.txt`;
  const fragment = read("IISD_Student_Extensions", `web_root/${file}`);
  checkRuntime(fragment, file, "iisd_generic_teacher_snapshot");
  assert(fragment.includes("iisd-extension-templates"), `${file}: missing provider templates`);
  for (const match of fragment.matchAll(/~\[text:(iisd_student_extensions\.[^\]]+)\]/g)) {
    assert(keysByPackage.IISD_Student_Extensions.has(match[1]), `${file}: missing label ${match[1]}`);
  }
}
const demo = read("IISD_Student_Extensions", "web_root/teachers/studentpages/demo.iisd_configuration.content.footer.txt");
assert(demo.includes('id="iisd-teacher-label-studentName"'), "Teacher localized labels must be retained");
assert(read("IISD_Student_Extensions", "web_root/admin/students/district/home.iisd_student_extensions.content.footer.txt")
  .includes("~[pref:iisd_student_district_home_act_writing]"), "District Home provider must retain its preference");

for (const [name, files] of [
  ["IISD_Staff_Extensions", [
    "admin/faculty/edit.iisd_staff_extensions.content.footer.txt",
    "admin/faculty/new.iisd_staff_extensions.content.footer.txt"
  ]],
  ["IISD_Student_Extensions", [
    "admin/students/generaldemographics.iisd_student_extensions.content.footer.txt",
    "admin/students/edittransfer1.iisd_student_extensions.content.footer.txt",
    "admin/students/emergency.iisd_student_extensions.content.footer.txt",
    "admin/students/district/home.iisd_student_extensions.content.footer.txt"
  ]]
]) {
  for (const file of files) {
    const fragment = read(name, `web_root/${file}`);
    for (const match of fragment.matchAll(/~\[text:(iisd_(?:configuration|staff_extensions|student_extensions)\.[^\]]+)\]/g)) {
      assert(match[1].startsWith(`${name.toLowerCase()}.`), `${file}: incorrect label namespace`);
      assert(keysByPackage[name].has(match[1]), `${file}: missing label ${match[1]}`);
    }
    assert(!/generic-runtime\.js|staff-edit\.js|student-edit\.js/.test(fragment),
      `${file}: admin provider fragments must not load a main runtime`);
  }
}

const student = JSON.parse(read("IISD_Student_Extensions",
  "web_root/admin/iisd_configuration/registrations/registration_IISD_Student_Extensions.json"));
const staff = JSON.parse(read("IISD_Staff_Extensions",
  "web_root/admin/iisd_configuration/registrations/registration_IISD_Staff_Extensions.json"));
for (const [manifest, name] of [[student, "IISD_Student_Extensions"], [staff, "IISD_Staff_Extensions"]]) {
  for (const fragment of Object.values(manifest.pages)) {
    assert(fs.existsSync(path.join(root, name, "web_root", fragment)), `Missing provider fragment: ${fragment}`);
  }
}
for (const page of ["demo", "504"]) {
  const fragment = read("IISD_Student_Extensions",
    `web_root/teachers/studentpages/${page}.iisd_configuration.content.footer.txt`);
  for (const field of student.fields.filter((item) => item.rows[`teacher-student-${page}`])) {
    assert(fragment.includes(`id="${field.rows[`teacher-student-${page}`]}"`), `${page}: missing ${field.id} row`);
  }
}
assert(fs.existsSync(path.join(root, "IISD_Staff_Extensions/user_schema_root/U_IISD_Teachers.xml")));
assert(fs.existsSync(path.join(root, "IISD_Student_Extensions/user_schema_root/U_IISD_Students.xml")));
assert(!fs.existsSync(path.join(root, "IISD_Configuration/user_schema_root")));
console.log("Package layout checks passed.");
