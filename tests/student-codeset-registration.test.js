// Run with: cscript //nologo tests\student-codeset-registration.test.js
if (!Array.isArray) Array.isArray = function (x) { return Object.prototype.toString.call(x) === "[object Array]"; };
if (!Array.prototype.forEach) Array.prototype.forEach = function (f) { for (var i = 0; i < this.length; i++) f(this[i], i); };
if (!Array.prototype.some) Array.prototype.some = function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i)) return true; return false; };
if (!Array.prototype.filter) Array.prototype.filter = function (f) { var a = []; this.forEach(function (x, i) { if (f(x, i)) a.push(x); }); return a; };
if (!Object.keys) Object.keys = function (x) { var a = []; for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k)) a.push(k); return a; };
if (!Object.create) Object.create = function () { return {}; };
if (!String.prototype.trim) String.prototype.trim = function () { return this.replace(/^\s+|\s+$/g, ""); };
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
function read(path) { return fso.OpenTextFile(fso.BuildPath(root, path), 1).ReadAll(); }
function assert(value, message) { if (!value) throw new Error(message); }
var window = {};
eval(read("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\registrations.js"));
var manifest = eval("(" + read("IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json") + ")");
var fragment = read("IISD_Student_Extensions\\web_root\\admin\\students\\generaldemographics.iisd_student_extensions.content.footer.txt");
function definition() { return { fields: [], studentFields: [], extensionFields: [] }; }
function merge(data, target, page) {
  return window.IISDGenericRegistrations.merge([{ filename: "registration_IISD_Student_Extensions.json", data: data }],
    page || "student-demographics", target, []);
}
var target = definition();
assert(!merge(manifest, target).length && target.codeSets.length === 2,
  "Student demographics must receive both registered option sources");
for (var i = 0; i < target.codeSets.length; i++) {
  var entry = target.codeSets[i];
  assert(fragment.indexOf('id="' + entry.optionsId + '"') !== -1, "Registered options must exist in the fragment");
  if (entry.optionsKind === "codeset") {
    assert(fragment.indexOf("codetype=" + entry.codeType + ";") !== -1, "The registered CodeType must match the fragment");
  }
}
assert(window.IISDGenericRegistrations.findCodeSet(target, { source: "student", field: "HOME_ROOM" }).optionsKind === "datalist",
  "Student field lookup must be case insensitive");
assert(window.IISDGenericRegistrations.findCodeSet(target, { source: "extension", table: "s_mi_stu_gc_x", field: "IMMCountryOfBirth" }).codeType === "Country",
  "Extension field lookup must use registered names");
assert(!window.IISDGenericRegistrations.findCodeSet(target, { source: "student", field: "unknown" }),
  "Unregistered fields must not acquire an option source");
target = definition();
assert(!merge(manifest, target, "student-emergency").length && !target.codeSets.length,
  "Demographics option sources must not activate on another page");

var vendor = {
  version: 1, plugin: "IISD_Student_Extensions",
  pages: { "student-demographics": "/admin/students/generaldemographics.vendor.content.footer.txt" },
  fields: [{ id: "vendor.field", label: "Vendor", source: "extension", field: "Favorite",
    table: "U_VENDOR", dbTableName: "U_VENDOR_DATA", coreTable: "Students",
    rows: { "student-demographics": "iisdExtension_u_vendor_favorite" } }],
  codeSets: [{ page: "student-demographics", key: "vendor_choice", source: "extension",
    table: "U_VENDOR", field: "Favorite", optionsId: "vendor-options", optionsKind: "codeset", codeType: "Vendor Choices" }]
};
target = definition();
assert(!merge(vendor, target).length && target.codeSets.length === 1 &&
  window.IISDGenericRegistrations.findCodeSet(target, { source: "extension", table: "u_vendor_data", field: "favorite" }).codeType === "Vendor Choices",
  "A provider-defined CodeSet and legacy database table name must work without built-in field names");
vendor.codeSets[0].optionsKind = "unknown";
assert(merge(vendor, definition()).length, "Unknown option sources must be rejected");
vendor.codeSets[0].optionsKind = "codeset";
vendor.codeSets[0].field = "Missing";
assert(merge(vendor, definition()).length, "An option source without a matching registered field must be rejected");
vendor.codeSets[0].field = "Favorite";
vendor.codeSets[0].page = "student-edittransfer1";
assert(merge(vendor, definition()).length, "Unsupported runtime pages must reject option registrations");
vendor.codeSets[0].page = "student-demographics";
vendor.codeSets.push(vendor.codeSets[0]);
assert(merge(vendor, definition()).some(function (error) { return error.indexOf("duplicate CodeSet") !== -1; }),
  "Duplicate option sources must be rejected");
target = definition();
assert(!window.IISDGenericRegistrations.merge([], "student-demographics", target, []).length &&
  !window.IISDGenericRegistrations.findCodeSet(target, { source: "student", field: "home_room" }),
  "Missing providers must not enable an unregistered option source");
WScript.Echo("Student option registration checks passed.");
