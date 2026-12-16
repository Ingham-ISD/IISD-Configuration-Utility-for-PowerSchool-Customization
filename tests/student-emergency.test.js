// Run with: cscript //nologo tests\student-emergency.test.js
if (!Array.isArray) Array.isArray = function (value) {
  return Object.prototype.toString.call(value) === "[object Array]";
};
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (value) {
  for (var i = 0; i < this.length; i++) if (this[i] === value) return i;
  return -1;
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
if (!Array.prototype.forEach) Array.prototype.forEach = function (callback) {
  for (var i = 0; i < this.length; i++) callback(this[i], i, this);
};
if (!Array.prototype.some) Array.prototype.some = function (callback) {
  for (var i = 0; i < this.length; i++) if (callback(this[i], i, this)) return true;
  return false;
};
if (!Array.prototype.every) Array.prototype.every = function (callback) {
  for (var i = 0; i < this.length; i++) if (!callback(this[i], i, this)) return false;
  return true;
};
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
function loadFunction(code, name) {
  var start = code.indexOf("function " + name + "(");
  if (start < 0) throw new Error("Missing function " + name);
  var open = code.indexOf("{", start), depth = 1, index = open + 1;
  while (depth && index < code.length) {
    if (code.charAt(index) === "{") depth++;
    if (code.charAt(index) === "}") depth--;
    index++;
  }
  return code.substring(start, index);
}
var window = {};
var definitionSource = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-emergency-definition.js");
var runtime = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-edit.js");
var settings = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-settings.js");
new Function(definitionSource);
new Function(runtime);
new Function(settings);
eval(definitionSource);
var emergencyDefinition = window.IISDEmergencyDefinition;
var transferDefinition = null;
var teacherDefinition = null, teacherRows = null;
var config = emergencyDefinition.makeDefaultConfig();
var expectedIds = ["emergencyPageTREmergContact1", "emergencyPageTREmergContact2",
  "emergencyPageTREmergContact3", "emergencyPageTRDoctor", "emergencyPageTRDentist",
  "emergencyPageTRMedicalConsiderations", "emergencyPageTRAllergies", "emergencyPageTRImmunizations",
  "emergencyPageTRMedicalAlertText",
  "emergencyPageTRMedicalAlertExpires"];
assert(emergencyDefinition.fields.map(function (field) { return field[2].substring(1); }).join(",") === expectedIds.join(","),
  "Emergency fields must use the supplied native row IDs in order");
assert(config.order.length === 10 && config.order[9] === "MedicalAlertExpires" &&
  !config.additionalFields.length,
  "Fresh emergency defaults must match the supplied native-row order without extra mappings");
config.order.pop();
config.order[0] = "changed";
assert(emergencyDefinition.makeDefaultConfig().order[0] === "EmergContact1" &&
  emergencyDefinition.makeDefaultConfig().order.length === 10, "Defaults must be independent");

var defaults = emergencyDefinition.fields.map(function (field) { return [field[0], field[1]]; });
var extensionFields = emergencyDefinition.extensionFields;
eval(loadFunction(settings, "getMappingOrderKey"));
eval(loadFunction(settings, "normalizeRegisteredMappings"));
eval(loadFunction(settings, "getGroupOrderKey"));
eval(loadFunction(settings, "parseGroupRowOrderKey"));
eval(loadFunction(settings, "normalizeGroupMemberOrder"));
eval(loadFunction(settings, "isSubmitButtonKey"));
eval(loadFunction(settings, "validMapping"));
eval(loadFunction(settings, "validColumnGroup"));
eval(loadFunction(settings, "isEmptyMichiganGeneralGroup"));
eval(loadFunction(settings, "isHomeAddressAreaGroup"));
eval(loadFunction(settings, "readConfig"));
var saved = emergencyDefinition.makeDefaultConfig();
var concussionMapping = {
  label: "Concussion Awareness", field: "Concussion_Awareness", source: "student",
  table: "", coreTable: "Students", alternateCoreTable: "", joinKey: "DCID",
  writeBack: "", orderId: "mapping-concussion-awareness"
};
saved.additionalFields = [concussionMapping];
saved.order.push("mapping:mapping-concussion-awareness");
saved.order.reverse();
saved.hiddenFields = ["Doctor"];
var JSON = { parse: function () { return saved; } };
var $configField = { val: function () { return "saved"; } };
var $status = { text: function (message) { throw new Error(message); } };
function setStatus(message) { $status.text(message); }
var restored = readConfig(true);
assert(restored.order.join(",") === saved.order.join(",") && restored.hiddenFields[0] === "Doctor" &&
  restored.additionalFields[0].field === "Concussion_Awareness",
  "A re-added Concussion Awareness mapping must survive preference normalization");
saved.additionalFields = [];
saved.order = saved.order.filter(function (key) { return key.indexOf("mapping:") !== 0; });
assert(!readConfig(true).additionalFields.length, "A removed concussion mapping must stay removed");

var rowIds = {}, validationKeys = {}, mappingRows = {};
function getMappingByOrderKey() { return null; }
function $j(selector) { return { closest: function () { return { length: 1, 0: selector }; } }; }
eval(loadFunction(runtime, "getRowsByFieldName"));
emergencyDefinition.fields.forEach(function (field) {
  assert(getRowsByFieldName(field[0])[0][0] === field[2], "Runtime must locate row " + field[0]);
});

var body = {}, $studentTableBody = body, rows = {};
expectedIds.forEach(function (id) { rows[id] = { count: 1, body: body }; });
$j = function (selector) {
  var id = selector.substring(5, selector.length - 2), row = rows[id];
  return { filter: function () { return {
    length: row ? row.count : 0,
    parent: function () { return { is: function (target) { return row && row.body === target; } }; }
  }; } };
};
eval(loadFunction(runtime, "getInvalidEmergencyFields"));
assert(getInvalidEmergencyFields().length === 0, "Valid rows must pass preflight");
delete rows[expectedIds[0]];
assert(getInvalidEmergencyFields()[0][0] === "EmergContact1", "Missing rows must fail preflight");
rows[expectedIds[0]] = { count: 2, body: body };
assert(getInvalidEmergencyFields()[0][0] === "EmergContact1", "Duplicate rows must fail preflight");
rows[expectedIds[0]] = { count: 1, body: {} };
assert(getInvalidEmergencyFields()[0][0] === "EmergContact1", "Rows in another table must fail preflight");

var templateName = "generated-concussion-name", nativeControl = null, nativeRow = {}, moved = false;
var demographicsDefinition = null;
eval(loadFunction(runtime, "markStudentOptions"));
var templateControl = { first: function () { return this; }, attr: function () { return templateName; },
  prop: function (name, value) { this[name] = value; return this; } };
var template = {
  length: 1, filter: function () { return this; }, first: function () { return this; },
  find: function (selector) {
    if (selector === "label") return { first: function () { return { text: function () {} }; } };
    return templateControl;
  },
  detach: function () { moved = true; return this; },
  attr: function () { return this; }
};
var $studentTable = { find: function () { return {
  filter: function (predicate) {
    var match = nativeControl && predicate.call(nativeControl);
    return { first: function () { return match ? {
      length: 1, closest: function () { return nativeRow; }
    } : { length: 0 }; } };
  }
}; } };
$studentTableBody = { append: function () {} };
$j = function (value) {
  if (typeof value === "string") return template;
  if (!value) return { length: 0 };
  return { attr: function (name) { return value[name]; } };
};
function applyTemplateTitle() {}
function getMappingRowId() { return "mapping-row"; }
var errors = 0, console = { error: function () { errors++; }, warn: function () {} };
eval(loadFunction(runtime, "getStudentMappingRow"));
var mapping = concussionMapping;
nativeControl = { name: templateName };
assert(getStudentMappingRow(mapping) === nativeRow && !moved,
  "An existing generated-name control must be reused instead of submitted twice");
nativeControl = null;
assert(getStudentMappingRow(mapping) === template && moved && templateControl.disabled === false,
  "The template control must be enabled only when moved into the form");
templateName = "[01]Concussion_Awareness";
moved = false;
assert(!getStudentMappingRow(mapping).length && !moved && errors === 1,
  "An unresolved PowerSchool binding must not be inserted");

var footer = source("IISD_Student_Extensions\\web_root\\admin\\students\\emergency.iisd_student_extensions.content.footer.txt");
var pageFragment = source("IISD_Configuration\\web_root\\admin\\students\\emergency.iisd_configuration.content.footer.txt");
var page = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_student_emergency.html");
var catalog = source("IISD_Configuration\\pagecataloging\\iisdConfiguration.json");
var transfer = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\settings-import-export.js");
assert(pageFragment.indexOf("~[pref:iisd_student_emergency_config]") !== -1 &&
  footer.indexOf('name="[Students.U_IISD_Students]Concussion_Awareness"') !== -1 &&
  footer.indexOf('id="iisdStudent_concussion_awareness"') !== -1 &&
  pageFragment.indexOf("student-emergency-definition.js") !== -1 &&
  pageFragment.indexOf("student-edit.js") !== -1,
  "Main emergency fragment must load the preference and runtime; extension fragment provides its field binding");
assert(page.indexOf('data-iisd-module="emergency"') !== -1 &&
  page.indexOf('name="[pref]iisd_student_emergency_config"') !== -1 &&
  catalog.indexOf("/admin/iisd_configuration/adminportal/settings_student_emergency.html") !== -1,
  "Emergency settings must have their own preference and navigation");
assert(transfer.indexOf('metadata.type !== options.type') !== -1 &&
  settings.indexOf('"student-emergency"') !== -1 &&
  transfer.indexOf('type === "student-emergency"') !== -1,
  "Emergency imports must use a separate type and validate autocomplete settings");
WScript.Echo("Student emergency configuration checks passed.");
