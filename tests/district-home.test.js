// Run with: cscript //nologo tests\district-home.test.js
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
var footer = fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Student_Extensions\\web_root\\admin\\students\\district\\home.iisd_student_extensions.content.footer.txt"), 1).ReadAll();
var settings = fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Configuration\\web_root\\admin\\iisd_configuration\\adminportal\\settings_student_district_home.html"), 1).ReadAll();
var catalog = fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Configuration\\pagecataloging\\iisdConfiguration.json"), 1).ReadAll();
var script = footer.substring(footer.indexOf("<script>") + 8, footer.indexOf("</script>"));
var settingsScript = settings.substring(settings.indexOf("<script>") + 8, settings.indexOf("</script>"));
new Function(script);
new Function(settingsScript);
function assert(value, message) { if (!value) throw new Error(message); }

assert(settings.indexOf('name="[pref]iisd_student_district_home_act_writing"') !== -1 &&
  settings.indexOf("Should ACT Writing be added?") !== -1 &&
  settings.indexOf("Yes applies the current ACT/LEP/ESL field layout; No leaves") !== -1 &&
  catalog.indexOf("/admin/iisd_configuration/adminportal/settings_student_district_home.html") !== -1,
  "Expose the district-home ACT Writing setting in the configuration menu");
function selectedSetting(savedValue) {
  var setting = { value: "false" };
  var saved = { value: savedValue };
  new Function("document", settingsScript)({
    getElementById: function (id) {
      return id === "saved-act-writing-setting" ? saved : setting;
    }
  });
  return setting.value;
}
assert(selectedSetting("") === "true" && selectedSetting("false") === "false",
  "Default ACT Writing to enabled and restore a saved disabled value");

var inputs = [];
function $j(selector) {
  var matches = [];
  for (var i = 0; i < inputs.length; i++) {
    if (selector === "input" || selector === "#" + inputs[i].id) matches.push(inputs[i]);
  }
  return {
    items: matches,
    length: matches.length,
    attr: function (name) { return matches.length ? matches[0][name] : undefined; },
    val: function () { return matches.length ? matches[0].value : undefined; },
    remove: function () {
      for (var i = inputs.length - 1; i >= 0; i--) {
        for (var j = 0; j < matches.length; j++) {
          if (inputs[i] === matches[j]) inputs.splice(i, 1);
        }
      }
    },
    filter: function (callback) {
      var result = [];
      for (var i = 0; i < matches.length; i++) {
        if (callback.call(matches[i])) result.push(matches[i]);
      }
      return { length: result.length, items: result };
    }
  };
}
eval(script.substring(script.indexOf("function findNativeInput("),
  script.indexOf("var $lepExit")));

var fields = [
  ["iisd-district-lep-exit-reference", "LEP_exit_date"],
  ["iisd-district-act-composite-reference", "ACT_composite"],
  ["iisd-district-esl-placement-reference", "ESL_placement"],
  ["iisd-district-act-date-reference", "ACT_date"]
];
for (var run = 0; run < 2; run++) {
  for (var i = 0; i < fields.length; i++) {
    var id = fields[i][0];
    assert(footer.indexOf('id="' + id + '" type="hidden" name="[01]' + fields[i][1] + '"') !== -1,
      "Each reference must be bound to the corresponding native field");
    var generatedName = "generated-" + run + "-[student]." + i;
    var nativeInput = { id: "native-" + i, name: generatedName, value: "existing" };
    inputs = [
      { id: id, name: generatedName, value: "" },
      nativeInput,
      { id: "unrelated", name: generatedName + "-other" }
    ];
    var result = findNativeInput(id);
    assert(result.length === 1 && result.items[0] === nativeInput,
      "Resolve only the native input using the current render's exact generated name");
    assert($j("#" + id).length === 0 && inputs.length === 2,
      "Remove reference controls to prevent duplicate field submission");
    assert(nativeInput.value === "existing", "Keep the native value intact");
  }
}
inputs = [{ id: "unrelated", name: "" }];
assert(findNativeInput("missing-reference").length === 0,
  "A missing reference must not match an unnamed control");
inputs = [
  { id: "reference", name: "generated" },
  { id: "first", name: "generated" },
  { id: "second", name: "generated" }
];
assert(findNativeInput("reference").length === 2,
  "Preserve ambiguous matches for the existing exactly-once guard");
assert(footer.indexOf('value="~([01]ACT_writing)"') !== -1 &&
  script.indexOf('$j("#iisd-district-act-writing").detach()') !== -1,
  "Move the server-rendered ACT Writing control with its saved value");

function runLayout(cellCount, omitComposite, actWritingEnabled) {
  var document = new ActiveXObject("Msxml2.DOMDocument.6.0");
  var markup = '<html><body><form><table><tbody><tr id="native-lep-row">' +
    '<td id="native-lep-label">LEP Exit Date</td><td><input id="native-lep"></td>' +
    '<td id="native-composite-label">ACT Composite</td><td id="native-composite-cell">' +
    (omitComposite ? '' : '<input id="native-composite" value="24">') +
    '</td></tr><tr id="native-esl-row"><td>ESL Placement</td><td><input id="native-esl"></td>' +
    '<td id="native-date-label">ACT Date</td><td id="native-date-cell">' +
    '<input id="native-date" value="10/01/2026"></td></tr></tbody></table>' +
    footer.substring(0, footer.indexOf("<script>")) + '</form></body></html>';
  // Use the footer's actual table structure in an XML DOM without requiring a browser.
  markup = markup.replace(/<input\b([^>]*?)>/g, "<input$1/>").replace(/&nbsp;/g, "&#160;");
  assert(document.loadXML(markup), "Could not load layout fixture: " + document.parseError.reason);
  function byId(id) { return document.selectSingleNode('//*[@id="' + id + '"]'); }
  function elements(nodes) {
    var result = [];
    for (var i = 0; i < nodes.length; i++) result.push(nodes.item(i));
    return result;
  }

  function List(nodes) {
    this.length = nodes.length;
    for (var i = 0; i < nodes.length; i++) this[i] = nodes[i];
  }
  function wrap(node) { return new List(node ? [node] : []); }
  List.prototype.attr = function (name, value) {
    if (arguments.length === 1) return this.length ? this[0].getAttribute(name) : undefined;
    for (var i = 0; i < this.length; i++) this[i].setAttribute(name, value);
    return this;
  };
  List.prototype.val = function () { return this.length ? this[0].getAttribute("value") : undefined; };
  List.prototype.remove = List.prototype.detach = function () {
    for (var i = 0; i < this.length; i++) {
      if (this[i].parentNode) this[i].parentNode.removeChild(this[i]);
    }
    return this;
  };
  List.prototype.filter = function (callback) {
    var matches = [];
    for (var i = 0; i < this.length; i++) {
      if (callback.call({ name: this[i].getAttribute("name") })) matches.push(this[i]);
    }
    return new List(matches);
  };
  List.prototype.closest = function (tag) {
    var node = this[0];
    while (node && node.nodeName.toLowerCase() !== tag) node = node.parentNode;
    return wrap(node);
  };
  List.prototype.children = function (tag) {
    var matches = [];
    for (var i = 0; i < this[0].childNodes.length; i++) {
      var child = this[0].childNodes.item(i);
      if (child.nodeType === 1 && child.nodeName.toLowerCase() === tag) matches.push(child);
    }
    return new List(matches);
  };
  List.prototype.eq = function (index) { return wrap(this[index]); };
  List.prototype.is = function (other) { return this.length && this[0] === other[0]; };
  List.prototype.prev = function () {
    var node = this[0].previousSibling;
    while (node && node.nodeType !== 1) node = node.previousSibling;
    return wrap(node);
  };
  List.prototype.replaceWith = function (other) {
    this[0].parentNode.replaceChild(other[0], this[0]);
    return this;
  };
  List.prototype.append = function (other) { this[0].appendChild(other[0]); return this; };
  List.prototype.insertAfter = function (other) {
    other[0].parentNode.insertBefore(this[0], other[0].nextSibling);
    return this;
  };
  function jquery(selector) {
    if (typeof selector === "function") { selector(); return; }
    if (selector.charAt(0) === "#") return wrap(byId(selector.substring(1)));
    assert(selector === "input", "Unexpected selector: " + selector);
    return new List(elements(document.getElementsByTagName(selector)));
  }

  var nativeIds = ["native-lep", "native-composite", "native-esl", "native-date"];
  byId("iisd-district-home-act-writing-enabled").setAttribute("value",
    actWritingEnabled === undefined ? "true" : actWritingEnabled);
  for (var i = 0; i < fields.length; i++) {
    var name = "rendered-[01]." + fields[i][1];
    byId(fields[i][0]).setAttribute("name", name);
    var nativeControl = byId(nativeIds[i]);
    if (nativeControl) nativeControl.setAttribute("name", name);
  }
  var writing = byId("iisd-district-act-writing").getElementsByTagName("input").item(0);
  writing.setAttribute("name", "rendered-[01].ACT_writing");
  writing.setAttribute("value", "8");
  var composite = byId("native-composite");
  var date = byId("native-date");
  var lepRow = byId("native-lep-row");
  if (cellCount === 3) lepRow.removeChild(lepRow.firstChild);
  var warnings = [];
  new Function("$j", "console", script)(jquery, {
    warn: function (message) { warnings.push(message); }
  });
  for (var i = 0; i < fields.length; i++) {
    assert(!byId(fields[i][0]), "Remove all references even on guarded failures");
  }
  return {
    document: document, warnings: warnings, composite: composite, date: date, writing: writing,
    lepRow: lepRow, eslRow: byId("native-esl-row"),
    dateRow: byId("iisd-district-act-date-row")
  };
}

function cells(row) {
  var nodes = row.selectNodes("td"), result = [];
  for (var i = 0; i < nodes.length; i++) result.push(nodes.item(i));
  return result;
}
var layout = runLayout(4, false);
assert(layout.warnings.length === 0, "The expected native layout must succeed without warnings");
assert(cells(layout.lepRow).length === 4 && cells(layout.eslRow).length === 4 &&
  cells(layout.dateRow).length === 4, "Keep all three visible rows aligned to four cells");
assert(cells(layout.lepRow)[2].getAttribute("id") === "iisd-district-act-writing-label" &&
  cells(layout.lepRow)[3].getAttribute("id") === "iisd-district-act-writing" &&
  layout.writing.parentNode === cells(layout.lepRow)[3], "Append complete ACT Writing cells beside LEP");
assert(cells(layout.eslRow)[2].getAttribute("id") === "native-composite-label" &&
  cells(layout.eslRow)[3].getAttribute("id") === "native-composite-cell" &&
  layout.composite.parentNode === cells(layout.eslRow)[3], "Move original Composite cells beside ESL");
assert(cells(layout.dateRow)[2].getAttribute("id") === "native-date-label" &&
  layout.date.parentNode === cells(layout.dateRow)[3] &&
  layout.dateRow.previousSibling === layout.eslRow, "Move original Date cells into the following row");
assert(layout.composite.getAttribute("value") === "24" && layout.date.getAttribute("value") === "10/01/2026" &&
  layout.writing.getAttribute("value") === "8" && layout.writing.getAttribute("name") === "rendered-[01].ACT_writing",
  "Preserve loaded values and the server-rendered Writing binding");
assert(layout.lepRow.getAttribute("data-iisd-act-layout") === "true", "Mark the completed layout");

layout = runLayout(3, false);
assert(layout.warnings[0] === "IISD district home: ACT and LEP fields were not in the expected rows." &&
  cells(layout.eslRow)[2].getAttribute("id") === "native-date-label" &&
  !layout.lepRow.getAttribute("data-iisd-act-layout"),
  "Warn and leave the layout unchanged when native cell counts differ");
layout = runLayout(4, true);
assert(layout.warnings.length === 1 &&
  layout.warnings[0] === "IISD district home: expected ACT and LEP fields were not found exactly once." &&
  layout.date.parentNode.parentNode === layout.eslRow &&
  !layout.lepRow.getAttribute("data-iisd-act-layout"),
  "Warn and leave the layout unchanged when a native control is missing");
layout = runLayout(4, false, "false");
assert(layout.warnings.length === 0 &&
  cells(layout.lepRow)[2].getAttribute("id") === "native-composite-label" &&
  cells(layout.eslRow)[2].getAttribute("id") === "native-date-label" &&
  !layout.document.selectSingleNode('//*[@id="iisd-district-act-row-template"]') &&
  !layout.document.selectSingleNode('//*[@id="iisd-district-act-writing"]') &&
  !layout.lepRow.getAttribute("data-iisd-act-layout"),
  "When disabled, remove the hidden controls and leave the native page layout untouched");
WScript.Echo("District home tests passed.");
