// Run with: cscript //nologo tests\group-layout.test.js
if (!Array.prototype.some) Array.prototype.some = function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i)) return true; return false; };
if (!Array.prototype.every) Array.prototype.every = function (f) { for (var i = 0; i < this.length; i++) if (!f(this[i], i)) return false; return true; };
if (!Array.prototype.forEach) Array.prototype.forEach = function (f) { for (var i = 0; i < this.length; i++) f(this[i], i); };
if (!Array.prototype.indexOf) Array.prototype.indexOf = function (value) { for (var i = 0; i < this.length; i++) if (this[i] === value) return i; return -1; };
if (!String.prototype.trim) String.prototype.trim = function () { return this.replace(/^\s+|\s+$/g, ""); };
var fso = new ActiveXObject("Scripting.FileSystemObject");
var root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName));
var source = fso.OpenTextFile(fso.BuildPath(root, "IISD_Configuration\\web_root\\admin\\iisd_configuration\\scripts\\group-layout.js"), 1).ReadAll();
var window = {};
eval(source);
function assert(value, message) { if (!value) throw new Error(message); }
function node(tag) {
  var element = { tag: tag, tagName: tag.toUpperCase(), nodeType: 1, children: [], style: {},
    attrs: {}, attributes: [], parent: null };
  element.childNodes = element.children;
  element.removeChild = function (child) {
    this.children.splice(this.children.indexOf(child), 1);
    child.parent = null;
  };
  element.appendChild = function (child) {
    if (child.parent) child.parent.removeChild(child);
    child.parent = this;
    this.children.push(child);
    return child;
  };
  return element;
}
function wrap(item) {
  return {
    0: item, length: item ? 1 : 0,
    addClass: function (value) {
      item.className = (item.className ? item.className + " " : "") + value; return this;
    },
    attr: function (name, value) {
      item.attrs[name] = value;
      item.attributes.push({ name: name, value: value });
      return this;
    },
    css: function (name, value) {
      if (arguments.length === 1) return item.style[name] || "table-row";
      item.style[name] = value; return this;
    },
    text: function (value) { if (!arguments.length) return item.text || ""; item.text = value; return this; },
    find: function () { return { length: item.interactive ? 1 : 0 }; },
    parent: function () { return wrap(item.parent); },
    is: function (other) { return item === other[0]; },
    append: function () {
      for (var i = 0; i < arguments.length; i++) {
        var child = arguments[i][0];
        item.appendChild(child);
      }
      return this;
    },
    before: function (other) {
      var parent = item.parent;
      other[0].parent = parent;
      parent.children.splice(parent.children.indexOf(item), 0, other[0]);
      return this;
    },
    remove: function () {
      item.parent.removeChild(item);
      return this;
    },
    hide: function () { item.style.display = "none"; return this; }
  };
}
function $j(value) { return typeof value === "string" ? wrap(node(value.slice(1, -1))) : value; }
var body = wrap(node("tbody")), header = wrap(node("tr")), first = wrap(node("tr")), second = wrap(node("tr"));
var labelCell = node("td"), inputCell = node("td"), input = node("input");
input.value = "kept";
input.disabled = false;
wrap(first[0]).attr("id", "field-row");
wrap(labelCell).attr("title", "Field label");
labelCell.text = "First field";
inputCell.appendChild(input);
first[0].appendChild(labelCell);
first[0].appendChild(inputCell);
second[0].style.display = "none";
body.append(header, first, second);
var result = window.IISDGroupLayout.horizontal($j, { label: "<Contact>" }, [header], [second, first, first], body);
var cells = result[0].children;
var fields = cells[1].children[0].children;
assert(body[0].children[0] === result[0] && cells.length === 2 &&
  cells[0].tag === "th" && cells[0].text === "<Contact>" && cells[0].attrs.scope === "row",
  "Horizontal group must render a text label in its first cell");
assert(cells[1].children[0].tag === "div" && fields.length === 2 &&
  fields[0].tag === "div" && fields[0].style.display === "none" &&
  fields[1].tag === "div" && fields[1].style.display === "inline-block" &&
  fields[1].attrs.id === "field-row" && fields[1].children[0].attrs.title === "Field label" &&
  fields[1].children[1].children[0] === input && input.value === "kept" && !input.disabled &&
  result.css("display") !== "none",
  "Fields must use ordered inline-block divs while retaining control nodes and visibility");
var hiddenBody = wrap(node("tbody")), hidden = wrap(node("tr"));
hidden[0].style.display = "none";
hiddenBody.append(hidden);
var hiddenGroup = window.IISDGroupLayout.horizontal($j, { label: "Hidden" }, [], [hidden], hiddenBody);
assert(hiddenGroup.css("display") === "none", "A fully hidden group must hide its label too");
var foreignBody = wrap(node("tbody")), foreign = wrap(node("tr"));
foreignBody.append(foreign);
var errors = 0;
var console = { error: function () { errors++; } };
assert(window.IISDGroupLayout.horizontal($j, { label: "Mixed" }, [], [foreign], hiddenBody) === null &&
  foreign[0].parent === foreignBody[0] && errors === 1,
  "Cross-table groups must be rejected before moving any rows");
var interactiveHeader = wrap(node("tr")), local = wrap(node("tr"));
interactiveHeader[0].interactive = true;
hiddenBody.append(interactiveHeader, local);
assert(window.IISDGroupLayout.horizontal($j, { label: "Controls" }, [interactiveHeader], [local], hiddenBody) === null &&
  local[0].parent === hiddenBody[0] && errors === 2,
  "Interactive headers must remain visible and intact");
interactiveHeader[0].interactive = false;
interactiveHeader[0].text = "Losing District";
var dynamicGroup = window.IISDGroupLayout.horizontal($j, { label: "Gaining or Losing District" },
  [interactiveHeader], [local], hiddenBody);
assert(dynamicGroup[0].children[0].text === "Losing District",
  "Horizontal groups must show the matched header's actual text");
WScript.Echo("Horizontal group layout checks passed.");
