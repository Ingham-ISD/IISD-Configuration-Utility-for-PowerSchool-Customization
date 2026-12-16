// Run with: cscript //nologo tests\teacher-demo.test.js
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
var footer = fso.OpenTextFile(fso.BuildPath(root,
  "IISD_Student_Extensions\\web_root\\teachers\\studentpages\\demo.iisd_configuration.content.footer.txt"), 1).ReadAll();
var script = footer.substring(footer.indexOf("<script>") + 8, footer.indexOf("</script>"));
function assert(value, message) { if (!value) throw new Error(message); }

if (footer.indexOf("<script>") === -1) {
  var extensionRowIds = [
    "iisdStudent_mobilephone",
    "iisdExtension_u_iisd_students_school_email",
    "iisdExtension_u_iisd_students_personal_email",
    "iisdStudent_student_web_id"
  ];
  for (var extensionIndex = 0; extensionIndex < extensionRowIds.length; extensionIndex += 1) {
    assert(footer.indexOf('id="' + extensionRowIds[extensionIndex] + '"') !== -1,
      "Missing teacher extension row template: " + extensionRowIds[extensionIndex]);
  }
  assert(footer.indexOf("~[pref:iisd_teacher_student_demo_config]") !== -1 &&
    footer.indexOf("teacher-student-demo-definition.js") !== -1 &&
    footer.indexOf("teacher-student-demo-edit.js") !== -1,
    "Teacher demo extension rows must use the shared settings configuration");
  WScript.Echo("Teacher demo extension field template checks passed.");
  WScript.Quit(0);
}

function runLayout(label, duplicate, missingContact, roomLabel, duplicateRoom, missingWebId) {
  if (typeof roomLabel === "undefined") roomLabel = "Home Room";
  var document = new ActiveXObject("Msxml2.DOMDocument.6.0");
  var markup = '<html><body><table><tbody><tr id="near-match"><td>Home Phone Extension</td></tr>' +
    '<tr id="home"><td>' + label + '</td><td>555-0100</td></tr>' +
    (duplicate ? '<tr><td>Home Phone</td></tr>' : '') +
    '<tr id="next"><td>Other field</td></tr>' +
    '<tr><td>Home Room Number</td></tr>' +
    '<tr id="home-room"><td>' + roomLabel + '</td></tr>' +
    (duplicateRoom ? '<tr><td>Home Room</td></tr>' : '') +
    '<tr id="after-room"><td>Following field</td></tr></tbody></table>' +
    footer.substring(0, footer.indexOf("<script>")) + '</body></html>';
  markup = markup.replace(/ hidden>/g, ' hidden="hidden">').replace(/<input\b([^>]*?)>/g, "<input$1/>");
  assert(document.loadXML(markup), "Could not load fixture: " + document.parseError.reason);
  function byId(id) { return document.selectSingleNode('//*[@id="' + id + '"]'); }
  function List(nodes) {
    this.length = nodes.length;
    for (var i = 0; i < nodes.length; i++) this[i] = nodes[i];
  }
  List.prototype.text = function () { return this[0].text; };
  List.prototype.filter = function (callback) {
    var matches = [];
    for (var i = 0; i < this.length; i++) {
      if (callback.call(this[i])) matches.push(this[i]);
    }
    return new List(matches);
  };
  List.prototype.closest = function (tag) {
    var matches = [];
    for (var i = 0; i < this.length; i++) {
      var node = this[i];
      while (node && node.nodeName !== tag) node = node.parentNode;
      var found = false;
      for (var j = 0; j < matches.length; j++) {
        if (matches[j] === node) found = true;
      }
      if (node && !found) matches.push(node);
    }
    return new List(matches);
  };
  List.prototype.after = function (other) {
    this[0].parentNode.insertBefore(other[0], this[0].nextSibling);
    return this;
  };
  function jquery(selector) {
    if (typeof selector === "function") { selector(); return; }
    if (typeof selector !== "string") return new List([selector]);
    if (selector.charAt(0) === "#") {
      var node = byId(selector.substring(1));
      return new List(node ? [node] : []);
    }
    assert(selector === "td", "Unexpected selector: " + selector);
    var cells = document.getElementsByTagName(selector);
    var result = [];
    for (var i = 0; i < cells.length; i++) result.push(cells.item(i));
    return new List(result);
  }
  var ids = ["iisdStudent_mobilephone", "iisdExtension_u_iisd_students_school_email",
    "iisdExtension_u_iisd_students_personal_email"];
  var rows = [];
  for (var i = 0; i < ids.length; i++) rows.push(byId(ids[i]));
  if (missingContact) rows[1].parentNode.removeChild(rows[1]);
  var template = document.selectSingleNode("//table[@class='linkDescList']");
  var webIdRow = byId("iisdStudent_student_web_id");
  var webIdControl = byId("iisd-student-web-id");
  var webIdMarkup = webIdRow.xml;
  if (missingWebId) webIdRow.parentNode.removeChild(webIdRow);
  var originalRoomNext = byId("home-room").nextSibling;
  var warnings = [];
  // Windows Script Host predates String.trim, which is available in the teacher portal browser.
  var browserScript = script.replace(/\.text\(\)\.trim\(\)/g, '.text().replace(/^\\s+|\\s+$/g, "")');
  function execute() {
    new Function("$j", "console", browserScript)(jquery, {
      warn: function (message) { warnings.push(message); }
    });
  }
  execute();
  var invalidPhone = label === "Home Phone:" || label === "home phone" || duplicate || missingContact;
  var invalidRoom = roomLabel === "Home Room:" || roomLabel === "home room" || duplicateRoom || missingWebId;
  assert(warnings.length === (invalidPhone ? 1 : 0) + (invalidRoom ? 1 : 0),
    "Warn only for missing or ambiguous targets");
  if (invalidPhone) {
    for (var i = 0; i < rows.length; i++) {
      if (missingContact && i === 1) continue;
      assert(rows[i].parentNode === template, "Keep contact templates in place on guarded failures");
    }
  } else {
    var current = byId("home");
    for (var i = 0; i < rows.length; i++) {
      current = current.nextSibling;
      assert(current === rows[i], "Move the original contact rows in the requested order");
    }
    assert(current.nextSibling === byId("next"), "Preserve the following native row");
  }
  if (invalidPhone || invalidRoom) {
    assert(byId("home-room").nextSibling === originalRoomNext,
      "Leave the Home Room layout unchanged on guarded failures");
    if (!missingWebId) assert(webIdRow.parentNode === template, "Keep the Web ID template hidden");
  } else {
    assert(byId("home-room").nextSibling === webIdRow &&
      webIdRow.nextSibling === originalRoomNext, "Move Student Web ID directly after Home Room");
    assert(byId("iisd-student-web-id") === webIdControl && webIdRow.xml === webIdMarkup,
      "Preserve the original Web ID control and its binding");
  }
  assert(template.getAttribute("hidden") === "hidden", "Keep the source table hidden");
  var after = document.xml;
  execute();
  assert(document.xml === after, "Repeated execution must not duplicate or reorder rows");
}

runLayout("Home Phone", false, false);
runLayout("  <span>Home Phone</span>  ", false, false);
runLayout("Home Phone:", false, false);
runLayout("home phone", false, false);
runLayout("Home Phone", true, false);
runLayout("Home Phone", false, true);
runLayout("Home Phone", false, false, "  <span>Home Room</span>  ");
runLayout("Home Phone", false, false, "Home Room:");
runLayout("Home Phone", false, false, "home room");
runLayout("Home Phone", false, false, "Home Room", true);
runLayout("Home Phone", false, false, "Home Room", false, true);
WScript.Echo("Teacher demographics layout tests passed.");
