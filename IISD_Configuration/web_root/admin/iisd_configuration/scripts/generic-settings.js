require(["jquery"], function ($j) {
  "use strict";
  var $form = $j("#iisd-generic-form");
  if (!$form.length) return;
  var api = window.IISDGenericPages;
  var $section = $j("#iisd-generic-section");
  var $page = $j("#iisd-generic-page");
  var $status = $j("#iisd-generic-status");
  var $body = $j("#iisd-generic-fields");
  var $available = $j("#iisd-generic-available-fields");
  var $save = $j("#iisd-generic-save");
  var $value = $j("#iisd-generic-config");
  var $teacherSnapshot = $j("#iisd-generic-teacher-snapshot");
  var $export = $j("#iisd-generic-export");
  var $import = $j("#iisd-generic-import");
  var $reset = $j("#iisd-generic-reset");
  var $file = $j("#iisd-generic-import-file");
  var $addGroup = $j("#iisd-generic-add-group");
  var $addSubmit = $j("#iisd-generic-add-submit");
  var $studentPreferences = $j("#iisd-generic-student-preferences");
  var $legalEnabled = $j("#iisd-generic-legal-enabled");
  var $contactsDisabled = $j("#iisd-generic-contacts-disabled");
  var $legalValue = $j("#iisd-generic-legal-value");
  var $contactsValue = $j("#iisd-generic-contacts-value");
  var $districtPreferences = $j("#iisd-generic-district-preferences");
  var $actEnabled = $j("#iisd-generic-act-enabled");
  var $actValue = $j("#iisd-generic-act-value");
  var $note = $j("#iisd-generic-note");
  var $noteContent = $j("#iisd-generic-note-content");
  var noteExpanded = true;
  $j("#iisd-generic-note-toggle").on("click", function () {
    noteExpanded = !noteExpanded;
    $noteContent.prop("hidden", !noteExpanded);
    $note.toggleClass("iisd-generic-note-collapsed", !noteExpanded);
    $j(this).attr("aria-expanded", String(noteExpanded));
  });
  var catalog, config, currentPage, entries, groups;
  var teacherManifests = Object.create(null);
  var cached = Object.create(null);
  var cachedGroups = Object.create(null);
  var nativeBaselines = Object.create(null);
  var selectedPages = Object.create(null);
  var expandedGroups = new WeakMap();
  var groupTableId = 0;
  var importedPending = false;
  var resetPending = false;
  var draggedEntry = null;
  var legalEnabled, contactsDisabled, actEnabled, initialLegalEnabled, initialContactsDisabled, initialActEnabled;
  var returnSelectionKey = "iisd-generic-settings-return-selection";

  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    try {
      window.sessionStorage.removeItem(returnSelectionKey);
    } catch (error) {
      fail("Could not clear the saved page selection: " + error.message);
    }
  });

  function fail(message) {
    $status.text(message);
    importedPending = false;
    resetPending = false;
    $save.prop("disabled", true);
    $export.prop("disabled", true);
    $import.prop("disabled", true);
    $reset.prop("disabled", true);
    $addGroup.prop("disabled", true);
    $addSubmit.prop("disabled", true);
    $studentPreferences.prop("disabled", true);
    $districtPreferences.prop("disabled", true);
  }

  function includeNativeFields(settings, pages) {
    pages.forEach(function (page) {
      if (page.settingsOnly || !Object.prototype.hasOwnProperty.call(settings.pages, page.id) ||
        settings.pages[page.id].nativeDefault) return;
      var pageSettings = settings.pages[page.id];
      var selected = pageSettings.fields;
      var knownGroups = pageSettings.knownDefaultGroups || [];
      var groups = pageSettings.groups || [];
      (page.defaultGroups || []).forEach(function (group) {
        if (knownGroups.indexOf(group.id) !== -1) return;
        if (!groups.some(function (item) { return item.id === group.id; })) {
          groups.push(JSON.parse(JSON.stringify(group)));
        }
        knownGroups.push(group.id);
      });
      if (groups.length) pageSettings.groups = groups;
      if (knownGroups.length) pageSettings.knownDefaultGroups = knownGroups;
      page.fields.forEach(function (field) {
        var matches = selected.filter(function (item) { return item.id === field.id && !item.type; });
        if (field.template && !matches.length) return;
        var composite = field.rowIds && field.rowIds.length > 1;
        var defaultGroup = !matches.length && field.defaultGroupId &&
          groups.some(function (group) { return group.id === field.defaultGroupId; }) ? field.defaultGroupId : "";
        matches.forEach(function (item) {
          if (item.rowId && (!composite || field.rowIds.indexOf(item.rowId) === -1)) {
            throw new Error("Saved field row is unavailable: " + item.rowId);
          }
        });
        if (composite && matches.length && !matches[0].rowId) {
          var index = selected.indexOf(matches[0]);
          var expanded = field.rowIds.map(function (rowId) {
            var item = JSON.parse(JSON.stringify(matches[0]));
            item.rowId = rowId;
            return item;
          });
          selected.splice.apply(selected, [index, 1].concat(expanded));
          matches = expanded;
        }
        if (composite) {
          field.rowIds.forEach(function (rowId) {
            if (matches.some(function (item) { return item.rowId === rowId; })) return;
            var item = { id: field.id, rowId: rowId, mode: page.defaultMode || "readWrite", rowClass: "" };
            if (matches.length && matches[0].groupId) item.groupId = matches[0].groupId;
            else if (defaultGroup) item.groupId = defaultGroup;
            selected.push(item);
          });
        } else if (!matches.length) {
          var item = { id: field.id, mode: page.defaultMode || "readWrite", rowClass: "" };
          if (defaultGroup) item.groupId = defaultGroup;
          selected.push(item);
        }
      });
    });
  }

  function cachedPageConfig(pageId) {
    var page = { fields: cached[pageId].filter(function (entry) { return entry.include; })
      .map(function (entry) {
        if (entry.submit) return { id: entry.id, type: "submit" };
        var field = { id: entry.id, mode: entry.mode, rowClass: entry.rowClass };
        if (entry.groupId) field.groupId = entry.groupId;
        if (entry.rowId) field.rowId = entry.rowId;
        if (entry.allowFreeForm) field.allowFreeForm = true;
        return field;
      }) };
    if (cachedGroups[pageId].length) page.groups = cachedGroups[pageId];
    var knownGroups = config.pages[pageId] && config.pages[pageId].knownDefaultGroups
      ? config.pages[pageId].knownDefaultGroups.slice() : [];
    var catalogPage = catalog.pages.filter(function (item) { return item.id === pageId; })[0];
    (catalogPage.defaultGroups || []).forEach(function (group) {
      if (knownGroups.indexOf(group.id) === -1) knownGroups.push(group.id);
    });
    if (knownGroups.length) page.knownDefaultGroups = knownGroups;
    return page;
  }

  function currentConfig() {
    var result = JSON.parse(JSON.stringify(config));
    Object.keys(cached).forEach(function (pageId) {
      var page = cachedPageConfig(pageId);
      if (nativeBaselines[pageId] !== undefined && JSON.stringify(page) === nativeBaselines[pageId]) return;
      result.pages[pageId] = page;
    });
    return api.parseConfig(JSON.stringify(result));
  }

  function ready() {
    $save.prop("disabled", false);
    $export.prop("disabled", false);
    $import.prop("disabled", false);
    $reset.prop("disabled", false);
    $addGroup.prop("disabled", !currentPage || !!currentPage.settingsOnly);
    $addSubmit.prop("disabled", !currentPage || !!currentPage.settingsOnly || currentPage.section === "teacher");
    $studentPreferences.prop("disabled", !currentPage);
    $districtPreferences.prop("disabled", !currentPage || !currentPage.settingsOnly);
  }

  function fieldAvailable(entry) {
    return currentPage.id !== "student-demographics" ||
      ((entry.id !== "LegalName" || legalEnabled) && (entry.id !== "OldGuardianship" || !contactsDisabled));
  }

  function groupUnits() {
    var units = [];
    entries.forEach(function (entry) {
      if (!entry.include || !fieldAvailable(entry)) return;
      if (!entry.groupId) { units.push(entry); return; }
      var group = groups.filter(function (candidate) { return candidate.id === entry.groupId; })[0];
      if (group && units.indexOf(group) === -1) units.push(group);
    });
    return units;
  }

  function reorder(item, siblings, target) {
    var index = siblings.indexOf(item);
    if (index === target || target < 0 || target >= siblings.length) return;
    siblings.splice(target, 0, siblings.splice(index, 1)[0]);
    var included;
    if (item.groupId) {
      var next = 0;
      entries = entries.map(function (entry) {
        return entry.include && entry.groupId === item.groupId && fieldAvailable(entry) ? siblings[next++] : entry;
      });
    } else {
      included = [];
      siblings.forEach(function (unit) {
        if (groups.indexOf(unit) !== -1) {
          entries.forEach(function (entry) {
            if (entry.include && entry.groupId === unit.id && fieldAvailable(entry)) included.push(entry);
          });
        } else included.push(unit);
      });
      var index = 0;
      entries = entries.filter(function (entry) { return entry.include; }).map(function (entry) {
        return fieldAvailable(entry) ? included[index++] : entry;
      }).concat(entries.filter(function (entry) { return !entry.include; }));
    }
    cached[currentPage.id] = entries;
    render(item, true);
    $status.text((item.label || "Group") + " moved to position " + (target + 1) + " of " + siblings.length + ".");
  }

  function siblingsFor(item) {
    return item.groupId ? entries.filter(function (entry) {
      return entry.include && entry.groupId === item.groupId && fieldAvailable(entry);
    }) : groupUnits();
  }

  function addOrdering($row, item) {
    var $handle = $j("<button>").attr({ type: "button", draggable: "true",
      "aria-label": "Reorder " + item.label, title: "Drag or use the up and down arrow keys" })
      .addClass("iisd-generic-drag-handle").text("\u2630")
      .on("dragstart", function (event) {
        draggedEntry = item;
        event.originalEvent.dataTransfer.effectAllowed = "move";
        event.originalEvent.dataTransfer.setData("text/plain", item.id);
        if (event.stopPropagation) event.stopPropagation();
      }).on("dragend", function () { draggedEntry = null; })
      .on("keydown", function (event) {
        var siblings = siblingsFor(item);
        var index = siblings.indexOf(item);
        var target = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : index;
        if (target === index || target < 0 || target >= siblings.length) return;
        event.preventDefault();
        reorder(item, siblings, target);
      });
    $row.on("dragover", function (event) {
      if (!draggedEntry || draggedEntry === item || siblingsFor(item).indexOf(draggedEntry) === -1) return;
      event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      event.originalEvent.dataTransfer.dropEffect = "move";
    }).on("drop", function (event) {
      var siblings = siblingsFor(item);
      if (!draggedEntry || draggedEntry === item || siblings.indexOf(draggedEntry) === -1) return;
      event.preventDefault();
      if (event.stopPropagation) event.stopPropagation();
      var target = siblings.indexOf(item);
      var bounds = this.getBoundingClientRect();
      if (event.originalEvent.clientY >= bounds.top + bounds.height / 2) target++;
      if (siblings.indexOf(draggedEntry) < target) target--;
      var moved = draggedEntry;
      draggedEntry = null;
      reorder(moved, siblings, target);
    });
    return $handle;
  }

  function renderGroup(group, focusEntry, focusHandle) {
    var $row = $j("<tr>");
    var $handle = addOrdering($row, group);
    var $container = $j("<div>").addClass("iisd-generic-group-settings");
    var $label = $j("<input>").attr({ type: "text", maxlength: 80, "aria-label": "Group label" })
      .val(group.label).on("input", function () {
        group.label = $j(this).val();
        $title.text(group.label || "(unnamed group)");
        $handle.attr("aria-label", "Reorder " + group.label);
        $childTable.attr("aria-label", "Fields in " + group.label);
        $body.find("select[data-iisd-group] option").filter(function () { return this.value === group.id; })
          .text(group.label || "(unnamed group)");
      });
    var $header = $j("<select>").attr("aria-label", "Header behavior");
    var headerOptions = [["new", "Create header"], ["existing", "Match header text"], ["existingId", "Match header row ID"]];
    if (currentPage.id === "student-edittransfer1") headerOptions.push(["district", "Match district header"]);
    headerOptions.forEach(function (option) { $header.append($j("<option>").val(option[0]).text(option[1])); });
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
      render();
    });
    $container.append($j("<label>").text("Label ").append($label), " ",
      $j("<label>").text("Header ").append($header), " ",
      $j("<label>").text("Existing row ID ").append($headerId), " ",
      $j("<label>").text("Layout ").append($layout), " ", $remove);
    var expanded = expandedGroups.has(group);
    var suffix = ++groupTableId;
    var settingsId = "iisd-generic-group-settings-" + suffix;
    var tableId = "iisd-generic-group-fields-" + suffix;
    $container.attr("id", settingsId).prop("hidden", !expanded);
    var $title = $j("<button>").attr({ type: "button", "aria-expanded": String(expanded),
      "aria-controls": settingsId + " " + tableId }).addClass("iisd-generic-group-toggle")
      .text(group.label || "(unnamed group)").on("click", function () {
        expanded = !expanded;
        if (expanded) expandedGroups.set(group, true);
        else expandedGroups.delete(group);
        $container.prop("hidden", !expanded);
        $childTable.prop("hidden", !expanded);
        $title.attr("aria-expanded", String(expanded));
      });
    var $childBody = $j("<tbody>");
    var $childTable = $j("<table>").addClass("grid iisd-generic-group-fields")
      .attr({ id: tableId, "aria-label": "Fields in " + group.label }).prop("hidden", !expanded);
    $childTable.append($j("<thead>").append($j("<tr>").append(
      $j("<th>").attr("scope", "col").text("Order"), $j("<th>").attr("scope", "col").text("Field"),
      $j("<th>").attr("scope", "col").text("Access"), $j("<th>").attr("scope", "col").text("Group"),
      $j("<th>").attr("scope", "col").text("Action"))), $childBody);
    $row.append($j("<td>").append($handle), $j("<td>").attr("colspan", 4).append($title, $container, $childTable));
    $body.append($row);
    if (group === focusEntry && focusHandle) $handle[0].focus();
    return { body: $childBody, title: $title, expanded: expanded };
  }

  function render(focusEntry, focusHandle) {
    $body.empty();
    $available.empty();
    var groupBodies = Object.create(null);
    entries.forEach(function (entry) {
      if (!fieldAvailable(entry)) return;
      var $row = $j("<tr>");
      var $fieldCell = $j("<td>").text(entry.label + " (" + (entry.submit ? "submit" : entry.source) + ")" +
        (entry.providerGroup ? " - provider group: " + entry.providerGroup : "") +
        (entry.unsupported ? " - " + entry.unsupported : ""));
      if (!entry.include) {
        var $add = $j("<button>").attr({ type: "button", "aria-label": "Add " + entry.label })
          .text("Add").prop("disabled", !!entry.unsupported).on("click", function () {
            entry.include = true;
            render(entry);
            $status.text(entry.label + " added to included fields.");
          });
        $available.append($row.append($fieldCell, $j("<td>").append($add)));
        if (entry === focusEntry) $add[0].focus();
        return;
      }
      var $handle = addOrdering($row, entry);
      if (entry.submit) {
        var $remove = $j("<button>").attr({ type: "button", "aria-label": "Remove " + entry.label })
          .text("Remove").on("click", function () {
            entries.splice(entries.indexOf(entry), 1);
            render();
          });
        $row.append($j("<td>").append($handle), $fieldCell, $j("<td>"), $j("<td>"),
          $j("<td>").append($remove));
        $body.append($row);
        if (entry === focusEntry && focusHandle) $handle[0].focus();
        return;
      }
      var $action = $j("<td>");
      var $removeField;
      if (entry.source === "native" && !entry.template) {
        $action.text("Always included");
      } else {
        $removeField = $j("<button>").attr({ type: "button", "aria-label": "Remove " + entry.label })
          .text("Remove").on("click", function () {
            entry.include = false;
            render(entry);
            $status.text(entry.label + " moved to available fields.");
          });
        $action.append($removeField);
      }
      var $access = $j("<select>").attr("aria-label", "Access for " + entry.label);
      [["readWrite", "Read/Write"], ["readOnly", "Read-only"], ["hidden", "Hidden"]].forEach(function (option) {
        $access.append($j("<option>").val(option[0]).text(option[1]));
      });
      $access.val(entry.mode).on("change", function () { entry.mode = $j(this).val(); });
      var $accessCell = $j("<td>").append($access);
      if (entry.optionSource) {
        var $freeForm = $j("<input>").attr({ type: "checkbox", "aria-label": "Allow free-form for " + entry.label })
          .prop("checked", entry.allowFreeForm).on("change", function () { entry.allowFreeForm = this.checked; });
        $accessCell.append($j("<label>").append($freeForm, " Allow free-form"));
      }
      var $group = $j("<select>").attr({ "aria-label": "Group for " + entry.label, "data-iisd-group": "" });
      $group.append($j("<option>").val("").text("None"));
      groups.forEach(function (group) {
        $group.append($j("<option>").val(group.id).text(group.label || "(unnamed group)"));
      });
      $group.val(entry.groupId || "").prop("disabled", !!entry.providerGroup)
        .on("change", function () { entry.groupId = $j(this).val(); render(entry, true); });
      $row.append($j("<td>").append($handle), $fieldCell, $accessCell, $j("<td>").append($group), $action);
      if (entry.groupId) {
        if (!groupBodies[entry.groupId]) {
          var group = groups.filter(function (candidate) { return candidate.id === entry.groupId; })[0];
          groupBodies[entry.groupId] = renderGroup(group, focusEntry, focusHandle);
        }
        groupBodies[entry.groupId].body.append($row);
      } else $body.append($row);
      if (entry === focusEntry && entry.groupId && !groupBodies[entry.groupId].expanded) {
        groupBodies[entry.groupId].title[0].focus();
      } else if (entry === focusEntry && focusHandle) $handle[0].focus();
      else if (entry === focusEntry && $removeField) $removeField[0].focus();
    });
  }

  function defaultEntry(field, applyDefaults) {
    return { id: field.id, label: field.label, source: field.source, rowIds: field.rowIds, template: field.template,
      include: (field.source === "native" || (applyDefaults && !!field.defaultIncluded)) && !field.unsupported,
      mode: applyDefaults ? (field.defaultMode || field.newFieldMode || "readWrite") :
        (field.newFieldMode || "readWrite"), rowClass: "",
      groupId: applyDefaults ? (field.defaultGroupId || "") : "",
      optionSource: field.optionSource, allowFreeForm: false,
      providerGroup: field.providerGroup && field.providerGroup.label, unsupported: field.unsupported };
  }

  function rowLabel(field, rowId) {
    var index = field.rowIds.indexOf(rowId);
    return field.rowLabels && field.rowLabels[index] || field.label + " - " + rowId;
  }

  function defaultEntries(field, applyDefaults) {
    if (field.source !== "native" || !field.rowIds || field.rowIds.length < 2) {
      return [defaultEntry(field, applyDefaults)];
    }
    return field.rowIds.map(function (rowId) {
      var entry = defaultEntry(field, applyDefaults);
      entry.rowId = rowId;
      entry.label = rowLabel(field, rowId);
      return entry;
    });
  }

  function orderDefaults(items, fields, page) {
    fields.forEach(function (field) {
      if (!field.defaultBefore) return;
      var index = items.findIndex(function (entry) { return entry.id === field.id; });
      var before = items.findIndex(function (entry) { return entry.id === field.defaultBefore; });
      if (index < 0 || before < 0) return;
      var entry = items.splice(index, 1)[0];
      items.splice(items.findIndex(function (candidate) { return candidate.id === field.defaultBefore; }), 0, entry);
    });
    if (page.defaultSubmitAfter) {
      var at = items.findIndex(function (entry) { return entry.id === page.defaultSubmitAfter; });
      while (at + 1 < items.length && items[at + 1].id === page.defaultSubmitAfter) at++;
      var id = "submit-default";
      var suffix = 1;
      while (items.some(function (entry) { return entry.id === id; })) id = "submit-default-" + suffix++;
      items.splice(at + 1, 0, { id: id, label: "Submit button", submit: true, include: true });
    }
  }

  function selectSection() {
    var section = $section.val();
    var pages = catalog.pages.filter(function (page) { return page.section === section; });
    $page.empty();
    pages.forEach(function (page) { $page.append($j("<option>").val(page.id).text(page.label)); });
    var selected = pages.filter(function (page) { return page.id === selectedPages[section]; })[0];
    $page.val(selected ? selected.id : pages.length ? pages[0].id : "");
    $page.prop("disabled", !pages.length);
    selectPage();
  }

  function selectPage() {
    draggedEntry = null;
    currentPage = catalog.pages.filter(function (page) { return page.id === $page.val(); })[0];
    if (!currentPage) {
      if (catalog.pages.some(function (page) { return page.section === $section.val(); })) {
        fail("Page not found in catalog."); return;
      }
      entries = []; groups = [];
      $body.empty(); $available.empty();
      $studentPreferences.prop("hidden", true);
      $districtPreferences.prop("hidden", true);
      ready();
      $status.text((importedPending ? "Configuration imported. Review it and save to apply the changes. " :
        resetPending ? "Configuration reset. Save to apply the changes. " : "") +
        "No pages available for this section.");
      importedPending = false;
      resetPending = false;
      return;
    }
    selectedPages[$section.val()] = currentPage.id;
    $studentPreferences.prop("hidden", currentPage.id !== "student-demographics");
    $districtPreferences.prop("hidden", currentPage.id !== "student-district-home");
    if (currentPage.settingsOnly) {
      entries = []; groups = [];
      $body.empty(); $available.empty();
      $status.text(importedPending ? "Configuration imported. Review it and save to apply the changes." :
        resetPending ? "Configuration reset. Save to apply the changes." :
        "This page uses the existing Student Extensions layout.");
      importedPending = false;
      resetPending = false;
      ready();
      return;
    }
    if (cached[currentPage.id]) {
      entries = cached[currentPage.id]; groups = cachedGroups[currentPage.id];
      render(); ready(); $status.text(""); return;
    }
    $page.prop("disabled", true);
    $section.prop("disabled", true);
    $save.prop("disabled", true);
    $export.prop("disabled", true);
    $import.prop("disabled", true);
    $reset.prop("disabled", true);
    $addGroup.prop("disabled", true);
    $addSubmit.prop("disabled", true);
    $studentPreferences.prop("disabled", true);
    $districtPreferences.prop("disabled", true);
    $body.empty();
    $available.empty();
    $status.text("Loading registrations...");
    window.IISDGenericRegistrations.load($j, currentPage.id, api.registrationDefinition(currentPage), [],
      function (errors, manifests) {
        $page.prop("disabled", false);
        $section.prop("disabled", false);
        if (errors.length || !manifests) { fail("Could not load registrations: " + errors.join(" ")); return; }
        try {
          var fields = api.fieldsForPage(currentPage, manifests);
          var hasSavedPage = Object.prototype.hasOwnProperty.call(config.pages, currentPage.id);
          var savedPage = hasSavedPage
            ? config.pages[currentPage.id] : { fields: [] };
          var nativeReset = savedPage.nativeDefault && currentPage.id !== "teacher-student-504";
          var saved = savedPage.fields;
          groups = JSON.parse(JSON.stringify(!hasSavedPage || savedPage.nativeDefault
            ? (currentPage.defaultGroups || []) : (savedPage.groups || [])));
          var byId = Object.create(null);
          var selectedIds = Object.create(null);
          fields.forEach(function (field) { byId[field.id] = field; });
          entries = saved.map(function (item) {
            if (item.type === "submit") {
              return { id: item.id, label: "Submit button", submit: true, include: true };
            }
            var field = byId[item.id];
            if (!field) throw new Error("Saved field is unavailable: " + item.id);
            if (field.unsupported) throw new Error(field.label + ": " + field.unsupported);
            if (field.providerGroup && item.groupId) throw new Error("Provider group fields cannot join another group: " + field.label);
            if (item.rowId && (field.source !== "native" || field.rowIds.length < 2 ||
              field.rowIds.indexOf(item.rowId) === -1)) throw new Error("Saved field row is unavailable: " + item.rowId);
            selectedIds[field.id] = true;
            return { id: field.id, rowId: item.rowId,
              label: item.rowId ? rowLabel(field, item.rowId) : field.label, rowIds: field.rowIds, source: field.source,
              include: true, mode: item.mode, rowClass: item.rowClass, groupId: item.groupId || "", template: field.template,
              optionSource: field.optionSource, allowFreeForm: item.allowFreeForm === true,
              providerGroup: field.providerGroup && field.providerGroup.label, unsupported: field.unsupported };
          });
          fields.forEach(function (field) {
            if (selectedIds[field.id]) return;
            var defaults = defaultEntries(field, !hasSavedPage || (savedPage.nativeDefault && !nativeReset));
            if (nativeReset && field.template) defaults.forEach(function (entry) { entry.include = false; });
            if (field.defaultGroupId && (savedPage.nativeDefault || (hasSavedPage && field.source === "registered")) &&
              groups.some(function (group) { return group.id === field.defaultGroupId; })) {
              defaults.forEach(function (entry) { entry.groupId = field.defaultGroupId; });
            }
            entries.push.apply(entries, defaults);
          });
          if (!hasSavedPage || (savedPage.nativeDefault && !nativeReset)) {
            orderDefaults(entries, fields, currentPage);
          }
          cached[currentPage.id] = entries;
          cachedGroups[currentPage.id] = groups;
          if (savedPage.nativeDefault) nativeBaselines[currentPage.id] = JSON.stringify(cachedPageConfig(currentPage.id));
          render();
          $status.text(importedPending ? "Configuration imported. Review it and save to apply the changes." :
            resetPending ? "Configuration reset. Save to apply the changes." :
            "Native fields are always included. Add or remove registered fields as needed.");
          importedPending = false;
          resetPending = false;
          ready();
        } catch (error) { fail(error.message); }
      });
  }

  $addGroup.on("click", function () {
    var answer = window.prompt("Enter a name for the new group:");
    if (answer === null) return;
    var label = answer.trim();
    if (!label) { $status.text("Enter a group label."); return; }
    if (label.length > 80) { $status.text("Group names must be 80 characters or fewer."); return; }
    var base = "group-" + Date.now();
    var id = base;
    var suffix = 1;
    while (groups.some(function (group) { return group.id === id; })) id = base + "-" + suffix++;
    groups.push({ id: id, label: label, headerMode: "new", headerRowId: "", layout: "vertical" });
    render();
    $status.text("Group created. Assign a field to it to display its header.");
  });

  $addSubmit.on("click", function () {
    var base = "submit-" + Date.now();
    var id = base;
    var suffix = 1;
    while (entries.some(function (entry) { return entry.id === id; })) id = base + "-" + suffix++;
    entries.push({ id: id, label: "Submit button", submit: true, include: true });
    render();
  });

  $reset.on("click", function () {
    if (!window.confirm("Restore default generic layouts for all pages? " +
      "All configured page changes and unsaved page edits will be discarded. " +
      "Other customizations, PowerSchool preferences, and their unsaved edits will not be reset. Save to apply.")) return;
    config = { version: 1, pages: {} };
    catalog.pages.forEach(function (page) {
      if (!page.settingsOnly) config.pages[page.id] = { fields: [], nativeDefault: true };
    });
    cached = Object.create(null);
    cachedGroups = Object.create(null);
    nativeBaselines = Object.create(null);
    importedPending = false;
    resetPending = true;
    selectPage();
  });

  $section.on("change", selectSection);
  $page.on("change", selectPage);
  $legalEnabled.on("change", function () { legalEnabled = this.checked; render(); });
  $contactsDisabled.on("change", function () { contactsDisabled = this.checked; render(); });
  $actEnabled.on("change", function () { actEnabled = this.checked; });
  $form.on("submit", function (event) {
    try {
      var result = currentConfig();
      var teacherPages = catalog.pages.filter(function (page) { return page.section === "teacher"; });
      var teacherConfig = { version: 1, pages: {} };
      teacherPages.forEach(function (page) {
        if (!Object.prototype.hasOwnProperty.call(teacherManifests, page.id)) {
          throw new Error("Teacher registrations are unavailable. Reload the settings page.");
        }
        if (result.pages[page.id]) teacherConfig.pages[page.id] = result.pages[page.id];
      });
      $teacherSnapshot.val(JSON.stringify({ version: 1, catalog: { version: 1, pages: teacherPages },
        registrations: teacherManifests, config: teacherConfig }));
      $value.val(JSON.stringify(result));
      $legalValue.val(legalEnabled ? "1" : "0").prop("disabled", legalEnabled === initialLegalEnabled);
      $contactsValue.val(contactsDisabled ? "1" : "0").prop("disabled", contactsDisabled === initialContactsDisabled);
      $actValue.val(actEnabled ? "true" : "false").prop("disabled", actEnabled === initialActEnabled);
      try {
        window.sessionStorage.setItem(returnSelectionKey, JSON.stringify({
          section: $section.val(), page: currentPage ? currentPage.id : ""
        }));
      } catch (error) {
        throw new Error("Could not remember the selected page: " + error.message);
      }
    } catch (error) {
      event.preventDefault();
      $status.text(error.message);
    }
  });

  $export.on("click", function () {
    try {
      var blob = new Blob([api.exportConfig(currentConfig(), { legalNameEnabled: legalEnabled,
        disableOriginalContactTypes: contactsDisabled, districtHomeActWriting: actEnabled })],
        { type: "application/json;charset=utf-8" });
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
      var imported, preferences;
      try {
        imported = api.importConfig(reader.result, catalog);
        preferences = api.importPreferences(reader.result);
      }
      catch (error) { $status.text("Import failed: " + error.message); return; }
      if (!window.confirm("Importing will replace all current page settings and discard unsaved changes." +
        (preferences ? " It will also change the displayed PowerSchool preferences when saved." : "") + " Continue?")) return;
      var pageIds = Object.keys(imported.pages);
      var index = 0;
      $page.prop("disabled", true);
      $section.prop("disabled", true);
      $save.prop("disabled", true);
      $export.prop("disabled", true);
      $import.prop("disabled", true);
      $reset.prop("disabled", true);
      $addGroup.prop("disabled", true);
      $addSubmit.prop("disabled", true);
      $studentPreferences.prop("disabled", true);
      $districtPreferences.prop("disabled", true);
      $body.find(":input").prop("disabled", true);
      $available.find(":input").prop("disabled", true);
      $status.text("Checking imported pages and registrations...");
      function reject(message) {
        $page.prop("disabled", !currentPage);
        $section.prop("disabled", false);
        render();
        ready();
        $status.text("Import failed: " + message);
      }
      function next() {
        if (index === pageIds.length) {
          includeNativeFields(imported, catalog.pages);
          config = imported;
          cached = Object.create(null);
          cachedGroups = Object.create(null);
          nativeBaselines = Object.create(null);
          if (preferences) {
            legalEnabled = preferences.legalNameEnabled;
            contactsDisabled = preferences.disableOriginalContactTypes;
            if (typeof preferences.districtHomeActWriting === "boolean") actEnabled = preferences.districtHomeActWriting;
            $legalEnabled.prop("checked", legalEnabled);
            $contactsDisabled.prop("checked", contactsDisabled);
            $actEnabled.prop("checked", actEnabled);
          }
          importedPending = true;
          $page.prop("disabled", !currentPage);
          $section.prop("disabled", false);
          selectPage();
          return;
        }
        var pageId = pageIds[index++];
        var page = catalog.pages.filter(function (candidate) { return candidate.id === pageId; })[0];
        if (!imported.pages[pageId].fields.length) { next(); return; }
        window.IISDGenericRegistrations.load($j, pageId, api.registrationDefinition(page), [],
          function (errors, manifests) {
            if (errors.length || !manifests) { reject("Could not load registrations: " + errors.join(" ")); return; }
            try {
              var fields = api.fieldsForPage(page, manifests);
              imported.pages[pageId].fields.forEach(function (item) {
                if (item.type === "submit") {
                  if (page.section === "teacher") throw new Error(page.label + ": Submit is unavailable on teacher pages.");
                  return;
                }
                var match = fields.filter(function (field) { return field.id === item.id; })[0];
                if (!match) throw new Error(page.label + ": field is unavailable: " + item.id);
                if (item.rowId && (match.source !== "native" || match.rowIds.length < 2 ||
                  match.rowIds.indexOf(item.rowId) === -1)) {
                  throw new Error(page.label + ": field row is unavailable: " + item.rowId);
                }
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

  function readPreference(selector, defaultValue) {
    var value = ($j(selector).val() || "").trim().toLowerCase();
    if (value === "") return !!defaultValue;
    if (value === "0" || value === "false") return false;
    if (value === "1" || value === "true") return true;
    throw new Error("Invalid PowerSchool preference value for " + selector + ".");
  }
  try {
    config = api.parseConfig(($value.val() || "").trim());
    legalEnabled = initialLegalEnabled = readPreference("#iisd-generic-legal-current");
    contactsDisabled = initialContactsDisabled = readPreference("#iisd-generic-contacts-current");
    actEnabled = initialActEnabled = readPreference("#iisd-generic-act-current", true);
    $legalEnabled.prop("checked", legalEnabled);
    $contactsDisabled.prop("checked", contactsDisabled);
    $actEnabled.prop("checked", actEnabled);
  }
  catch (error) { fail("Cannot load saved configuration: " + error.message); return; }
  $j.ajax({ url: "/admin/iisd_configuration/generic-page-catalog.json", dataType: "json", cache: false })
    .done(function (data) {
      try {
        api.validateCatalog(data);
        if (!data.pages.length) throw new Error("Page catalog is empty.");
        data.pages.forEach(function (page) {
          if (["student", "staff", "teacher"].indexOf(page.section) === -1) {
            throw new Error("Invalid section on page " + page.id + ".");
          }
        });
        catalog = data;
        includeNativeFields(config, catalog.pages);
        var teacherPages = catalog.pages.filter(function (page) { return page.section === "teacher"; });
        function loadTeacher(index) {
          if (index === teacherPages.length) {
            var storedSelection = window.sessionStorage.getItem(returnSelectionKey);
            var selection = storedSelection ? JSON.parse(storedSelection) : null;
            window.sessionStorage.removeItem(returnSelectionKey);
            var section = selection && ["student", "staff", "teacher"].indexOf(selection.section) !== -1
              ? selection.section : "student";
            if (selection && catalog.pages.some(function (page) {
              return page.section === section && page.id === selection.page;
            })) selectedPages[section] = selection.page;
            $section.val(section).prop("disabled", false);
            selectSection();
            return;
          }
          var page = teacherPages[index];
          window.IISDGenericRegistrations.load($j, page.id, api.registrationDefinition(page), [],
            function (errors, manifests) {
              if (errors.length || !manifests) {
                fail("Could not load teacher registrations: " + errors.join(" "));
                return;
              }
              try {
                api.fieldsForPage(page, manifests);
                teacherManifests[page.id] = manifests.filter(function (entry) {
                  return !!entry.data.pages[page.id];
                }).map(function (entry) {
                  var manifest = JSON.parse(JSON.stringify(entry.data));
                  manifest.pages = (function () { var pages = {}; pages[page.id] = entry.data.pages[page.id]; return pages; }());
                  manifest.fields = manifest.fields.filter(function (field) { return !!field.rows[page.id]; });
                  manifest.fields.forEach(function (field) {
                    var row = field.rows[page.id];
                    field.rows = {};
                    field.rows[page.id] = row;
                  });
                  manifest.codeSets = (manifest.codeSets || []).filter(function (option) { return option.page === page.id; });
                  manifest.columnGroups = (manifest.columnGroups || []).filter(function (group) { return group.page === page.id; });
                  window.IISDGenericRegistrations.validateManifest(manifest, entry.filename);
                  return { filename: entry.filename, data: manifest };
                });
                loadTeacher(index + 1);
              } catch (error) { fail("Could not prepare teacher registrations: " + error.message); }
            });
        }
        loadTeacher(0);
      } catch (error) { fail(error.message); }
    }).fail(function () { fail("Page catalog could not be loaded."); });
});
