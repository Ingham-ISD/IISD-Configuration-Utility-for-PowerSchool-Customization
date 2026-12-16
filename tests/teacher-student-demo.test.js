// Run with: cscript //nologo tests\teacher-student-demo.test.js
if (!Array.isArray) Array.isArray = function (value) { return Object.prototype.toString.call(value) === "[object Array]"; };
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (value) {
  for (var i = 0; i < this.length; i++) if (this[i] === value) return i;
  return -1;
};
if (!Array.prototype.forEach) Array.prototype.forEach = function (callback) {
  for (var i = 0; i < this.length; i++) callback(this[i], i, this);
};
if (!Array.prototype.map) Array.prototype.map = function (callback) {
  var result = [];
  for (var i = 0; i < this.length; i++) result.push(callback(this[i], i, this));
  return result;
};
if (!Array.prototype.filter) Array.prototype.filter = function (callback) {
  var result = [];
  for (var i = 0; i < this.length; i++) if (callback(this[i], i, this)) result.push(this[i]);
  return result;
};
if (!Array.prototype.some) Array.prototype.some = function (callback) {
  for (var i = 0; i < this.length; i++) if (callback(this[i], i, this)) return true;
  return false;
};
if (!Array.prototype.every) Array.prototype.every = function (callback) {
  for (var i = 0; i < this.length; i++) if (!callback(this[i], i, this)) return false;
  return true;
};
if (!Object.create) Object.create = function () { return {}; };
if (!Object.keys) Object.keys = function (value) {
  var result = [];
  for (var key in value) if (Object.prototype.hasOwnProperty.call(value, key)) result.push(key);
  return result;
};
if (!String.prototype.trim) String.prototype.trim = function () { return this.replace(/^\s+|\s+$/g, ""); };

var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
function source(path) { return fso.OpenTextFile(fso.BuildPath(root, path), 1).ReadAll(); }
function assert(value, message) { if (!value) throw new Error(message); }
var scripts = "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\";
var window = {};
eval(source(scripts + "teacher-student-demo-definition.js"));
eval(source(scripts + "teacher-student-demo-edit.js"));
eval(source(scripts + "registrations.js"));
var definition = window.IISDTeacherStudentDemoDefinition;
var manifest = eval("(" + source("IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json") + ")");
assert(window.IISDRegistrations.merge([{ filename: "registration_IISD_Student_Extensions.json", data: manifest }],
  "teacher-student-demo", definition, []).length === 0, "Teacher registrations must load");
var legacy = {
  version: 1, order: ["homePhone", "mapping:iisdExtension_u_iisd_students_nickname", "studentName"],
  readOnlyFields: ["mapping:iisdExtension_u_iisd_students_nickname"], hiddenFields: ["homePhone"],
  additionalFields: [{ label: "Nickname", rowId: "iisdExtension_u_iisd_students_nickname" }]
};
var upgraded = definition.migrateLegacyConfig(legacy);
var key = "mapping:" + upgraded.additionalFields[0].orderId;
assert(upgraded.order[0] === "homePhone" && upgraded.order[1] === key &&
  upgraded.readOnlyFields[0] === key && upgraded.hiddenFields[0] === "homePhone" &&
  upgraded.additionalFields[0].field === "Nickname" && upgraded.additionalFields[0].table === "U_IISD_Students" &&
  upgraded.columnGroups.length === 0, "Migration must preserve order, access, and extension binding");
assert(!legacy.columnGroups && legacy.additionalFields[0].rowId,
  "Migration must not modify the saved legacy configuration");
var missingRejected = false;
var savedExtensions = definition.extensionFields;
definition.extensionFields = [];
try { definition.migrateLegacyConfig(legacy); } catch (error) { missingRejected = true; }
definition.extensionFields = savedExtensions;
assert(missingRejected, "Migration must not discard a mapping when its registration is unavailable");
var grouped = definition.makeDefaultConfig();
grouped.columnGroups = [{ groupId: "group-test", label: "Test", headerMode: "new", members: ["homePhone"] }];
grouped.order = ["group:group-test"];
assert(definition.migrateLegacyConfig(grouped) === grouped, "Existing shared group configurations must not be rewritten");

var body = { kind: "tbody" }, template = { kind: "template" }, cells = [], byId = {};
definition.teacherFields.forEach(function (field) {
  var row = { kind: "tr", parent: field.rowId ? template : body, key: field.key };
  if (field.rowId) byId[field.rowId] = row;
  else {
    var label = "Localized " + field.label;
    byId["iisd-teacher-label-" + field.key] = { kind: "span", text: label };
    cells.push({ kind: "td", text: label, parent: row });
  }
});
function wrap(items) {
  return {
    0: items[0], length: items.length,
    text: function () { return items.length ? items[0].text || "" : ""; },
    each: function (callback) { items.forEach(function (item, index) { callback.call(item, index, item); }); return this; },
    filter: function (selector) { return wrap(items.filter(function (item) { return item.kind === selector; })); },
    closest: function (selector) {
      var item = items[0];
      while (item && !(selector === "tr" && item.kind === "tr") &&
        !(selector === ".iisd-extension-templates" && item.kind === "template")) item = item.parent;
      return wrap(item ? [item] : []);
    },
    parent: function () { return wrap(items.length && items[0].parent ? [items[0].parent] : []); },
    is: function (other) { return !!items.length && !!other.length && items[0] === other[0]; }
  };
}
function jquery(value) {
  if (typeof value !== "string") return wrap(value ? [value] : []);
  if (value === "td") return wrap(cells);
  if (value.charAt(0) === "#") return wrap(byId[value.substring(1)] ? [byId[value.substring(1)]] : []);
  var match = /^\[id='([^']+)'\]$/.exec(value);
  return wrap(match && byId[match[1]] ? [byId[match[1]]] : []);
}
var located = window.IISDTeacherStudentDemoRows.locate(jquery, definition);
assert(located.body[0] === body && located.rows.homePhone[0].key === "homePhone" &&
  located.rows.schoolEmail[0].parent === template,
  "Localized native and existing template rows must be resolved separately");
["homeRoom", "stateStudentNumber"].forEach(function (key) {
  cells.push({ kind: "td", text: byId["iisd-teacher-label-" + key].text,
    parent: { kind: "tr", parent: template } });
});
located = window.IISDTeacherStudentDemoRows.locate(jquery, definition);
assert(located.rows.homeRoom[0].parent === body && located.rows.stateStudentNumber[0].parent === body,
  "Hidden catalog templates with native labels must not make native teacher rows ambiguous");
cells.push({ kind: "td", text: "Localized Home Phone", parent: { kind: "tr", parent: body } });
var ambiguousRejected = false;
try { window.IISDTeacherStudentDemoRows.locate(jquery, definition); } catch (error) { ambiguousRejected = true; }
assert(ambiguousRejected, "Ambiguous localized rows must not be moved");
var page = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\teacherportal\\settings_student_demo.html");
var footer = source("IISD_Student_Extensions\\web_root\\teachers\\studentpages\\demo.iisd_configuration.content.footer.txt");
assert(page.indexOf('data-iisd-module="teacher-demo"') !== -1 && page.indexOf('id="column-groups"') !== -1 &&
  page.indexOf('id="add-column-group"') !== -1 && page.indexOf("student-settings.js") !== -1 &&
  footer.indexOf("group-layout.js") !== -1 && footer.indexOf("student-edit.js") !== -1,
  "Teacher settings and runtime must use the shared group implementations");
WScript.Echo("Teacher student demo configuration tests passed.");
