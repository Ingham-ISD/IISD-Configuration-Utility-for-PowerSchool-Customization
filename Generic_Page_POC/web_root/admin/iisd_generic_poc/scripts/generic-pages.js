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
        !((typeof page.anchorRowId === "string" && rowPattern.test(page.anchorRowId) &&
          typeof page.anchorControlId === "undefined") ||
          (typeof page.anchorControlId === "string" && rowPattern.test(page.anchorControlId) &&
            typeof page.anchorRowId === "undefined")) ||
        !Array.isArray(page.fields)) throw new Error("Invalid or duplicate page catalog entry.");
      pages[page.id] = true;
      paths[page.path] = true;
      var fields = Object.create(null);
      page.fields.forEach(function (field) {
        var validRows = Array.isArray(field && field.rowIds) && field.rowIds.length &&
          field.rowIds.every(function (row) { return typeof row === "string" && rowPattern.test(row); });
        var validControl = field && typeof field.controlId === "string" && rowPattern.test(field.controlId);
        if (!field || typeof field.id !== "string" || !idPattern.test(field.id) || fields[field.id] ||
          typeof field.label !== "string" || !field.label.trim() ||
          !((validRows && typeof field.controlId === "undefined") ||
            (validControl && typeof field.rowIds === "undefined"))) {
          throw new Error("Invalid or duplicate field on " + page.id + ".");
        }
        fields[field.id] = true;
      });
    });
  }

  function fieldsForPage(page, manifests) {
    var fields = page.fields.map(function (field) {
      return { id: field.id, label: field.label, rowIds: field.rowIds ? field.rowIds.slice() : [],
        controlId: field.controlId, source: "native" };
    });
    var ids = Object.create(null);
    var providerIds = Object.create(null);
    var providerContainers = Object.create(null);
    fields.forEach(function (field) { ids[field.id] = true; });
    manifests.forEach(function (entry) {
      window.IISDGenericRegistrations.validateManifest(entry.data, entry.filename);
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
        if (ids[field.id]) throw new Error("Duplicate field ID: " + field.id);
        ids[field.id] = true;
        var grouped = providerGroups.filter(function (group) {
          return group.members.some(function (member) { return member.id === field.id; });
        })[0];
        var options = (entry.data.codeSets || []).some(function (option) {
          return option.page === page.id && option.source === field.source &&
            option.field.toLowerCase() === field.field.toLowerCase() &&
            (field.source !== "extension" || option.table.toLowerCase() === field.table.toLowerCase());
        });
        fields.push({ id: field.id, label: field.label, rowIds: [field.rows[page.id]], source: "registered",
          kind: field.source,
          providerGroup: grouped,
          unsupported: options ? "Registered option sources are not supported." : "" });
      });
    });
    return fields;
  }

  function parseConfig(value) {
    var config = value ? JSON.parse(value) : { version: 1, pages: {} };
    if (!config || config.version !== 1 || !config.pages ||
      typeof config.pages !== "object" || Array.isArray(config.pages)) throw new Error("Invalid generic configuration.");
    Object.keys(config.pages).forEach(function (pageId) {
      var page = config.pages[pageId];
      if (!idPattern.test(pageId) || !page || !Array.isArray(page.fields)) throw new Error("Invalid page configuration.");
      if (typeof page.groups !== "undefined" && !Array.isArray(page.groups)) throw new Error("Invalid groups.");
      var groups = Object.create(null);
      (page.groups || []).forEach(function (group) {
        if (!group || typeof group.id !== "string" || !idPattern.test(group.id) || groups[group.id] ||
          typeof group.label !== "string" || !group.label.trim() || group.label.length > 80 ||
          ["new", "existing", "existingId"].indexOf(group.headerMode) === -1 ||
          ["vertical", "horizontal"].indexOf(group.layout) === -1 ||
          (group.headerMode === "existingId" &&
            (typeof group.headerRowId !== "string" || !rowPattern.test(group.headerRowId)))) {
          throw new Error("Invalid or duplicate group.");
        }
        groups[group.id] = true;
      });
      var ids = Object.create(null);
      page.fields.forEach(function (field) {
        if (!field || typeof field.id !== "string" || !idPattern.test(field.id) || ids[field.id] ||
          ["readWrite", "readOnly", "hidden"].indexOf(field.mode) === -1 ||
          typeof field.rowClass !== "string" || !classPattern.test(field.rowClass) ||
          (typeof field.groupId !== "undefined" &&
            (typeof field.groupId !== "string" || (field.groupId !== "" && !groups[field.groupId])))) {
          throw new Error("Invalid or duplicate configured field.");
        }
        ids[field.id] = true;
      });
    });
    return config;
  }

  function exportConfig(config) {
    var valid = parseConfig(JSON.stringify(config));
    valid.iisdExport = { type: "generic-pages", version: 1 };
    return JSON.stringify(valid, null, 2) + "\n";
  }

  function importConfig(value, catalog) {
    var imported = JSON.parse(value);
    if (!imported || !imported.iisdExport || imported.iisdExport.type !== "generic-pages" ||
      imported.iisdExport.version !== 1) throw new Error("Not a supported generic-page configuration export.");
    var config = parseConfig(JSON.stringify({ version: imported.version, pages: imported.pages }));
    Object.keys(config.pages).forEach(function (pageId) {
      if (!catalog.pages.some(function (page) { return page.id === pageId; })) {
        throw new Error("The imported page is not in the catalog: " + pageId);
      }
    });
    return config;
  }

  function apply($j, page, fields, config) {
    var anchorId = page.anchorRowId || page.anchorControlId;
    var anchor = document.getElementById(anchorId);
    var $anchor = page.anchorControlId ? $j(anchor).closest("tr") : $j(anchor);
    var $body = $anchor.parent();
    if (!anchor || $j("[id]").filter(function () { return this.id === anchorId; }).length !== 1 ||
      !$anchor.is("tr") || !$body.is("tbody") || !$anchor.closest("form").length) {
      throw new Error("Page anchor is not a table row inside a form.");
    }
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
            $anchor.closest("form").find("input[name], select[name], textarea[name]").filter(function () {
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
      var field = byId[item.id];
      if (!field) throw new Error("Configured field is unavailable: " + item.id);
      if (field.unsupported) throw new Error(field.label + ": " + field.unsupported);
      if (field.providerGroup) {
        if (item.groupId) throw new Error("Provider group fields cannot join another group: " + field.label);
        var provider = resolveProvider(field.providerGroup);
        var entry = { item: item, rows: [provider.members[field.id]], provider: provider };
        provider.selected.push(entry);
        return entry;
      }
      var identifiers = field.controlId ? [field.controlId] : field.rowIds;
      var rows = identifiers.map(function (id) {
        var matches = $j("[id]").filter(function () { return this.id === id; });
        var $row = field.controlId ? matches.closest("tr") : matches.filter("tr");
        if (matches.length !== 1 || $row.length !== 1) {
          throw new Error("Missing, duplicate, or shared row: " + id);
        }
        var template = field.source === "registered" && $row.closest("table.iisd-extension-templates").length;
        if (template) {
          var $named = $row.find("input[name], select[name], textarea[name]");
          var firstName = $named.first().attr("name") || "";
          if (field.kind === "extension" && (!firstName || firstName.indexOf("[") !== -1)) {
            throw new Error("PowerSchool did not resolve the extension control name: " + id);
          }
          var $existing = firstName ? $anchor.closest("form").find("input[name], select[name], textarea[name]")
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
            if ($anchor.closest("form").find("input[name], select[name], textarea[name]").filter(function () {
              return ($j(this).attr("name") || "").toLowerCase() === nameKey &&
                !$j(this).closest("table.iisd-extension-templates").length;
            }).length) throw new Error("Template duplicates an existing form control: " + name);
          });
        }
        claimedRows.push($row[0]);
        return $row;
      });
      return { item: item, rows: rows };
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
    var formRadios = $anchor.closest("form").find('input[type="radio"]').toArray().concat(selectedRadios);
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
      }
      if ($header.length && ($header.parent()[0] !== $body[0] ||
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

    var marker = document.createComment("IISD generic page position");
    $anchor.before(marker);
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
    function moveEntry(entry) {
      if (entry.provider) {
        var provider = entry.provider;
        if (provider.done) return;
        provider.done = true;
        Object.keys(provider.members).forEach(function (id) { provider.members[id].hide(); });
        provider.selected.forEach(function (member) {
          var $member = member.rows[0];
          $member.css("display", "inline-block");
          if (member.item.rowClass) provider.row.addClass(member.item.rowClass);
          applyAccess(member, $member);
          provider.content.append($member);
        });
        if (provider.selected.every(function (member) { return member.item.mode === "hidden"; })) provider.row.hide();
        $j(marker).before(provider.row);
        return;
      }
      entry.rows.forEach(function ($row) {
        $j(marker).before($row);
        if (entry.item.rowClass) $row.addClass(entry.item.rowClass);
        applyAccess(entry, $row);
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
      } else if (state.members.every(function (member) { return member.item.mode === "hidden"; })) {
        $header.hide();
      }
    });
    $j(marker).remove();
  }

  return { validateCatalog: validateCatalog, fieldsForPage: fieldsForPage, parseConfig: parseConfig,
    exportConfig: exportConfig, importConfig: importConfig, apply: apply };
}());
