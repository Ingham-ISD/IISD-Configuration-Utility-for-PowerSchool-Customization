// Run with: cscript //nologo tests\staff-codeset-registration.test.js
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
var manifest = eval("(" + read("IISD_Staff_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Staff_Extensions.json") + ")");
function definition() { return { fields: [["title", "Title"]], extensionFields: [] }; }
function merge(data, target) {
  return window.IISDGenericRegistrations.merge([{ filename: "registration_IISD_Staff_Extensions.json", data: data }],
    "staff-edit", target, []);
}
var target = definition();
assert(!merge(manifest, target).length && target.codeSets.length === 4,
  "Staff registration must contribute all four CodeSets");
var conflicting = definition();
conflicting.extensionFields.push({ field: "Department", table: "U_IISD_Teachers",
  dbTableName: "U_Conflict", coreTable: "Users" });
assert(merge(manifest, conflicting).length && !conflicting.codeSets.some(function (entry) {
  return entry.key === "department";
}), "A conflicting field must not activate its CodeSet");
for (var i = 0; i < target.codeSets.length; i++) {
  var entry = target.codeSets[i];
  for (var p = 0; p < 2; p++) {
    var page = p ? "edit" : "new";
    var fragment = read("IISD_Staff_Extensions\\web_root\\admin\\faculty\\" + page + ".iisd_staff_extensions.content.footer.txt");
    assert(fragment.indexOf('id="' + entry.optionsId + '" hidden>~[x:codesetoptions;codetype=' +
      entry.codeType + ';') !== -1, "Registered CodeType must match its options in " + page);
  }
}
var original = manifest.codeSets;
manifest.codeSets = original.concat([{ key: "department", legacyLabel: "Duplicate", source: "standard",
  field: "title", rowId: "anotherRow", validationKey: "teachers.another", optionsId: "anotherOptions" }]);
assert(merge(manifest, definition()).some(function (error) { return error.indexOf("duplicate CodeSet") !== -1; }),
  "Duplicate CodeSet keys must be reported");
manifest.codeSets = [{ key: "invalid", legacyLabel: "Invalid", source: "extension", table: "U_Other",
  field: "Missing", optionsId: "missingOptions" }];
assert(merge(manifest, definition()).length, "Unregistered extension CodeSet fields must be rejected");
manifest.codeSets = [{ key: "special", legacyLabel: "Special", source: "standard", field: "title",
  rowId: "editPageTRTitle", validationKey: "teachers.title", optionsId: "special-options" }];
target = definition();
assert(!merge(manifest, target).length && target.codeSets[0].key === "special",
  "A provider must be able to register a different CodeSet without shared-code changes");
manifest.codeSets[0].codeType = " ";
assert(merge(manifest, definition()).length, "An empty CodeType must be rejected");
manifest.codeSets[0].codeType = 123;
assert(merge(manifest, definition()).length, "A non-string CodeType must be rejected");
manifest.codeSets = original;
target = definition();
assert(!window.IISDGenericRegistrations.merge([], "staff-edit", target, []).length && !target.codeSets,
  "No provider must mean no CodeSet metadata");
WScript.Echo("Staff CodeSet registration checks passed.");
