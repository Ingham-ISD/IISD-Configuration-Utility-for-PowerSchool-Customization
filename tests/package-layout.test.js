// Run with: node tests/package-layout.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const packages = ["IISD_Configuration", "IISD_Staff_Extensions", "IISD_Student_Extensions"];
const keysByPackage = {};
const allKeys = new Set();
const keyPrefixes = {
  IISD_Configuration: "iisd_configuration",
  IISD_Staff_Extensions: "iisd_staff_extensions",
  IISD_Student_Extensions: "iisd_student_extensions"
};

function read(packageName, relativePath) {
  return fs.readFileSync(path.join(root, packageName, relativePath), "utf8");
}

for (const packageName of packages) {
  assert(read(packageName, "plugin.xml").includes(`name="${packageName.replace(/_/g, " ")}"`));
  const keyPrefix = keyPrefixes[packageName];
  const keys = new Set();
  for (const line of read(packageName, `MessageKeys/${keyPrefix}.US_en.properties`).split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const key = line.slice(0, line.indexOf("="));
    assert(!allKeys.has(key), `Duplicate MessageKey: ${key}`);
    if (packageName !== "IISD_Configuration") {
      assert(new RegExp(`^${keyPrefix}\\.html\\.[a-z0-9_]+\\.[a-z0-9_]+\\.[a-z0-9_.]+$`).test(key),
        `Nonconforming page MessageKey: ${key}`);
    }
    keys.add(key);
    allKeys.add(key);
  }
  keysByPackage[packageName] = keys;
}

const catalog = JSON.parse(read("IISD_Configuration", "pagecataloging/iisdConfiguration.json"));
function checkCatalog(pages) {
  for (const page of pages) {
    assert(keysByPackage.IISD_Configuration.has(page.title), `Missing catalog MessageKey: ${page.title}`);
    const version = page.version.split(".").map(Number);
    assert(version[0] > 26 || (version[0] === 26 &&
      (version[1] > 12 || (version[1] === 12 && version[2] > 101))),
      `${page.htmlID}: catalog version must advance to refresh installed menu entries`);
    if (page.children) checkCatalog(page.children);
  }
}
checkCatalog(catalog.pages);
const adminPortalPages = catalog.pages[0].children.filter(page =>
  typeof page.pageURL === "string" && /^\/admin\/iisd_configuration\/adminportal\/[^/]+\.html$/.test(page.pageURL));
assert.strictEqual(adminPortalPages.length, 5, "All settings pages must be cataloged under adminportal");
for (const page of adminPortalPages) {
  assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", page.pageURL.slice(1))),
    `Missing admin portal page: ${page.pageURL}`);
}
assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", "admin", "iisd_configuration", "registrations.html")),
  "The registrations page must remain outside adminportal");
const teacherPortalPages = catalog.pages[1].children.filter(page =>
  typeof page.pageURL === "string" && /^\/admin\/iisd_configuration\/teacherportal\/[^/]+\.html$/.test(page.pageURL));
assert.strictEqual(teacherPortalPages.length, 2, "Both teacher portal settings pages must be cataloged");
for (const page of teacherPortalPages) {
  assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", page.pageURL.slice(1))),
    `Missing teacher portal page: ${page.pageURL}`);
}

const staffRegistration = JSON.parse(read("IISD_Staff_Extensions",
  "web_root/admin/iisd_configuration/registrations/registration_IISD_Staff_Extensions.json"));
for (const page of ["new", "edit"]) {
  const fragment = `/admin/faculty/${page}.iisd_staff_extensions.content.footer.txt`;
  assert.strictEqual(staffRegistration.pages[`staff-${page}`], fragment);
  assert(fs.existsSync(path.join(root, "IISD_Staff_Extensions", "web_root", fragment)));
}

for (const [packageName, files] of [
  ["IISD_Configuration", [
    "admin/faculty/edit.iisd_configuration.content.footer.txt",
    "admin/faculty/new.iisd_configuration.content.footer.txt",
    "admin/students/generaldemographics.iisd_configuration.content.footer.txt",
    "admin/students/edittransfer1.iisd_configuration.content.footer.txt",
    "admin/students/emergency.iisd_configuration.content.footer.txt"
  ]],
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
  const keyPrefix = keyPrefixes[packageName];
  for (const file of files) {
    const fragment = read(packageName, `web_root/${file}`);
    for (const match of fragment.matchAll(/~\[text:(iisd_(?:configuration|staff_extensions|student_extensions)\.[^\]]+)\]/g)) {
      assert(match[1].startsWith(`${keyPrefix}.`), `${file}: incorrect label namespace ${match[1]}`);
      assert(keysByPackage[packageName].has(match[1]), `${file}: missing local label ${match[1]}`);
    }
    for (const match of fragment.matchAll(/<script src="(\/admin\/iisd_configuration\/[^"?]+)/g)) {
      assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", match[1])),
        `${file}: missing shared script ${match[1]}`);
    }
    if (packageName !== "IISD_Configuration") {
      assert(!/staff-edit\.js|student-edit\.js|iisd_configuration_styles/.test(fragment),
        `${file}: main page runtime and styles must be owned by IISD_Configuration`);
    }
  }
}

for (const [file, preference, definition] of [
  ["admin/faculty/edit.iisd_configuration.content.footer.txt", "iisd_staff_demographics_config", "staff-demographics-definition.js"],
  ["admin/faculty/new.iisd_configuration.content.footer.txt", "iisd_staff_demographics_config", "staff-demographics-definition.js"],
  ["admin/students/generaldemographics.iisd_configuration.content.footer.txt", "iisd_student_demographics_config", "student-demographics-definition.js"],
  ["admin/students/edittransfer1.iisd_configuration.content.footer.txt", "iisd_student_edittransfer1_config", "student-edittransfer1-definition.js"],
  ["admin/students/emergency.iisd_configuration.content.footer.txt", "iisd_student_emergency_config", "student-emergency-definition.js"]
]) {
  const fragment = read("IISD_Configuration", `web_root/${file}`);
  assert(fragment.includes(`~[pref:${preference}]`) &&
    fragment.includes("~[pref:iisd_registration_index]") &&
    fragment.includes(definition) &&
    fragment.includes(preference.startsWith("iisd_staff") ? "staff-edit.js" : "student-edit.js"),
    `${file}: main page fragment must expose its preference and load the matching runtime`);
  assert(fragment.indexOf("group-layout.js") !== -1 &&
    fragment.indexOf("group-layout.js") < fragment.indexOf(preference.startsWith("iisd_staff") ? "staff-edit.js" : "student-edit.js"),
    `${file}: horizontal group layout must load before the runtime`);
}

for (const name of ["staff_demographics", "student_demographics", "student_edittransfer1", "student_emergency"]) {
  assert(read("IISD_Configuration", `web_root/admin/iisd_configuration/adminportal/settings_${name}.html`)
    .includes("~[pref:iisd_registration_index]"), `${name}: settings must expose the registration preference`);
}

const teacherPortalFragment = read("IISD_Student_Extensions",
  "web_root/teachers/studentpages/demo.iisd_configuration.content.footer.txt");
assert(teacherPortalFragment.includes('id="iisd-teacher-registration-snapshot"') &&
  teacherPortalFragment.includes("~[pref:iisd_teacher_student_demo_registrations]") &&
  read("IISD_Configuration", "web_root/admin/iisd_configuration/teacherportal/settings_student_demo.html")
    .includes('name="[pref]iisd_teacher_student_demo_registrations"'),
  "Admin teacher settings must publish the registration snapshot consumed in the teacher portal");
for (const match of teacherPortalFragment.matchAll(/<script src="(\/admin\/iisd_configuration\/[^"?]+)/g)) {
  assert(fs.existsSync(path.join(root, "IISD_Configuration", "web_root", match[1])),
    `Teacher portal fragment: missing shared script ${match[1]}`);
}
for (const match of teacherPortalFragment.matchAll(/~\[text:(iisd_student_extensions\.[^\]]+)\]/g)) {
  assert(keysByPackage.IISD_Student_Extensions.has(match[1]),
    `Teacher portal fragment: missing student extension label ${match[1]}`);
  assert(match[1].startsWith("iisd_student_extensions.html.teachers_studentpages.demo."),
    `Teacher portal fragment: nonconforming MessageKey ${match[1]}`);
}

const teacher504Fragment = read("IISD_Student_Extensions",
  "web_root/teachers/studentpages/504.iisd_configuration.content.footer.txt");
assert(teacher504Fragment.includes("~[pref:iisd_teacher_student_504_config]") &&
  read("IISD_Configuration", "web_root/admin/iisd_configuration/teacherportal/settings_student_504.html")
    .includes('name="[pref]iisd_teacher_student_504_config"'),
  "504 teacher settings must publish the preference consumed by the teacher portal");
assert(/<tr\b[^>]*>/i.test(teacher504Fragment),
  "504 teacher fragment must retain its field template rows");
for (const match of teacher504Fragment.matchAll(/~\[text:(iisd_student_extensions\.[^\]]+)\]/g)) {
  assert(keysByPackage.IISD_Student_Extensions.has(match[1]),
    `504 teacher fragment: missing student extension label ${match[1]}`);
  assert(match[1].startsWith("iisd_student_extensions.html.teachers_studentpages.504."),
    `504 teacher fragment: nonconforming MessageKey ${match[1]}`);
}

assert(fs.existsSync(path.join(root, "IISD_Staff_Extensions/user_schema_root/U_IISD_Teachers.xml")));
assert(fs.existsSync(path.join(root, "IISD_Student_Extensions/user_schema_root/U_IISD_Students.xml")));
assert(!fs.existsSync(path.join(root, "IISD_Configuration/user_schema_root")));
console.log("Package layout checks passed.");
