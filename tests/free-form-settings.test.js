// Run with: cscript //nologo tests\free-form-settings.test.js
if (!Array.isArray) Array.isArray = function (x) { return Object.prototype.toString.call(x) === "[object Array]"; };
if (!Object.keys) Object.keys = function (x) { var a = []; for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k)) a.push(k); return a; };
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (x) { for (var i = 0; i < this.length; i++) if (this[i] === x) return i; return -1; };
if (!Array.prototype.forEach) Array.prototype.forEach = function (f) { for (var i = 0; i < this.length; i++) f(this[i], i); };
if (!Array.prototype.filter) Array.prototype.filter = function (f) { var a = []; this.forEach(function (x, i) { if (f(x, i)) a.push(x); }); return a; };
if (!Array.prototype.map) Array.prototype.map = function (f) { var a = []; this.forEach(function (x, i) { a.push(f(x, i)); }); return a; };
if (!Array.prototype.some) Array.prototype.some = function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i)) return true; return false; };
if (!Array.prototype.every) Array.prototype.every = function (f) { for (var i = 0; i < this.length; i++) if (!f(this[i], i)) return false; return true; };
if (!Array.prototype.find) Array.prototype.find = function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i)) return this[i]; };
if (!String.prototype.trim) String.prototype.trim = function () { return this.replace(/^\s+|\s+$/g, ""); };
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
var source = fso.OpenTextFile(fso.BuildPath(root, "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\staff-settings.js"), 1).ReadAll();
function load(name) {
  var start = source.indexOf("function " + name + "("), open = source.indexOf("{", start), depth = 1, i = open + 1;
  if (start < 0) throw new Error("Missing " + name);
  while (depth) { if (source.charAt(i) === "{") depth++; if (source.charAt(i) === "}") depth--; i++; }
  return source.substring(start, i);
}
eval(load("getCodesetKey"));
eval(load("getCodesetValue"));
eval(load("createFreeFormCell"));
eval(load("getOrderableFields"));
eval(load("isSubmitButtonKey"));
eval(load("getOrderableField"));
eval(load("renderOrder"));
eval(load("renderColumnGroups"));
eval(load("normalizeExtensionMappings"));
eval(load("readConfig").replace('} catch (error) {', '} catch (error) { throw error;'));
eval(load("validMapping"));
eval(load("validColumnGroup"));
eval(load("normalizeGroupMemberOrder"));
eval(load("parseGroupRowOrderKey"));
eval(load("persistToField"));
function assert(value, message) { if (!value) throw new Error(message); }
function Element(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.props = {}; this.handlers = {}; }
Element.prototype.attr = function (name, value) { if (arguments.length === 1) return this.attrs[name]; this.attrs[name] = value; return this; };
Element.prototype.prop = function (name, value) { if (arguments.length === 1) return this.props[name]; this.props[name] = value; return this; };
Element.prototype.addClass = function (name) { this.attrs["class"] = name; return this; };
Element.prototype.text = function (value) { this.label = value; return this; };
Element.prototype.val = function (value) { this.value = value; return this; };
Element.prototype.append = function () { for (var i = 0; i < arguments.length; i++) this.children.push(arguments[i]); return this; };
Element.prototype.empty = function () { this.children = []; return this; };
Element.prototype.on = function (event, fn) { this.handlers[event] = fn; return this; };
function $j(value) { return typeof value === "string" ? new Element(value) : value; }
var registrationPath = fso.BuildPath(root,
  "IISD_Staff_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Staff_Extensions.json");
var registration = eval("(" + fso.OpenTextFile(registrationPath, 1).ReadAll() + ")");
var definition = { codeSets: registration.codeSets };
var defaults = [["title", "Title"], ["email_addr", "Email"]];
var config = { order: ["title", "email_addr", "group:group-1"], readOnlyFields: [], hiddenFields: [],
  autocompleteSettings: { "Department": { allowFreeForm: true } },
  additionalFields: [
    { source: "extension", table: "U_IISD_Teachers", field: "Department", label: "Renamed Dept", orderId: "mapping-old" },
    { source: "extension", table: "U_IISD_Teachers", field: "Program", label: "Renamed Program", orderId: "mapping-program" },
    { source: "teacher", table: "", field: "other", label: "Title", orderId: "mapping-fake" }
  ],
  columnGroups: [{ groupId: "group-1", label: "Staff", headerMode: "new",
    members: ["mapping:mapping-old", "mapping:mapping-program", "mapping:mapping-fake"],
    memberOrder: [{ fieldKey: "mapping:mapping-old" }, { fieldKey: "mapping:mapping-program" }, { fieldKey: "mapping:mapping-fake" }] }] };
var $orderBody = new Element("tbody"), $groupsContainer = new Element("div"), persisted, saved, savedField;
var JSON = { stringify: function (value) { persisted = value.autocompleteSettings; return "serialized"; },
  parse: function () { return saved; } };
var $configField = { val: function (value) { if (arguments.length) savedField = value; return "saved"; } };
var $status = { text: function (message) { throw new Error(message); } };
function setStatus(message) { $status.text(message); }
function getFieldAccess() { return "Read/Write"; }
function getMappingOrderKey(m) { return "mapping:" + m.orderId; }
function getGroupOrderKey(g) { return "group:" + g.groupId; }
function getGroupedFieldKeys() { var x = {}; config.columnGroups[0].members.forEach(function (key) { x[key] = true; }); return x; }
function getUnassignedFields() { return []; }
function getGroupMemberLabel(m) { return getOrderableField(m.fieldKey).label; }
function createAccessSelect() { return new Element("select"); }
renderOrder(); renderColumnGroups();
assert($orderBody.children.length === 3 && $orderBody.children[0].children.length === 5, "Order rows need five cells");
assert($orderBody.children[0].children[3].children.length === 2 &&
  $orderBody.children[0].children[3].children[1].label === " CodeSet: IISD Faculty Title",
  "Title needs a checkbox and its CodeSet name");
assert($orderBody.children[1].children[3].children.length === 0, "Other fields need an empty cell");
assert($orderBody.children[2].children[3].children.length === 0, "Groups must not have a checkbox");
var layoutSelect = $groupsContainer.children[0].children[2].children[0].children[0];
assert(layoutSelect.value === "vertical" && layoutSelect.children[1].value === "horizontal",
  "Existing groups must default to vertical and offer horizontal layout");
var groupTable = $groupsContainer.children[0].children[4], body = groupTable.children[1];
assert(groupTable.children[0].indexOf("Allow Free-Form") !== -1, "Group table needs the header");
assert(groupTable.children[0].indexOf("<th scope='col'>Action</th>") !== -1,
  "Faculty group tables must label their action column");
assert(body.children[0].children.length === 5 && body.children[0].children[3].children[0].props.checked,
  "Renamed Department needs a checked checkbox from legacy settings");
assert(body.children[0].children[3].children[1].label === " CodeSet: IISD Faculty Dept" &&
  body.children[1].children[3].children[1].label === " CodeSet: IISD Faculty Program",
  "Grouped extension fields must display their registered CodeSet names");
assert(!body.children[1].children[3].children[0].props.checked && body.children[2].children[3].children.length === 0,
  "Program defaults false and a misleading label must not create a checkbox");
var supervisorCell = createFreeFormCell({ codesetKey: "supervised_by", label: "Supervised By" });
assert(supervisorCell.children[1].label === " CodeSet: IISD Faculty Sprvsr",
  "Supervised By must display its registered CodeSet name");
var originalCodeType = definition.codeSets[0].codeType;
delete definition.codeSets[0].codeType;
var legacyCell = createFreeFormCell({ codesetKey: "title", label: "Title" });
assert(legacyCell.children[1].label === " CodeSet: not specified by provider",
  "An older registration without a CodeType must not claim a source");
definition.codeSets[0].codeType = originalCodeType;
var check = body.children[1].children[3].children[0];
check.props.checked = true; check.handlers.change.call(check);
assert(savedField === "serialized" && persisted.program.allowFreeForm === true && !persisted.title && persisted.Department.allowFreeForm,
  "A checkbox must persist only its own stable key");
assert($groupsContainer.children[0].children[4].children[1].children[1].children[3].children[0].props.checked,
  "Persisted checkbox must survive rerender");
var registeredCodeSets = definition.codeSets;
definition.codeSets = [];
assert(getCodesetKey({ source: "standard", field: "title" }) === "" &&
  getCodesetKey(config.additionalFields[0]) === "", "No plugin registration must mean no CodeSet settings");
definition.codeSets = registeredCodeSets;
var requiredExtensionMappings = [{ source: "extension", table: "U_IISD_Teachers", field: "Department",
  label: "Department", orderId: "mapping-iisd-department", joinKey: "DCID", writeBack: "" }];
var extensionFields = [{ table: "U_IISD_Teachers", dbTableName: "U_IISD_Users",
  field: "Department", coreTable: "Users", alternateCoreTable: "Teachers" }];
saved = { additionalFields: [{ source: "extension", table: "U_IISD_Users", field: "Department",
  label: "Renamed Dept", orderId: "mapping-old", joinKey: "DCID", writeBack: "" }],
  order: ["group:group-1"], readOnlyFields: ["mapping:mapping-old"],
  columnGroups: [{ groupId: "group-1", label: "Staff", headerMode: "new", layout: "horizontal", members: ["mapping:mapping-old"] }],
  autocompleteSettings: { Department: { allowFreeForm: true } } };
var normalized = readConfig();
assert(normalized.additionalFields[0].orderId === "mapping-old" &&
  normalized.columnGroups[0].members[0] === "mapping:mapping-old" &&
  normalized.columnGroups[0].layout === "horizontal" &&
  normalized.readOnlyFields[0] === "mapping:mapping-old" &&
  normalized.autocompleteSettings.Department.allowFreeForm, "Legacy mapping IDs, group references and settings must survive loading");
extensionFields = [];
saved.additionalFields[0].table = "U_IISD_Users";
normalized = readConfig();
assert(normalized.additionalFields[0].table === "U_IISD_Users",
  "An unavailable registration must preserve the saved legacy mapping");
extensionFields.push({ table: "U_IISD_Teachers", dbTableName: "U_IISD_Users",
  field: "Department", coreTable: "Users", alternateCoreTable: "Teachers" });
normalizeExtensionMappings(normalized.additionalFields);
assert(normalized.additionalFields[0].table === "U_IISD_Teachers" &&
  normalized.additionalFields[0].coreTable === "Users" &&
  normalized.additionalFields[0].orderId === "mapping-old",
  "Loading registration metadata must normalize legacy mappings without changing their IDs");
saved = { additionalFields: [{ source: "teacher", table: "", field: "customfield",
  label: "Custom Field", orderId: "mapping-custom", joinKey: "", writeBack: "" }],
  order: ["mapping:mapping-custom"], columnGroups: [] };
normalized = readConfig();
assert(normalized.additionalFields.some(function (mapping) {
  return mapping.source === "teacher" && mapping.field === "customfield" && mapping.orderId === "mapping-custom";
}) && normalized.order.indexOf("mapping:mapping-custom") !== -1,
  "Existing faculty mappings and their order must survive without the manual editor");
saved = { order: ["submit:submit-1", "title", "submit:submit-2", "submit:submit-1", "submit:bad id"] };
normalized = readConfig(true);
assert(normalized.order[0] === "submit:submit-1" && normalized.order[1] === "title" &&
  normalized.order[2] === "submit:submit-2" &&
  normalized.order.filter(function (key) { return key === "submit:submit-1"; }).length === 1 &&
  normalized.order.indexOf("submit:bad id") === -1,
  "Faculty reload and import normalization must preserve unique Submit buttons and their positions");
eval(load("addMapping"));
eval(load("renderExtensionCatalog"));
config = { order: [], additionalFields: [], autocompleteSettings: {}, columnGroups: [],
  readOnlyFields: [], hiddenFields: [] };
var $catalogBody = new Element("tbody"), catalogStatus = "";
$status = { text: function (message) { catalogStatus = message; } };
renderOrder = function () {};
renderColumnGroups = function () {};
renderExtensionCatalog();
var catalogButton = $catalogBody.children[0].children[4].children[0];
assert(!catalogButton.props.disabled, "A faculty catalog field must be enabled before it is added");
catalogButton.handlers.click();
assert(config.additionalFields.length === 1 && config.additionalFields[0].field === "Department" &&
  config.additionalFields[0].joinKey === "DCID" &&
  config.order[0] === "mapping:" + config.additionalFields[0].orderId && catalogButton.props.disabled,
  "The extension catalog must still add a mapped field to the order");
catalogButton.handlers.click();
assert(config.additionalFields.length === 1 && catalogStatus.indexOf("already") !== -1,
  "The extension catalog must still reject duplicate mappings");
config.additionalFields[0].table = "u_iisd_users";
config.additionalFields[0].field = "department";
renderExtensionCatalog();
assert($catalogBody.children[0].children[4].children[0].props.disabled,
  "Existing faculty mappings must disable catalog buttons regardless of casing or schema table alias");
eval(load("removeMapping"));
removeMapping(getMappingOrderKey(config.additionalFields[0]));
assert(!$catalogBody.children[0].children[4].children[0].props.disabled,
  "Removing a faculty mapping must re-enable its catalog button");

var window = {};
eval(fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\staff-demographics-definition.js"), 1).ReadAll());
definition = window.IISDStaffPageDefinition;
defaults = definition.fields;
var sharedStaffSettings = source;
var sharedStaffRuntime = fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\staff-edit.js"), 1).ReadAll();
var otherDefinition = { defaultColumnGroupsFile: "staff-example-default-column-groups.json" };
[sharedStaffSettings, sharedStaffRuntime].forEach(function (script) {
  var request = script.match(/\$j\.getJSON\(([^)]*)\)/);
  assert(script.indexOf("window.IISDStaffPageDefinition") !== -1 && request &&
    new Function("definition", "return " + request[1] + ";")(otherDefinition).indexOf(
      "/admin/iisd_configuration/staff-example-default-column-groups.json?v=") === 0,
    "Shared staff scripts must use the active module definition and its default groups file");
});
var calls = [];
var expectedTable = { length: 1 };
function tableLookup(availableSelector) {
  calls = [];
  return definition.findFormTable(function (selector) {
    calls.push(selector);
    return {
      first: function () { return selector === availableSelector ? expectedTable : { length: 0 }; },
      closest: function () { return selector === availableSelector ? expectedTable : { length: 0 }; }
    };
  });
}
assert(tableLookup("#staffCreateForm .box-round table") === expectedTable && calls.length === 1,
  "Staff demographics must prefer the create form table");
assert(tableLookup("#editPageTRTitle") === expectedTable && calls.length === 2,
  "Staff demographics must fall back to the edit form table");
assert(tableLookup(".box-round table") === expectedTable && calls.length === 3,
  "Staff demographics must retain the final table fallback");
var legacyMapping = { source: "extension", table: "u_iisd_users" };
definition.normalizeExtensionMapping(legacyMapping);
assert(legacyMapping.table === "U_IISD_Teachers", "Legacy staff extension names must still be normalized");
var unrelatedMapping = { source: "extension", table: "U_OTHER" };
definition.normalizeExtensionMapping(unrelatedMapping);
assert(unrelatedMapping.table === "U_OTHER", "Unrelated extension names must remain unchanged");
var firstDefaults = definition.makeDefaultConfig(), secondDefaults = definition.makeDefaultConfig();
firstDefaults.order.pop();
assert(secondDefaults.order.length === definition.fields.length + 1 &&
  secondDefaults.order[secondDefaults.order.length - 1] === "submit:submit-1796998765859-1",
  "Faculty defaults must be independent and include the supplied submit button");
[
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_staff_demographics.html",
  "IISD_Configuration\\web_root\\admin\\faculty\\edit.iisd_configuration.content.footer.txt",
  "IISD_Configuration\\web_root\\admin\\faculty\\new.iisd_configuration.content.footer.txt"
].forEach(function (path) {
  var markup = fso.OpenTextFile(fso.BuildPath(root, path), 1).ReadAll();
  var definitionIndex = markup.indexOf("staff-demographics-definition.js");
  var consumerIndex = markup.indexOf(path.indexOf("settings_") !== -1
    ? "staff-settings.js" : "staff-edit.js");
  assert(definitionIndex !== -1 && consumerIndex > definitionIndex,
    "Faculty pages must load their definition before the settings or runtime script");
});
eval(load("makeDefaultConfig"));
eval(load("getGroupById"));
eval(load("getGroupedFieldKeys"));
eval(load("mergeDeployedColumnGroups"));
var groupDefaultsPath = fso.BuildPath(root,
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\staff-demographics-default-column-groups.json");
var deployedColumnGroups = eval("(" + fso.OpenTextFile(groupDefaultsPath, 1).ReadAll() + ")").groups;
config = makeDefaultConfig();
mergeDeployedColumnGroups(config);
assert(config.order.join(",") ===
  "Last_Name,preferredname,email_addr,title,gender,group:group-ethnicity,teachernumber,sif_stateprid," +
  "homeroom,homeschool,lunch_id,group:group-phone-numbers,group:group-address,ssn,dob,StaffStatus,status," +
  "submit:submit-1796998765859-1" &&
  config.additionalFields.length === 0,
  "Faculty defaults must match the supplied configuration without adding custom mappings");
assert(config.columnGroups.map(function (group) { return group.groupId; }).join(",") ===
  "group-ethnicity,group-address,group-phone-numbers" &&
  config.columnGroups[0].label === "Federal Ethnicity and Race" &&
  config.columnGroups[0].headerMode === "existing" &&
  config.columnGroups[0].memberOrder.map(function (member) { return member.rowId; }).join(",") ===
    "TRFedEthnicity,TRRace,TREthnicity" &&
  config.columnGroups[1].label === "Address" &&
  config.columnGroups[1].members.join(",") === "street,city" &&
  config.columnGroups[2].label === "Phone Numbers" &&
  config.columnGroups[2].members.join(",") === "home_phone,school_phone" &&
  config.columnGroups.every(function (group) { return group.headerRowId === ""; }),
  "Faculty default groups must match the supplied PowerSchool configuration");

source = fso.OpenTextFile(fso.BuildPath(root, "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-settings.js"), 1).ReadAll();
eval(fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\registrations.js"), 1).ReadAll());
var studentRegistration = eval("(" + fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json"), 1).ReadAll() + ")");
var teacherDefinition = null;
definition = { codeSets: studentRegistration.codeSets, extensionFields: [] };
eval(load("getCodesetKey"));
eval(load("createFreeFormCell"));
eval(load("isHomeAddressAreaGroup"));
eval(load("getOrderableFields"));
eval(load("getOrderableField"));
eval(load("renderOrder"));
eval(load("renderColumnGroups"));
var legalNameEnabled = true, originalContactTypesDisabled = false;
var countryKey = "mapping:mapping-country";
config = { order: [countryKey], readOnlyFields: [], hiddenFields: [], autocompleteSettings: {},
  additionalFields: [{ source: "extension", table: "s_mi_stu_gc_x", field: "immCountryOfBirth",
    label: "Country of Birth", orderId: "mapping-country" }], columnGroups: [] };
defaults = [];
getGroupedFieldKeys = function () {
  var grouped = {};
  config.columnGroups.forEach(function (group) {
    group.members.forEach(function (key) { grouped[key] = true; });
  });
  return grouped;
};
function getGroupRowLabel(member) { return member.fieldKey; }
function getGroupRowOrderKey(fieldKey, rowId) { return "field-row:" + fieldKey + ":" + rowId; }
function removeEmptyMichiganGeneralGroup() {}
renderOrder();
assert($orderBody.children.length === 1 &&
  $orderBody.children[0].children[3].children.length === 2 &&
  !$orderBody.children[0].children[3].children[0].props.checked &&
  $orderBody.children[0].children[3].children[1].label === " CodeSet: Country",
  "Student Country must show its CodeSet and disabled-by-default free-form setting");
var countryCheck = $orderBody.children[0].children[3].children[0];
countryCheck.props.checked = true;
countryCheck.handlers.change.call(countryCheck);
assert(savedField === "serialized" && persisted.immcountryofbirth.allowFreeForm &&
  $orderBody.children[0].children[3].children[0].props.checked,
  "Student Country free-form must persist and survive rerender");
config.order = ["group:group-1"];
config.columnGroups = [{ groupId: "group-1", label: "Student", headerMode: "new",
  members: [countryKey], memberOrder: [{ fieldKey: countryKey }] }];
renderColumnGroups();
var studentGroup = $groupsContainer.children[0].children[4];
assert(studentGroup.children[0].indexOf("Allow Free-Form") !== -1 &&
  studentGroup.children[1].children[0].children[3].children[0].props.checked &&
  studentGroup.children[1].children[0].children[3].children[1].label === " CodeSet: Country",
  "Grouped student Country fields must expose the same saved free-form setting");
assert(studentGroup.children[0].indexOf("<th scope='col'>Action</th>") !== -1,
  "Student group tables must label their action column");
countryCheck = studentGroup.children[1].children[0].children[3].children[0];
countryCheck.props.checked = false;
countryCheck.handlers.change.call(countryCheck);
assert(!persisted.immcountryofbirth.allowFreeForm &&
  !$groupsContainer.children[0].children[4].children[1].children[0].children[3].children[0].props.checked,
  "Changing grouped student Country free-form must persist and rerender");
var homeKey = "mapping:mapping-home";
config.additionalFields.push({ source: "student", field: "HOME_ROOM", label: "Home Room", orderId: "mapping-home" });
config.order = [homeKey];
config.columnGroups = [];
renderOrder();
var homeCell = $orderBody.children[0].children[3];
assert(!homeCell.children[0].props.checked &&
  homeCell.children[1].label === " List: current student's teachers (CC / Teachers)",
  "Home Room must show its teacher-list source and default to restricted values");
homeCell.children[0].props.checked = true;
homeCell.children[0].handlers.change.call(homeCell.children[0]);
assert(persisted.home_room.allowFreeForm && $orderBody.children[0].children[3].children[0].props.checked,
  "Home Room free-form setting must persist and survive rerender");
config.order = ["group:group-home"];
config.columnGroups = [{ groupId: "group-home", label: "Student", headerMode: "new",
  members: [homeKey], memberOrder: [{ fieldKey: homeKey }] }];
renderColumnGroups();
homeCell = $groupsContainer.children[0].children[4].children[1].children[0].children[3];
assert(homeCell.children[0].props.checked &&
  homeCell.children[1].label === " List: current student's teachers (CC / Teachers)",
  "Grouped Home Room must retain its setting and list source");
var registeredStudentCodeSets = definition.codeSets;
definition.codeSets = [];
assert(!getCodesetKey(config.additionalFields[0]) && !getCodesetKey(config.additionalFields[1]),
  "Without student option registrations neither field may expose a free-form setting");
definition.codeSets = registeredStudentCodeSets;
var originalCountryType = definition.codeSets[0].codeType;
definition.codeSets[0].codeType = "Provider Choice";
assert(createFreeFormCell({ codesetKey: definition.codeSets[0].key, label: "Choice" }).children[1].label ===
  " CodeSet: Provider Choice", "Student settings must display the provider's CodeType");
definition.codeSets[0].codeType = originalCountryType;

["staff", "student"].forEach(function (page) {
  source = fso.OpenTextFile(fso.BuildPath(root,
    "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\" +
    (page === "staff" ? "staff-settings.js" : "student-settings.js")), 1).ReadAll();
  eval(load("getCodesetKey"));
  eval(load("getOrderableFields"));
  eval(load("getOrderableField"));
  eval(load("renderOrder"));
  eval(load("removeMapping"));
  var mainKey = "mapping:mapping-main", otherKey = "mapping:mapping-other";
  var rowKey = "field-row:" + mainKey + ":row-a";
  defaults = [["native", "Native"]];
  config = {
    order: ["native", rowKey, "group:group-1"],
    additionalFields: [
      { source: "extension", table: "U_TEST", field: "custom", label: "Custom", orderId: "mapping-main" },
      { source: "extension", table: "U_TEST", field: "other", label: "Other", orderId: "mapping-other" }
    ],
    columnGroups: [{ groupId: "group-1", label: "Group", headerMode: "new",
      members: [mainKey, otherKey], memberRowIds: {}, memberOrder: [
        { fieldKey: mainKey, rowId: "row-b" }, { fieldKey: otherKey }
      ] }],
    readOnlyFields: [mainKey, rowKey], hiddenFields: ["field-row:" + mainKey + ":row-b"],
    autocompleteSettings: {}
  };
  config.columnGroups[0].memberRowIds[mainKey] = ["row-b"];
  var updates = 0, message = "";
  persistToField = function () { updates++; };
  renderColumnGroups = function () {};
  $status = { text: function (value) { message = value; } };
  renderOrder();
  assert($orderBody.children.length === 3 && $orderBody.children[0].children[4].children.length === 0 &&
    $orderBody.children[2].children[4].children.length === 0,
    page + ": built-in fields and groups must not gain mapping removal buttons");
  var accessCell = $orderBody.children[1].children[2];
  var actionCell = $orderBody.children[1].children[4];
  assert(accessCell.children.length === 1 && actionCell.children.length === 1 &&
    actionCell.children[0].label === "Remove" &&
    actionCell.children[0].attrs["aria-label"].indexOf("Remove ") === 0,
    page + ": the main-order mapping must have its accessible Remove button in the rightmost column");
  actionCell.children[0].handlers.click();
  assert(config.additionalFields.length === 1 && getMappingOrderKey(config.additionalFields[0]) === otherKey &&
    config.order.join(",") === "native,group:group-1" &&
    !config.readOnlyFields.length && !config.hiddenFields.length &&
    config.columnGroups[0].members.join(",") === otherKey &&
    config.columnGroups[0].memberOrder.length === 1 && !config.columnGroups[0].memberRowIds[mainKey] &&
    updates === 1 && message.indexOf("removed") !== -1,
    page + ": removal must persist and clean up the mapping, detached rows, access settings, and group references");

  $groupsContainer = { on: function (event, selector, handler) { this.handler = handler; } };
  var handlerStart = source.indexOf('  $groupsContainer.on("click", ".remove-group-member"');
  var handlerEnd = source.indexOf("\n  });", handlerStart);
  assert(handlerStart !== -1 && handlerEnd !== -1, page + ": group removal handler must exist");
  eval(source.substring(handlerStart, handlerEnd + "\n  });".length));
  var groupButton = { closest: function (selector) {
    return { attr: function (name) {
      if (selector === ".column-group") return "group-1";
      if (name === "data-field-key") return otherKey;
      return undefined;
    } };
  } };
  $groupsContainer.handler.call(groupButton);
  assert(config.additionalFields.length === 1 && config.order.indexOf(otherKey) !== -1 &&
    config.columnGroups[0].members.length === 0 && updates === 2,
    page + ": group removal must return the mapping to the main order without deleting it");
  var mainRow = $orderBody.children.filter(function (row) {
    return row.children[1].label === "Other (other)";
  })[0];
  assert(mainRow && mainRow.children[4].children.length === 1,
    page + ": returned mappings must offer Remove in the main order");
  mainRow.children[4].children[0].handlers.click();
  assert(!config.additionalFields.length && config.order.indexOf(otherKey) === -1 && updates === 3,
    page + ": the main-order Remove button must delete the returned mapping");
  eval(load("readConfig").replace('} catch (error) {', '} catch (error) { throw error;'));
  if (page === "student") {
    eval(load("isEmptyMichiganGeneralGroup"));
    eval(load("normalizeRegisteredMappings"));
  }
  saved = config;
  var reloaded = readConfig(true);
  assert(!reloaded.additionalFields.length && reloaded.order.indexOf(otherKey) === -1,
    page + ": deleted mappings must stay deleted when the configuration is reloaded");
});
WScript.Echo("Free-form settings rendering and persistence passed.");
