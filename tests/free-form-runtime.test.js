// Run with: cscript //nologo tests\free-form-runtime.test.js
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (x) { for (var i = 0; i < this.length; i++) if (this[i] === x) return i; return -1; };
if (!Array.prototype.filter) Array.prototype.filter = function (f) { var a = []; for (var i = 0; i < this.length; i++) if (f(this[i], i)) a.push(this[i]); return a; };
if (!Array.isArray) Array.isArray = function (x) { return Object.prototype.toString.call(x) === "[object Array]"; };
if (!Array.prototype.find) Array.prototype.find = function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i)) return this[i]; };
if (!Array.prototype.forEach) Array.prototype.forEach = function (f) { for (var i = 0; i < this.length; i++) f(this[i], i); };
if (!Array.prototype.map) Array.prototype.map = function (f) { var a = []; this.forEach(function (x, i) { a.push(f(x, i)); }); return a; };
if (!Array.prototype.some) Array.prototype.some = function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i)) return true; return false; };
if (!Array.prototype.every) Array.prototype.every = function (f) { for (var i = 0; i < this.length; i++) if (!f(this[i], i)) return false; return true; };
if (!String.prototype.trim) String.prototype.trim = function () { return this.replace(/^\s+|\s+$/g, ""); };
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
var source = fso.OpenTextFile(fso.BuildPath(root, "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\staff-edit.js"), 1).ReadAll();
function load(name) {
  var start = source.indexOf("function " + name + "("), open = source.indexOf("{", start), depth = 1, i = open + 1;
  if (start < 0) throw new Error("Missing " + name);
  while (depth) { if (source.charAt(i) === "{") depth++; if (source.charAt(i) === "}") depth--; i++; }
  return source.substring(start, i);
}
eval(load("initializeAutocomplete"));
eval(load("applyDeployedColumnGroups"));
function assert(value, message) { if (!value) throw new Error(message); }
assert(source.indexOf("requiredExtensionMappings") === -1 &&
  source.indexOf("if (!hasSavedConfiguration) applyDeployedColumnGroups(defaultsConfig)") !== -1,
  "Faculty runtime must not activate custom mappings or release groups for existing preferences");
function node(tag, name, value) {
  var n = { tag: tag, tagName: tag.toUpperCase(), attrs: { name: name }, value: value || "", handlers: {}, attributes: [], validity: "", reports: 0 };
  n.setCustomValidity = function (message) { n.validity = message; };
  n.reportValidity = function () { n.reports++; };
  return n;
}
var controls, titleRow, textareas, form, widgetEnabled, config;
var registrationPath = fso.BuildPath(root,
  "IISD_Staff_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Staff_Extensions.json");
var registration = eval("(" + fso.OpenTextFile(registrationPath, 1).ReadAll() + ")");
var definition = { codeSets: registration.codeSets };
function Wrap(nodes) {
  this.nodes = nodes || []; this.length = this.nodes.length;
  for (var i = 0; i < this.length; i++) this[i] = this.nodes[i];
  if (!widgetEnabled) this.autocomplete = undefined;
}
Wrap.prototype.attr = function (name, value) {
  if (arguments.length === 1) return this.length ? this[0].attrs[name] : undefined;
  for (var i = 0; i < this.length; i++) {
    this[i].attrs[name] = value;
    this[i].attributes.push({ name: name, value: value });
  }
  return this;
};
Wrap.prototype.prop = function (name, value) {
  if (arguments.length === 2) { this[0][name] = value; return this; }
  return name === "tagName" && this.length ? this[0].tag.toUpperCase() : undefined;
};
Wrap.prototype.val = function (value) { if (!arguments.length) return this.length ? this[0].value : undefined; this[0].value = value; return this; };
Wrap.prototype.data = function () { return this.length ? this[0].autocompleteInstance : undefined; };
Wrap.prototype.after = function (item) { this[0].notice = item[0].label; return this; };
Wrap.prototype.text = function (value) { this[0].label = value; return this; };
Wrap.prototype.filter = function (selector) {
  return new Wrap(this.nodes.filter(function (n) {
    return typeof selector === "function" ? selector.call(n) : /^(input|select|textarea)$/.test(n.tag);
  }));
};
Wrap.prototype.add = function (other) { return new Wrap(this.nodes.concat(other.nodes)); };
Wrap.prototype.first = function () { return new Wrap(this.nodes.slice(0, 1)); };
Wrap.prototype.find = function (selector) {
  if (!this.length) return new Wrap([]);
  if (selector === "input, select, textarea") return new Wrap(this[0].children || []);
  if (selector === "option") return new Wrap(this[0].options || []);
  return new Wrap([]);
};
Wrap.prototype.html = function (html) {
  var match, regex = /<option value="([^"]*)">/g;
  this[0].options = [];
  while ((match = regex.exec(html))) this[0].options.push(node("option", "", match[1]));
  return this;
};
Wrap.prototype.each = function (f) { for (var i = 0; i < this.length; i++) f.call(this[i], i); return this; };
Wrap.prototype.on = function (events, f) {
  var names = events.split(" ");
  for (var i = 0; i < names.length; i++) {
    if (!this[0].handlers[names[i]]) this[0].handlers[names[i]] = [];
    this[0].handlers[names[i]].push(f);
  }
  return this;
};
Wrap.prototype.closest = function () { return new Wrap([form]); };
Wrap.prototype.replaceWith = function (replacement) {
  for (var i = 0; i < controls.length; i++) if (controls[i] === this[0]) controls[i] = replacement[0];
  if (titleRow.children[0] === this[0]) titleRow.children[0] = replacement[0];
  return this;
};
Wrap.prototype.autocomplete = function (arg) { if (typeof arg === "object") this[0].widget = arg; return this; };
function $j(value) {
  if (typeof value !== "string") return new Wrap([value]);
  if (value === "#editPageTRTitle") return new Wrap([titleRow]);
  if (value === "[data-iisd-codeset-key]") return new Wrap(controls.filter(function (n) { return typeof n.attrs["data-iisd-codeset-key"] !== "undefined"; }));
  if (value === "[data-iisd-student-options-key]") return new Wrap(controls.filter(function (n) {
    return typeof n.attrs["data-iisd-student-options-key"] !== "undefined";
  }));
  if (value === "input, select, textarea") return new Wrap(controls);
  if (value.charAt(0) === "#") return new Wrap(textareas[value] ? [textareas[value]] : []);
  if (value.charAt(0) === "<") return new Wrap([node(value.substring(1, value.length - 1), "", "")]);
  return new Wrap([]);
}
var errors = [];
var console = { warn: function () {}, error: function (message) { errors.push(message); } };
function run(page, enableWidget, restricted, editableTitle) {
  widgetEnabled = enableWidget;
  var title = node("select", "resolved-title", "Legacy title");
  if (!restricted && !editableTitle) {
    title.attrs["aria-readonly"] = "true";
    title.attributes.push({ name: "aria-readonly", value: "true" });
  }
  var dept = node("input", "resolved-dept", "Old department");
  var program = node("input", "resolved-program", "");
  var supervisor = node("input", "resolved-supervisor", "");
  var list = [dept, program, supervisor], names = ["department", "program", "supervised_by"];
  for (var i = 0; i < list.length; i++) list[i].attrs["data-iisd-codeset-key"] = names[i];
  program.attrs["data-iisd-legacy-label"] = "Special Program";
  controls = [title, dept, program, supervisor]; titleRow = { tag: "tr", attrs: {}, children: [title] };
  form = { handlers: {}, capture: {}, addEventListener: function (name, handler, capture) {
    assert(capture, "Submission protection must run in the capture phase");
    this.capture[name] = handler;
  } }; textareas = {};
  var ids = ["title", "dept", "program", "sprvsr"];
  for (i = 0; i < ids.length; i++) textareas["#iisd-faculty-code-sets-" + ids[i]] =
    node("textarea", "", '<option value="">blank</option><option value="Allowed">Allowed</option>');
  config = { autocompleteSettings: { title: { allowFreeForm: true }, Department: { allowFreeForm: false },
    "Special Program": { allowFreeForm: true }, supervised_by: { allowFreeForm: false } } };
  if (restricted) config.autocompleteSettings = {};
  initializeAutocomplete();
  title = controls[0];
  assert(title.tag === "input" && title.value === "Legacy title" && (!!title.readOnly === (!restricted && !editableTitle)),
    page + ": Title select conversion must preserve value and read-only state");
  assert(form.handlers.submit.length === 4, page + ": all four fields must validate on submission");
  function submit() {
    var event = { blocked: false, preventDefault: function () { this.blocked = true; } };
    for (var j = 0; j < form.handlers.submit.length; j++) form.handlers.submit[j](event);
    return event.blocked;
  }
  function capture(name, target, key) {
    var event = { target: target, key: key, blocked: false, stopped: false,
      preventDefault: function () { this.blocked = true; },
      stopImmediatePropagation: function () { this.stopped = true; } };
    form.capture[name](event);
    return event;
  }
  if (restricted) {
    assert(submit() && title.validity && dept.validity,
      page + ": unchanged non-CodeSet values must block submission");
    dept.value = "Allowed";
    dept.handlers.input[0]();
    title.readOnly = true;
    assert(!submit(), page + ": a read-only legacy Title must remain submittable");
    title.readOnly = false;
    title.disabled = true;
    assert(!submit(), page + ": a disabled legacy Title must remain submittable");
    title.disabled = false;
    assert(submit() && title.validity, page + ": an unchanged non-CodeSet Title must block submission");
    var titleButton = node("button", "", "");
    titleButton.type = "submit";
    assert(capture("click", titleButton).stopped && capture("submit", form).stopped &&
      capture("keydown", title, "Enter").stopped,
      page + ": an unchanged non-CodeSet Title must block all submission paths");
    title.value = "Allowed";
    title.handlers.input[0]();
    assert(!title.validity && !submit(), page + ": selecting a CodeSet Title must permit submission");
    title.value = "Legacy title";
    title.handlers.input[0]();
    assert(title.validity && submit(), page + ": restoring the invalid Title must block submission");
    title.value = "";
    title.handlers.input[0]();
    assert(!title.validity && !submit(), page + ": a blank Title must be accepted");
    dept.value = "Old department";
    assert(submit() && dept.validity, page + ": restoring an invalid Department must block submission");
    dept.value = "Allowed";
    assert(!submit(), page + ": a valid Department must permit submission");
    for (i = 0; i < controls.length; i++) {
      var previous = controls[i].value;
      controls[i].value = "Invalid";
      controls[i].handlers.input[0]();
      assert(controls[i].validity && submit(), page + ": unchecked field " + i + " must reject typing");
      var reports = controls[i].reports;
      controls[i].handlers.blur[0]();
      assert(controls[i].reports === reports + 1, page + ": invalid field must report an error on blur");
      var keyEvent = capture("keydown", controls[i], "Enter");
      assert(keyEvent.blocked && keyEvent.stopped, page + ": invalid Enter must stop submission before other handlers");
      var submitButton = node("button", "", "");
      submitButton.type = "submit";
      assert(capture("click", submitButton).stopped && capture("submit", form).stopped,
        page + ": invalid click and submit must stop before other handlers");
      controls[i].value = previous;
      controls[i].handlers.input[0]();
      assert(!controls[i].validity && !submit(), page + ": restored valid or blank value must be accepted");
      assert(!capture("keydown", controls[i], "Enter").blocked, page + ": valid Enter must proceed");
    }
    return;
  }
  assert(submit() && dept.validity && !title.validity,
    page + ": restricted legacy Department must be rejected while free-form or read-only Title is accepted");
  dept.value = "Allowed";
  assert(!submit(), page + ": valid Department and free-form or read-only Title must be accepted");
  title.value = "Custom title"; program.value = "Custom program"; supervisor.value = "Allowed";
  assert(!submit(), page + ": independent free-form and CodeSet values must be accepted");
  program.handlers.blur[0]();
  assert(!program.validity && !program.reports, page + ": free-form values must not show a blur error");
  dept.value = "Invalid"; assert(submit() && dept.validity, page + ": Department must block non-CodeSet values");
  dept.value = "Allowed"; supervisor.value = "Invalid"; assert(submit(), page + ": Supervised By must block non-CodeSet values");
  supervisor.value = "Allowed"; assert(!submit(), page + ": selecting valid values clears errors");
  if (enableWidget) {
    var suggestions; dept.widget.source({ term: "low" }, function (results) { suggestions = results; });
    assert(suggestions.length === 1 && suggestions[0] === "Allowed", page + ": autocomplete must use CodeSet values");
    dept.value = "Invalid";
    dept.autocompleteInstance = { menu: { active: { length: 1 }, element: { is: function () { return true; } } } };
    assert(!capture("keydown", dept, "Enter").blocked, page + ": Enter must allow choosing an active autocomplete suggestion");
  }
}
run("edit", true); run("new", false); run("free-form-editable", true, false, true);
run("all-unchecked", true, true); run("all-unchecked-no-widget", false, true);
widgetEnabled = true;
errors = [];
var missingTitle = node("input", "resolved-title", "");
controls = [missingTitle]; titleRow = { tag: "tr", attrs: {}, children: [missingTitle] };
form = { handlers: {}, addEventListener: function () {} }; textareas = {}; config = { autocompleteSettings: {} };
initializeAutocomplete();
assert(errors.length === 1 && missingTitle.notice.indexOf("no available values") !== -1,
  "Missing faculty CodeSet options must be reported visibly and in the console");
definition.codeSets = [];
widgetEnabled = true;
var unregisteredTitle = node("select", "resolved-title", "");
controls = [unregisteredTitle]; titleRow = { tag: "tr", attrs: {}, children: [unregisteredTitle] };
form = { handlers: {} }; textareas = {}; config = { autocompleteSettings: {} };
initializeAutocomplete();
assert(controls[0] === unregisteredTitle && !unregisteredTitle.widget && !form.handlers.submit,
  "Without a provider, the native title control must remain untouched");
definition.codeSets = registration.codeSets;
source = fso.OpenTextFile(fso.BuildPath(root, "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\student-edit.js"), 1).ReadAll();
var studentRegistration = eval("(" + fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Student_Extensions\\web_root\\admin\\iisd_configuration\\registrations\\registration_IISD_Student_Extensions.json"), 1).ReadAll() + ")");
var demographicsDefinition = { codeSets: studentRegistration.codeSets };
eval(load("initializeStudentAutocomplete"));
function runStudent(allowFreeForm, hasOptions, enableWidget, readOnly) {
  widgetEnabled = enableWidget;
  errors = [];
  var country = node("input", "resolved-country", "Legacy country");
  country.readOnly = !!readOnly;
  country.attrs["data-iisd-student-options-key"] = "immcountryofbirth";
  controls = [country];
  form = { handlers: {}, capture: {}, addEventListener: function (name, handler, capture) {
    assert(capture, "Student submission protection must run in the capture phase");
    this.capture[name] = handler;
  } };
  textareas = { "#iisd-student-code-sets-country": node("textarea", "",
    hasOptions ? '<option value="">blank</option><option value="Allowed">Allowed</option>' : "") };
  config = { autocompleteSettings: { immcountryofbirth: { allowFreeForm: allowFreeForm } } };
  initializeStudentAutocomplete();
  function submit() {
    var event = { blocked: false, preventDefault: function () { this.blocked = true; } };
    form.handlers.submit[0](event);
    return event.blocked;
  }
  assert(submit() === (!allowFreeForm && !readOnly),
    "Student unchanged non-CodeSet Country values must honor free-form and read-only settings");
  country.value = "Custom";
  country.handlers.input[0]();
  assert(submit() === (!allowFreeForm && !readOnly), "Student free-form setting must govern non-CodeSet values");
  if (!allowFreeForm && !readOnly) {
    var event = { target: { tagName: "BUTTON", type: "submit" }, blocked: false,
      preventDefault: function () { this.blocked = true; },
      stopImmediatePropagation: function () { this.stopped = true; } };
    form.capture.click(event);
    assert(event.blocked && event.stopped, "Invalid student Country must block native button submission");
    event = { target: country, key: "Enter", blocked: false,
      preventDefault: function () { this.blocked = true; },
      stopImmediatePropagation: function () { this.stopped = true; } };
    form.capture.keydown(event);
    assert(event.blocked && event.stopped, "Invalid student Country must block Enter submission");
  }
  if (hasOptions) {
    country.value = "Allowed";
    assert(!submit(), "Student Country CodeSet values must be accepted");
    if (enableWidget && !readOnly) {
      var suggestions;
      country.widget.source({ term: "low" }, function (results) { suggestions = results; });
      assert(suggestions.length === 1 && suggestions[0] === "Allowed",
        "Student autocomplete must suggest Country CodeSet values");
    } else if (readOnly) {
      assert(!country.widget, "Read-only student Country must not expose an editable autocomplete");
    }
  } else {
    assert(errors.length === 1 && country.notice.indexOf("no available values") !== -1,
      "Missing Country CodeSet values must be reported visibly and in the console");
  }
}
runStudent(false, true, true);
runStudent(true, true, true);
runStudent(false, true, false);
runStudent(false, false, true);
runStudent(false, true, true, true);
function runHomeRoom(allowFreeForm, hasOptions, readOnly) {
  widgetEnabled = true;
  errors = [];
  var home = node("input", "home_room", "Former Teacher");
  home.readOnly = !!readOnly;
  home.attrs["data-iisd-student-options-key"] = "home_room";
  controls = [home];
  form = { handlers: {}, capture: {}, addEventListener: function (name, handler) { this.capture[name] = handler; } };
  var list = node("datalist", "", "");
  list.options = hasOptions ? [node("option", "", "Teacher")] : [];
  textareas = { "#iisd-student-home-room-options": list };
  config = { autocompleteSettings: allowFreeForm ? { home_room: { allowFreeForm: true } } : {} };
  initializeStudentAutocomplete();
  function submit() {
    var event = { blocked: false, preventDefault: function () { this.blocked = true; } };
    form.handlers.submit[0](event);
    return event.blocked;
  }
  assert(submit() === (!allowFreeForm && !readOnly),
    "Unchanged unlisted Home Room values must honor free-form and read-only settings");
  home.value = "";
  assert(!submit(), "Blank Home Room must remain valid");
  home.value = "Custom";
  assert(submit() === (!allowFreeForm && !readOnly), "Home Room must honor its free-form setting");
  if (!allowFreeForm && !readOnly) {
    var event = { target: { tagName: "BUTTON", type: "submit" }, blocked: false,
      preventDefault: function () { this.blocked = true; },
      stopImmediatePropagation: function () { this.stopped = true; } };
    form.capture.click(event);
    assert(event.blocked && event.stopped, "Invalid Home Room must block submission before other handlers");
    event = { target: home, key: "Enter", blocked: false,
      preventDefault: function () { this.blocked = true; },
      stopImmediatePropagation: function () { this.stopped = true; } };
    form.capture.keydown(event);
    assert(!event.blocked, "Home Room Enter must allow native datalist selection");
    event = { blocked: false, preventDefault: function () { this.blocked = true; },
      stopImmediatePropagation: function () { this.stopped = true; } };
    form.capture.submit(event);
    assert(event.blocked && event.stopped, "Invalid Home Room must still block form submission");
  }
  if (hasOptions) {
    home.value = "Teacher";
    assert(!submit(), "A current teacher must be accepted");
  } else {
    assert(errors.length === 1 && home.notice.indexOf("list has no available values") !== -1,
      "An empty Home Room list must be reported");
  }
  assert(!home.widget, "Home Room must retain its native datalist instead of a jQuery widget");
}
runHomeRoom(false, true, false);
runHomeRoom(true, true, false);
runHomeRoom(false, false, false);
runHomeRoom(false, true, true);
demographicsDefinition = { codeSets: [{ key: "vendor_choice", field: "Favorite",
  optionsId: "vendor-options", optionsKind: "codeset", codeType: "Vendor Choices" }] };
var vendorInput = node("input", "vendor", "");
vendorInput.attrs["data-iisd-student-options-key"] = "vendor_choice";
controls = [vendorInput];
textareas = { "#vendor-options": node("textarea", "", '<option value="Allowed">Allowed</option>') };
form = { handlers: {}, capture: {}, addEventListener: function (name, handler) { this.capture[name] = handler; } };
config = { autocompleteSettings: {} };
initializeStudentAutocomplete();
vendorInput.value = "Custom";
var vendorEvent = { blocked: false, preventDefault: function () { this.blocked = true; } };
form.handlers.submit[0](vendorEvent);
assert(vendorEvent.blocked && vendorInput.validity.indexOf("Vendor Choices") !== -1,
  "A provider-defined option key, source and CodeType must drive runtime validation");
vendorInput.value = "Allowed";
vendorEvent.blocked = false;
form.handlers.submit[0](vendorEvent);
assert(!vendorEvent.blocked, "Values from a provider-defined options source must be accepted");
var registrationStart = source.indexOf("      if (!window.IISDRegistrations) {");
var registrationEnd = source.lastIndexOf("\n    });");
assert(registrationStart >= 0 && registrationEnd > registrationStart, "Student runtime registration flow must exist");
var registrationFlow = new Function("window", "$j", "demographicsDefinition", "config", "hasSavedConfiguration",
  "loadDefaultsAndApply", "var transferDefinition = null, emergencyDefinition = null;\n" +
    source.substring(registrationStart, registrationEnd) + "\nreturn config;");
var loadCalls = 0, defaultsCalls = 0, savedConfig = { additionalFields: [{ field: "Favorite" }] };
var provider = { applyProviderGroupLayouts: function () {}, load: function (jquery, page, def, mappings, done) {
  loadCalls++;
  assert(page === "student-demographics" && mappings === savedConfig.additionalFields,
    "Saved mappings must be supplied to the registration loader");
  done([]);
} };
var result = registrationFlow({ IISDRegistrations: provider }, $j,
  { studentFields: [], extensionFields: [], makeDefaultConfig: function () {
    throw new Error("Saved configurations must not be reset");
  } },
  savedConfig, true, function () { defaultsCalls++; });
assert(result === savedConfig && loadCalls === 1 && defaultsCalls === 1,
  "Student runtime must load registrations for saved configurations before applying the page");
var warning = "";
var missingProviderConfig = { additionalFields: [{ source: "student", field: "Missing" }] };
registrationFlow({ IISDRegistrations: { applyProviderGroupLayouts: function () {},
  load: function (jquery, page, def, mappings, done) { done([]); } } },
  function (selector) {
    if (selector === "<p>") return { text: function (message) { warning = message; return this; } };
    return { after: function () {} };
  }, { studentFields: [], extensionFields: [] }, missingProviderConfig, true, function () {});
assert(warning.indexOf("missing their registrations") !== -1 && warning.indexOf("option validation") !== -1,
  "Missing saved-field registrations must visibly warn that validation may be unavailable");
config = { additionalFields: [], order: ["home_phone", "school_phone"],
  columnGroups: [], disabledDefaultGroups: [] };
var defaultGroupsPath = fso.BuildPath(root,
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\staff-demographics-default-column-groups.json");
var defaultGroups = eval("(" + fso.OpenTextFile(defaultGroupsPath, 1).ReadAll() + ")");
applyDeployedColumnGroups(defaultGroups);
var phoneGroup = config.columnGroups.filter(function (group) {
  return group.groupId === "group-phone-numbers";
})[0];
assert(phoneGroup && phoneGroup.members.join(",") === "home_phone,school_phone" &&
  config.order.indexOf("group:group-phone-numbers") !== -1,
  "Faculty runtime default phone grouping must contain only the standard PowerSchool fields");
WScript.Echo("Faculty and student CodeSet enforcement passed.");
