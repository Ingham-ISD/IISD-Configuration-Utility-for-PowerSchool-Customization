window.IISDGenericPages = (function () {
  "use strict";

  var idPattern = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;
  var rowPattern = /^[A-Za-z][A-Za-z0-9_-]{0,159}$/;
  var classPattern = /^$|^[A-Za-z_][A-Za-z0-9_-]*$/;

  function validateCatalog(catalog) {
    if (!catalog || catalog.version !== 1 || !Array.isArray(catalog.pages)) {
      throw new Error("Invalid page catalog.");
    }
    var pages = Object.create(null);
    var paths = Object.create(null);
    catalog.pages.forEach(function (page) {
      if (!page || typeof page.id !== "string" || !idPattern.test(page.id) || pages[page.id] ||
        typeof page.label !== "string" || !page.label.trim() ||
        typeof page.path !== "string" || !/^\/[A-Za-z0-9_/-]+\.html$/.test(page.path) ||
        page.path.indexOf("//") !== -1 || paths[page.path] ||
        (typeof page.anchorFallbackName !== "undefined" &&
          (typeof page.anchorFallbackName !== "string" || !idPattern.test(page.anchorFallbackName))) ||
        (typeof page.anchorFallbackKey !== "undefined" &&
          (typeof page.anchorFallbackKey !== "string" || !idPattern.test(page.anchorFallbackKey))) ||
        (typeof page.defaultMode !== "undefined" && page.defaultMode !== "readOnly") ||
        (typeof page.includeRegisteredStudents !== "undefined" &&
          (page.section !== "teacher" || page.includeRegisteredStudents !== true)) ||
        (typeof page.settingsOnly !== "undefined" && typeof page.settingsOnly !== "boolean") ||
        !(page.settingsOnly === true
          ? typeof page.anchorRowId === "undefined" && typeof page.anchorControlId === "undefined" &&
            typeof page.anchorLabelId === "undefined" && typeof page.anchorTableId === "undefined" &&
            Array.isArray(page.fields) && page.fields.length === 0
          : ((typeof page.anchorRowId === "string" && rowPattern.test(page.anchorRowId) &&
          typeof page.anchorControlId === "undefined" && typeof page.anchorLabelId === "undefined" &&
          typeof page.anchorTableId === "undefined") ||
          (typeof page.anchorControlId === "string" && rowPattern.test(page.anchorControlId) &&
            typeof page.anchorRowId === "undefined" && typeof page.anchorLabelId === "undefined" &&
            typeof page.anchorTableId === "undefined") ||
          (page.section === "teacher" && typeof page.anchorLabelId === "string" && rowPattern.test(page.anchorLabelId) &&
            typeof page.anchorRowId === "undefined" && typeof page.anchorControlId === "undefined" &&
            typeof page.anchorTableId === "undefined") ||
          (page.section === "teacher" && typeof page.anchorTableId === "string" && rowPattern.test(page.anchorTableId) &&
            typeof page.anchorRowId === "undefined" && typeof page.anchorControlId === "undefined" &&
            typeof page.anchorLabelId === "undefined"))) ||
        !Array.isArray(page.fields)) throw new Error("Invalid or duplicate page catalog entry.");
      pages[page.id] = true;
      paths[page.path] = true;
      if (typeof page.defaultGroups !== "undefined" && !Array.isArray(page.defaultGroups)) {
        throw new Error("Invalid default groups on " + page.id + ".");
      }
      var defaultGroups = Object.create(null);
      (page.defaultGroups || []).forEach(function (group) {
        if (!group || typeof group.id !== "string" || !idPattern.test(group.id) || defaultGroups[group.id] ||
          typeof group.label !== "string" || !group.label.trim() || group.label.length > 80 ||
          ["new", "existing", "existingId", "district"].indexOf(group.headerMode) === -1 ||
          (group.headerMode === "district" && page.id !== "student-edittransfer1") ||
          (group.headerMode === "existingId" &&
            (typeof group.headerRowId !== "string" || !rowPattern.test(group.headerRowId))) ||
          ["vertical", "horizontal"].indexOf(group.layout) === -1) {
          throw new Error("Invalid default group on " + page.id + ".");
        }
        defaultGroups[group.id] = true;
      });
      var fields = Object.create(null);
      page.fields.forEach(function (field) {
        var validRows = Array.isArray(field && field.rowIds) && field.rowIds.length &&
          field.rowIds.every(function (row) { return typeof row === "string" && rowPattern.test(row); });
        var validControl = field && typeof field.controlId === "string" && rowPattern.test(field.controlId);
        var validLabel = field && page.section === "teacher" && typeof field.labelId === "string" &&
          rowPattern.test(field.labelId);
        if (!field || typeof field.id !== "string" || !idPattern.test(field.id) || fields[field.id] ||
          typeof field.label !== "string" || !field.label.trim() ||
          (typeof field.optional !== "undefined" && typeof field.optional !== "boolean") ||
          (typeof field.rowIdSuffix !== "undefined" &&
            (field.rowIdSuffix !== true || !validRows)) ||
          (typeof field.template !== "undefined" &&
            (page.section !== "teacher" || field.template !== true || !validRows)) ||
          (typeof field.registrationId !== "undefined" &&
            (page.section !== "teacher" || typeof field.registrationId !== "string" ||
              !idPattern.test(field.registrationId))) ||
          (typeof field.fallbackControlId !== "undefined" &&
            (typeof field.fallbackControlId !== "string" || !rowPattern.test(field.fallbackControlId) || !validRows)) ||
          (typeof field.validationKey !== "undefined" &&
            (typeof field.validationKey !== "string" || !idPattern.test(field.validationKey))) ||
          (typeof field.rowLabels !== "undefined" &&
            (!validRows || !Array.isArray(field.rowLabels) || field.rowLabels.length !== field.rowIds.length ||
              field.rowLabels.some(function (label) { return typeof label !== "string" || !label.trim(); }))) ||
          (typeof field.fallbackRowId !== "undefined" &&
            (!validRows || field.rowIds.length < 2 || field.rowIds.indexOf(field.fallbackRowId) === -1 ||
              (!field.fallbackControlId && !field.validationKey))) ||
          (typeof field.defaultGroupId !== "undefined" &&
            (typeof field.defaultGroupId !== "string" || !defaultGroups[field.defaultGroupId])) ||
          !((validRows && typeof field.controlId === "undefined" && typeof field.labelId === "undefined") ||
            (validControl && typeof field.rowIds === "undefined" && typeof field.labelId === "undefined") ||
            (validLabel && typeof field.rowIds === "undefined" && typeof field.controlId === "undefined"))) {
          throw new Error("Invalid or duplicate field on " + page.id + ".");
        }
        fields[field.id] = true;
      });
      if (typeof page.defaultSubmitAfter !== "undefined" &&
        (typeof page.defaultSubmitAfter !== "string" || !fields[page.defaultSubmitAfter])) {
        throw new Error("Invalid default Submit position on " + page.id + ".");
      }
      if (typeof page.defaultRegistered !== "undefined" && !Array.isArray(page.defaultRegistered)) {
        throw new Error("Invalid registered defaults on " + page.id + ".");
      }
      var registeredDefaults = Object.create(null);
      (page.defaultRegistered || []).forEach(function (item) {
        if (!item || typeof item.id !== "string" || !idPattern.test(item.id) || fields[item.id] ||
          registeredDefaults[item.id] || ["readWrite", "readOnly", "hidden"].indexOf(item.mode) === -1 ||
          (typeof item.groupId !== "undefined" && !defaultGroups[item.groupId]) ||
          (typeof item.before !== "undefined" && !fields[item.before])) {
          throw new Error("Invalid registered default on " + page.id + ".");
        }
        registeredDefaults[item.id] = true;
      });
    });
  }

  function registrationDefinition(page) {
    return { fields: page.section === "staff" ? page.fields.map(function (field) {
      return [field.id, field.label];
    }) : [], studentFields: [], extensionFields: [] };
  }

  function fieldsForPage(page, manifests) {
    var fields = page.fields.map(function (field) {
      return { id: field.id, label: field.label, rowIds: field.rowIds ? field.rowIds.slice() : [],
        controlId: field.controlId, labelId: field.labelId, template: field.template === true,
        newFieldMode: page.defaultMode, optional: field.optional === true, fallbackControlId: field.fallbackControlId,
        validationKey: field.validationKey, fallbackRowId: field.fallbackRowId, rowIdSuffix: field.rowIdSuffix === true,
        rowLabels: field.rowLabels ? field.rowLabels.slice() : null,
        defaultGroupId: field.defaultGroupId, source: "native" };
    });
    var ids = Object.create(null);
    var providerIds = Object.create(null);
    var providerContainers = Object.create(null);
    fields.forEach(function (field) { ids[field.id] = true; });
    manifests.forEach(function (entry) {
      window.IISDGenericRegistrations.validateManifest(entry.data, entry.filename);
      if (page.section === "staff" && entry.data.pages[page.id]) {
        (entry.data.codeSets || []).forEach(function (option) {
          if (option.page || option.source !== "standard") return;
          var field = fields.filter(function (candidate) {
            return candidate.source === "native" && candidate.id.toLowerCase() === option.field.toLowerCase();
          })[0];
          if (!field) throw new Error("CodeSet field is unavailable: " + option.field);
          if (field.optionSource) throw new Error("Duplicate option sources for " + field.label + ".");
          field.optionSource = { optionsKind: "codeset", optionsId: option.optionsId,
            codeType: option.codeType || option.legacyLabel || option.key };
        });
      }
      var providerGroups = (entry.data.columnGroups || []).filter(function (group) {
        return group.page === page.id;
      }).map(function (group) {
        var id = group.id.toLowerCase();
        var container = group.containerId.toLowerCase();
        if (providerIds[id] || providerContainers[container]) throw new Error("Duplicate provider group: " + group.id);
        providerIds[id] = true;
        providerContainers[container] = true;
        return { id: group.id, label: group.label, containerId: group.containerId,
          members: group.members.map(function (memberId) {
            var member = entry.data.fields.filter(function (candidate) {
              return candidate.id.toLowerCase() === memberId.toLowerCase();
            })[0];
            return { id: member.id, rowId: member.rows[page.id] };
          }) };
      });
      entry.data.fields.forEach(function (field) {
        if (!field.rows[page.id]) return;
        var builtin = page.fields.filter(function (candidate) { return candidate.registrationId === field.id; })[0];
        if (builtin) {
          if (builtin.template && builtin.rowIds.indexOf(field.rows[page.id]) === -1) {
            throw new Error("Registered row conflicts with built-in field: " + field.id);
          }
          return;
        }
        if (ids[field.id]) throw new Error("Duplicate field ID: " + field.id);
        ids[field.id] = true;
        var grouped = providerGroups.filter(function (group) {
          return group.members.some(function (member) { return member.id === field.id; });
        })[0];
        var options = (entry.data.codeSets || []).filter(function (option) {
          return (option.page === page.id || (!option.page && page.section === "staff" && entry.data.pages[page.id])) &&
            option.source === field.source &&
            option.field.toLowerCase() === field.field.toLowerCase() &&
            (field.source !== "extension" || option.table.toLowerCase() === field.table.toLowerCase());
        });
        if (options.length > 1) throw new Error("Duplicate option sources for " + field.label + ".");
        fields.push({ id: field.id, label: field.label, rowIds: [field.rows[page.id]], source: "registered",
          kind: field.source,
          newFieldMode: page.defaultMode,
          defaultIncluded: page.includeRegisteredStudents === true && field.source === "student" ? true : undefined,
          providerGroup: grouped,
          optionSource: options[0] && (options[0].page ? options[0] : {
            optionsKind: "codeset", optionsId: options[0].optionsId,
            codeType: options[0].codeType || options[0].legacyLabel || options[0].key
          }) });
      });
    });
    (page.defaultRegistered || []).forEach(function (item) {
      var field = fields.filter(function (candidate) { return candidate.id === item.id && candidate.source === "registered"; })[0];
      if (field) {
        field.defaultIncluded = true;
        field.defaultMode = item.mode;
        field.defaultGroupId = field.providerGroup ? "" : item.groupId;
        field.defaultBefore = item.before;
      }
    });
    return fields;
  }

  function defaultConfigForPage(page, fields, nativeOnly) {
    var entries = [];
    fields.forEach(function (field) {
      if (nativeOnly && (field.source !== "native" || field.template)) return;
      if (field.source !== "native" && !field.defaultIncluded) return;
      var rows = field.source === "native" && field.rowIds && field.rowIds.length > 1 ? field.rowIds : [null];
      rows.forEach(function (rowId) {
        var item = { id: field.id, mode: field.defaultMode || field.newFieldMode || "readWrite", rowClass: "" };
        if (rowId) item.rowId = rowId;
        if (field.defaultGroupId) item.groupId = field.defaultGroupId;
        if (field.defaultBefore) {
          var index = entries.findIndex(function (existing) { return existing.id === field.defaultBefore; });
          if (index >= 0) { entries.splice(index, 0, item); return; }
        }
        entries.push(item);
      });
    });
    if (!nativeOnly && page.defaultSubmitAfter) {
      var at = entries.findIndex(function (item) { return item.id === page.defaultSubmitAfter; });
      while (at + 1 < entries.length && entries[at + 1].id === page.defaultSubmitAfter) at++;
      entries.splice(at + 1, 0, { id: "submit-default", type: "submit" });
    }
    return { fields: entries, groups: JSON.parse(JSON.stringify(page.defaultGroups || [])) };
  }

  function parseConfig(value) {
    var config = value ? JSON.parse(value) : { version: 1, pages: {} };
    if (!config || config.version !== 1 || !config.pages ||
      typeof config.pages !== "object" || Array.isArray(config.pages)) throw new Error("Invalid generic configuration.");
    Object.keys(config.pages).forEach(function (pageId) {
      var page = config.pages[pageId];
      if (!idPattern.test(pageId) || !page || !Array.isArray(page.fields)) throw new Error("Invalid page configuration.");
      if (typeof page.groups !== "undefined" && !Array.isArray(page.groups)) throw new Error("Invalid groups.");
      if (typeof page.knownDefaultGroups !== "undefined" &&
        (!Array.isArray(page.knownDefaultGroups) || page.knownDefaultGroups.some(function (id, index, ids) {
          return typeof id !== "string" || !idPattern.test(id) || ids.indexOf(id) !== index;
        }))) throw new Error("Invalid known default groups.");
      if (typeof page.nativeDefault !== "undefined" &&
        (page.nativeDefault !== true || page.fields.length || (page.groups || []).length)) {
        throw new Error("Invalid native default page configuration.");
      }
      var groups = Object.create(null);
      (page.groups || []).forEach(function (group) {
        if (!group || typeof group.id !== "string" || !idPattern.test(group.id) || groups[group.id] ||
          typeof group.label !== "string" || !group.label.trim() || group.label.length > 80 ||
          ["new", "existing", "existingId", "district"].indexOf(group.headerMode) === -1 ||
          (group.headerMode === "district" && pageId !== "student-edittransfer1") ||
          ["vertical", "horizontal"].indexOf(group.layout) === -1 ||
          (group.headerMode === "existingId" &&
            (typeof group.headerRowId !== "string" || !rowPattern.test(group.headerRowId)))) {
          throw new Error("Invalid or duplicate group.");
        }
        groups[group.id] = true;
      });
      var ids = Object.create(null);
      page.fields.forEach(function (field) {
        if (field && field.type === "submit") {
          if (typeof field.id !== "string" || !/^submit-[A-Za-z0-9_-]{1,70}$/.test(field.id) || ids[field.id] ||
            typeof field.mode !== "undefined" || typeof field.rowClass !== "undefined" ||
            typeof field.groupId !== "undefined" || typeof field.allowFreeForm !== "undefined") {
            throw new Error("Invalid or duplicate submit button.");
          }
          ids[field.id] = true;
          return;
        }
        var existing = field && ids[field.id];
        var rowId = field && field.rowId;
        if (!field || typeof field.id !== "string" || !idPattern.test(field.id) ||
          (typeof rowId !== "undefined" && (typeof rowId !== "string" || !rowPattern.test(rowId))) ||
          existing === true || (existing && (!rowId || existing[rowId])) ||
          typeof field.type !== "undefined" ||
          ["readWrite", "readOnly", "hidden"].indexOf(field.mode) === -1 ||
          typeof field.rowClass !== "string" || !classPattern.test(field.rowClass) ||
          (typeof field.allowFreeForm !== "undefined" && typeof field.allowFreeForm !== "boolean") ||
          (typeof field.groupId !== "undefined" &&
            (typeof field.groupId !== "string" || (field.groupId !== "" && !groups[field.groupId])))) {
          throw new Error("Invalid or duplicate configured field.");
        }
        if (rowId) {
          if (!existing) ids[field.id] = Object.create(null);
          ids[field.id][rowId] = true;
        } else {
          ids[field.id] = true;
        }
      });
    });
    return config;
  }

  function validatePreferences(preferences) {
    if (!preferences || typeof preferences !== "object" || Array.isArray(preferences) ||
      typeof preferences.legalNameEnabled !== "boolean" ||
      typeof preferences.disableOriginalContactTypes !== "boolean" ||
      (typeof preferences.districtHomeActWriting !== "undefined" &&
        typeof preferences.districtHomeActWriting !== "boolean")) {
      throw new Error("Invalid PowerSchool preferences in configuration export.");
    }
    var result = { legalNameEnabled: preferences.legalNameEnabled,
      disableOriginalContactTypes: preferences.disableOriginalContactTypes };
    if (typeof preferences.districtHomeActWriting !== "undefined") {
      result.districtHomeActWriting = preferences.districtHomeActWriting;
    }
    return result;
  }

  function exportConfig(config, preferences) {
    var valid = parseConfig(JSON.stringify(config));
    valid.iisdExport = { type: "generic-pages", version: 1 };
    if (typeof preferences !== "undefined") valid.iisdExport.powerSchoolPreferences = validatePreferences(preferences);
    return JSON.stringify(valid, null, 2) + "\n";
  }

  function importEnvelope(value) {
    var imported = JSON.parse(value);
    if (!imported || !imported.iisdExport || imported.iisdExport.type !== "generic-pages" ||
      imported.iisdExport.version !== 1) throw new Error("Not a supported generic-page configuration export.");
    return imported;
  }

  function importConfig(value, catalog) {
    var imported = importEnvelope(value);
    var config = parseConfig(JSON.stringify({ version: imported.version, pages: imported.pages }));
    Object.keys(config.pages).forEach(function (pageId) {
      var page = catalog.pages.filter(function (candidate) { return candidate.id === pageId; })[0];
      if (!page) {
        throw new Error("The imported page is not in the catalog: " + pageId);
      }
      if (page.settingsOnly && (config.pages[pageId].fields.length || (config.pages[pageId].groups || []).length)) {
        throw new Error("The imported settings-only page cannot contain fields or groups: " + pageId);
      }
    });
    return config;
  }

  function importPreferences(value) {
    var preferences = importEnvelope(value).iisdExport.powerSchoolPreferences;
    return typeof preferences === "undefined" ? null : validatePreferences(preferences);
  }

  function apply($j, page, fields, config, preserveOrder) {
    function rowForLabel(labelId, $within) {
      function normalize(value) { return (value || "").replace(/\s+/g, " ").trim(); }
      var $label = $j("[id]").filter(function () { return this.id === labelId; });
      var label = $label.length === 1 ? normalize($label.text()) : "";
      var rows = [];
      $within.find("td").each(function () {
        if (!label || $j(this).closest(".iisd-extension-templates").length ||
          normalize($j(this).text()) !== label) return;
        var $row = $j(this).closest("tr");
        if ($row.length && rows.indexOf($row[0]) === -1) rows.push($row[0]);
      });
      if (rows.length !== 1) throw new Error("Missing or ambiguous localized row: " + labelId);
      return $j(rows[0]);
    }
    var anchorId = page.anchorRowId || page.anchorControlId || page.anchorTableId;
    var anchor = anchorId ? document.getElementById(anchorId) : null;
    var $anchor = page.anchorLabelId ? rowForLabel(page.anchorLabelId, $j(document)) :
      (page.anchorControlId ? $j(anchor).closest("tr") : $j(anchor));
    if (!anchor && !page.anchorLabelId && (page.anchorFallbackName || page.anchorFallbackKey)) {
      var fallbackRows = [];
      $j("form").find("input, select, textarea").each(function () {
        var $control = $j(this);
        if ($control.closest("table.iisd-extension-templates").length) return;
        var key = "";
        var data = $control.attr("data-validation");
        if (data) {
          try { key = JSON.parse(data).key || ""; }
          catch (error) { console.warn("IISD Generic Pages: invalid field validation metadata.", error); }
        }
        if ((!page.anchorFallbackName || ($control.attr("name") !== page.anchorFallbackName &&
          $control.attr("id") !== page.anchorFallbackName)) &&
          (!page.anchorFallbackKey || key !== page.anchorFallbackKey)) return;
        var $row = $control.closest("tr");
        if ($row.length && fallbackRows.indexOf($row[0]) === -1) fallbackRows.push($row[0]);
      });
      if (fallbackRows.length !== 1) throw new Error("Page anchor fallback is missing or ambiguous.");
      $anchor = $j(fallbackRows[0]);
    }
    var $body = page.anchorTableId ? $anchor.children("tbody") : $anchor.parent();
    if (page.anchorTableId && !$body.length) $body = $j("<tbody>");
    if ((anchor && $j("[id]").filter(function () { return this.id === anchorId; }).length !== 1) ||
      (!anchor && !fallbackRows && !page.anchorLabelId) ||
      !(page.anchorTableId ? $anchor.is("table") : $anchor.is("tr")) ||
      $body.length !== 1 || !$body.is("tbody") ||
      (page.section !== "teacher" && !$anchor.closest("form").length)) {
      throw new Error("Page anchor is not a valid table" +
        (page.section === "teacher" ? "." : " row inside a form."));
    }
    var $scope = page.section === "teacher" ? (page.anchorTableId ? $anchor : $body.closest("table")) :
      $anchor.closest("form");
    var byId = Object.create(null);
    var claimedRows = [];
    var templateNames = Object.create(null);
    var providerStates = Object.create(null);
    fields.forEach(function (field) { byId[field.id] = field; });
    function resolveProvider(group) {
      if (providerStates[group.id]) return providerStates[group.id];
      var $row = $j("[id]").filter(function () { return this.id === group.containerId; });
      var $cells = $row.children("td, th");
      if ($row.length !== 1 || !$row.is("tr") || !$row.closest("table.iisd-extension-templates").length ||
        $cells.length !== 2 || claimedRows.indexOf($row[0]) !== -1) {
        throw new Error("Invalid provider group row: " + group.label);
      }
      var $content = $cells.eq(1);
      var names = Object.create(null);
      var members = Object.create(null);
      group.members.forEach(function (member) {
        var $member = $j("[id]").filter(function () { return this.id === member.rowId; });
        var name = $member.find("input, select, textarea").first().attr("name") || "";
        if ($member.length !== 1 || !$member.is("div") || $member.parent()[0] !== $content[0] ||
          !name || name.indexOf("[") !== -1) {
          throw new Error("Invalid provider group member or binding: " + member.id);
        }
        $member.find("input[name], select[name], textarea[name]").each(function () {
          var controlName = $j(this).attr("name");
          var key = controlName.toLowerCase();
          if (!controlName || controlName.indexOf("[") !== -1 || names[key] ||
            (templateNames[key] && templateNames[key] !== $row[0]) ||
            $scope.find("input[name], select[name], textarea[name]").filter(function () {
              return ($j(this).attr("name") || "").toLowerCase() === key &&
                !$j(this).closest("table.iisd-extension-templates").length;
            }).length) throw new Error("Duplicate or unresolved provider group binding: " + controlName);
          names[key] = true;
          templateNames[key] = $row[0];
        });
        members[member.id] = $member;
      });
      if ($content.children("div").length !== group.members.length ||
        $content.find("input, select, textarea").filter(function () {
          var control = this;
          return !group.members.some(function (member) { return members[member.id].has(control).length; });
        }).length) throw new Error("Invalid provider group contents: " + group.label);
      claimedRows.push($row[0]);
      providerStates[group.id] = { row: $row, content: $content, members: members, selected: [], done: false };
      return providerStates[group.id];
    }
    var resolved = config.fields.map(function (item) {
      if (item.type === "submit") return { item: item, submit: true, rows: [] };
      var field = byId[item.id];
      if (!field) throw new Error("Configured field is unavailable: " + item.id);
      if (item.rowId) {
        if (field.source !== "native" || !field.rowIds || field.rowIds.length < 2 ||
          field.rowIds.indexOf(item.rowId) === -1) throw new Error("Configured field row is unavailable: " + item.rowId);
        field = { id: field.id, label: field.label, source: field.source,
          rowIds: [item.rowId], optional: true,
          rowIdSuffix: field.rowIdSuffix,
          otherRowIds: field.rowIds.filter(function (rowId) { return rowId !== item.rowId; }),
          fallbackControlId: field.fallbackRowId === item.rowId ? field.fallbackControlId : undefined,
          validationKey: field.fallbackRowId === item.rowId ? field.validationKey : undefined };
      }
      if (field.unsupported) throw new Error(field.label + ": " + field.unsupported);
      if (field.providerGroup) {
        if (item.groupId) throw new Error("Provider group fields cannot join another group: " + field.label);
        var provider = resolveProvider(field.providerGroup);
        var entry = { item: item, field: field, rows: [provider.members[field.id]], provider: provider };
        provider.selected.push(entry);
        return entry;
      }
      var identifiers = (field.controlId ? [field.controlId] : field.rowIds).map(function (id) {
        return { id: id, control: !!field.controlId, fallback: false };
      });
      if (field.fallbackControlId) identifiers.push({ id: field.fallbackControlId, control: true, fallback: true });
      var rows = [];
      function isOtherCompositeRow($row) {
        var id = $row.attr("id") || "";
        return field.otherRowIds && field.otherRowIds.some(function (other) {
          return field.rowIdSuffix ? id.slice(-other.length) === other : id === other;
        });
      }
      function acceptRow($row, id, fallback) {
        if (fallback && rows.some(function (row) { return row[0] === $row[0]; })) return;
        var template = (field.source === "registered" || field.template) &&
          $row.closest("table.iisd-extension-templates").length;
        if (template) {
          var $named = $row.find("input[name], select[name], textarea[name]");
          var firstName = $named.first().attr("name") || "";
          if (field.kind === "extension" && (!firstName || firstName.indexOf("[") !== -1)) {
            throw new Error("PowerSchool did not resolve the extension control name: " + id);
          }
          var $existing = firstName ? $scope.find("input[name], select[name], textarea[name]")
            .filter(function () {
              return ($j(this).attr("name") || "").toLowerCase() === firstName.toLowerCase() &&
                !$j(this).closest("table.iisd-extension-templates").length;
            }) : $j();
          if ($existing.length) {
            if ($existing.length !== 1 || $named.length !== 1) {
              throw new Error("Template duplicates an ambiguous form control: " + firstName);
            }
            $row = $existing.closest("tr");
            template = false;
          }
        }
        if ($row.parent()[0] !== $body[0] && !template) throw new Error("Row belongs to a different table: " + id);
        if (claimedRows.indexOf($row[0]) !== -1) throw new Error("Missing, duplicate, or shared row: " + id);
        if (template) {
          $row.find("input[name], select[name], textarea[name]").each(function () {
            var name = $j(this).attr("name");
            var nameKey = name.toLowerCase();
            if (templateNames[nameKey] && templateNames[nameKey] !== $row[0]) {
              throw new Error("Selected templates share a form control name: " + name);
            }
            templateNames[nameKey] = $row[0];
            if ($scope.find("input[name], select[name], textarea[name]").filter(function () {
              return ($j(this).attr("name") || "").toLowerCase() === nameKey &&
                !$j(this).closest("table.iisd-extension-templates").length;
            }).length) throw new Error("Template duplicates an existing form control: " + name);
          });
        }
        claimedRows.push($row[0]);
        rows.push($row);
      }
      if (field.labelId) {
        acceptRow(rowForLabel(field.labelId, $body), field.labelId, false);
        return { item: item, field: field, rows: rows };
      }
      identifiers.forEach(function (identifier) {
        if (identifier.fallback && item.rowId && rows.length) return;
        var matches = field.rowIdSuffix && !identifier.control
          ? $scope.find("tr[id]").filter(function () {
            return this.id.slice(-identifier.id.length) === identifier.id;
          })
          : $j("[id]").filter(function () { return this.id === identifier.id; });
        if (!matches.length && (field.optional || identifier.fallback || field.fallbackControlId || field.validationKey)) return;
        var $row = identifier.control ? matches.closest("tr") : matches.filter("tr");
        if (matches.length !== 1 || $row.length !== 1) {
          throw new Error("Missing, duplicate, or shared row: " + identifier.id);
        }
        if (identifier.fallback && ((item.groupId || item.rowId) &&
          /(?:^|\s)headerrow(?:\s|$)/i.test($row.attr("class") || "") || isOtherCompositeRow($row))) return;
        acceptRow($row, identifier.id, identifier.fallback);
      });
      if (!rows.length && field.validationKey) {
        var fallbackRows = [];
        $scope.find("input, select, textarea").each(function () {
          var $control = $j(this);
          if ($control.closest("table.iisd-extension-templates").length) return;
          var key = "";
          var data = $control.attr("data-validation");
          if (data) {
            try { key = JSON.parse(data).key || ""; }
            catch (error) { console.warn("IISD Generic Pages: invalid field validation metadata.", error); }
          }
          if ($control.attr("name") !== field.id && $control.attr("id") !== field.id &&
            key !== field.validationKey) return;
          var $row = $control.closest("tr");
          if (isOtherCompositeRow($row) || (item.rowId &&
            /(?:^|\s)headerrow(?:\s|$)/i.test($row.attr("class") || ""))) return;
          if ($row.length && !fallbackRows.some(function (row) { return row[0] === $row[0]; })) fallbackRows.push($row);
        });
        if (fallbackRows.length > 1) throw new Error("Ambiguous fallback row: " + field.id);
        if (fallbackRows.length === 1) acceptRow(fallbackRows[0], field.id, true);
      }
      if (!rows.length && !field.optional) throw new Error("Missing row: " + field.id);
      return rows.length ? { item: item, field: field, rows: rows } : null;
    }).filter(function (entry) { return entry !== null; });

    config.fields.forEach(function (item) {
      if (!item.rowId) return;
      var field = byId[item.id];
      if (!field.optional && !resolved.some(function (entry) { return entry.item.id === item.id; })) {
        throw new Error("Missing row: " + field.id);
      }
    });

    var lockedRadios = [];
    var selectedRadios = [];
    resolved.forEach(function (entry) {
      entry.rows.forEach(function ($row) {
        $row.find('input[type="radio"]').each(function () {
          selectedRadios.push(this);
          if (entry.item.mode === "readOnly") lockedRadios.push(this);
        });
      });
    });
    var formRadios = $scope.find('input[type="radio"]').toArray().concat(selectedRadios);
    Object.keys(providerStates).forEach(function (id) {
      formRadios = formRadios.concat(providerStates[id].row.find('input[type="radio"]').toArray());
    });
    lockedRadios.forEach(function (radio) {
      if (radio.name && formRadios.some(function (candidate) {
        return candidate.name === radio.name && lockedRadios.indexOf(candidate) === -1;
      })) throw new Error("Read-only radio group contains an unlocked control: " + radio.name);
    });
    var radioSnapshots = Object.create(null);
    lockedRadios.forEach(function (radio) {
      if (!radio.name) return;
      if (!radioSnapshots[radio.name]) radioSnapshots[radio.name] = [];
      radioSnapshots[radio.name].push({ element: radio, checked: radio.checked });
    });

    resolved.forEach(function (entry) {
      if (!entry.submit && entry.field.optionSource &&
        (entry.rows.length !== 1 || entry.rows[0].find("input, select, textarea").length !== 1)) {
        throw new Error("Option source requires exactly one control: " + entry.field.label);
      }
    });

    var groupStates = Object.create(null);
    var claimedHeaders = [];
    (config.groups || []).forEach(function (group) {
      var members = resolved.filter(function (entry) { return entry.item.groupId === group.id; });
      if (!members.length) return;
      var $header = $j();
      if (group.headerMode === "existingId") {
        var matches = $j("[id]").filter(function () { return this.id === group.headerRowId; });
        if (matches.length !== 1 || !matches.is("tr")) throw new Error("Group header not found: " + group.label);
        $header = matches;
      } else if (group.headerMode === "existing") {
        $header = $body.children("tr").filter(function () {
          return /(?:^|\s)headerrow(?:\s|$)/i.test($j(this).attr("class") || "") &&
            $j(this).text().replace(/\s+/g, " ").trim() === group.label;
        });
        if ($header.length !== 1) throw new Error("Group header not found or ambiguous: " + group.label);
      } else if (group.headerMode === "district") {
        if (page.id !== "student-edittransfer1") throw new Error("District header is unavailable on this page.");
        $header = $body.children("tr").filter(function () {
          return /(?:^|\s)headerrow(?:\s|$)/i.test($j(this).attr("class") || "") &&
            /\b(?:gaining|losing|loosing)\s+district\b/i.test($j(this).text());
        });
        if ($header.length !== 1) throw new Error("District group header not found or ambiguous.");
      }
      var templateHeader = $header.length && $header.closest("table.iisd-extension-templates").length &&
        !$header.find("input, select, textarea, button, a").length;
      if ($header.length && (($header.parent()[0] !== $body[0] && !templateHeader) ||
        claimedRows.indexOf($header[0]) !== -1 || claimedHeaders.indexOf($header[0]) !== -1)) {
        throw new Error("Group header is shared or belongs to a different table: " + group.label);
      }
      if ($header.length) claimedHeaders.push($header[0]);
      if (group.layout === "horizontal" &&
        (!window.IISDGroupLayout || ($header.length && $header.find("input, select, textarea, button, a").length))) {
        throw new Error("Horizontal group layout is unavailable or its header is interactive: " + group.label);
      }
      groupStates[group.id] = { config: group, members: members, header: $header, done: false };
    });

    if (preserveOrder) {
      var groupsByRow = [];
      Object.keys(groupStates).forEach(function (id) {
        var state = groupStates[id];
        state.members.forEach(function (entry) {
          entry.rows.forEach(function ($row) { groupsByRow.push({ row: $row[0], state: state }); });
        });
        if (!state.header.length && state.config.headerMode === "new") {
          var first = $body.children("tr").filter(function () {
            return groupsByRow.some(function (item) { return item.state === state && item.row === this; }, this);
          }).first();
          state.header = $j("<tr>").addClass("headerRow").append(
            $j("<th>").attr({ colspan: 2, scope: "colgroup" }).text(state.config.label));
          first.before(state.header);
        }
      });
      var nativeRows = $body.children("tr").toArray();
      Object.keys(groupStates).forEach(function (id) {
        var state = groupStates[id];
        var positions = groupsByRow.filter(function (item) { return item.state === state; })
          .map(function (item) { return nativeRows.indexOf(item.row); });
        state.contiguous = positions.every(function (position) { return position !== -1; }) &&
          Math.max.apply(null, positions) - Math.min.apply(null, positions) + 1 === positions.length;
      });
      var currentState = null;
      var currentHeader = null;
      var currentRows = [];
      function finishNativeGroup() {
        if (currentRows.length && currentState.contiguous) {
          styleVerticalGroup((currentHeader ? [currentHeader] : []).concat(currentRows), currentHeader);
        }
        currentState = null;
        currentHeader = null;
        currentRows = [];
      }
      $body.children("tr").each(function () {
        var row = this;
        var headerState = Object.keys(groupStates).map(function (id) { return groupStates[id]; })
          .filter(function (state) { return state.header.length && state.header[0] === row; })[0];
        if (headerState) {
          finishNativeGroup();
          currentState = headerState;
          currentHeader = $j(row);
          return;
        }
        var match = groupsByRow.filter(function (item) { return item.row === row; })[0];
        if (!match) { finishNativeGroup(); return; }
        if (currentState !== match.state) {
          finishNativeGroup();
          currentState = match.state;
        }
        var $row = $j(row);
        if (match.state.contiguous) $row.addClass("iisd-group-member");
        currentRows.push($row);
      });
      finishNativeGroup();
      var $lastNativeRow = $body.children("tr").filter(function () {
        var row = this;
        return resolved.some(function (entry) {
          return entry.rows.some(function ($row) { return $row[0] === row; });
        });
      }).last();
      if ($lastNativeRow.length) styleTrailingRows($lastNativeRow.nextAll("tr"));
      if (page.section === "teacher") {
        resolved.forEach(function (entry) {
          entry.rows.forEach(function ($row) { applyAccess(entry, $row); });
        });
      }
      return;
    }

    var $originalSubmit = $j();
    var submitColumns = 0;
    if (resolved.some(function (entry) { return entry.submit; })) {
      var $form = $anchor.closest("form");
      var $candidates = $form.find("button[name=submit], button[type=submit], button:not([type]), input[type=submit], input[type=image]")
        .filter(function () { return this.form === $form[0]; });
      var $footerCandidates = $candidates.filter(function () { return $j(this).closest(".button-row").length; });
      $originalSubmit = $footerCandidates.length === 1 ? $footerCandidates : $candidates;
      if ($originalSubmit.length !== 1) console.error("IISD Generic Pages: the original Submit button is ambiguous or missing.");
      $body.children("tr").filter(function () {
        return !/(?:^|\s)headerrow(?:\s|$)/i.test($j(this).attr("class") || "");
      }).first().children("td, th").each(function () {
        var span = parseInt($j(this).attr("colspan"), 10);
        submitColumns += span > 0 ? span : 1;
      });
    }
    var marker = document.createComment("IISD generic page position");
    if (page.anchorTableId) {
      if (!$body.parent().length) $anchor.append($body);
      $body.append(marker);
    } else {
      $anchor.before(marker);
    }
    function setupOptions(entry, $row) {
      var source = entry.field.optionSource;
      if (!source) return;
      var $input = $row.find("input, select, textarea").first();
      var isList = source.optionsKind === "datalist";
      if (!$input.is("input")) {
        var $replacement = $j("<input>").attr("type", "text");
        Array.prototype.forEach.call($input[0].attributes, function (attribute) {
          if (attribute.name !== "type" && attribute.name !== "value" && attribute.name !== "multiple") {
            $replacement.attr(attribute.name, attribute.value);
          }
        });
        $replacement.val($input.val() || "");
        $input.replaceWith($replacement);
        $input = $replacement;
      }
      var $source = $j("[id]").filter(function () { return this.id === source.optionsId; });
      var $options = $source.length !== 1 ? $j() : isList ? $source.find("option") :
        $j("<div>").html($source.val() || "").find("option");
      var options = [];
      $options.each(function () { var value = $j(this).val(); if (value) options.push(value); });
      var sourceLabel = isList ? source.listLabel + " list" : source.codeType + " CodeSet";
      if ($source.length !== 1 || !options.length) {
        console.error("IISD Generic Pages: the " + sourceLabel + " has no available values.");
        $input.after($j("<span>").text(" " + sourceLabel + " has no available values; contact an administrator."));
      }
      function validate() {
        var value = $input.val() || "";
        var valid = $input[0].disabled || $input[0].readOnly || entry.item.allowFreeForm === true ||
          !value || options.indexOf(value) !== -1;
        if ($input[0].setCustomValidity) $input[0].setCustomValidity(valid ? "" :
          (options.length ? "Choose a value from the " + sourceLabel + "." :
            "The " + sourceLabel + " has no available values; contact an administrator."));
        return valid;
      }
      function blockInvalid(event) {
        if (!validate()) {
          event.preventDefault();
          event.stopImmediatePropagation();
          if ($input[0].reportValidity) $input[0].reportValidity();
        }
      }
      $input.on("input change", validate).on("blur", function () {
        if (!validate() && $input[0].reportValidity) $input[0].reportValidity();
      });
      var form = $anchor.closest("form")[0];
      if (form) {
        form.addEventListener("submit", blockInvalid, true);
        form.addEventListener("click", function (event) {
          var target = event.target;
          while (target && target !== form) {
            var tag = (target.tagName || "").toLowerCase();
            var type = (target.type || (tag === "button" ? "submit" : "")).toLowerCase();
            if ((tag === "button" || tag === "input") && (type === "submit" || type === "image")) {
              blockInvalid(event);
              return;
            }
            target = target.parentNode;
          }
        }, true);
        form.addEventListener("keydown", function (event) {
          var target = event.target;
          if ((event.key !== "Enter" && event.keyCode !== 13) || event.isComposing ||
            !target || (target.tagName || "").toLowerCase() !== "input") return;
          var type = (target.type || "text").toLowerCase();
          if (["button", "submit", "reset", "checkbox", "radio", "image", "file"].indexOf(type) !== -1 ||
            (isList && target === $input[0])) return;
          var widget = $j(target).data("ui-autocomplete") || $j(target).data("autocomplete");
          if (widget && widget.menu && widget.menu.active && widget.menu.active.length &&
            widget.menu.element.is(":visible")) return;
          blockInvalid(event);
        }, true);
      }
      if (!isList && typeof $input.autocomplete === "function" &&
        entry.item.mode !== "readOnly" && !$input[0].disabled) {
        $input.autocomplete({
          source: function (request, response) {
            var term = request.term.toLowerCase();
            response(options.filter(function (option) { return option.toLowerCase().indexOf(term) !== -1; }));
          },
          minLength: 0, change: validate
        }).on("focus", function () {
          if (!$input[0].disabled && !$input[0].readOnly && $input.val() === "") $input.autocomplete("search", "");
        });
      } else if (!isList && typeof $input.autocomplete !== "function") {
        console.warn("IISD Generic Pages: jQuery UI autocomplete is unavailable; validation remains active.");
      }
    }
    function applyAccess(entry, $row) {
      if (entry.item.mode === "hidden") $row.hide();
      if (entry.item.mode !== "readOnly") return;
      $row.find("input, select, textarea").each(function () {
        var $control = $j(this);
        var type = ($control.attr("type") || ($control.is("input") ? "text" : "")).toLowerCase();
        if (["hidden", "button", "submit", "reset", "image"].indexOf(type) !== -1) return;
        var value = $control.val();
        var checked = $control.prop("checked");
        var nativeReadonly = $control.is("textarea") || ($control.is("input") &&
          ["text", "search", "url", "tel", "email", "password", "date", "month", "week", "time",
            "datetime-local", "number"].indexOf(type) !== -1);
        $control.attr("aria-readonly", "true");
        if (nativeReadonly) {
          $control.prop("readOnly", true);
        } else {
          $control.on("mousedown.iisdGeneric click.iisdGeneric keydown.iisdGeneric", function (event) {
            if (event.type === "keydown" && event.which === 9) return;
            event.preventDefault();
          }).on("change.iisdGeneric", function () {
            var group = type === "radio" && this.name && radioSnapshots[this.name];
            if (group) {
              group.forEach(function (snapshot) { $j(snapshot.element).prop("checked", false); });
              group.forEach(function (snapshot) { $j(snapshot.element).prop("checked", snapshot.checked); });
            } else {
              $control.val(value).prop("checked", checked);
            }
          });
        }
      });
    }
    function initializeProviderValues($row) {
      if (!$row.closest("table.iisd-extension-templates").length) return;
      $row.find("select[data-current]").each(function () {
        var $select = $j(this);
        var current = ($select.attr("data-current") || "").trim();
        if (!$select.find("option").filter(function () { return $j(this).val() === current; }).length) {
          $select.append($j("<option>").val(current).text(current));
        }
        $select.val(current);
      });
    }
    function moveEntry(entry) {
      if (entry.submit) {
        var $button = $j("<button>").attr("type", "button").text("Submit");
        var $cell = $j("<td>").attr("colspan", submitColumns || 2).css("text-align", "right").append($button);
        if ($originalSubmit.length === 1) {
          $button.on("click", function () { $originalSubmit[0].click(); });
          if (typeof window.MutationObserver === "function") {
            var syncDisabled = function () { $button.prop("disabled", $originalSubmit.is(":disabled")); };
            var observer = new window.MutationObserver(syncDisabled);
            observer.observe($originalSubmit[0], { attributes: true, attributeFilter: ["disabled"] });
            $originalSubmit.parents("fieldset").each(function () {
              observer.observe(this, { attributes: true, attributeFilter: ["disabled"] });
            });
            syncDisabled();
          } else {
            $button.prop("disabled", $originalSubmit.is(":disabled"));
          }
        } else {
          $button.prop("disabled", true);
          $cell.append($j("<span>").text(" Additional Submit button unavailable; use the original Submit button."));
        }
        $j(marker).before($j("<tr>").addClass("iisd-generic-submit-row").append($cell));
        return;
      }
      if (entry.provider) {
        var provider = entry.provider;
        if (provider.done) return;
        provider.done = true;
        Object.keys(provider.members).forEach(function (id) {
          initializeProviderValues(provider.members[id]);
          provider.members[id].hide();
        });
        provider.selected.forEach(function (member) {
          var $member = member.rows[0];
          $member.css("display", "inline-block");
          if (member.item.rowClass) provider.row.addClass(member.item.rowClass);
          setupOptions(member, $member);
          applyAccess(member, $member);
          provider.content.append($member);
        });
        if (provider.selected.every(function (member) { return member.item.mode === "hidden"; })) provider.row.hide();
        $j(marker).before(provider.row);
        return;
      }
      entry.rows.forEach(function ($row) {
        if (entry.field.source === "registered") initializeProviderValues($row);
        $j(marker).before($row);
        if (entry.item.rowClass) $row.addClass(entry.item.rowClass);
        setupOptions(entry, $row);
        applyAccess(entry, $row);
      });
    }
    function styleVerticalGroup(rows, header) {
      var visibleRows = rows.filter(function ($row) { return $row.css("display") !== "none"; });
      visibleRows.forEach(function ($row, rowIndex) {
        var $cells = $row.children("td, th");
        if (!header || $row[0] !== header[0]) $cells.first().css("padding-left", "2em");
        $cells.each(function (cellIndex) {
          $j(this).css({
            "border-top": (rowIndex === 0 ? "2px" : "1px") + " solid #ccc",
            "border-bottom": (rowIndex === visibleRows.length - 1 ? "2px" : "1px") + " solid #ccc",
            "border-left": (cellIndex === 0 ? "2px" : "1px") + " solid #ccc",
            "border-right": (cellIndex === $cells.length - 1 ? "2px" : "1px") + " solid #ccc"
          });
        });
      });
    }
    resolved.forEach(function (entry) {
      var state = entry.item.groupId && groupStates[entry.item.groupId];
      if (!state) { moveEntry(entry); return; }
      if (state.done) return;
      state.done = true;
      var $header = state.header;
      if (!$header.length) {
        $header = $j("<tr>").addClass("headerRow").append(
          $j("<th>").attr({ colspan: 2, scope: "colgroup" }).text(state.config.label));
      }
      $j(marker).before($header);
      var memberRows = [];
      state.members.forEach(function (member) {
        moveEntry(member);
        member.rows.forEach(function ($row) { memberRows.push($row.addClass("iisd-group-member")); });
      });
      if (state.config.layout === "horizontal") {
        var $horizontal = window.IISDGroupLayout.horizontal($j, state.config, [$header], memberRows, $body);
        if ($horizontal) $header.hide();
      } else {
        if (state.members.every(function (member) { return member.item.mode === "hidden"; })) $header.hide();
        if ($header.css("display") !== "none") $header.children("td, th").first().css("padding-left", "");
        styleVerticalGroup([$header].concat(memberRows), $header);
      }
    });
    function styleTrailingRows($rows) {
      var trailingHeader = null;
      var trailingMembers = [];
      function styleTrailingGroup() {
        if (trailingMembers.length) {
          styleVerticalGroup((trailingHeader ? [trailingHeader] : []).concat(trailingMembers), trailingHeader);
        }
      }
      $rows.each(function () {
        var $row = $j(this);
        if (/(?:^|\s)headerrow(?:\s|$)/i.test($row.attr("class") || "")) {
          styleTrailingGroup();
          trailingHeader = $row;
          trailingMembers = [];
        } else {
          trailingMembers.push($row);
        }
      });
      styleTrailingGroup();
    }
    styleTrailingRows($j(marker).nextAll("tr"));
    $j(marker).remove();
  }

  return { validateCatalog: validateCatalog, registrationDefinition: registrationDefinition,
    defaultConfigForPage: defaultConfigForPage,
    fieldsForPage: fieldsForPage, parseConfig: parseConfig,
    exportConfig: exportConfig, importConfig: importConfig, importPreferences: importPreferences, apply: apply };
}());
