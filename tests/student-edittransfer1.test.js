// Run with: cscript //nologo tests\student-edittransfer1.test.js
if (!Array.isArray) Array.isArray = function (value) {
  return Object.prototype.toString.call(value) === "[object Array]";
};
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (value) {
  for (var i = 0; i < this.length; i++) if (this[i] === value) return i;
  return -1;
};
if (!Array.prototype.forEach) Array.prototype.forEach = function (callback) {
  for (var i = 0; i < this.length; i++) callback(this[i], i, this);
};
if (!Array.prototype.filter) Array.prototype.filter = function (callback) {
  var result = [];
  for (var i = 0; i < this.length; i++) if (callback(this[i], i, this)) result.push(this[i]);
  return result;
};
if (!Array.prototype.map) Array.prototype.map = function (callback) {
  var result = [];
  for (var i = 0; i < this.length; i++) result.push(callback(this[i], i, this));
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
if (!Object.keys) Object.keys = function (value) {
  var result = [];
  for (var key in value) if (Object.prototype.hasOwnProperty.call(value, key)) result.push(key);
  return result;
};
if (!Object.create) Object.create = function () { return {}; };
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
  if (depth) throw new Error("Unclosed function " + name);
  return code.substring(start, index);
}

var window = {};
var definitionSource = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-edittransfer1-definition.js");
var settings = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-settings.js");
var runtime = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-edit.js");
new Function(definitionSource);
new Function(settings);
new Function(runtime);
eval(definitionSource);
var transferDefinition = window.IISDTransferDefinition;
transferDefinition.studentFields = [];
eval(source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\registrations.js"));
var studentRegistration = eval("(" + source("IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json") + ")");
assert(window.IISDRegistrations.merge([{ filename: "registration_IISD_Student_Extensions.json", data: studentRegistration }],
  "student-edittransfer1", transferDefinition, []).length === 0, "Transfer registration must load");
var emergencyDefinition = null;
var teacherDefinition = null, teacherRows = null;
var defaults = transferDefinition.fields.map(function (field) { return [field[0], field[1]]; });
var extensionFields = transferDefinition.extensionFields;
var config = transferDefinition.makeDefaultConfig();
assert(config.order.join(",") ===
  "EntryDate,EntryCode,EntryComment,ExitDate,ExitCode,ExitComment,FTE,GradeLevel,Track," +
  "DistrictOfResidence,group:group-transfer-district",
  "Transfer defaults must match the supplied order and retain the district group");
assert(config.columnGroups[0].members.join(",") === "ApprovalStatus,ApprovedBy,ApprovalDate,ApprovalTime" &&
  !config.additionalFields.length && !config.hiddenFields.length &&
  extensionFields[0].field === "Graduation_Date",
  "Transfer defaults must group approval fields while keeping Graduation Date available in the catalog");
var secondDefault = transferDefinition.makeDefaultConfig();
config.columnGroups[0].members.pop();
assert(secondDefault.columnGroups[0].members.length === 4,
  "Fresh defaults must not share mutable group data");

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
var graduationMapping = {
  label: "Graduation Date", field: "Graduation_Date", source: "extension",
  table: "U_IISD_Students", coreTable: "Students", alternateCoreTable: "",
  joinKey: "DCID", writeBack: "", orderId: "mapping-iisd-graduation-date"
};
var saved = secondDefault;
saved.additionalFields = [graduationMapping];
saved.order.splice(6, 0, "mapping:mapping-iisd-graduation-date");
var JSON = { parse: function () { return saved; } };
var $configField = { val: function () { return "saved"; } };
var $status = { text: function (message) { throw new Error(message); } };
function setStatus(message) { $status.text(message); }
var restored = readConfig(true);
assert(restored.order.join(",") === saved.order.join(",") &&
  restored.columnGroups[0].members.join(",") === "ApprovalStatus,ApprovedBy,ApprovalDate,ApprovalTime" &&
  restored.additionalFields[0].orderId === "mapping-iisd-graduation-date",
  "A re-added Graduation Date mapping must survive preference normalization");
saved.additionalFields = [];
saved.order = saved.order.filter(function (key) { return key.indexOf("mapping:") !== 0; });
saved.hiddenFields = ["ApprovalStatus"];
restored = readConfig(true);
assert(!restored.additionalFields.length && restored.hiddenFields[0] === "ApprovalStatus" &&
  restored.order.indexOf("mapping:mapping-iisd-graduation-date") === -1,
  "Removing Graduation Date and changing access must survive reload");

var rowIds = {}, validationKeys = {}, mappingRows = {};
function getMappingByOrderKey() { return null; }
function $j(selector) {
  return { closest: function () { return { length: 1, 0: selector }; } };
}
eval(loadFunction(runtime, "getRowsByFieldName"));
transferDefinition.fields.forEach(function (field) {
  assert(getRowsByFieldName(field[0])[0][0] === field[2],
    "Transfer field must resolve its supplied control ID: " + field[0]);
});
var controls = {};
var studentBody = {};
var $studentTableBody = studentBody;
transferDefinition.fields.forEach(function (field) {
  if (!field[3]) controls[field[2].substring(1)] = { row: {}, body: studentBody, count: 1 };
});
$j = function (selector) {
  var id = selector.substring(5, selector.length - 2);
  var control = controls[id];
  return {
    length: control ? control.count : 0,
    closest: function () {
      return {
        length: control ? 1 : 0,
        0: control && control.row,
        parent: function () { return { is: function (body) { return control.body === body; } }; }
      };
    }
  };
};
eval(loadFunction(runtime, "getInvalidTransferFields"));
eval(loadFunction(runtime, "isTransferDistrictGroupUnavailable"));
var districtGroup = secondDefault.columnGroups[0];
assert(!getInvalidTransferFields().length && isTransferDistrictGroupUnavailable(districtGroup),
  "Missing optional approval controls must not block other transfer fields");
controls.approvalStatus = { row: {}, body: studentBody, count: 1 };
assert(!getInvalidTransferFields().length && !isTransferDistrictGroupUnavailable(districtGroup),
  "A present approval control must activate the district group");
controls.approvalStatus.count = 2;
assert(getInvalidTransferFields()[0][0] === "ApprovalStatus",
  "Duplicate optional controls must still fail preflight");
controls.approvalStatus.count = 1;
controls.approvalStatus.body = {};
assert(getInvalidTransferFields()[0][0] === "ApprovalStatus",
  "Optional controls outside the transfer body must still fail preflight");
controls.approvalStatus.body = studentBody;
controls.approvalStatus.row = controls.fieldEntryDate.row;
assert(getInvalidTransferFields()[0][0] === "ApprovalStatus",
  "Optional controls sharing a row must still fail preflight");
delete controls.fieldEntryDate;
assert(getInvalidTransferFields()[0][0] === "EntryDate",
  "Missing required controls must still fail preflight");
delete controls.approvalStatus;
assert(!isTransferDistrictGroupUnavailable({ members: ["ApprovalStatus", "EntryCode"] }),
  "A district group containing another field must still require its header");
var headerText = "Gaining District", errors = [];
var console = { error: function (message) { errors.push(message); }, warn: function () {} };
function isHeaderRow() { return this.header; }
function styleStudentGroup() {}
function recordGroupHeaderVisibility() {}
getRowsByFieldName = function (fieldKey) {
  return [{ 0: fieldKey, addClass: function () { return this; } }];
};
$j = function (value) {
  if (value && value.header) return { 0: value, text: function () { return value.text; } };
  if (typeof value === "string") return { length: 1 };
  return value;
};
$studentTableBody = { children: function () {
  var current = [{ header: true, text: headerText }];
  return {
    filter: function (predicate) {
      current = current.filter(function (row) { return predicate.call(row); });
      return this;
    },
    each: function (callback) { current.forEach(function (row) { callback.call(row); }); }
  };
} };
eval(loadFunction(runtime, "getTransferDistrictHeaders"));
eval(loadFunction(runtime, "getRowsForColumnGroup"));
assert(getRowsForColumnGroup(districtGroup).length === 5,
  "The Gaining District header must precede all four approval rows");
headerText = "Loosing District";
assert(getRowsForColumnGroup(districtGroup).length === 5,
  "The Loosing District header must use the same group");
headerText = "Unrelated header";
assert(!getRowsForColumnGroup(districtGroup).length && errors.length === 1,
  "An unrecognized district header must not move any group rows");
$j = function () { return { length: 0 }; };
assert(!getRowsForColumnGroup(districtGroup).length && errors.length === 1,
  "A district group with no available members must be skipped without a header error");
var footer = source("IISD_Student_Extensions\\web_root\\admin\\students\\edittransfer1.iisd_student_extensions.content.footer.txt");
var pageFragment = source("IISD_Configuration\\web_root\\admin\\students\\edittransfer1.iisd_configuration.content.footer.txt");
var catalog = source("IISD_Configuration\\pagecataloging\\iisdConfiguration.json");
assert(catalog.indexOf('"/admin/iisd_configuration/adminportal/settings_student_edittransfer1.html"') !== -1 &&
  fso.FileExists(fso.BuildPath(root, "IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_student_edittransfer1.html")),
  "Transfer navigation must point to the existing settings page");
assert(pageFragment.indexOf("~[pref:iisd_student_edittransfer1_config]") !== -1 &&
  footer.indexOf("[Students.U_IISD_Students]Graduation_Date") !== -1 &&
  pageFragment.indexOf("student-edittransfer1-definition.js") !== -1 &&
  pageFragment.indexOf("student-edit.js") !== -1,
  "Main transfer fragment must load the preference and runtime; extension fragment provides its field binding");
WScript.Echo("Student transfer configuration checks passed.");
