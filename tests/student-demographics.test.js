// Run with: cscript //nologo tests\student-demographics.test.js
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
if (!Array.prototype.find) Array.prototype.find = function (callback) {
  for (var i = 0; i < this.length; i++) if (callback(this[i], i, this)) return this[i];
};
if (!Object.keys) Object.keys = function (value) {
  var keys = [];
  for (var key in value) if (Object.prototype.hasOwnProperty.call(value, key)) keys.push(key);
  return keys;
};
if (!Object.create) Object.create = function () { return {}; };
if (!String.prototype.trim) String.prototype.trim = function () {
  return this.replace(/^\s+|\s+$/g, "");
};

var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
function source(path) {
  return fso.OpenTextFile(fso.BuildPath(root, path), 1).ReadAll();
}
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

var settings = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-settings.js");
var runtime = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-edit.js");
var window = {};
eval(source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-demographics-definition.js"));
var definition = window.IISDStudentDemographicsDefinition;
var absentDefaults = definition.makeDefaultConfig();
eval(source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\registrations.js"));
var studentRegistration = eval("(" + source("IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json") + ")");
assert(window.IISDRegistrations.merge([{ filename: "registration_IISD_Student_Extensions.json", data: studentRegistration }],
  "student-demographics", definition, []).length === 0, "Student registration must load");
var demographicsDefinition = definition;
var defaults = definition.fields, studentFields = definition.studentFields;
var extensionFields = definition.extensionFields, defaultExtensionMappings = definition.defaultExtensionMappings;
var transferDefinition = null;
var emergencyDefinition = null;
var teacherDefinition = null, teacherRows = null;
new Function(settings);
new Function(runtime);
eval(settings.substring(settings.indexOf("var michiganGeneralStudentFields"), settings.indexOf("// Exit when this shared script")));
eval(loadFunction(settings, "getMappingOrderKey"));
eval(loadFunction(settings, "makeDefaultConfig"));
eval(loadFunction(settings, "normalizeRegisteredMappings"));
eval(loadFunction(settings, "validMapping"));
eval(loadFunction(settings, "validColumnGroup"));
eval(loadFunction(settings, "parseGroupRowOrderKey"));
eval(loadFunction(settings, "getGroupOrderKey"));
eval(loadFunction(settings, "normalizeGroupMemberOrder"));
eval(loadFunction(settings, "isSubmitButtonKey"));
eval(loadFunction(settings, "readConfig"));
eval(loadFunction(settings, "getGroupById"));
eval(loadFunction(settings, "isEmptyMichiganGeneralGroup"));
eval(loadFunction(settings, "removeEmptyMichiganGeneralGroup"));
eval(loadFunction(settings, "isMichiganGeneralMapping"));
eval(loadFunction(settings, "addMichiganGeneralMappingsToGroup"));
eval(loadFunction(settings, "isHomeAddressAreaGroup"));
eval(loadFunction(settings, "getGroupedFieldKeys"));
eval(loadFunction(settings, "mergeDeployedColumnGroups"));
eval(loadFunction(settings, "getFieldAccess"));
eval(loadFunction(settings, "getCodesetKey"));
eval(loadFunction(settings, "getOrderableFields"));
eval(loadFunction(runtime, "applyDeployedColumnGroups"));
eval(loadFunction(runtime, "markStudentOptions"));

var markedAttributes = {};
var existingCountry = { length: 1, attr: function (name, value) { markedAttributes[name] = value; return this; } };
markStudentOptions(existingCountry, { source: "extension", table: "s_mi_stu_gc_x", field: "IMMCountryOfBirth" });
assert(markedAttributes["data-iisd-student-options-key"] === "immcountryofbirth" &&
  markedAttributes.hasOwnProperty("data-iisd-autocomplete"),
  "Registered Country controls must be marked for autocomplete regardless of casing");
markedAttributes = {};
markStudentOptions(existingCountry, { source: "extension", table: "U_IISD_Students", field: "Nickname" });
assert(!markedAttributes.hasOwnProperty("data-iisd-student-options-key"),
  "Unregistered extension fields must not receive autocomplete");

var config = makeDefaultConfig();
var otherDefaults = makeDefaultConfig();
config.additionalFields[0].label = "Changed";
assert(otherDefaults.additionalFields[0].label === "School Email" &&
  definition.defaultExtensionMappings[0].label === "School Email",
  "Student definition must create independent default mappings");
config = makeDefaultConfig();
[
  ["IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_student_demographics.html", "student-settings.js"],
  ["IISD_Configuration\\web_root\\admin\\students\\generaldemographics.iisd_configuration.content.footer.txt", "student-edit.js"]
].forEach(function (entry) {
  var markup = source(entry[0]);
  var definitionIndex = markup.indexOf("student-demographics-definition.js");
  assert(definitionIndex !== -1 && markup.indexOf(entry[1]) > definitionIndex,
    "Student demographics pages must load their definition before the settings or runtime script");
});
var originalContactTypesDisabled = false;
var footer = source("IISD_Student_Extensions\\web_root\\admin\\students\\generaldemographics.iisd_student_extensions.content.footer.txt");
[
  ["U_IISD_Students", "LearningSetting", "iisdExtension_u_iisd_students_learningsetting"],
  ["U_IISD_Students", "Pupil_Code", "iisdExtension_u_iisd_students_pupil_code"],
  ["U_IISD_Students", "BusNumberAM", "iisdExtension_u_iisd_students_busnumberam"],
  ["U_IISD_Students", "BusNumberPM", "iisdExtension_u_iisd_students_busnumberpm"],
  ["U_IISD_Students", "Graduation_Date", "iisdExtension_u_iisd_students_graduation_date"],
  ["U_IISD_Students", "Final_Class_Rank", "iisdExtension_u_iisd_students_final_class_rank"],
  ["S_MI_STU_GC_X", "ethnicIndian", "iisdExtension_s_mi_stu_gc_x_ethnicindian"],
  ["S_MI_STU_GC_X", "ethnicAsian", "iisdExtension_s_mi_stu_gc_x_ethnicasian"],
  ["S_MI_STU_GC_X", "ethnicBlack", "iisdExtension_s_mi_stu_gc_x_ethnicblack"],
  ["S_MI_STU_GC_X", "ethnicPacific", "iisdExtension_s_mi_stu_gc_x_ethnicpacific"],
  ["S_MI_STU_GC_X", "ethnicWhite", "iisdExtension_s_mi_stu_gc_x_ethnicwhite"],
  ["S_MI_STU_GC_X", "ethnicHispanic", "iisdExtension_s_mi_stu_gc_x_ethnichispanic"]
].forEach(function (entry) {
  var catalogEntry = extensionFields.filter(function (field) {
    return field.table === entry[0] && field.field === entry[1];
  });
  assert(catalogEntry.length === 1 && catalogEntry[0].coreTable === "Students" &&
    footer.indexOf('id="' + entry[2] + '"') !== -1,
    "New extension field must have a matching catalog entry and runtime template: " + entry[1]);
});
assert(studentFields.some(function (field) {
  return field.field === "lunchstatus" && field.source === "student";
}) && footer.indexOf('id="iisdStudent_lunchstatus"') !== -1,
  "Lunch Status must have a matching student catalog entry and runtime template");
assert(studentFields.some(function (field) {
  return field.field === "home_room" && field.source === "student";
}) && footer.indexOf('id="iisdStudent_home_room"') !== -1,
  "Home Room must be available as a default student mapping and have a runtime template");
assert(config.order[0] === "Name" && config.order[1] === "LegalName" && config.order[17] === "OldGuardianship",
  "Default order must use the documented student fields");
assert(config.order[16] === "mapping:mapping-iisd-home-room" &&
  config.order.indexOf("Neighborhood") === -1 &&
  config.additionalFields.length === 9 &&
  config.additionalFields[0].field === "School_Email" &&
  config.additionalFields[1].field === "Personal_Email" &&
  config.additionalFields[8].field === "home_room" &&
  config.additionalFields[8].source === "student" &&
  config.order.indexOf("mapping:mapping-iisd-school-email") !== -1 &&
  config.order.indexOf("mapping:mapping-iisd-personal-email") !== -1 &&
  config.additionalFields.filter(function (mapping) {
    return mapping.table === "S_MI_STU_GC_X" && mapping.field.indexOf("ethnic") === 0;
  }).length === 6,
  "Release-default extension fields and Home Room must be included in the initial order without a standalone Neighborhood row");
assert(config.hiddenFields.join(",") === config.additionalFields.filter(function (mapping) {
  return mapping.source === "extension";
}).map(getMappingOrderKey).join(","),
  "All release-default student extension mappings must start hidden, matching the supplied PowerSchool defaults");
assert(runtime.indexOf("config = (teacherDefinition || transferDefinition || emergencyDefinition || demographicsDefinition).makeDefaultConfig()") !== -1,
  "An empty runtime preference must use the same release defaults as the settings page");
var saved = {
  order: ["dob", "Name", "mapping:mapping-custom-school"],
  hiddenFields: ["dob"],
  additionalFields: [{
    label: "School Email", source: "extension", table: "u_iisd_students",
    field: "school_email", orderId: "mapping-custom-school", writeBack: ""
  }]
};
var JSON = { parse: function () { return saved; } };
var $configField = { val: function () { return "saved"; } };
var status = "";
var $status = { text: function (value) { status = value; } };
function setStatus(message) { $status.text(message); }
var restored = readConfig();
assert(restored.order.join(",") === "dob,Name,mapping:mapping-custom-school" &&
  restored.hiddenFields[0] === "dob" && restored.additionalFields.length === 1 &&
  restored.additionalFields[0].orderId === "mapping-custom-school" &&
  restored.additionalFields[0].coreTable === "Students" &&
  restored.additionalFields[0].joinKey === "DCID",
  "Saved student order, access and mappings must survive without release defaults being forced: " + status);
var registeredExtensionFields = extensionFields;
extensionFields = [];
saved = {
  order: ["mapping:mapping-custom-school"], hiddenFields: ["mapping:mapping-custom-school"],
  additionalFields: [{ label: "School Email", source: "extension", table: "u_iisd_students",
    field: "school_email", orderId: "mapping-custom-school", writeBack: "" }]
};
restored = readConfig(true);
assert(restored.additionalFields.length === 1 && restored.additionalFields[0].table === "u_iisd_students" &&
  restored.order[0] === "mapping:mapping-custom-school" && restored.hiddenFields[0] === restored.order[0],
  "An unavailable plugin must not remove saved mappings or access settings");
extensionFields = registeredExtensionFields;
normalizeRegisteredMappings(restored.additionalFields);
assert(restored.additionalFields[0].table === "U_IISD_Students" &&
  restored.additionalFields[0].coreTable === "Students" &&
  restored.additionalFields[0].orderId === "mapping-custom-school",
  "Registration must normalize a saved mapping without changing its ID");
saved.autocompleteSettings = { immcountryofbirth: { allowFreeForm: true } };
restored = readConfig(true);
assert(restored.autocompleteSettings.immcountryofbirth.allowFreeForm,
  "Student CodeSet settings must survive reload and import normalization");
saved.autocompleteSettings.immcountryofbirth.allowFreeForm = "yes";
var invalidAutocomplete = false;
try { readConfig(true); } catch (error) { invalidAutocomplete = true; }
assert(invalidAutocomplete, "Invalid student CodeSet settings must be rejected during import");
saved = {
  order: ["Name", "mapping:mapping-home"],
  additionalFields: [{ label: "Home Room", source: "student", field: "home_room",
    table: "", coreTable: "", joinKey: "", writeBack: "", orderId: "mapping-home" }]
};
restored = readConfig();
assert(restored.additionalFields.some(function (mapping) {
  return mapping.source === "student" && mapping.field === "home_room" && mapping.orderId === "mapping-home";
}) && restored.order.indexOf("mapping:mapping-home") !== -1,
  "Existing student mappings and their order must survive without the manual editor");
saved = { order: ["submit:submit-1", "dob", "submit:submit-2", "submit:submit-1", "submit:bad id"] };
restored = readConfig(true);
assert(restored.order[0] === "submit:submit-1" && restored.order[1] === "dob" &&
  restored.order[2] === "submit:submit-2" &&
  restored.order.filter(function (key) { return key === "submit:submit-1"; }).length === 1 &&
  restored.order.indexOf("submit:bad id") === -1,
  "Student reload and import normalization must preserve unique Submit buttons and their positions");
["student", "staff"].forEach(function (page) {
  var markup = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_" + page + "_demographics.html");
  assert(markup.indexOf('id="add-field"') === -1 && markup.indexOf("Add a field mapping") === -1 &&
    markup.indexOf('id="additional-fields"') === -1 && markup.indexOf('id="extension-field-catalog"') !== -1,
    "Settings must omit the additional mappings table while retaining the catalog: " + page);
  var tableStart = markup.indexOf('id="field-order"');
  var tableEnd = markup.indexOf("</table>", tableStart);
  var orderTable = markup.substring(tableStart, tableEnd);
  assert(tableStart !== -1 && tableEnd !== -1 &&
    /<th scope="col">Allow Free-Form<\/th>\s*<th scope="col">Action<\/th>/.test(orderTable),
    "The main field order must have an Action column after Allow Free-Form: " + page);
});
saved = { order: ["LegalName", "dob", "Name"], hiddenFields: ["LegalName"] };
restored = readConfig();
config = restored;
var legalNameEnabled = true;
originalContactTypesDisabled = false;
var legalField = getOrderableFields().filter(function (field) { return field.key === "LegalName"; })[0];
assert(restored.order[0] === "LegalName" && restored.order[1] === "dob" &&
  legalField && legalField.access === "Hidden",
  "Customer-selected Legal Name order and access must be retained and exposed in settings");
legalNameEnabled = false;
assert(!getOrderableFields().some(function (field) { return field.key === "LegalName"; }),
  "Legal Name must be absent from available order fields when its PowerSchool preference is unchecked");
legalNameEnabled = true;
assert(getOrderableFields().some(function (field) { return field.key === "LegalName"; }),
  "Legal Name must be available in the order fields when its PowerSchool preference is checked");
assert(getOrderableFields().some(function (field) { return field.key === "OldGuardianship"; }),
  "Legacy Guardianship must be available in the order editor when original contact types are enabled");
originalContactTypesDisabled = true;
assert(!getOrderableFields().some(function (field) { return field.key === "OldGuardianship"; }),
  "Legacy Guardianship must be hidden from the order editor when original contact types are disabled");
originalContactTypesDisabled = false;
config.columnGroups = [{ groupId: "group-oldguardianship" }];
assert(getOrderableFields().some(function (field) { return field.key === "OldGuardianship"; }),
  "Legacy Guardianship must remain visible when original contact types are enabled");
config.columnGroups = [];
saved = {
  order: ["group:group-homeaddress", "Neighborhood"],
  columnGroups: [{
    groupId: "group-homeaddress",
    label: "Home Address",
    headerMode: "existing",
    members: ["HomeAddress"],
    memberRowIds: {
      HomeAddress: ["generalDemoPageTRStreetApt", "generalDemoPageTRArea"]
    }
  }]
};
restored = readConfig();
config = restored;
assert(restored.order.join(",") === "group:group-homeaddress" &&
  !getOrderableFields().some(function (field) { return field.key === "Neighborhood"; }),
  "Saved configs must not show Area/Neighborhood separately when Home Address already contains its row");
saved = null;
assert(source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_student_demographics.html").indexOf('id="reset-config"') !== -1 &&
source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_staff_demographics.html").indexOf('id="reset-config"') !== -1,
  "Both settings pages must offer an explicit release-default reset");
assert(settings.indexOf("if (!hasSavedConfiguration) mergeDeployedColumnGroups(config)") !== -1 &&
  runtime.indexOf("if (!hasSavedConfiguration) applyDeployedColumnGroups(defaultsConfig)") !== -1 &&
  runtime.indexOf("ensureLegalNameInOrder") === -1,
  "Saved student configuration must not be migrated to release defaults on settings or runtime load");
assert(new RegExp("if \\(!hasSavedConfiguration\\) \\{\\r?\\n\\s+legalNameEnabled = false;\\r?\\n\\s+\\$legalNameEnabled\\.prop\\(\"checked\", false\\);").test(settings) &&
  settings.substring(settings.indexOf('$j("#reset-config")')).indexOf("legalNameEnabled = false;") !== -1,
  "Fresh and reset student defaults must disable Legal Name to match the supplied configuration metadata");
assert(settings.indexOf('$form.trigger("submit")') > settings.indexOf('$j("#reset-config")') &&
  settings.substring(settings.indexOf('$j("#reset-config")')).indexOf("mergeDeployedColumnGroups(config)") !== -1,
  "Explicit reset must rebuild from release defaults and submit the PowerSchool preference form");
saved = null;
readConfig();
assert(status.indexOf("could not be read") !== -1, "Invalid preferences must be reported");

var groupsText = source("IISD_Configuration\\web_root\\admin\\iisd_configuration\\student-demographics-default-column-groups.json");
var groups = eval("(" + groupsText + ")");
eval(loadFunction(settings, "getGroupRowLabel"));
function getFieldLabel(key) { return key; }
groups.groups.forEach(function (group) {
  group.members.forEach(function (member) {
    (member.rowIds || []).forEach(function (rowId) {
      var label = getGroupRowLabel({ fieldKey: member.fieldKey, rowId: rowId });
      assert(label && label.indexOf(rowId) === -1,
        "Default group row must have a readable label: " + rowId);
    });
  });
});
assert(getGroupRowLabel({ fieldKey: "PhoneNumbers", rowId: "unknownRow" }) === "PhoneNumbers (unknownRow)",
  "Unknown group rows must retain the field-and-row fallback");
var console = { warn: function (message) { throw new Error(message); } };
config = absentDefaults;
applyDeployedColumnGroups(groups);
assert(!config.columnGroups.some(function (group) { return group.groupId === "group-ethnic-codes"; }) &&
  !config.order.some(function (key) { return key.indexOf("mapping:") === 0; }),
  "Runtime defaults must not add absent plugin mappings or their empty group");
config = definition.makeDefaultConfig();
config.additionalFields = [];
config.order = absentDefaults.order.filter(function (key) { return key.indexOf("group:") !== 0; });
var deployedColumnGroups = groups.groups;
mergeDeployedColumnGroups(config);
assert(!config.columnGroups.some(function (group) { return group.groupId === "group-ethnic-codes"; }),
  "Settings defaults must not add an empty plugin mapping group");
config = makeDefaultConfig();
groups.groups[0].layout = "horizontal";
applyDeployedColumnGroups(groups);
assert(config.columnGroups[0].layout === "horizontal",
  "Runtime must retain a deployed horizontal layout");
config = makeDefaultConfig();
mergeDeployedColumnGroups(config);
assert(config.columnGroups[0].layout === "horizontal",
  "Settings must retain a deployed horizontal layout");
delete groups.groups[0].layout;
config = makeDefaultConfig();
applyDeployedColumnGroups(groups);
assert(config.columnGroups.length === 6 && config.order.indexOf("HomeAddress") === -1 &&
  config.order.indexOf("group:group-homeaddress") === 2,
  "Default groups must replace their fields at the existing order position");
assert(config.order.join(",") ===
  "Name,LegalName,group:group-homeaddress,group:group-mailingaddress,group:group-phonenumbewrs," +
  "Age,AggMembership,dob,submit:submit-1796999638910-1,group:group-ethnicity,gender,GradeLevel,GradYear," +
  "PreviousStudentId,ssn,StudentNumber,mapping:mapping-iisd-home-room,group:group-oldguardianship,mapping:mapping-iisd-school-email," +
  "mapping:mapping-iisd-personal-email,group:group-ethnic-codes" &&
  config.columnGroups.map(function (group) { return group.groupId; }).join(",") ===
  "group-homeaddress,group-mailingaddress,group-phonenumbewrs,group-ethnicity,group-ethnic-codes,group-oldguardianship",
  "Initial and reset student order must match the supplied native PowerSchool configuration");
var homeAddressGroup = config.columnGroups.find(function (group) { return group.groupId === "group-homeaddress"; });
assert(homeAddressGroup.memberOrder.length === 4 &&
  homeAddressGroup.memberOrder[3].rowId === "generalDemoPageTRArea",
  "Home Address default group must also include the Area row");
var guardian = config.columnGroups.find(function (group) { return group.groupId === "group-oldguardianship"; });
assert(guardian.headerMode === "new" && guardian.memberOrder.length === 10 &&
  guardian.memberOrder[0].rowId === "generalDemoPageTRGuardianEmail" &&
  guardian.memberOrder[1].rowId === "generalDemoPageTRGuardianship" &&
  guardian.memberOrder[9].rowId === "generalDemoPageTRMotherHomePhone",
  "Guardianship must create a header and match the supplied native row order");
var ethnicCodes = config.columnGroups.find(function (group) { return group.groupId === "group-ethnic-codes"; });
assert(ethnicCodes.headerMode === "existingId" &&
  ethnicCodes.headerRowId === "tr-headerrow-ethniccodes" &&
  ethnicCodes.memberOrder.length === 6 &&
  ethnicCodes.members[0] === "mapping:mapping-iisd-ethnic-indian" &&
  ethnicCodes.members[5] === "mapping:mapping-iisd-ethnic-hispanic",
  "Ethnic-code rows must be grouped beneath their existing template header");
assert(runtime.indexOf('$studentTableBody.append($header.detach());') <
  runtime.indexOf('$j(templateSelector).remove()'),
  "Configured headers from the hidden template table must be moved before that table is removed");
guardian.members = [];
guardian.memberOrder = [];
guardian.memberRowIds = {};
config.order.push("field-row:OldGuardianship:generalDemoPageTRGuardianEmail");
applyDeployedColumnGroups(groups);
assert(guardian.members.length === 0 && guardian.memberOrder.length === 0,
  "Runtime must not restore members deliberately removed from a saved group");
mergeDeployedColumnGroups(config);
assert(guardian.members.length === 0 && guardian.memberOrder.length === 0,
  "Settings must not restore members deliberately removed from a saved group");
config = makeDefaultConfig();
mergeDeployedColumnGroups(config, ["group-oldguardianship"]);
assert(config.columnGroups.length === 1 &&
  config.columnGroups[0].groupId === "group-oldguardianship" &&
  config.columnGroups[0].memberOrder.length === 10,
  "Enabling original contact types must add only the complete Legacy Guardianship release group to saved configurations");
config = makeDefaultConfig();
config.disabledDefaultGroups = ["group-homeaddress"];
applyDeployedColumnGroups(groups);
assert(config.columnGroups.length === 5 && config.order.indexOf("HomeAddress") !== -1,
  "Disabled defaults must not be reintroduced");

var rowIds = definition.rowIds, validationKeys = definition.validationKeys;
eval(loadFunction(runtime, "getRowsByFieldName"));
function getMappingByOrderKey(key) {
  return key === "mapping:existing" ? { orderId: "existing" } : null;
}
function getMappingRowId(mapping) { return "iisd-field-" + mapping.orderId; }
var mappingRows = {};
function isHeaderRow() { return true; }
var elements = {};
function row(id, text) { return { id: id, text: text || "" }; }
function wrapped(nodes) {
  return {
    0: nodes[0], length: nodes.length,
    each: function (callback) { for (var i = 0; i < nodes.length; i++) callback.call(nodes[i], i); return this; },
    filter: function (predicate) {
      if (typeof predicate !== "function") return this;
      return wrapped(nodes.filter(function (node, i) { return predicate.call(node, i); }));
    },
    closest: function () { return nodes.length && nodes[0].row ? wrapped([nodes[0].row]) : this; },
    text: function () { return nodes.length ? nodes[0].text : ""; },
    attr: function (name) { return nodes.length ? nodes[0][name] : undefined; }
  };
}
function $j(value) {
  if (typeof value !== "string") return wrapped(value ? [value] : []);
  if (value === "tr") return wrapped([elements.header]);
  if (value.charAt(0) === "#") return wrapped(elements[value.substring(1)] ? [elements[value.substring(1)]] : []);
  return wrapped([]);
}
elements.header = row("header", "Phone Numbers");
elements.generalDemoPageTRHomePhone = row("home");
elements.generalDemoPageTRMobilePhone = row("mobile");
elements.phoneNumbersSelect = elements.generalDemoPageTRHomePhone;
var found = getRowsByFieldName("PhoneNumbers");
assert(found.length === 3 && found[0][0] === elements.header &&
  found[1][0] === elements.generalDemoPageTRHomePhone && found[2][0] === elements.generalDemoPageTRMobilePhone,
  "Phone numbers must include the header and both rows without duplicating the fallback row");
found = getRowsByFieldName("PhoneNumbers", false);
assert(found.length === 2 && found[0][0] === elements.generalDemoPageTRHomePhone,
  "Grouped phone rows must omit the existing header");
mappingRows.existing = wrapped([elements.generalDemoPageTRHomePhone]);
found = getRowsByFieldName("mapping:existing");
assert(found.length === 1 && found[0][0] === elements.generalDemoPageTRHomePhone &&
  elements.generalDemoPageTRHomePhone.id === "home", "Mapped native rows must retain their PowerSchool IDs");
teacherRows = { rows: { homePhone: wrapped([elements.generalDemoPageTRHomePhone]) } };
found = getRowsByFieldName("homePhone", false);
assert(found.length === 1 && found[0][0] === elements.generalDemoPageTRHomePhone,
  "Teacher group members must resolve to their localized native rows");
teacherRows = null;
var legalNameRow = row();
elements.legalLastName = { row: legalNameRow };
found = getRowsByFieldName("LegalName");
assert(found.length === 1 && found[0][0] === legalNameRow && !legalNameRow.id,
  "Legal Name must resolve its ID-less row through the existing field lookup");
delete elements.legalLastName;
assert(getRowsByFieldName("LegalName").length === 0, "A missing optional Legal Name field must be skipped");

eval(loadFunction(runtime, "getGroupRowOrderEntry"));
eval(loadFunction(runtime, "applyFieldAccess"));
var hiddenRow = { hidden: false, disabled: false };
getRowsByFieldName = function (key, includeHeader, ids) {
  return ids && ids[0] === "generalDemoPageTRHomePhone"
    ? [{ hide: function () { hiddenRow.hidden = true; } }] : [];
};
function setRowsReadOnly() { throw new Error("Unexpected read-only operation"); }
applyFieldAccess(["field-row:PhoneNumbers:generalDemoPageTRHomePhone"], true);
assert(hiddenRow.hidden && !hiddenRow.disabled,
  "Hiding a student group member must not disable its submitted control");

var fragment = source("IISD_Student_Extensions\\web_root\\admin\\students\\generaldemographics.iisd_student_extensions.content.footer.txt");
var homeRoomInput = /<input\b[^>]*id="iisd-student-home-room"[^>]*>/.exec(fragment);
assert(homeRoomInput &&
  homeRoomInput[0].indexOf('name="home_room"') !== -1 &&
  homeRoomInput[0].indexOf('value="~(home_room)"') !== -1 &&
  homeRoomInput[0].indexOf('list="iisd-student-home-room-options"') !== -1,
  "Home Room must offer suggestions while retaining its editable text and saved field binding");
var homeRoomOptions = /<datalist id="iisd-student-home-room-options">([\s\S]*?)<\/datalist>/.exec(fragment);
var homeRoomSql = homeRoomOptions ? homeRoomOptions[1] : "";
var compactHomeRoomSql = homeRoomSql.replace(/\s+/g, "");
assert(homeRoomOptions &&
  /SELECT DISTINCT\s+t\.last_name TeacherLastName,/.test(homeRoomOptions[1]) &&
  compactHomeRoomSql.indexOf("JOINteacherstONcc.teacherid=t.id") !== -1 &&
  compactHomeRoomSql.indexOf("cc.dateleft>SYSDATE") !== -1 &&
  compactHomeRoomSql.indexOf("cc.dateenrolled<=SYSDATE+5") !== -1 &&
  compactHomeRoomSql.indexOf("cc.studentid=~(curstudid)") !== -1 &&
  compactHomeRoomSql.indexOf("ORDERBYt.last_name") !== -1 &&
  compactHomeRoomSql.indexOf("REPLACE(REPLACE(REPLACE(t.last_name,'&','&amp;'),'<','&lt;'),'>','&gt;')TeacherLastNameHtml") !== -1 &&
  /<option>\s*~\(TeacherLastNameHtml\)\s*<\/option>/.test(homeRoomSql),
  "Home Room suggestions must use the current student's active/upcoming teachers and HTML-escaped names");
var pageFragment = source("IISD_Configuration\\web_root\\admin\\students\\generaldemographics.iisd_configuration.content.footer.txt");
assert(pageFragment.indexOf("~[wc:iisd_configuration_styles]") !== -1 &&
  pageFragment.indexOf("iisd-configuration.css") === -1,
  "The main student page fragment must load the shared stylesheet through its wildcard");
assert(fragment.indexOf("student-edit.js") < 0 &&
  fragment.indexOf("student-demographics-definition.js") < 0,
  "The extension fragment must provide controls without loading main runtime scripts");
var districtEntryInput = /<input\b[^>]*id="iisd-student-district-entry"[^>]*>/.exec(fragment);
assert(districtEntryInput &&
  districtEntryInput[0].indexOf('type="text"') !== -1 &&
  districtEntryInput[0].indexOf('name="districtentrydate"') !== -1 &&
  districtEntryInput[0].indexOf('value="~(districtentrydate)"') !== -1 &&
  districtEntryInput[0].indexOf("data-validation='{\"type\":\"date\"}'") !== -1,
  "District Entry Date must use PowerSchool date validation with its original text binding");
eval(loadFunction(pageFragment, "positionLegalSuffix"));
var warnings = [];
console.warn = function (message) { warnings.push(message); };
var legalElements = {};
function legalSelection(node) {
  return {
    0: node, length: node ? 1 : 0,
    closest: function () { return legalSelection(node && node.row); },
    filter: function () { return this; },
    parent: function () { return legalSelection(node && node.parent); },
    is: function (other) { return !!node && node === other[0]; },
    after: function (other) {
      var rows = node.parent.rows;
      rows.splice(rows.indexOf(other[0]), 1);
      rows.splice(rows.indexOf(node) + 1, 0, other[0]);
      return this;
    },
    width: function (value) { node.width = value; return this; },
    insertAfter: function (other) { node.insertedAfter = other[0]; return this; }
  };
}
$j = function (selector) { return legalSelection(legalElements[selector]); };
positionLegalSuffix();
assert(warnings.length === 0, "Absent optional legal controls must be ignored");
legalElements["#legalLastName"] = {};
legalElements["#legalSuffixTextInput"] = {};
positionLegalSuffix();
assert(legalElements["#legalSuffixTextInput"].width === 50 &&
  legalElements["#legalSuffixTextInput"].insertedAfter === legalElements["#legalLastName"],
  "Legal suffix must be 50 pixels wide and follow the legal last name control");
delete legalElements["#legalLastName"];
positionLegalSuffix();
assert(warnings.length === 1, "A legal suffix without its target must report the missing field");

assert(fragment.indexOf('name="home_room" value="~(home_room)"') !== -1 &&
  fragment.indexOf('id="iisdStudent_home_room"') !== -1,
  "Home Room must have a server-rendered student field template");
eval(loadFunction(runtime, "getStudentMappingRow"));
eval(loadFunction(runtime, "applyTemplateTitle"));
var templateLabel = { text: "" };
var templateCell = { title: "[Students]home_room" };
var templateRow = { id: "iisdStudent_home_room", label: templateLabel, cells: [templateCell] };
var templateInput = { name: "home_room", row: templateRow };
templateRow.control = templateInput;
var studentControls = [];
var appendedRows = [];
var studentTemplates = { "#iisdStudent_home_room": templateRow };
function mappingSelection(nodes) {
  return {
    0: nodes[0], length: nodes.length,
    find: function (selector) {
      if (!nodes.length) return mappingSelection([]);
      if (selector === "input, select, textarea") return mappingSelection(nodes[0].control ? [nodes[0].control] : studentControls);
      if (selector === "label") return mappingSelection(nodes[0].label ? [nodes[0].label] : []);
      return mappingSelection([]);
    },
    filter: function (predicate) {
      return typeof predicate === "function"
        ? mappingSelection(nodes.filter(function (node, i) { return predicate.call(node, i); })) : this;
    },
    first: function () { return mappingSelection(nodes.slice(0, 1)); },
    closest: function () { return mappingSelection(nodes.length && nodes[0].row ? [nodes[0].row] : []); },
    children: function () { return mappingSelection(nodes.length && nodes[0].cells ? nodes[0].cells : []); },
    attr: function (name, value) {
      if (arguments.length === 1) return nodes.length ? nodes[0][name] : undefined;
      if (nodes.length) nodes[0][name] = value;
      return this;
    },
    text: function (value) { if (nodes.length) nodes[0].text = value; return this; },
    detach: function () { return this; }
  };
}
$j = function (value) {
  if (typeof value === "string") return mappingSelection(studentTemplates[value] ? [studentTemplates[value]] : []);
  return mappingSelection(value ? [value] : []);
};
var $studentTable = mappingSelection([{}]);
var $studentTableBody = {
  append: function (selection) {
    appendedRows.push(selection[0]);
    studentControls.push(selection[0].control);
  }
};
var homeRoom = { source: "student", field: "HOME_ROOM", label: "Home Room (K-6 Only)", orderId: "mapping-home" };
var existingRow = { id: "native-home", cells: [{}] };
studentControls = [{ name: "home_room", row: existingRow }];
assert(getStudentMappingRow(homeRoom)[0] === existingRow && appendedRows.length === 0,
  "Existing student controls must be reused without adding duplicate fields");
assert(studentControls[0]["data-iisd-student-options-key"] === "home_room" &&
  studentControls[0].list === "iisd-student-home-room-options",
  "A reused Home Room control must receive the teacher list and validation marker");
assert(existingRow.cells[0].title === "[Students]home_room",
  "Existing field rows must receive the template's field-name tooltip");
studentControls = [{ name: "generated", "data-validation": '{"key":"students.home_room"}', row: existingRow }];
JSON.parse = function (value) { return value.indexOf("students.home_room") !== -1 ? { key: "students.home_room" } : {}; };
assert(getStudentMappingRow(homeRoom)[0] === existingRow && appendedRows.length === 0,
  "Generated control names must be recognized by their student validation key");
studentControls = [];
var homeRow = getStudentMappingRow(homeRoom);
assert(homeRow[0] === templateRow && templateRow.id === "iisd-field-mapping-home" &&
  templateLabel.text === "Home Room (K-6 Only)" && templateInput["data-iisd-student-options-key"] === "home_room" &&
  appendedRows.length === 1,
  "Home Room must render the configured label and add its server-rendered row");
assert(getStudentMappingRow(homeRoom)[0] === templateRow && appendedRows.length === 1,
  "Repeated mappings must not add another Home Room control");
var districtRow = { id: "iisdStudent_districtofresidence", label: {}, cells: [{ title: "[Students]districtOfResidence" }] };
districtRow.control = { name: "[Students]districtOfResidence", row: districtRow };
studentTemplates["#iisdStudent_districtofresidence"] = districtRow;
studentControls = [];
var districtMapping = { field: "districtOfResidence", label: "District of Residence", orderId: "mapping-district" };
assert(getStudentMappingRow(districtMapping)[0] === districtRow && appendedRows.length === 2,
  "District of Residence must move its student template into the form");
assert(getStudentMappingRow(districtMapping)[0] === districtRow && appendedRows.length === 2,
  "A bracketed Students binding must reuse the existing row without duplication");
var lunchMappings = [
  { field: "lunchstatus", label: "Lunch Status", template: "lunchstatus" },
  { field: "balance1", label: "Current Balance", template: "lunchbalance" },
  { field: "attendance_letter", label: "Attendance Letter Sent", template: "attendancelettersent" }
];
studentControls = [];
lunchMappings.forEach(function (item) {
  assert(studentFields.some(function (field) {
    return field.source === "student" && field.field === item.field && field.label === item.label;
  }), "Each split lunch field must be available separately in the catalog: " + item.field);
  var templateId = "iisdStudent_" + item.template;
  var start = footer.indexOf('<tr id="' + templateId + '">');
  var markup = footer.substring(start, footer.indexOf("</tr>", start));
  assert(start !== -1, "Each split lunch field must have its own template: " + item.field);
  if (item.field === "balance1") {
    assert(markup.indexOf("$~(balance1)") !== -1 && !/<(?:input|select)\b/.test(markup),
      "Current Balance must remain a server-rendered display, not an editable control");
  } else {
    assert(markup.indexOf('name="[01]' + item.field + '"') !== -1,
      "The split lunch controls must retain their native PowerSchool bindings");
  }
  var row = { id: templateId, cells: [{}] };
  if (item.field !== "balance1") row.control = { name: item.field, row: row };
  studentTemplates["#" + templateId] = row;
  item.row = row;
});
var lunchAppendStart = appendedRows.length;
lunchMappings.forEach(function (item, index) {
  var mapping = { field: item.field.toUpperCase(), label: item.label, orderId: "mapping-lunch-" + index };
  assert(getStudentMappingRow(mapping)[0] === item.row &&
    item.row.id === "iisd-field-" + mapping.orderId &&
    appendedRows.length === lunchAppendStart + index + 1,
    "Each lunch mapping must move only its own row with an independent ordering/access ID");
});
assert(getStudentMappingRow({
  field: "attendance_letter", label: "Attendance Letter Sent", orderId: "mapping-existing-letter"
})[0] === lunchMappings[2].row && appendedRows.length === lunchAppendStart + 3,
  "Attendance Letter Sent must reuse its existing native control without duplicating the row");
warnings = [];
assert(getStudentMappingRow({ field: "unknown", label: "Unknown", orderId: "mapping-unknown" }).length === 0 &&
  warnings.length === 1, "Student fields without a control or template must report the missing binding");

var requestedFields = [
  { field: "state_studentnumber", source: "student", reference: "[Students]state_studentnumber" },
  { field: "districtentrydate", source: "student", reference: "[Students]districtentrydate" },
  { field: "districtOfResidence", source: "student", reference: "[Students]districtOfResidence", binding: "[Students]districtOfResidence" },
  { field: "student_web_id", source: "student", reference: "[Students]student_web_id" },
  { field: "Nickname", source: "extension", table: "U_IISD_Students", maxlength: "50" },
  { field: "residentMembership", source: "extension" },
  { field: "FTE", source: "extension" },
  { field: "FTE52", source: "extension" },
  { field: "FTE53", source: "extension" },
  { field: "immCountryOfBirth", source: "extension" },
  { field: "residentCounty", source: "extension" },
  { field: "residentLEA", source: "extension" },
  { field: "operISDESA", source: "extension" }
];
requestedFields.forEach(function (item) {
  var table = item.table || "S_MI_STU_GC_X";
  var reference = item.reference || "[Students." + table + "]" + item.field;
  var id = item.source === "student" ? "iisdStudent_" + item.field.toLowerCase() :
    "iisdExtension_" + table.toLowerCase() + "_" + item.field.toLowerCase();
  var start = fragment.indexOf('<tr id="' + id + '">');
  var end = fragment.indexOf("</tr>", start);
  var rowMarkup = fragment.substring(start, end);
  var binding = item.binding || (item.source === "student" ? item.field : reference);
  var isIsdesaSelect = item.field === "residentMembership" ||
    item.field === "residentCounty" ||
    item.field === "operISDESA";
  var valueBinding = isIsdesaSelect || item.field === "districtOfResidence" ?
    'data-current="~(' + binding + ')"' :
    'value="~(' + binding + ')"';
  assert(start !== -1 && end !== -1 &&
    rowMarkup.indexOf('title="' + reference + '"') !== -1 &&
    rowMarkup.indexOf('name="' + binding + '"') !== -1 &&
    rowMarkup.indexOf(valueBinding) !== -1 &&
    (!item.maxlength || rowMarkup.indexOf('maxlength="' + item.maxlength + '"') !== -1),
    "Each requested field must have a matching tooltip and server-rendered binding: " + item.field);
});
assert(fragment.indexOf('special="lists.districts"') !== -1 &&
  runtime.indexOf("#iisd-student-district-of-residence,") !== -1,
  "District of Residence must preserve its PowerSchool district list and initialize the stored selection");
var initializationStart = runtime.indexOf('    $j("#iisd-student-district-of-residence,');
var initializationEnd = runtime.indexOf('$j("body").delay', initializationStart);
assert(initializationStart !== -1 && initializationEnd !== -1, "Student select initialization must exist");
var districtSelect = { current: " 321 ", value: null };
function initializationJQuery(value) {
  if (typeof value === "string") {
    assert(value.indexOf("#iisd-student-district-of-residence") !== -1,
      "The District of Residence select must be initialized");
    return { each: function (callback) { callback.call(districtSelect); } };
  }
  return {
    attr: function () { return value.current; },
    val: function (selected) { value.value = selected; }
  };
}
initializationJQuery.trim = function (value) { return value.replace(/^\s+|\s+$/g, ""); };
new Function("$j", runtime.substring(initializationStart, initializationEnd))(initializationJQuery);
assert(districtSelect.value === "321", "District of Residence must select the saved value");

function CatalogElement() { this.children = []; this.handlers = {}; }
CatalogElement.prototype.attr = function () { return this; };
CatalogElement.prototype.text = function (value) { this.label = value; return this; };
CatalogElement.prototype.append = function (value) { this.children.push(value); return this; };
CatalogElement.prototype.empty = function () { this.children = []; return this; };
CatalogElement.prototype.on = function (event, handler) { this.handlers[event] = handler; return this; };
CatalogElement.prototype.prop = function (name, value) {
  if (name === "disabled") this.disabled = value;
  return this;
};
$j = function () { return new CatalogElement(); };
eval(loadFunction(settings, "addMapping"));
eval(loadFunction(settings, "renderExtensionCatalog"));
var $catalogBody = new CatalogElement(), persistCount = 0;
var catalogStatus = "";
$status = { text: function (message) { catalogStatus = message; } };
function renderOrder() {}
function renderColumnGroups() {}
function persistToField() { persistCount++; }
config = makeDefaultConfig();
assert(!config.columnGroups.some(function (group) {
  return group.groupId === "group-michigan-general";
}), "Michigan General must not appear in defaults before a matching field is added");
assert(config.additionalFields.length === 9 &&
  config.additionalFields.some(function (mapping) {
    return mapping.source === "student" && mapping.field === "home_room" &&
      mapping.orderId === "mapping-iisd-home-room";
  }) &&
  !config.additionalFields.some(function (mapping) {
    return ["Nickname", "LearningSetting", "Pupil_Code", "BusNumberAM", "BusNumberPM",
      "Graduation_Date", "Final_Class_Rank"].indexOf(mapping.field) !== -1;
  }), "Optional catalog fields must not be enabled by default");
renderExtensionCatalog();
var catalogFields = studentFields.concat(extensionFields);
["home_room", "School_Email", "ethnicIndian"].forEach(function (fieldName) {
  var index = catalogFields.map(function (field) { return field.field; }).indexOf(fieldName);
  assert($catalogBody.children[index].children[4].children[0].disabled,
    "Already configured student mappings, including grouped defaults, must be disabled: " + fieldName);
});
requestedFields.forEach(function (item) {
  var catalogIndex = studentFields.concat(extensionFields).map(function (field) { return field.field; }).indexOf(item.field);
  assert(catalogIndex !== -1, "Requested field must be available in the catalog: " + item.field);
  var button = $catalogBody.children[catalogIndex].children[4].children[0];
  assert(!button.disabled, "Unmapped fields must be available to add: " + item.field);
  button.handlers.click();
  assert(button.disabled, "Adding a field must immediately disable its catalog button: " + item.field);
  var mapping = config.additionalFields[config.additionalFields.length - 1];
  assert(mapping.field === item.field && mapping.source === item.source &&
    mapping.table === (item.source === "student" ? "" : (item.table || "S_MI_STU_GC_X")) &&
    mapping.joinKey === (item.source === "student" ? "" : "DCID") &&
    (isMichiganGeneralMapping(mapping)
      ? config.columnGroups.some(function (group) {
        return group.groupId === "group-michigan-general" &&
          group.members.indexOf(getMappingOrderKey(mapping)) !== -1;
      })
      : config.order.indexOf(getMappingOrderKey(mapping)) !== -1) &&
    getFieldAccess(getMappingOrderKey(mapping), false) === "Read/Write",
    "Catalog additions must be ordered and editable with the correct binding: " + item.field);
  if (item.field === "state_studentnumber") {
    assert(!config.columnGroups.some(function (group) {
      return group.groupId === "group-michigan-general";
    }), "Unrelated student mappings must not create Michigan General");
  }
  if (item.field === "districtentrydate") {
    var michiganGeneralGroup = config.columnGroups.filter(function (group) {
      return group.groupId === "group-michigan-general";
    })[0];
    assert(michiganGeneralGroup && michiganGeneralGroup.label === "Michigan General" &&
      michiganGeneralGroup.headerMode === "new" &&
      michiganGeneralGroup.members.length === 1 &&
      michiganGeneralGroup.members[0] === getMappingOrderKey(mapping) &&
      config.order.indexOf("group:group-michigan-general") !== -1,
      "The first matching catalog field must create a new Michigan General group");
  }
  button.handlers.click();
  assert(config.additionalFields.filter(function (candidate) {
    return candidate.source === item.source && candidate.field.toLowerCase() === item.field.toLowerCase();
  }).length === 1 && catalogStatus.indexOf("already") !== -1,
    "Repeated catalog additions must not duplicate a field: " + item.field);
});
var michiganGeneralGroup = config.columnGroups.filter(function (group) {
  return group.groupId === "group-michigan-general";
})[0];
assert(michiganGeneralGroup && michiganGeneralGroup.members.length === 9 &&
  michiganGeneralGroup.members.every(function (key) {
    return config.additionalFields.some(function (mapping) {
      return getMappingOrderKey(mapping) === key && isMichiganGeneralMapping(mapping);
    }) && config.order.indexOf(key) === -1;
  }),
  "All selected Michigan General fields must be grouped and removed from the top-level order");
assert(persistCount === requestedFields.length, "Each new catalog selection must update the preference");
saved = config;
JSON.parse = function () { return saved; };
restored = readConfig();
requestedFields.forEach(function (item) {
  var mapping = restored.additionalFields.filter(function (candidate) {
    return candidate.source === item.source && candidate.field === item.field;
  })[0];
  var mappingKey = mapping && getMappingOrderKey(mapping);
  var containingGroup = mapping && restored.columnGroups.filter(function (group) {
    return group.members.indexOf(mappingKey) !== -1;
  })[0];
  assert(mapping && (restored.order.indexOf(mappingKey) !== -1 ||
    containingGroup && restored.order.indexOf(getGroupOrderKey(containingGroup)) !== -1) &&
    (item.source === "student" || (mapping.table === (item.table || "S_MI_STU_GC_X") && mapping.coreTable === "Students")),
    "Selected fields must survive preference reload with their order and binding: " + item.field);
});

var emptyMichiganGroup = {
  groupId: "group-michigan-general", label: "Michigan General", headerMode: "new", members: []
};
saved = {
  order: ["Name", "group:group-michigan-general", "group:group-other"],
  columnGroups: [emptyMichiganGroup,
    { groupId: "group-other", label: "Other", headerMode: "new", members: [] }]
};
restored = readConfig(true);
assert(restored.order.join(",") === "Name,group:group-other" &&
  restored.columnGroups.length === 1 && restored.columnGroups[0].groupId === "group-other",
  "Reloading an empty Michigan General group must remove only that group and its order key");
eval(loadFunction(runtime, "getRowsForColumnGroup"));
assert(getRowsForColumnGroup(emptyMichiganGroup).length === 0,
  "An already-saved empty Michigan General group must not generate a student-page header");

$j = function (value) { return typeof value === "string" ? new CatalogElement() : value; };
eval(loadFunction(settings, "removeMapping"));
config = makeDefaultConfig();
var defaultMappingFields = [
  "School_Email", "Personal_Email", "ethnicIndian", "ethnicAsian", "ethnicBlack",
  "ethnicPacific", "ethnicWhite", "ethnicHispanic"
];
defaultMappingFields.forEach(function (fieldName) {
  var mapping = config.additionalFields.filter(function (candidate) { return candidate.field === fieldName; })[0];
  assert(mapping, "Release-default mapping must be present: " + fieldName);
  removeMapping(getMappingOrderKey(mapping));
  var index = catalogFields.map(function (field) { return field.field; }).indexOf(fieldName);
  assert(!$catalogBody.children[index].children[4].children[0].disabled,
    "Removing a mapping must re-enable its catalog button: " + fieldName);
});
assert(!config.additionalFields.some(function (mapping) {
  return defaultMappingFields.indexOf(mapping.field) !== -1;
}), "Removing the default email and ethnic-code mappings must delete them from the saved list");
config.disabledDefaultGroups.push("group-ethnic-codes");
saved = config;
restored = readConfig();
assert(!restored.additionalFields.some(function (mapping) {
  return defaultMappingFields.indexOf(mapping.field) !== -1;
}), "Removed default mappings must stay removed after configuration reload");

config = makeDefaultConfig();
addMapping({ label: "District Entry", source: "student", field: "districtentrydate",
  table: "", coreTable: "Students", joinKey: "", writeBack: "" });
addMichiganGeneralMappingsToGroup();
addMapping({ label: "FTE", source: "extension", field: "FTE",
  table: "S_MI_STU_GC_X", coreTable: "Students", joinKey: "DCID", writeBack: "" });
addMichiganGeneralMappingsToGroup();
var saveCountBeforeRemoval = persistCount;
removeMapping(getMappingOrderKey(config.additionalFields[9]));
assert(getGroupById("group-michigan-general").members.length === 1 &&
  config.order.indexOf("group:group-michigan-general") !== -1,
  "Removing one mapping must retain the group while it still has a member");
removeMapping(getMappingOrderKey(config.additionalFields[9]));
assert(!getGroupById("group-michigan-general") &&
  config.order.indexOf("group:group-michigan-general") === -1 &&
  persistCount === saveCountBeforeRemoval + 2,
  "Removing the last mapping must remove and persist the empty group and its order entry");

addMapping({ label: "FTE", source: "extension", field: "FTE",
  table: "S_MI_STU_GC_X", coreTable: "Students", joinKey: "DCID", writeBack: "" });
addMichiganGeneralMappingsToGroup();
var detachedKey = getGroupById("group-michigan-general").members[0];
var $groupsContainer = { on: function (event, selector, handler) { this.handler = handler; } };
var startHandler = settings.indexOf('  $groupsContainer.on("click", ".remove-group-member"');
var endHandler = settings.indexOf("\n  });", startHandler);
assert(startHandler !== -1 && endHandler !== -1, "The group member removal handler must exist");
eval(settings.substring(startHandler, endHandler + "\n  });".length));
function getGroupMemberLabel() { return "FTE"; }
var removeButton = {
  closest: function (selector) {
    return { attr: function (name) {
      if (selector === ".column-group") return "group-michigan-general";
      if (name === "data-field-key") return detachedKey;
      return undefined;
    } };
  }
};
saveCountBeforeRemoval = persistCount;
$groupsContainer.handler.call(removeButton);
assert(!getGroupById("group-michigan-general") &&
  config.order.indexOf("group:group-michigan-general") === -1 &&
  config.order.indexOf(detachedKey) !== -1 && persistCount === saveCountBeforeRemoval + 1,
  "Removing the last group member must retain the field in main order and persist without the group");
WScript.Echo("Student demographics checks passed.");
