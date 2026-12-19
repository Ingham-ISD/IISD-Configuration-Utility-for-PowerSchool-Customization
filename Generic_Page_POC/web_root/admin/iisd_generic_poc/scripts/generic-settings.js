require(["jquery"], function ($j) {
  "use strict";
  var $form = $j("#iisd-generic-form");
  if (!$form.length) return;
  var api = window.IISDGenericPages;
  var $page = $j("#iisd-generic-page");
  var $status = $j("#iisd-generic-status");
  var $body = $j("#iisd-generic-fields");
  var $save = $j("#iisd-generic-save");
  var $value = $j("#iisd-generic-config");
  var $export = $j("#iisd-generic-export");
  var $import = $j("#iisd-generic-import");
  var $file = $j("#iisd-generic-import-file");
  var $groupEditor = $j("#iisd-generic-group-editor");
  var $groupList = $j("#iisd-generic-groups");
  var $newGroup = $j("#iisd-generic-new-group");
  var catalog, config, currentPage, entries, groups;
  var cached = Object.create(null);
  var cachedGroups = Object.create(null);
  var importedPending = false;

  function fail(message) {
    $status.text(message);
    importedPending = false;
    $save.prop("disabled", true);
    $export.prop("disabled", true);
    $import.prop("disabled", true);
    $groupEditor.prop("disabled", true);
  }

  function currentConfig() {
    var result = JSON.parse(JSON.stringify(config));
    Object.keys(cached).forEach(function (pageId) {
      result.pages[pageId] = { fields: cached[pageId].filter(function (entry) { return entry.include; })
        .map(function (entry) {
          var field = { id: entry.id, mode: entry.mode, rowClass: entry.rowClass };
          if (entry.groupId) field.groupId = entry.groupId;
          return field;
        }) };
      if (cachedGroups[pageId].length) result.pages[pageId].groups = cachedGroups[pageId];
    });
    return api.parseConfig(JSON.stringify(result));
  }

  function ready() {
    $save.prop("disabled", false);
    $export.prop("disabled", false);
    $import.prop("disabled", false);
    $groupEditor.prop("disabled", false);
  }

  function renderGroups() {
    $groupList.empty();
    groups.forEach(function (group) {
      var $container = $j("<fieldset>");
      $container.append($j("<legend>").text("Group"));
      var $label = $j("<input>").attr({ type: "text", maxlength: 80, "aria-label": "Group label" })
        .val(group.label).on("input", function () {
          group.label = $j(this).val();
          $body.find("select[data-iisd-group] option").filter(function () { return this.value === group.id; })
            .text(group.label || "(unnamed group)");
        });
      var $header = $j("<select>").attr("aria-label", "Header behavior");
      [["new", "Create header"], ["existing", "Match header text"], ["existingId", "Match header row ID"]]
        .forEach(function (option) { $header.append($j("<option>").val(option[0]).text(option[1])); });
      $header.val(group.headerMode).on("change", function () { group.headerMode = $j(this).val(); });
      var $headerId = $j("<input>").attr({ type: "text", "aria-label": "Existing header row ID" })
        .val(group.headerRowId || "").on("input", function () { group.headerRowId = $j(this).val(); });
      var $layout = $j("<select>").attr("aria-label", "Group layout");
      [["vertical", "Vertical"], ["horizontal", "Horizontal"]]
        .forEach(function (option) { $layout.append($j("<option>").val(option[0]).text(option[1])); });
      $layout.val(group.layout).on("change", function () { group.layout = $j(this).val(); });
      var $remove = $j("<button>").attr("type", "button").text("Remove group").on("click", function () {
        if (!window.confirm("Remove this group and ungroup its fields?")) return;
        entries.forEach(function (entry) { if (entry.groupId === group.id) entry.groupId = ""; });
        groups.splice(groups.indexOf(group), 1);
        renderGroups();
        render();
      });
      $container.append($j("<label>").text("Label ").append($label), " ",
        $j("<label>").text("Header ").append($header), " ",
        $j("<label>").text("Existing row ID ").append($headerId), " ",
        $j("<label>").text("Layout ").append($layout), " ", $remove);
      $groupList.append($container);
    });
  }

  function render() {
    $body.empty();
    entries.forEach(function (entry, index) {
      var $row = $j("<tr>");
      var $include = $j("<input>").attr({ type: "checkbox", "aria-label": "Include " + entry.label })
        .prop("checked", entry.include).prop("disabled", !!entry.unsupported)
        .on("change", function () { entry.include = this.checked; });
      var $access = $j("<select>").attr("aria-label", "Access for " + entry.label);
      [["readWrite", "Read/Write"], ["readOnly", "Read-only"], ["hidden", "Hidden"]].forEach(function (option) {
        $access.append($j("<option>").val(option[0]).text(option[1]));
      });
      $access.val(entry.mode).on("change", function () { entry.mode = $j(this).val(); });
      var $group = $j("<select>").attr({ "aria-label": "Group for " + entry.label, "data-iisd-group": "" });
      $group.append($j("<option>").val("").text("None"));
      groups.forEach(function (group) {
        $group.append($j("<option>").val(group.id).text(group.label || "(unnamed group)"));
      });
      $group.val(entry.groupId || "").prop("disabled", !!entry.providerGroup)
        .on("change", function () { entry.groupId = $j(this).val(); });
      var $class = $j("<input>").attr({ type: "text", "aria-label": "Row class for " + entry.label })
        .val(entry.rowClass).on("input", function () { entry.rowClass = $j(this).val(); });
      var $up = $j("<button>").attr({ type: "button", "aria-label": "Move " + entry.label + " up" })
        .text("Up").prop("disabled", index === 0).on("click", function () {
          entries.splice(index - 1, 0, entries.splice(index, 1)[0]); render();
        });
      var $down = $j("<button>").attr({ type: "button", "aria-label": "Move " + entry.label + " down" })
        .text("Down").prop("disabled", index === entries.length - 1).on("click", function () {
          entries.splice(index + 1, 0, entries.splice(index, 1)[0]); render();
        });
      $row.append($j("<td>").append($include),
        $j("<td>").text(entry.label + " (" + entry.source + ")" +
          (entry.providerGroup ? " - provider group: " + entry.providerGroup : "") +
          (entry.unsupported ? " - " + entry.unsupported : "")),
        $j("<td>").append($access), $j("<td>").append($group),
        $j("<td>").append($class), $j("<td>").append($up, $down));
      $body.append($row);
    });
  }

  function selectPage() {
    currentPage = catalog.pages.filter(function (page) { return page.id === $page.val(); })[0];
    if (!currentPage) { fail("Page not found in catalog."); return; }
    if (cached[currentPage.id]) {
      entries = cached[currentPage.id]; groups = cachedGroups[currentPage.id];
      renderGroups(); render(); ready(); $status.text(""); return;
    }
    $page.prop("disabled", true);
    $save.prop("disabled", true);
    $export.prop("disabled", true);
    $import.prop("disabled", true);
    $groupEditor.prop("disabled", true);
    $body.empty();
    $groupList.empty();
    $status.text("Loading registrations...");
    window.IISDGenericRegistrations.load($j, currentPage.id, { fields: [], studentFields: [], extensionFields: [] }, [],
      function (errors, manifests) {
        $page.prop("disabled", false);
        if (errors.length || !manifests) { fail("Could not load registrations: " + errors.join(" ")); return; }
        try {
          var fields = api.fieldsForPage(currentPage, manifests);
          var savedPage = Object.prototype.hasOwnProperty.call(config.pages, currentPage.id)
            ? config.pages[currentPage.id] : { fields: [] };
          var saved = savedPage.fields;
          groups = JSON.parse(JSON.stringify(savedPage.groups || []));
          var byId = Object.create(null);
          fields.forEach(function (field) { byId[field.id] = field; });
          entries = saved.map(function (item) {
            var field = byId[item.id];
            if (!field) throw new Error("Saved field is unavailable: " + item.id);
            if (field.unsupported) throw new Error(field.label + ": " + field.unsupported);
            if (field.providerGroup && item.groupId) throw new Error("Provider group fields cannot join another group: " + field.label);
            delete byId[item.id];
            return { id: field.id, label: field.label, source: field.source,
              include: true, mode: item.mode, rowClass: item.rowClass, groupId: item.groupId || "",
              providerGroup: field.providerGroup && field.providerGroup.label, unsupported: field.unsupported };
          });
          fields.forEach(function (field) {
            if (byId[field.id]) entries.push({ id: field.id, label: field.label, source: field.source,
              include: false, mode: "readWrite", rowClass: "", groupId: "",
              providerGroup: field.providerGroup && field.providerGroup.label, unsupported: field.unsupported });
          });
          cached[currentPage.id] = entries;
          cachedGroups[currentPage.id] = groups;
          renderGroups();
          render();
          $status.text(importedPending ? "Configuration imported. Review it and save to apply the changes." :
            "Select fields to include. Unselected fields are not changed.");
          importedPending = false;
          ready();
        } catch (error) { fail(error.message); }
      });
  }

  $j("#iisd-generic-add-group").on("click", function () {
    var label = ($newGroup.val() || "").trim();
    if (!label) { $status.text("Enter a group label."); return; }
    var base = "group-" + Date.now();
    var id = base;
    var suffix = 1;
    while (groups.some(function (group) { return group.id === id; })) id = base + "-" + suffix++;
    groups.push({ id: id, label: label, headerMode: "new", headerRowId: "", layout: "vertical" });
    $newGroup.val("");
    renderGroups();
    render();
  });

  $page.on("change", selectPage);
  $form.on("submit", function (event) {
    try {
      $value.val(JSON.stringify(currentConfig()));
    } catch (error) {
      event.preventDefault();
      $status.text(error.message);
    }
  });

  $export.on("click", function () {
    try {
      var blob = new Blob([api.exportConfig(currentConfig())], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "iisd-generic-pages-configuration.json";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      $status.text("Configuration exported, including unsaved changes.");
    } catch (error) {
      $status.text("Export failed: " + error.message);
    }
  });

  $import.on("click", function () { $file.trigger("click"); });
  $file.on("change", function () {
    var file = this.files && this.files[0];
    this.value = "";
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { $status.text("Import failed: the file could not be read."); };
    reader.onload = function () {
      var imported;
      try { imported = api.importConfig(reader.result, catalog); }
      catch (error) { $status.text("Import failed: " + error.message); return; }
      if (!window.confirm("Importing will replace all current page settings and discard unsaved changes. Continue?")) return;
      var pageIds = Object.keys(imported.pages);
      var index = 0;
      $page.prop("disabled", true);
      $save.prop("disabled", true);
      $export.prop("disabled", true);
      $import.prop("disabled", true);
      $groupEditor.prop("disabled", true);
      $body.find(":input").prop("disabled", true);
      $status.text("Checking imported pages and registrations...");
      function reject(message) {
        $page.prop("disabled", false);
        render();
        ready();
        $status.text("Import failed: " + message);
      }
      function next() {
        if (index === pageIds.length) {
          config = imported;
          cached = Object.create(null);
          cachedGroups = Object.create(null);
          importedPending = true;
          $page.prop("disabled", false);
          selectPage();
          return;
        }
        var pageId = pageIds[index++];
        var page = catalog.pages.filter(function (candidate) { return candidate.id === pageId; })[0];
        if (!imported.pages[pageId].fields.length) { next(); return; }
        window.IISDGenericRegistrations.load($j, pageId, { fields: [], studentFields: [], extensionFields: [] }, [],
          function (errors, manifests) {
            if (errors.length || !manifests) { reject("Could not load registrations: " + errors.join(" ")); return; }
            try {
              var fields = api.fieldsForPage(page, manifests);
              imported.pages[pageId].fields.forEach(function (item) {
                var match = fields.filter(function (field) { return field.id === item.id; })[0];
                if (!match) throw new Error(page.label + ": field is unavailable: " + item.id);
                if (match.unsupported) throw new Error(page.label + ": " + match.label + ": " + match.unsupported);
                if (match.providerGroup && item.groupId) {
                  throw new Error(page.label + ": provider group fields cannot join another group: " + match.label);
                }
              });
              next();
            } catch (error) { reject(error.message); }
          });
      }
      next();
    };
    reader.readAsText(file, "UTF-8");
  });

  try { config = api.parseConfig(($value.val() || "").trim()); }
  catch (error) { fail("Cannot load saved configuration: " + error.message); return; }
  $j.ajax({ url: "/admin/iisd_generic_poc/generic-page-catalog.json", dataType: "json", cache: false })
    .done(function (data) {
      try {
        api.validateCatalog(data);
        if (!data.pages.length) throw new Error("Page catalog is empty.");
        catalog = data;
        catalog.pages.forEach(function (page) { $page.append($j("<option>").val(page.id).text(page.label)); });
        selectPage();
      } catch (error) { fail(error.message); }
    }).fail(function () { fail("Page catalog could not be loaded."); });
});
