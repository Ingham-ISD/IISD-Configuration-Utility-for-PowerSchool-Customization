// Run with: cscript //nologo tests\teacher-student-504.test.js
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));

function read(relativePath) {
  return fso.OpenTextFile(fso.BuildPath(root, relativePath), 1).ReadAll();
}

function assert(value, message) {
  if (!value) throw new Error(message);
}

var page = read("IISD_Student_Extensions\\web_root\\teachers\\studentpages\\504.html");
var fragment = read("IISD_Student_Extensions\\web_root\\teachers\\studentpages\\504.iisd_configuration.content.footer.txt");
var settings = read("IISD_Configuration\\web_root\\admin\\iisd_configuration\\teacherportal\\settings_student_504.html");
var definition = read("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\teacher-student-504-definition.js");
var catalog = read("IISD_Configuration\\pagecataloging\\iisdConfiguration.json");
var registration = read("IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json");

assert(page.indexOf("<title>504</title>") !== -1, "504 page title is missing");
assert(page.indexOf("~[wc:teachers_header_fr_css]") !== -1, "Teacher header is missing");
assert(page.indexOf("~[wc:teachers_footer_fr_css]") !== -1, "Teacher footer is missing");
assert(fragment.indexOf("iisd-teacher-student-504-config") !== -1 &&
  fragment.indexOf("iisd_teacher_student_504_config") !== -1,
  "504 fragment must load its separate preference");
assert(fragment.indexOf("teacher-student-504-definition.js") !== -1 &&
  fragment.indexOf("registrations.js") !== -1 &&
  fragment.indexOf("student-edit.js") !== -1,
  "504 fragment must load the shared runtime");
assert(fragment.indexOf("iisd-extension-templates") !== -1 &&
  fragment.indexOf("<tr") !== -1 &&
  fragment.indexOf(">CEP</label>") === -1 &&
  fragment.indexOf("~[text:iisd_student_extensions.html.teachers_studentpages.504.cep]") !== -1,
  "504 fragment must retain field rows and use MessageKey labels");
assert(page.indexOf('id="iisd-configuration-table"') !== -1,
  "504 page must provide the empty reorder table");
assert(fragment.match(/<tr\b/g).length === 22,
  "504 fragment must register all 22 field rows");
assert(registration.indexOf('"teacher-student-504"') !== -1 &&
  registration.indexOf('"iisd.student.504.iep_acc15"') !== -1 &&
  registration.indexOf('"iisd.student.504.cep"') !== -1,
  "504 page must register every field through the student registration catalog");
assert(definition.indexOf("studentFields: []") !== -1 &&
  definition.indexOf("makeDefaultConfig") !== -1,
  "504 definition must build mappings from registered student fields");
assert(settings.indexOf('name="[pref]iisd_teacher_student_504_config"') !== -1 &&
  settings.indexOf('name="[pref]iisd_teacher_student_504_registrations"') !== -1,
  "504 settings page must publish its preference and registration snapshot");
assert(definition.indexOf('registrationPage: "teacher-student-504"') !== -1 &&
  definition.indexOf("teacherFields: []") !== -1 &&
  definition.indexOf("extensionFields: []") !== -1,
  "504 definition must be separate and contain no plugin field catalog");
assert(catalog.indexOf("iisd-config-settings-teacher-student-504") !== -1 &&
  catalog.indexOf("/admin/iisd_configuration/teacherportal/settings_student_504.html") !== -1,
  "504 settings page must be present in navigation");
assert(registration.indexOf('"teacher-student-504"') !== -1 &&
  registration.indexOf("/teachers/studentpages/504.iisd_configuration.content.footer.txt") !== -1,
  "504 page must have registration metadata");
assert(settings.indexOf('data-iisd-module="teacher-504"') !== -1 &&
  settings.indexOf('id="export-config"') !== -1 &&
  settings.indexOf('id="import-config"') !== -1 &&
  settings.indexOf("settings-import-export.js") !== -1 &&
  settings.indexOf("student-settings.js") !== -1,
  "504 settings page must initialize submit and configuration controls");

WScript.Echo("Teacher student page 504 integration checks passed.");
