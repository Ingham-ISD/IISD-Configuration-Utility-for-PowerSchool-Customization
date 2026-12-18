// Use PowerSchool's RequireJS-provided jQuery rather than assuming a global `$`.
require(["jquery"], function ($j) {
  "use strict";

  var michiganGeneralStudentFields = ["districtentrydate"];
  var michiganGeneralExtensionFields = [
    "operISDESA", "residentMembership", "FTE", "FTE52", "FTE53",
    "immCountryOfBirth", "residentCounty", "residentLEA"
  ];

  // Exit when this shared script is loaded outside its settings page.
  var $form = $j("#student-config-form");
  if (!$form.length) return;
  var transferDefinition = $form.attr("data-iisd-module") === "transfer" ? window.IISDTransferDefinition : null;
  var emergencyDefinition = $form.attr("data-iisd-module") === "emergency" ? window.IISDEmergencyDefinition : null;
  var isTeacherDemo = $form.attr("data-iisd-module") === "teacher-demo";
  var isTeacher504 = $form.attr("data-iisd-module") === "teacher-504";
  var teacherDefinition = isTeacherDemo ? window.IISDTeacherStudentDemoDefinition :
    (isTeacher504 ? window.IISDTeacherStudent504Definition : null);
  var isDemographics = $form.attr("data-iisd-module") !== "transfer" &&
    $form.attr("data-iisd-module") !== "emergency" && !isTeacherDemo && !isTeacher504;
  var definition = isDemographics ? window.IISDStudentDemographicsDefinition :
    (transferDefinition || emergencyDefinition || teacherDefinition);
  if (!definition) {
    console.error("IISD Student: page definition could not be loaded.");
    window.IISDConfigurationTransfer.setStatus($j("#config-status"), "Student settings could not be loaded. Contact an administrator.", "error");
    return;
  }
  var defaults = definition.fields.map(function (field) { return [field[0], field[1]]; });
  var studentFields = definition.studentFields || [];
  definition.studentFields = studentFields;
  var extensionFields = definition.extensionFields;
  var defaultExtensionMappings = isDemographics ? definition.defaultExtensionMappings : [];

  var deployedColumnGroups = [];
  var $configField = $j("#iisd-config");
  var $orderBody = $j("#field-order tbody");
  var $groupsContainer = $j("#column-groups");
  var $catalogBody = $j("#extension-field-catalog tbody");
  var $status = $j("#config-status");
  function setStatus(message, severity) {
    window.IISDConfigurationTransfer.setStatus($status, message, severity);
  }
  var $legalNameEnabled = $j("#student-legal-name-enabled");
  var $disableOriginalContactTypes = $j("#disableOriginalContactTypes");
  if (!$configField.length || !$orderBody.length || !$groupsContainer.length ||
    !$catalogBody.length || !$status.length) return;
  var hasSavedConfiguration = $configField.val().trim().length > 0;
  var releaseDefaultsLoaded = false;
  var settingsInitialized = false;
  var $initiallyEnabledInputs = $form.find(":input").filter(function () { return !this.disabled; });
  $initiallyEnabledInputs.prop("disabled", true);
  var legalNameEnabled = $legalNameEnabled.prop("checked") === true;
  var originalContactTypesDisabled = $disableOriginalContactTypes.prop("checked") === true;
  if (!hasSavedConfiguration) {
    legalNameEnabled = false;
    $legalNameEnabled.prop("checked", false);
  }
  var config;

  function isSubmitButtonKey(key) {
    return typeof key === "string" && /^submit:submit-[A-Za-z0-9_-]{1,70}$/.test(key);
  }

  /** Create a fresh preference from the selected module's release defaults. */
  function makeDefaultConfig() {
    return definition.makeDefaultConfig();
  }

  function normalizeRegisteredMappings(additionalFields) {
    additionalFields.forEach(function (mapping) {
      if (mapping.source !== "extension") return;
      var schemaField = extensionFields.filter(function (field) {
        return field.field.toLowerCase() === mapping.field.toLowerCase() &&
          (field.table.toLowerCase() === mapping.table.toLowerCase() ||
            field.dbTableName.toLowerCase() === mapping.table.toLowerCase());
      })[0];
      if (schemaField) {
        mapping.table = schemaField.table;
        mapping.coreTable = schemaField.coreTable;
        mapping.alternateCoreTable = schemaField.alternateCoreTable;
      }
    });
  }

  /**
   * Parse and normalize the saved preference without adding fields introduced by later releases.
   * Invalid entries are filtered, stable identifiers are repaired, and saved mapping/group keys retained.
   */
  function readConfig(strict) {
    if (!$configField.val().trim()) {
      return makeDefaultConfig();
    }
    try {
      var value = JSON.parse($configField.val() || "{}");
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid configuration.");
      if (teacherDefinition) value = teacherDefinition.migrateLegacyConfig(value);
      if (typeof value.autocompleteSettings !== "undefined" &&
        (!value.autocompleteSettings || typeof value.autocompleteSettings !== "object" ||
          Array.isArray(value.autocompleteSettings))) throw new Error("Invalid autocomplete settings.");
      if (value.autocompleteSettings && Object.keys(value.autocompleteSettings).some(function (key) {
        var setting = value.autocompleteSettings[key];
        return !setting || typeof setting !== "object" || Array.isArray(setting) ||
          typeof setting.allowFreeForm !== "boolean";
      })) throw new Error("Invalid autocomplete setting.");
      var additionalFields = Array.isArray(value.additionalFields)
        ? value.additionalFields.filter(validMapping)
        : [];
      normalizeRegisteredMappings(additionalFields);
      // Repair absent/duplicate IDs because mapping order keys and generated table rows depend on uniqueness.
      var usedOrderIds = {};
      additionalFields.forEach(function (mapping, index) {
        var id = mapping.orderId;
        if (typeof id !== "string" || !/^mapping-[A-Za-z0-9_-]+$/.test(id) || usedOrderIds[id]) {
          id = "mapping-" + (index + 1);
          while (usedOrderIds[id]) id = id + "-1";
        }
        mapping.orderId = id;
        if (mapping.source === "extension" && !mapping.joinKey) {
          mapping.joinKey = "DCID";
        }
        usedOrderIds[id] = true;
      });

      var fieldKeys = defaults.map(function (item) { return item[0]; });
      additionalFields.forEach(function (mapping) { fieldKeys.push(getMappingOrderKey(mapping)); });
      function normalizeAccessFields(entries) {
        return Array.isArray(entries)
          ? entries.filter(function (key, index) {
            var rowEntry = parseGroupRowOrderKey(key);
            var validFieldKey = fieldKeys.indexOf(key) !== -1;
            var validRowKey = rowEntry && fieldKeys.indexOf(rowEntry.fieldKey) !== -1 &&
              /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(rowEntry.rowId);
            return (validFieldKey || validRowKey) && entries.indexOf(key) === index;
          })
          : [];
      }
      var hiddenFields = normalizeAccessFields(value.hiddenFields);
      var readOnlyFields = normalizeAccessFields(value.readOnlyFields).filter(function (key) {
        return hiddenFields.indexOf(key) === -1;
      });
      var usedGroupIds = {};
      var groupedFields = {};
      var columnGroups = Array.isArray(value.columnGroups)
        ? value.columnGroups.filter(validColumnGroup)
        : [];
      var disabledDefaultGroups = Array.isArray(value.disabledDefaultGroups)
        ? value.disabledDefaultGroups.filter(function (id) {
          return typeof id === "string" && /^group-[A-Za-z0-9_-]+$/.test(id);
        })
        : [];
      // Normalize groups before order entries so only known fields and groups can be retained.
      columnGroups.forEach(function (group, index) {
        var id = group.groupId;
        if (typeof id !== "string" || !/^group-[A-Za-z0-9_-]+$/.test(id) || usedGroupIds[id]) {
          id = "group-" + (index + 1);
          while (usedGroupIds[id]) id += "-1";
        }
        group.groupId = id;
        group.label = group.label.trim();
        // A field may belong to one group only; keep the first valid assignment.
        group.members = group.members.filter(function (member) {
          if (typeof member !== "string") return false;
          if (fieldKeys.indexOf(member) === -1 || groupedFields[member]) return false;
          groupedFields[member] = true;
          return true;
        });
        var memberRowIds = {};
        if (group.memberRowIds && typeof group.memberRowIds === "object") {
          group.members.forEach(function (member) {
            var rowIds = group.memberRowIds[member];
            if (typeof rowIds === "string") rowIds = [rowIds];
            if (Array.isArray(rowIds)) {
              memberRowIds[member] = rowIds.filter(function (rowId) {
                return typeof rowId === "string" &&
                  /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(rowId);
              });
            }
          });
        }
        group.memberRowIds = memberRowIds;
        group.memberOrder = normalizeGroupMemberOrder(group.members, memberRowIds, group.memberOrder);
        if (typeof group.headerRowId !== "string" ||
          !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(group.headerRowId)) {
          group.headerRowId = "";
        }
        usedGroupIds[id] = true;
      });
      columnGroups = columnGroups.filter(function (group) {
        return !isEmptyMichiganGeneralGroup(group);
      });

      // A detached row key means that field is represented by explicit child-row entries, not its parent key.
      var detachedFieldKeys = {};
      if (Array.isArray(value.order)) {
        value.order.forEach(function (key) {
          var rowEntry = parseGroupRowOrderKey(key);
          if (rowEntry) detachedFieldKeys[rowEntry.fieldKey] = true;
        });
      }
      var savedMappingKeys = additionalFields.map(getMappingOrderKey);
      var homeAddressContainsArea = columnGroups.some(isHomeAddressAreaGroup);
      var validEntries = fieldKeys.filter(function (key) {
        return !(key === "Neighborhood" && homeAddressContainsArea) &&
          !groupedFields[key] && !detachedFieldKeys[key] &&
          (Array.isArray(value.order) && value.order.indexOf(key) !== -1 ||
            savedMappingKeys.indexOf(key) !== -1);
      });
      if (Array.isArray(value.order)) {
        value.order.forEach(function (key) {
          if (isSubmitButtonKey(key) && validEntries.indexOf(key) === -1) validEntries.push(key);
          var rowEntry = parseGroupRowOrderKey(key);
          if (rowEntry && !(rowEntry.fieldKey === "Neighborhood" && homeAddressContainsArea) &&
            fieldKeys.indexOf(rowEntry.fieldKey) !== -1 &&
            rowEntry.rowId && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(rowEntry.rowId) &&
            validEntries.indexOf(key) === -1) {
            validEntries.push(key);
          }
        });
      }
      columnGroups.forEach(function (group) { validEntries.push(getGroupOrderKey(group)); });
      // Keep saved order where valid and retain stored mappings/groups that lack an order key.
      var validOrder = [];
      if (Array.isArray(value.order)) {
        value.order.forEach(function (name) {
          if (validEntries.indexOf(name) !== -1 && validOrder.indexOf(name) === -1) validOrder.push(name);
        });
      }
      validEntries.forEach(function (name) {
        if (name !== "LegalName" && validOrder.indexOf(name) === -1) validOrder.push(name);
      });
      return {
        version: 1,
        order: validOrder,
        columnGroups: columnGroups,
        disabledDefaultGroups: disabledDefaultGroups,
        readOnlyFields: readOnlyFields,
        hiddenFields: hiddenFields,
        additionalFields: additionalFields,
        autocompleteSettings: value.autocompleteSettings || {}
      };
    } catch (error) {
      if (strict) throw error;
      setStatus("The saved configuration could not be read. Default order is shown; saving will replace the invalid value.", "error");
      return makeDefaultConfig();
    }
  }

  /** Check persisted mapping fields before they are rendered or used to build order keys. */
  function validMapping(item) {
    return item && typeof item === "object" &&
      typeof item.label === "string" && item.label.trim() &&
      typeof item.field === "string" && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(item.field) &&
      ["student", "table", "extension"].indexOf(item.source) !== -1 &&
      typeof item.table === "string" &&
      (typeof item.coreTable === "undefined" || typeof item.coreTable === "string") &&
      (typeof item.joinKey === "string" || (item.source === "extension" && typeof item.joinKey === "undefined")) &&
      typeof item.writeBack === "string";
  }

  /** Check the group container's basic shape; deeper member validation occurs during normalization. */
  function validColumnGroup(item) {
    return item && typeof item === "object" &&
      typeof item.label === "string" && item.label.trim() &&
      ["existing", "existingId", "new"].indexOf(item.headerMode) !== -1 &&
      (typeof item.providerGroup === "undefined" || typeof item.providerGroup === "boolean") &&
      (typeof item.layout === "undefined" || ["vertical", "horizontal"].indexOf(item.layout) !== -1) &&
      (typeof item.headerRowId === "undefined" || typeof item.headerRowId === "string") &&
      (typeof item.memberRowIds === "undefined" ||
        (item.memberRowIds && typeof item.memberRowIds === "object" && !Array.isArray(item.memberRowIds))) &&
      (typeof item.memberOrder === "undefined" ||
        (Array.isArray(item.memberOrder) && item.memberOrder.every(function (entry) {
          return entry && typeof entry.fieldKey === "string" &&
            (typeof entry.rowId === "undefined" || typeof entry.rowId === "string");
        }))) &&
      Array.isArray(item.members);
  }

  /**
   * Preserve valid configured member order, then append any missing members/row IDs.
   * Row-level lists replace the whole-field entry so one page row is not represented twice.
   */
  function normalizeGroupMemberOrder(members, memberRowIds, configuredOrder) {
    var normalized = [];
    var configured = Array.isArray(configuredOrder) ? configuredOrder : [];
    configured.forEach(function (entry) {
      if (!entry || members.indexOf(entry.fieldKey) === -1) return;
      var rowIds = memberRowIds[entry.fieldKey];
      if (typeof entry.rowId === "string") {
        if (!/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(entry.rowId) ||
          (Array.isArray(rowIds) && rowIds.indexOf(entry.rowId) === -1)) return;
        if (!normalized.some(function (item) {
          return item.fieldKey === entry.fieldKey && item.rowId === entry.rowId;
        })) normalized.push({ fieldKey: entry.fieldKey, rowId: entry.rowId });
      } else if (!Array.isArray(rowIds) && !normalized.some(function (item) {
        return item.fieldKey === entry.fieldKey;
      })) {
        normalized.push({ fieldKey: entry.fieldKey });
      }

    });
    members.forEach(function (fieldKey) {
      var rowIds = memberRowIds[fieldKey];
      if (Array.isArray(rowIds) && rowIds.length) {
        rowIds.forEach(function (rowId) {
          if (!normalized.some(function (item) {
            return item.fieldKey === fieldKey && item.rowId === rowId;
          })) normalized.push({ fieldKey: fieldKey, rowId: rowId });
        });
      } else if (!normalized.some(function (item) { return item.fieldKey === fieldKey; })) {
        normalized.push({ fieldKey: fieldKey });
      }
    });
    return normalized;
  }

  /** Encode one child row of a multi-row field as a distinct top-level order key. */
  function getGroupRowOrderKey(fieldKey, rowId) {
    return "field-row:" + fieldKey + ":" + rowId;
  }

  /** Parse a child-row order key; use the last separator because field keys may contain punctuation. */
  function parseGroupRowOrderKey(orderKey) {
    if (typeof orderKey !== "string" || orderKey.indexOf("field-row:") !== 0) return null;
    var separator = orderKey.lastIndexOf(":");
    if (separator <= "field-row:".length) return null;
    return {
      fieldKey: orderKey.substring("field-row:".length, separator),
      rowId: orderKey.substring(separator + 1)
    };
  }

  /** Serialize the in-memory model into the hidden preference input before PowerSchool submits it. */
  function persistToField() {
    $configField.val(JSON.stringify(config));
  }

  /** Namespace mapping keys so they cannot collide with standard field names. */
  function getMappingOrderKey(mapping) {
    return "mapping:" + mapping.orderId;
  }

  /** Namespace group keys separately from fields and mappings. */
  function getGroupOrderKey(group) {
    return "group:" + group.groupId;
  }

  /** Resolve a group namespace key against the current configuration. */
  function getGroupByOrderKey(orderKey) {
    if (typeof orderKey !== "string" || orderKey.indexOf("group:") !== 0) return null;
    var groupId = orderKey.substring("group:".length);
    for (var index = 0; index < config.columnGroups.length; index += 1) {
      if (config.columnGroups[index].groupId === groupId) return config.columnGroups[index];
    }
    return null;
  }

  /** Find a group by its stable ID for UI actions. */
  function getGroupById(groupId) {
    for (var index = 0; index < config.columnGroups.length; index += 1) {
      if (config.columnGroups[index].groupId === groupId) return config.columnGroups[index];
    }
    return null;
  }

  function isEmptyMichiganGeneralGroup(group) {
    return group.groupId === "group-michigan-general" && group.members.length === 0;
  }

  function removeEmptyMichiganGeneralGroup() {
    var group = getGroupById("group-michigan-general");
    if (!group || !isEmptyMichiganGeneralGroup(group)) return;
    config.columnGroups = config.columnGroups.filter(function (item) { return item !== group; });
    config.order = config.order.filter(function (key) { return key !== getGroupOrderKey(group); });
  }

  function isMichiganGeneralMapping(mapping) {
    if (!mapping || typeof mapping.field !== "string") return false;
    var field = mapping.field.toLowerCase();
    if (mapping.source === "student") return michiganGeneralStudentFields.indexOf(field) !== -1;
    return mapping.source === "extension" && typeof mapping.table === "string" &&
      mapping.table.toLowerCase() === "s_mi_stu_gc_x" &&
      michiganGeneralExtensionFields.some(function (name) { return name.toLowerCase() === field; });
  }

  function addMichiganGeneralMappingsToGroup() {
    var group = getGroupById("group-michigan-general");
    var groupedFields = getGroupedFieldKeys();
    var matchingMappings = config.additionalFields.filter(function (mapping) {
      var key = getMappingOrderKey(mapping);
      return isMichiganGeneralMapping(mapping) &&
        (!groupedFields[key] || group && group.members.indexOf(key) !== -1);
    });
    if (!matchingMappings.length) return;

    if (!group) {
      group = {
        groupId: "group-michigan-general",
        label: "Michigan General",
        headerMode: "new",
        headerRowId: "",
        memberRowIds: {},
        memberOrder: [],
        members: []
      };
      config.columnGroups.push(group);
    }

    var groupOrderKey = getGroupOrderKey(group);
    var insertAt = config.order.indexOf(groupOrderKey);
    var groupAlreadyOrdered = insertAt !== -1;
    if (!groupAlreadyOrdered) insertAt = config.order.length;
    matchingMappings.forEach(function (mapping) {
      var key = getMappingOrderKey(mapping);
      if (group.members.indexOf(key) === -1) {
        var memberPosition = config.order.indexOf(key);
        if (!groupAlreadyOrdered && memberPosition !== -1) insertAt = Math.min(insertAt, memberPosition);
        group.members.push(key);
        group.memberOrder.push({ fieldKey: key });
      }
      config.order = config.order.filter(function (orderKey) { return orderKey !== key; });
    });
    if (!groupAlreadyOrdered) {
      config.order.splice(Math.min(insertAt, config.order.length), 0, groupOrderKey);
    }
  }

  function isHomeAddressAreaGroup(group) {
    if (!group || group.groupId !== "group-homeaddress") return false;
    var rowIds = group.memberRowIds && group.memberRowIds.HomeAddress;
    if (Array.isArray(rowIds) && rowIds.indexOf("generalDemoPageTRArea") !== -1) return true;
    return Array.isArray(group.memberOrder) && group.memberOrder.some(function (member) {
      return member && member.fieldKey === "HomeAddress" &&
        member.rowId === "generalDemoPageTRArea";
    });
  }

  /**
   * Merge deployment-seeded groups without overriding saved administrator choices.
   * Members already grouped elsewhere or absent from the valid field catalog are skipped.
   */
  function mergeDeployedColumnGroups(targetConfig, onlyGroupIds) {
    var validFieldKeys = defaults.map(function (item) { return item[0]; });
    targetConfig.additionalFields.forEach(function (mapping) {
      validFieldKeys.push(getMappingOrderKey(mapping));
    });
    var groupedFields = getGroupedFieldKeys();
    deployedColumnGroups.forEach(function (deployedGroup) {
      if (!deployedGroup) return;
      if (onlyGroupIds && onlyGroupIds.indexOf(deployedGroup.groupId) === -1) return;
      if (targetConfig.disabledDefaultGroups.indexOf(deployedGroup.groupId) !== -1) return;
      if (getGroupById(deployedGroup.groupId)) return;
      
      var members = [];
      var memberRowIds = {};
      deployedGroup.members.forEach(function (member) {
        if (!member || validFieldKeys.indexOf(member.fieldKey) === -1 || groupedFields[member.fieldKey]) return;
        members.push(member.fieldKey);
        if (Array.isArray(member.rowIds)) memberRowIds[member.fieldKey] = member.rowIds;
        else if (typeof member.rowId === "string") memberRowIds[member.fieldKey] = [member.rowId];
        groupedFields[member.fieldKey] = true;
      });
      if (!members.length && deployedGroup.members.some(function (member) {
        return member && typeof member.fieldKey === "string" && member.fieldKey.indexOf("mapping:") === 0;
      })) return;
      var group = {
        groupId: deployedGroup.groupId,
        label: deployedGroup.label,
        headerMode: deployedGroup.headerMode || "existingId",
        members: members,
        memberRowIds: memberRowIds,
        memberOrder: []
      };
      if (deployedGroup.layout) group.layout = deployedGroup.layout;
      members.forEach(function (fieldKey) {
        var rowIds = memberRowIds[fieldKey];
        if (Array.isArray(rowIds) && rowIds.length) {
          rowIds.forEach(function (rowId) {
            group.memberOrder.push({ fieldKey: fieldKey, rowId: rowId });
          });
        } else {
          group.memberOrder.push({ fieldKey: fieldKey });
        }
      });
      if (deployedGroup.headerRowId) group.headerRowId = deployedGroup.headerRowId;
      // Replace grouped members with the group at the earliest prior position, or append if new.
      var memberOrderIndexes = members.map(function (member) {
        return targetConfig.order.indexOf(member);
      }).filter(function (index) { return index !== -1; });
      var insertAt = memberOrderIndexes.length
        ? Math.min.apply(Math, memberOrderIndexes)
        : targetConfig.order.length;
      targetConfig.order = targetConfig.order.filter(function (key) {
        return members.indexOf(key) === -1;
      });
      targetConfig.order.splice(insertAt, 0, getGroupOrderKey(group));
      targetConfig.columnGroups.push(group);
    });
  }

  /** Return a lookup for fields already assigned to a group. */
  function getGroupedFieldKeys() {
    var grouped = {};
    config.columnGroups.forEach(function (group) {
      group.members.forEach(function (member) { grouped[member] = true; });
    });
    return grouped;
  }

  function getFieldAccess(key, fixedReadOnly) {
    var rowEntry = parseGroupRowOrderKey(key);
    var parentKey = rowEntry && rowEntry.fieldKey;
    if (fixedReadOnly) return "Read-only";
    if (config.hiddenFields.indexOf(key) !== -1 ||
      (parentKey && config.hiddenFields.indexOf(parentKey) !== -1)) return "Hidden";
    if (config.readOnlyFields.indexOf(key) !== -1 ||
      (parentKey && config.readOnlyFields.indexOf(parentKey) !== -1)) return "Read-only";
    return "Read/Write";
  }

  function getCodesetKey(mapping) {
    var entry = window.IISDRegistrations && window.IISDRegistrations.findCodeSet(definition, mapping);
    return entry ? entry.key : "";
  }

  function createFreeFormCell(item) {
    var $cell = $j("<td>");
    if (!item.codesetKey) return $cell;
    var setting = config.autocompleteSettings[item.codesetKey];
    var $checkbox = $j("<input>").attr("type", "checkbox")
      .addClass("allow-freeform-checkbox")
      .attr("data-codeset-key", item.codesetKey)
      .attr("aria-label", "Allow free-form for " + item.label)
      .prop("checked", !!setting && setting.allowFreeForm === true)
      .on("change", function () {
        config.autocompleteSettings[item.codesetKey] = { allowFreeForm: $j(this).prop("checked") };
        persistToField();
        renderOrder();
        renderColumnGroups();
      });
    var entry = (definition.codeSets || []).filter(function (candidate) {
      return candidate.key === item.codesetKey;
    })[0];
    var source = entry.optionsKind === "datalist" ? " List: " + entry.listLabel : " CodeSet: " + entry.codeType;
    return $cell.append($checkbox, $j("<span>").text(source));
  }

  /** Build display/access metadata for standard fields and configured additional mappings. */
  function getOrderableFields() {
    var homeAddressContainsArea = config.columnGroups.some(isHomeAddressAreaGroup);
    var fields = defaults.filter(function (item) {
      return (item[0] !== "LegalName" || legalNameEnabled) &&
        (item[0] !== "OldGuardianship" || !originalContactTypesDisabled) &&
        (item[0] !== "Neighborhood" || !homeAddressContainsArea);
    }).map(function (item) {
      var access = getFieldAccess(item[0], false);
      var displayName = item[1];
      return {
        key: item[0],
        label: displayName + " (" + item[0] + ")",
        access: access,
        detail: access !== "Read/Write"
          ? "This student field is configured as " + access.toLowerCase() + "."
          : "Native student field; PowerSchool controls its value and editability."
      };
    });
    config.additionalFields.forEach(function (mapping) {
      var key = getMappingOrderKey(mapping);
      var fixedReadOnly = mapping.source === "table";
      var access = getFieldAccess(key, fixedReadOnly);
      var detail = "Related-table fields do not have a configured student-page data binding.";
      if (mapping.source === "student") {
        detail = access !== "Read/Write"
          ? "This student field is configured as " + access.toLowerCase() + "."
          : "Student field mapping; requires an existing page control or a server-rendered template.";
      } else if (mapping.source === "extension") {
        detail = access !== "Read/Write"
          ? "This extension field is configured as " + access.toLowerCase() + "."
          : "PowerSchool [coreTable.extensionName]fieldname notation provides the field value and accepts changes; extension mappings join by DCID by default.";
      }
      fields.push({
        key: key,
        label: mapping.label + " (" + mapping.field + ")",
        access: access,
        fixedReadOnly: fixedReadOnly,
        codesetKey: getCodesetKey(mapping),
        detail: detail
      });
    });
    return fields;
  }

  /** List fields available for adding to a group, including child rows previously detached. */
  function getUnassignedFields() {
    var grouped = getGroupedFieldKeys();
    var detachedRows = {};
    config.order.forEach(function (key) {
      var rowEntry = parseGroupRowOrderKey(key);
      if (rowEntry && (!originalContactTypesDisabled || rowEntry.fieldKey !== "OldGuardianship")) {
        detachedRows[rowEntry.fieldKey] = true;
      }
    });
    var fields = getOrderableFields().filter(function (field) {
      return !grouped[field.key] && !detachedRows[field.key];
    });
    config.order.forEach(function (key) {
      var rowEntry = parseGroupRowOrderKey(key);
      if (rowEntry && (!originalContactTypesDisabled || rowEntry.fieldKey !== "OldGuardianship")) {
        fields.push(getOrderableField(key));
      }
    });
    return fields;
  }

  /** Resolve a field key to its UI label, falling back to the key for unknown values. */
  function getFieldLabel(fieldKey) {
    var fields = getOrderableFields();
    for (var index = 0; index < fields.length; index += 1) {
      if (fields[index].key === fieldKey) return fields[index].label;
    }
    return fieldKey;
  }

  function addProviderMapping(groupDefinition, mapping) {
    var group = getGroupById(groupDefinition.id);
    if (!group) {
      group = {
        groupId: groupDefinition.id, label: groupDefinition.label, providerGroup: true,
        headerMode: "existingId", headerRowId: groupDefinition.containerId,
        layout: groupDefinition.layout, memberRowIds: {}, memberOrder: [], members: []
      };
      config.columnGroups.push(group);
      var index = config.order.indexOf(getMappingOrderKey(mapping));
      config.order.splice(index < 0 ? config.order.length : index, 0, getGroupOrderKey(group));
    }
    var key = getMappingOrderKey(mapping);
    group.members.push(key);
    group.memberOrder.push({ fieldKey: key });
    config.order = config.order.filter(function (entry) { return entry !== key; });
  }

  /** Add a mapping with a unique ID and append its order key. */
  function addMapping(mapping) {
    var id = "mapping-" + new Date().getTime();
    while (config.additionalFields.some(function (existing) { return existing.orderId === id; })) {
      id += "-1";
    }
    mapping.orderId = id;
    config.additionalFields.push(mapping);
    config.order.push(getMappingOrderKey(mapping));
    if (teacherDefinition) config.readOnlyFields.push(getMappingOrderKey(mapping));
  }

  /** Add an empty group and place it at the end of the current order. */
  function addColumnGroup(label, headerMode) {
    var groupId = "group-" + new Date().getTime();
    while (getGroupById(groupId)) groupId += "-1";
    var group = {
      groupId: groupId,
      label: label,
      headerMode: headerMode,
      headerRowId: "",
      memberRowIds: {},
      memberOrder: [],
      members: []
    };
    config.columnGroups.push(group);
    config.order.push(getGroupOrderKey(group));
  }

  /** Move one top-level field/group entry and immediately persist the revised order. */
  function moveOrderItem(sourceIndex, targetIndex) {
    if (sourceIndex < 0 || sourceIndex >= config.order.length ||
      targetIndex < 0 || targetIndex >= config.order.length ||
      sourceIndex === targetIndex) return;
    var moved = config.order.splice(sourceIndex, 1)[0];
    config.order.splice(targetIndex, 0, moved);
    renderOrder();
    persistToField();
    var group = getGroupByOrderKey(moved);
    setStatus("Moved " + (group ? group.label : getOrderableField(moved).label) +
      " to position " + (targetIndex + 1) + ".");
  }

  /** Resolve metadata for a field, group row, or unknown key used by the order UI. */
  function getOrderableField(key) {
    if (isSubmitButtonKey(key)) return { key: key, label: "Submit button", isSubmitButton: true };
    var fields = getOrderableFields();
    for (var index = 0; index < fields.length; index += 1) {
      if (fields[index].key === key) return fields[index];
    }
    var rowEntry = parseGroupRowOrderKey(key);
    if (rowEntry) {
      var field = getOrderableField(rowEntry.fieldKey);
      var access = getFieldAccess(key, field.fixedReadOnly);
      return {
        key: key,
        label: getGroupRowLabel(rowEntry),
        access: access,
        fixedReadOnly: field.fixedReadOnly,
        codesetKey: field.codesetKey,
        legacyLabel: field.legacyLabel,
        detail: field.fixedReadOnly ? field.detail : "This student row is configured as " + access.toLowerCase() + "."
      };
    }
    return { label: key };
  }

  /**
   * Rebuild the sortable order table from the normalized model.
   * Use `.text()` for configured labels so user-entered values are rendered as text, not markup.
   */
  function renderOrder() {
    $orderBody.empty();
    var orderableFields = getOrderableFields();
    var grouped = getGroupedFieldKeys();
    config.columnGroups.forEach(function (group) {
      if (originalContactTypesDisabled && group.groupId === "group-oldguardianship") return;
      var access = "";
      var visibleMemberCount = group.members.filter(function (fieldKey) {
        return (fieldKey !== "LegalName" || legalNameEnabled) &&
          (fieldKey !== "OldGuardianship" || !originalContactTypesDisabled);
      }).length;
      var detail = visibleMemberCount
        ? "Column group containing " + visibleMemberCount + " field(s)."
        : "Column group has no fields yet.";
      group.memberOrder.forEach(function (member) {
        if (member.fieldKey === "LegalName" && !legalNameEnabled) return;
        if (member.fieldKey === "OldGuardianship" && originalContactTypesDisabled) return;
        var memberKey = member.rowId
          ? getGroupRowOrderKey(member.fieldKey, member.rowId)
          : member.fieldKey;
        var memberField = getOrderableField(memberKey);
        if (!access) access = memberField.access;
        else if (access !== memberField.access) access = "Mixed";
      });
      orderableFields.push({
        key: getGroupOrderKey(group),
        label: group.label + " (group)",
        access: access || "No fields",
        detail: detail
      });
    });
    config.order.forEach(function (name) {
      if (isSubmitButtonKey(name)) {
        orderableFields.push(getOrderableField(name));
        return;
      }
      var rowEntry = parseGroupRowOrderKey(name);
      if (!rowEntry) return;
      if (originalContactTypesDisabled && rowEntry.fieldKey === "OldGuardianship") return;
      var field = getOrderableField(name);
      orderableFields.push({
        key: name,
        label: getGroupRowLabel(rowEntry),
        access: field.access,
        accessKey: name,
        fixedReadOnly: field.fixedReadOnly,
        detail: field.detail,
        codesetKey: field.codesetKey,
        legacyLabel: field.legacyLabel
      });
    });
    config.order.forEach(function (name, index) {
      var item = orderableFields.filter(function (entry) { return entry.key === name; })[0];
      if (!item || (grouped[name] && name.indexOf("group:") !== 0)) return;
      var $row = $j("<tr>").attr("data-order-index", index);
      var $grabber = $j("<button>")
        .attr("type", "button")
        .attr("class", "order-grabber")
        .attr("draggable", "true")
        .attr("aria-label", "Drag to reorder " + item.label)
        .attr("title", "Drag to reorder; use Up or Down arrow keys when focused")
        .text("⠿");
      $row.append($j("<td>").append($grabber));
      $row.append($j("<td>").text(item.label));
      var $accessCell = $j("<td>");
      var $actionCell = $j("<td>");
      if (item.isSubmitButton) {
        $actionCell.append($j("<button>").attr("type", "button").text("Remove")
          .attr("aria-label", "Remove Submit button at position " + (index + 1))
          .on("click", function () {
            config.order = config.order.filter(function (key) { return key !== item.key; });
            renderOrder();
            persistToField();
            setStatus("Submit button removed. Save configuration to keep it.");
          }));
      } else if (item.key.indexOf("group:") === 0) {
        $accessCell.append($j("<span>")
          .addClass("access-summary")
          .text(item.access)
          .attr("title", item.detail));
      } else {
        $accessCell.append(createAccessSelect(item));
      }
      var rowEntry = parseGroupRowOrderKey(item.key);
      var mappingKey = rowEntry ? rowEntry.fieldKey : item.key;
      if (config.additionalFields.some(function (mapping) { return getMappingOrderKey(mapping) === mappingKey; })) {
        $actionCell.append($j("<button>")
          .attr("type", "button")
          .attr("aria-label", "Remove " + item.label)
          .text("Remove")
          .on("click", function () { removeMapping(mappingKey); }));
      }
      $row.append($accessCell);
      $row.append(createFreeFormCell(item));
      $row.append($actionCell);
      $orderBody.append($row);
    });
  }

  function createAccessSelect(item) {
    var $select = $j("<select>")
      .addClass("access-select")
      .attr("data-field-key", item.accessKey || item.key)
      .attr("aria-label", "Access for " + item.label)
      .prop("disabled", !!item.fixedReadOnly)
      .attr("title", item.detail);
    ["Read/Write", "Read-only", "Hidden"].forEach(function (access) {
      $select.append($j("<option>").val(access).text(access));
    });
    return $select.val(item.access);
  }

  function updateAccessSetting() {
    var $select = $j(this);
    var fieldKey = $select.attr("data-field-key");
    var field = getOrderableField(fieldKey);
    var access = $select.val();
    if (!fieldKey || field.fixedReadOnly) return;
    if (["Read/Write", "Read-only", "Hidden"].indexOf(access) === -1) {
      setStatus("Invalid access selection for " + field.label + ".", "error");
      return;
    }
    var rowEntry = parseGroupRowOrderKey(fieldKey);
    if (rowEntry && (config.readOnlyFields.indexOf(rowEntry.fieldKey) !== -1 ||
      config.hiddenFields.indexOf(rowEntry.fieldKey) !== -1)) {
      var rowKeys = [];
      config.columnGroups.forEach(function (group) {
        group.memberOrder.forEach(function (member) {
          if (member.fieldKey === rowEntry.fieldKey && member.rowId) {
            var rowKey = getGroupRowOrderKey(member.fieldKey, member.rowId);
            if (rowKeys.indexOf(rowKey) === -1) rowKeys.push(rowKey);
          }
        });
      });
      config.order.forEach(function (orderKey) {
        var configuredRow = parseGroupRowOrderKey(orderKey);
        if (configuredRow && configuredRow.fieldKey === rowEntry.fieldKey &&
          rowKeys.indexOf(orderKey) === -1) {
          rowKeys.push(orderKey);
        }
      });
      [config.readOnlyFields, config.hiddenFields].forEach(function (entries) {
        var parentIndex = entries.indexOf(rowEntry.fieldKey);
        if (parentIndex === -1) return;
        entries.splice(parentIndex, 1);
        rowKeys.forEach(function (rowKey) {
          if (entries.indexOf(rowKey) === -1) entries.push(rowKey);
        });
      });
    }
    config.readOnlyFields = config.readOnlyFields.filter(function (key) {
      return key !== fieldKey;
    });
    config.hiddenFields = config.hiddenFields.filter(function (key) {
      return key !== fieldKey;
    });
    if (access === "Read-only") config.readOnlyFields.push(fieldKey);
    if (access === "Hidden") config.hiddenFields.push(fieldKey);
    renderOrder();
    renderColumnGroups();
    persistToField();
    setStatus(field.label + " is now " + access + ".");
  }

  $orderBody.on("change", ".access-select", updateAccessSetting);
  $groupsContainer.on("change", ".access-select", updateAccessSetting);

  /** Reorder members within one group and refresh both order displays and the saved preference. */
  function moveGroupMember(group, sourceIndex, targetIndex) {
    if (!group || sourceIndex < 0 || sourceIndex >= group.memberOrder.length ||
      targetIndex < 0 || targetIndex >= group.memberOrder.length ||
      sourceIndex === targetIndex) return;
    var moved = group.memberOrder.splice(sourceIndex, 1)[0];
    group.memberOrder.splice(targetIndex, 0, moved);
    renderOrder();
    renderColumnGroups();
    persistToField();
    setStatus("Moved " + getGroupMemberLabel(moved) + " within " + group.label + ".");
  }

  /** Provide one label path for whole fields and individual group rows. */
  function getGroupMemberLabel(member) {
    return getGroupRowLabel(member);
  }

  /** Give student group rows human-readable names. */
  function getGroupRowLabel(member) {
    var rowLabels = {
      generalDemoPageTRStreetApt: "Home Street / Apartment",
      generalDemoPageTRCityStateZip: "Home City / State / ZIP",
      generalDemoPageTRGeoCode: "Home Geocode",
      generalDemoPageTRArea: "Area/Neighborhood",
      generalDemoPageTRMailingStreetApt: "Mailing Street / Apartment",
      generalDemoPageTRMailingCityStateZip: "Mailing City / State / ZIP",
      generalDemoPageTRMailingGeoCode: "Mailing Geocode",
      generalDemoPageTRHomePhone: "Home Phone",
      generalDemoPageTRMobilePhone: "Mobile Phone",
      generalDemoPageTREthnicity: "Ethnicity",
      generalDemoPageTRRace: "Race",
      generalDemoPageTRSchedEthnicity: "Scheduling/Reporting Ethnicity",
      generalDemoPageTRFather: "Father",
      generalDemoPageTRFatherDayPhone: "Father's Day Phone",
      generalDemoPageTRFatherEmployer: "Father's Employer",
      generalDemoPageTRFatherHomePhone: "Father's Home Phone",
      generalDemoPageTRMother: "Mother",
      generalDemoPageTRMotherDayPhone: "Mother's Day Phone",
      generalDemoPageTRMotherEmployer: "Mother's Employer",
      generalDemoPageTRMotherHomePhone: "Mother's Home Phone",
      generalDemoPageTRGuardianship: "Guardianship",
      generalDemoPageTRGuardianEmail: "Guardian Email"
    };
    if (member && typeof member.rowId === "string") {
      var suffix = Object.keys(rowLabels).filter(function (rowId) {
        return member.rowId === rowId || member.rowId.slice(-rowId.length) === rowId;
      })[0];
      if (suffix) return rowLabels[suffix];
    }
    return member.rowId ? getFieldLabel(member.fieldKey) + " (" + member.rowId + ")" :
      getFieldLabel(member.fieldKey);
  }

  /**
   * Rebuild the group editor, including available members and each group's ordered rows.
   * Delegated handlers are attached to the stable container, so replaced child markup remains interactive.
   */
  function renderColumnGroups() {
    $groupsContainer.empty();
    config.columnGroups.forEach(function (group) {
      if (originalContactTypesDisabled && group.groupId === "group-oldguardianship") return;
      var fixedProviderGroup = group.providerGroup === true;
      var $section = $j("<section>")
        .addClass("column-group")
        .attr("data-group-id", group.groupId);
      var headerModeLabel = group.headerMode === "existing"
        ? "Use existing header row"
        : group.headerMode === "existingId"
          ? "Use existing header row ID: " + group.headerRowId
          : group.headerMode === "new"
            ? "Create a new header row"
            : "Unsupported header mode";
      var $title = $j("<h4>").text(group.label + " — " + headerModeLabel);
      var $removeGroup = $j("<button>")
        .attr("type", "button")
        .addClass("remove-column-group")
        .text("Remove group")
        .attr("aria-label", "Remove column group " + group.label)
        .prop("disabled", fixedProviderGroup);
      $section.append($title, $removeGroup);
      if (fixedProviderGroup) {
        $section.append($j("<p>").addClass("notice").text(
          "The provider defines this group's layout. Remove deletes the field mapping; remove all mappings to remove the group."));
      }

      var $layout = $j("<select>").addClass("group-layout")
        .attr("aria-label", "Layout for " + group.label);
      $layout.append($j("<option>").val("vertical").text("Vertical (header row)"));
      $layout.append($j("<option>").val("horizontal").text("Horizontal (header column)"));
      $layout.val(group.layout || "vertical").prop("disabled", fixedProviderGroup);
      if (fixedProviderGroup) $layout.attr("title", "Layout is defined by the provider plugin.");
      $section.append($j("<p>").append($j("<label>").text("Layout: ").append($layout)));

      var $memberSelect = $j("<select>").addClass("group-member-select");
      $memberSelect.prop("disabled", fixedProviderGroup);
      $memberSelect.append($j("<option>").val("").text("Select an ungrouped field"));
      getUnassignedFields().forEach(function (field) {
        $memberSelect.append($j("<option>").val(field.key).text(field.label));
      });
      var $addMember = $j("<button>")
        .attr("type", "button")
        .addClass("add-group-member")
        .text("Add column")
        .prop("disabled", fixedProviderGroup);
      $section.append($j("<p>").append($memberSelect, $addMember));

      var $table = $j("<table>").addClass("grid");
      $table.append("<thead><tr><th scope='col'>Order</th><th scope='col'>Column</th><th scope='col'>Access</th><th scope='col'>Allow Free-Form</th><th scope='col'>Action</th></tr></thead>");
      var $body = $j("<tbody>");
      group.memberOrder.forEach(function (member, index) {
        if (member.fieldKey === "LegalName" && !legalNameEnabled) return;
        if (member.fieldKey === "OldGuardianship" && originalContactTypesDisabled) return;
        var accessKey = member.rowId
          ? getGroupRowOrderKey(member.fieldKey, member.rowId)
          : member.fieldKey;
        var field = getOrderableField(accessKey);
        var memberLabel = getGroupMemberLabel(member);
        var $row = $j("<tr>")
          .attr("data-member-index", index)
          .attr("data-field-key", member.fieldKey);
        if (member.rowId) $row.attr("data-row-id", member.rowId);
        var $grabber = $j("<button>")
          .attr("type", "button")
          .addClass("group-member-grabber")
          .attr("draggable", "true")
          .attr("aria-label", "Drag to reorder " + memberLabel + " in " + group.label)
          .attr("title", "Drag to reorder; use Up or Down arrow keys when focused")
          .text("⠿");
        field.accessKey = accessKey;
        var $access = createAccessSelect(field);
        $row.append($j("<td>").append($grabber));
        $row.append($j("<td>").text(memberLabel));
        $row.append($j("<td>").append($access));
        $row.append(createFreeFormCell(field));
        var $removeMember = $j("<button>")
          .attr("type", "button")
          .addClass("remove-group-member")
          .text("Remove")
          .attr("aria-label", fixedProviderGroup ? "Remove mapping " + memberLabel :
            "Remove " + memberLabel + " from " + group.label);
        $row.append($j("<td>").append($removeMember));
        $body.append($row);
      });
      $table.append($body);
      $section.append($table);
      if (!group.members.length) {
        $section.append($j("<p>").addClass("notice").text("No columns in this group yet."));
      }
      $groupsContainer.append($section);
    });
    if (!config.columnGroups.length) {
      $groupsContainer.append($j("<p>").addClass("notice").text("No column groups defined."));
    }
  }

  // Delegate group actions because renderColumnGroups replaces the child elements on each update.
  $groupsContainer.on("change", ".group-layout", function () {
    var group = getGroupById($j(this).closest(".column-group").attr("data-group-id"));
    var layout = $j(this).val();
    if (!group || group.providerGroup === true || ["vertical", "horizontal"].indexOf(layout) === -1) return;
    group.layout = layout;
    persistToField();
    setStatus("Layout updated for " + group.label + ".");
  });

  $groupsContainer.on("click", ".add-group-member", function () {
    var $section = $j(this).closest(".column-group");
    var group = getGroupById($section.attr("data-group-id"));
    var selectedKey = $section.find(".group-member-select").val();
    if (!group || group.providerGroup === true || !selectedKey) return;
    // Detached child rows are restored with their row ID; whole fields use one member entry.
    var rowEntry = parseGroupRowOrderKey(selectedKey);
    if (rowEntry) {
      if (group.memberOrder.some(function (member) {
        return member.fieldKey === rowEntry.fieldKey && member.rowId === rowEntry.rowId;
      })) return;
      if (group.members.indexOf(rowEntry.fieldKey) === -1) group.members.push(rowEntry.fieldKey);
      if (!group.memberRowIds[rowEntry.fieldKey]) group.memberRowIds[rowEntry.fieldKey] = [];
      if (group.memberRowIds[rowEntry.fieldKey].indexOf(rowEntry.rowId) === -1) {
        group.memberRowIds[rowEntry.fieldKey].push(rowEntry.rowId);
      }
      group.memberOrder.push(rowEntry);
      config.order = config.order.filter(function (key) { return key !== selectedKey; });
    } else {
      if (getGroupedFieldKeys()[selectedKey]) return;
      group.members.push(selectedKey);
      group.memberOrder.push({ fieldKey: selectedKey });
      config.order = config.order.filter(function (key) { return key !== selectedKey; });
    }
    renderOrder();
    renderColumnGroups();
    persistToField();
    setStatus(getOrderableField(selectedKey).label + " added to " + group.label + ".");
  });

  // Removing a child row returns that row alone to the top-level order; whole-field removal returns the field.
  $groupsContainer.on("click", ".remove-group-member", function () {
    var $row = $j(this).closest("tr");
    var $section = $j(this).closest(".column-group");
    var group = getGroupById($section.attr("data-group-id"));
    var fieldKey = $row.attr("data-field-key");
    if (!group) return;
    if (group.providerGroup === true) {
      removeMapping(fieldKey);
      return;
    }
    var groupIndex = config.order.indexOf(getGroupOrderKey(group));
    var rowId = $row.attr("data-row-id");
    var removedLabel = getGroupMemberLabel({
      fieldKey: fieldKey,
      rowId: rowId
    });
    if (rowId) {
      group.memberOrder = group.memberOrder.filter(function (member) {
        return !(member.fieldKey === fieldKey && member.rowId === rowId);
      });
      var configuredRowIds = group.memberRowIds[fieldKey] || [];
      group.memberRowIds[fieldKey] = configuredRowIds.filter(function (memberRowId) {
        return memberRowId !== rowId;
      });
      if (!group.memberRowIds[fieldKey].length) {
        delete group.memberRowIds[fieldKey];
        group.members = group.members.filter(function (member) { return member !== fieldKey; });
      }
      var rowOrderKey = getGroupRowOrderKey(fieldKey, rowId);
      if (config.order.indexOf(rowOrderKey) === -1) {
        config.order.splice(groupIndex < 0 ? config.order.length : groupIndex + 1, 0, rowOrderKey);
      }
    } else {
      group.members = group.members.filter(function (member) { return member !== fieldKey; });
      group.memberOrder = group.memberOrder.filter(function (member) {
        return member.fieldKey !== fieldKey;
      });
      config.order.splice(groupIndex < 0 ? config.order.length : groupIndex + 1, 0, fieldKey);
    }
    removeEmptyMichiganGeneralGroup();
    renderOrder();
    renderColumnGroups();
    persistToField();
    setStatus(removedLabel + " removed from " + group.label + ".");
  });

  // Removing a seeded group records an opt-out so loading defaults does not recreate it.
  $groupsContainer.on("click", ".remove-column-group", function () {
    var group = getGroupById($j(this).closest(".column-group").attr("data-group-id"));
    if (!group || group.providerGroup === true) return;
    var isDeployedDefault = deployedColumnGroups.some(function (defaultGroup) {
      return defaultGroup.groupId === group.groupId;
    });
    if (isDeployedDefault && config.disabledDefaultGroups.indexOf(group.groupId) === -1) {
      config.disabledDefaultGroups.push(group.groupId);
    }
    var groupIndex = config.order.indexOf(getGroupOrderKey(group));
    config.order = config.order.filter(function (key) { return key !== getGroupOrderKey(group); });
    var returnedMembers = group.memberOrder.map(function (member) {
      return member.rowId
        ? getGroupRowOrderKey(member.fieldKey, member.rowId)
        : member.fieldKey;
    });
    config.order.splice.apply(config.order, [groupIndex < 0 ? config.order.length : groupIndex, 0].concat(returnedMembers));
    config.columnGroups = config.columnGroups.filter(function (candidate) {
      return candidate.groupId !== group.groupId;
    });
    renderOrder();
    renderColumnGroups();
    persistToField();
    setStatus("Removed " + group.label + "; its columns are back in the main order.");
  });

  // Group drag/drop is scoped to the same group ID so rows cannot be dragged between groups.
  $groupsContainer.on("dragstart", ".group-member-grabber", function (event) {
    var dataTransfer = event.originalEvent && event.originalEvent.dataTransfer;
    if (!dataTransfer) return;
    var $row = $j(this).closest("tr");
    dataTransfer.effectAllowed = "move";
    dataTransfer.setData("text/plain", $row.attr("data-member-index"));
    dataTransfer.setData("application/x-iisd-group", $j(this).closest(".column-group").attr("data-group-id"));
    $row.addClass("dragging");
  });

  $groupsContainer.on("dragover", ".column-group tbody tr", function (event) {
    event.preventDefault();
    var dataTransfer = event.originalEvent.dataTransfer;
    var groupId = $j(this).closest(".column-group").attr("data-group-id");
    if (dataTransfer && dataTransfer.getData("application/x-iisd-group") === groupId) {
      dataTransfer.dropEffect = "move";
      $j(this).addClass("drag-target");
    }
  });

  $groupsContainer.on("dragleave", ".column-group tbody tr", function () {
    $j(this).removeClass("drag-target");
  });

  $groupsContainer.on("drop", ".column-group tbody tr", function (event) {
    event.preventDefault();
    var dataTransfer = event.originalEvent.dataTransfer;
    var groupId = $j(this).closest(".column-group").attr("data-group-id");
    if (!dataTransfer || dataTransfer.getData("application/x-iisd-group") !== groupId) return;
    var sourceIndex = parseInt(dataTransfer.getData("text/plain"), 10);
    var targetIndex = parseInt($j(this).attr("data-member-index"), 10);
    if (isNaN(sourceIndex) || isNaN(targetIndex)) return;
    moveGroupMember(getGroupById(groupId), sourceIndex, targetIndex);
  });

  $groupsContainer.on("dragend", ".group-member-grabber", function () {
    $groupsContainer.find("tr").removeClass("dragging drag-target");
  });

  // Provide keyboard reordering equivalent to drag-and-drop for accessibility.
  $groupsContainer.on("keydown", ".group-member-grabber", function (event) {
    var keyCode = event.which || event.keyCode;
    if (keyCode !== 38 && keyCode !== 40) return;
    event.preventDefault();
    var $section = $j(this).closest(".column-group");
    var group = getGroupById($section.attr("data-group-id"));
    var sourceIndex = parseInt($j(this).closest("tr").attr("data-member-index"), 10);
    var targetIndex = sourceIndex + (keyCode === 38 ? -1 : 1);
    if (!group || targetIndex < 0 || targetIndex >= group.memberOrder.length) return;
    moveGroupMember(group, sourceIndex, targetIndex);
    $groupsContainer.find(".column-group").filter(function () {
      return $j(this).attr("data-group-id") === group.groupId;
    }).find(".group-member-grabber").eq(targetIndex).trigger("focus");
  });

  // Validate user-entered headers before creating a group; duplicate exact-text targets are ambiguous.
  $j("#add-column-group").on("click", function () {
    var label = $j("#new-group-label").val().trim();
    var headerMode = $j("#new-group-header-mode").val();
    var headerRowId = $j("#new-group-header-id").val().trim();
    if (!label) {
      setStatus("Enter the visible header text for the column group.", "warning");
      return;
    }
    if (headerMode === "existingId" && !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(headerRowId)) {
      setStatus("Enter a valid existing header row ID.", "warning");
      return;
    }
    if (headerMode === "existing" && config.columnGroups.some(function (group) {
      return group.headerMode === "existing" && group.label.toLowerCase() === label.toLowerCase();
    })) {
      setStatus("A group already uses that existing header row.", "warning");
      return;
    }
    addColumnGroup(label, headerMode);
    var addedGroup = config.columnGroups[config.columnGroups.length - 1];
    if (headerMode === "existingId") addedGroup.headerRowId = headerRowId;
    renderOrder();
    renderColumnGroups();
    persistToField();
    $j("#new-group-label").val("");
    $j("#new-group-header-id").val("");
    setStatus("Column group added. Add columns to it, then save configuration.");
  });

  // Top-level order drag/drop uses row indices captured from the freshly rendered order list.
  $orderBody.on("dragstart", ".order-grabber", function (event) {
    var originalEvent = event.originalEvent;
    var dataTransfer = originalEvent && originalEvent.dataTransfer;
    var $row = $j(this).closest("tr");
    if (!dataTransfer) return;
    dataTransfer.effectAllowed = "move";
    dataTransfer.setData("text/plain", $row.attr("data-order-index"));
    $row.addClass("dragging");
  });

  $orderBody.on("dragover", "tr", function (event) {
    event.preventDefault();
    if (event.originalEvent.dataTransfer) {
      event.originalEvent.dataTransfer.dropEffect = "move";
    }
    $j(this).addClass("drag-target");
  });

  $orderBody.on("dragleave", "tr", function () {
    $j(this).removeClass("drag-target");
  });

  $orderBody.on("drop", "tr", function (event) {
    event.preventDefault();
    var sourceIndex = parseInt(event.originalEvent.dataTransfer.getData("text/plain"), 10);
    var targetIndex = parseInt($j(this).attr("data-order-index"), 10);
    if (isNaN(sourceIndex) || isNaN(targetIndex)) return;
    moveOrderItem(sourceIndex, targetIndex);
  });

  $orderBody.on("dragend", ".order-grabber", function () {
    $orderBody.find("tr").removeClass("dragging drag-target");
  });

  // Arrow-key handling provides a non-pointer alternative to reordering the main list.
  $orderBody.on("keydown", ".order-grabber", function (event) {
    var keyCode = event.which || event.keyCode;
    if (keyCode !== 38 && keyCode !== 40) return;
    event.preventDefault();
    var sourceIndex = parseInt($j(this).closest("tr").attr("data-order-index"), 10);
    var targetIndex = sourceIndex + (keyCode === 38 ? -1 : 1);
    if (targetIndex < 0 || targetIndex >= config.order.length) return;
    moveOrderItem(sourceIndex, targetIndex);
    $orderBody.find(".order-grabber").eq(targetIndex).trigger("focus");
  });

  function removeMapping(mappingKey) {
    var removed = config.additionalFields.filter(function (field) {
      return getMappingOrderKey(field) === mappingKey;
    })[0];
    if (!removed) return;
    config.additionalFields = config.additionalFields.filter(function (field) {
      return getMappingOrderKey(field) !== mappingKey;
    });
    function keepOtherFields(key) {
      var rowEntry = parseGroupRowOrderKey(key);
      return key !== mappingKey && (!rowEntry || rowEntry.fieldKey !== mappingKey);
    }
    config.order = config.order.filter(keepOtherFields);
    config.readOnlyFields = config.readOnlyFields.filter(keepOtherFields);
    config.hiddenFields = config.hiddenFields.filter(keepOtherFields);
    config.columnGroups.forEach(function (group) {
      group.members = group.members.filter(function (member) { return member !== mappingKey; });
      group.memberOrder = group.memberOrder.filter(function (member) { return member.fieldKey !== mappingKey; });
      delete group.memberRowIds[mappingKey];
    });
    config.columnGroups = config.columnGroups.filter(function (group) {
      if (group.providerGroup !== true || group.members.length) return true;
      config.order = config.order.filter(function (key) { return key !== getGroupOrderKey(group); });
      return false;
    });
    removeEmptyMichiganGeneralGroup();
    renderOrder();
    renderColumnGroups();
    renderExtensionCatalog();
    persistToField();
    setStatus(removed.label + " removed. Save configuration to keep it.");
  }

  /** Render supported fields with an action to add each to configured mappings. */
  function renderExtensionCatalog() {
    $catalogBody.empty();
    studentFields.concat(extensionFields).forEach(function (field) {
      var source = field.source || "extension";
      var builtInKey = teacherDefinition ? teacherDefinition.builtInKey(field) : "";
      function isAdded() {
        if (builtInKey) return config.order.indexOf(builtInKey) !== -1 || config.order.some(function (key) {
          var row = parseGroupRowOrderKey(key);
          return row && row.fieldKey === builtInKey;
        }) ||
          config.columnGroups.some(function (group) { return group.members.indexOf(builtInKey) !== -1; });
        return config.additionalFields.some(function (mapping) {
          return mapping.source === source && mapping.field.toLowerCase() === field.field.toLowerCase() &&
            (source === "student" || mapping.table.toLowerCase() === field.table.toLowerCase() ||
              mapping.table.toLowerCase() === field.dbTableName.toLowerCase());
        });
      }
      var $row = $j("<tr>");
      [field.label + " (" + field.field + ")", field.source === "student" ? "Students" : field.table,
        field.coreTable, field.alternateCoreTable].forEach(function (value) {
        $row.append($j("<td>").text(value));
      });

      var $add = $j("<button>")
        .attr("type", "button")
        .text(builtInKey && isAdded() ? "Included in page" : "Add to mappings")
        .prop("disabled", isAdded())
        .on("click", function () {
          if (isAdded()) {
            setStatus(field.label + " is already in the additional mappings.", "warning");
            return;
          }

          if (builtInKey) {
            config.order.push(builtInKey);
            if (config.readOnlyFields.indexOf(builtInKey) === -1) config.readOnlyFields.push(builtInKey);
            renderOrder();
            renderColumnGroups();
            renderExtensionCatalog();
            persistToField();
            setStatus(field.label + " added. Save configuration to keep it.");
            return;
          }
          var providerGroup = window.IISDRegistrations &&
            window.IISDRegistrations.findProviderGroup(definition, field);
          var existingGroup = providerGroup && getGroupById(providerGroup.id);
          if (existingGroup && (existingGroup.providerGroup !== true ||
            existingGroup.headerRowId !== providerGroup.containerId ||
            existingGroup.layout !== "horizontal")) {
            setStatus("The provider group " + providerGroup.label + " conflicts with an existing group.", "error");
            return;
          }
          var mapping = {
            label: field.label,
            field: field.field,
            source: source,
            table: field.table,
            coreTable: field.coreTable,
            alternateCoreTable: field.alternateCoreTable,
            joinKey: source === "extension" ? "DCID" : "",
            writeBack: ""
          };
          addMapping(mapping);
          if (providerGroup) addProviderMapping(providerGroup, mapping);
          addMichiganGeneralMappingsToGroup();
          renderOrder();
          renderColumnGroups();
          $add.prop("disabled", true);
          persistToField();
          setStatus(field.label + " added. Save configuration to keep it.");
        });
      $row.append($j("<td>").append($add));
      $catalogBody.append($row);
    });
  }

  function addSubmitButton() {
    var prefix = "submit:submit-" + new Date().getTime() + "-";
    var sequence = 1;
    while (config.order.indexOf(prefix + sequence) !== -1) sequence += 1;
    var key = prefix + sequence;
    config.order.push(key);
    renderOrder();
    persistToField();
    setStatus("Submit button added. Move it into position and save configuration.");
  }
  $j("#add-submit-button").on("click", addSubmitButton);

  $legalNameEnabled.on("change", function () {
    legalNameEnabled = $j(this).prop("checked") === true;
    renderOrder();
    renderColumnGroups();
  });

  function enableLegacyGuardianshipGroup() {
    config.disabledDefaultGroups = config.disabledDefaultGroups.filter(function (groupId) {
      return groupId !== "group-oldguardianship";
    });
    mergeDeployedColumnGroups(config, ["group-oldguardianship"]);
  }

  $disableOriginalContactTypes.on("change", function () {
    originalContactTypesDisabled = $j(this).prop("checked") === true;
    if (!originalContactTypesDisabled && releaseDefaultsLoaded) enableLegacyGuardianshipGroup();
    renderOrder();
    renderColumnGroups();
  });

  $j("#reset-config").on("click", function () {
    if (!releaseDefaultsLoaded) {
      setStatus("Release defaults are unavailable; the configuration was not reset.", "error");
      return;
    }
    if (!window.confirm("Reset the student " + (transferDefinition ? "transfer" : emergencyDefinition ? "emergency" : "demographics") +
      " field configuration to this release's defaults and save it?")) return;
    config = makeDefaultConfig();
    legalNameEnabled = false;
    $legalNameEnabled.prop("checked", false);
    mergeDeployedColumnGroups(config);
    renderColumnGroups();
    renderOrder();
    renderExtensionCatalog();
    persistToField();
    $form.trigger("submit");
  });

  // Persist one final snapshot on submit, even if the last interaction did not trigger a render.
  $form.on("submit", function (event) {
    if (!settingsInitialized) {
      event.preventDefault();
      setStatus("Student settings are still loading; wait before saving.", "warning");
      return;
    }
    persistToField();
    if (!isDemographics) return;
    legalNameEnabled = $legalNameEnabled.prop("checked") === true;
    var $uncheckedLegalName = $form.find("#student-legal-name-disabled");
    if (legalNameEnabled) {
      $uncheckedLegalName.remove();
    } else if (!$uncheckedLegalName.length) {
      $j("<input>", {
        id: "student-legal-name-disabled",
        type: "hidden",
        name: "[pref]PSSR_StuCoreFields_LegalNameEnabled",
        value: "0"
      }).appendTo($form);
    }
    var $enabledOriginalContactTypes = $form.find("#disabled-original-contact-types");
    if (originalContactTypesDisabled) {
      $enabledOriginalContactTypes.remove();
    } else if (!$enabledOriginalContactTypes.length) {
      $j("<input>", {
        id: "disabled-original-contact-types",
        type: "hidden",
        name: "[pref]disable_original_contact_types",
        value: "0"
      }).appendTo($form);
    }
  });

  // Only an empty preference receives defaults automatically; saved preferences change on explicit reset.
  config = teacherDefinition ? makeDefaultConfig() : readConfig();
  if (!window.IISDRegistrations) {
    window.IISDConfigurationTransfer.setStatus($j("#registration-status"),
      "Registration loader is unavailable; only built-in fields are shown.", "error");
    console.error("IISD Student: registration loader could not be loaded.");
    if (teacherDefinition && hasSavedConfiguration) {
      setStatus("The saved teacher configuration cannot be loaded without registrations.", "error");
      return;
    }
    loadReleaseDefaults();
  } else {
    var registrationPage = isTeacher504 ? "teacher-student-504" :
      teacherDefinition ? "teacher-student-demo" : transferDefinition ? "student-edittransfer1" :
      (emergencyDefinition ? "student-emergency" : "student-demographics");
    window.IISDRegistrations.load($j, registrationPage, definition, config.additionalFields, function (errors, manifests) {
      if (teacherDefinition) {
        if (errors.length) {
          setStatus("Teacher registration metadata could not be refreshed: " + errors.join(" ") +
            " Changes cannot be saved until registrations load successfully.", "error");
          return;
        }
        $j(isTeacher504 ? "#iisd-teacher-504-registration-value" : "#iisd-teacher-registration-value").val(JSON.stringify({
          version: 1,
          manifests: manifests.filter(function (entry) { return !!entry.data.pages[registrationPage]; })
        }));
      }
      if (teacherDefinition && hasSavedConfiguration) {
        try {
          config = readConfig(true);
        } catch (error) {
          console.error("IISD Teacher Student Demographics: saved configuration could not be loaded.", error);
          setStatus("The saved teacher configuration could not be loaded: " + error.message, "error");
          return;
        }
      } else if (!hasSavedConfiguration) config = makeDefaultConfig();
      else normalizeRegisteredMappings(config.additionalFields);
      if (teacherDefinition && config.additionalFields.some(function (mapping) {
        var catalog = mapping.source === "student" ? studentFields : extensionFields;
        if (mapping.source !== "student" && mapping.source !== "extension") return false;
        return !catalog.some(function (field) {
          return field.field.toLowerCase() === mapping.field.toLowerCase() &&
            (mapping.source !== "extension" || field.table.toLowerCase() === mapping.table.toLowerCase() ||
              field.dbTableName.toLowerCase() === mapping.table.toLowerCase());
        });
      })) errors.push("One or more saved teacher fields are missing their registrations.");
      window.IISDRegistrations.applyProviderGroupLayouts(definition, config);
      window.IISDConfigurationTransfer.setStatus($j("#registration-status"),
        errors.length ? "Registration: " + errors.join(" ") : "", "warning");
      loadReleaseDefaults();
    });
  }
  function loadReleaseDefaults() {
    var defaultsRequest = !isDemographics
      ? $j.Deferred().resolve({ groups: [] }).promise()
      : $j.getJSON("/admin/iisd_configuration/student-demographics-default-column-groups.json?v=26.12.170");
    defaultsRequest
      .done(function (defaultsConfig) {
        // Validate the fetched defaults independently; a malformed optional file should not
        // invalidate the administrator's saved field order or mappings.
        if (!defaultsConfig || !Array.isArray(defaultsConfig.groups)) {
          setStatus("Default column-group configuration is invalid; configured defaults were not loaded.", "warning");
          return;
        }
        deployedColumnGroups = defaultsConfig.groups.filter(function (group) {
          var validHeader = group && (
            (group.headerMode === "existing" && typeof group.label === "string" && group.label.trim()) ||
            (group.headerMode === "new" && typeof group.label === "string" && group.label.trim()) ||
            ((group.headerMode === "existingId" || !group.headerMode) &&
              typeof group.headerRowId === "string" &&
              /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(group.headerRowId))
          );
          return group && typeof group.groupId === "string" &&
            /^group-[A-Za-z0-9_-]+$/.test(group.groupId) &&
            typeof group.label === "string" && group.label.trim() &&
            validHeader &&
            (typeof group.layout === "undefined" || ["vertical", "horizontal"].indexOf(group.layout) !== -1) &&
            Array.isArray(group.members) &&
            group.members.every(function (member) {
              var configuredRowIds = member && (
                Array.isArray(member.rowIds) ? member.rowIds :
                  (typeof member.rowId === "string" ? [member.rowId] : [])
              );
              return member && typeof member.fieldKey === "string" &&
                configuredRowIds.every(function (rowId) {
                  return typeof rowId === "string" &&
                    /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(rowId);
                });
                deployedColumnGroups.forEach(function (group) {
                  group.members.forEach(function (member) {
                    var defaultMapping = defaultExtensionMappings.filter(function (entry) {
                      return member.fieldKey === getMappingOrderKey(entry);
                    })[0];
                    if (!defaultMapping) return;
                    var actual = config.additionalFields.filter(function (entry) {
                      return entry.source === "extension" && entry.table.toLowerCase() === defaultMapping.table.toLowerCase() &&
                        entry.field.toLowerCase() === defaultMapping.field.toLowerCase();
                    })[0];
                    if (actual) member.fieldKey = getMappingOrderKey(actual);
                  });
                });
            });
        });
        if (!hasSavedConfiguration) mergeDeployedColumnGroups(config);
        else if (isDemographics && !originalContactTypesDisabled) enableLegacyGuardianshipGroup();
        releaseDefaultsLoaded = true;
        $j("#reset-config").prop("disabled", false);
      })
      .fail(function () {
        // Saved configuration remains usable when the optional deployment defaults are unavailable.
        setStatus("Default column-group configuration could not be loaded.", "warning");
      })
      .always(function () {
        // Render and persist after either outcome so the hidden preference reflects normalized state.
        renderColumnGroups();
        renderOrder();
        renderExtensionCatalog();
        persistToField();
        settingsInitialized = true;
        $initiallyEnabledInputs.prop("disabled", false);
        window.IISDConfigurationTransfer.setup($j, {
          type: isTeacher504 ? "teacher-student-504" :
            teacherDefinition ? "teacher-student-demo" :
            transferDefinition ? "student-edittransfer1" : emergencyDefinition ? "student-emergency" : "student",
          getConfig: function () { return config; },
          validateConfig: function (value) {
            if (teacherDefinition) value = teacherDefinition.migrateLegacyConfig(value);
            window.IISDConfigurationTransfer.validateConfig(value,
              isTeacher504 ? "teacher-student-504" :
                teacherDefinition ? "teacher-student-demo" :
                transferDefinition ? "student-edittransfer1" : emergencyDefinition ? "student-emergency" : "student",
              validMapping, validColumnGroup);
            var previous = $configField.val();
            try {
              $configField.val(JSON.stringify(value));
              var imported = readConfig(true);
              if (window.IISDRegistrations) {
                window.IISDRegistrations.applyProviderGroupLayouts(definition, imported);
              }
              return imported;
            } finally {
              $configField.val(previous);
            }
          },
          applyConfig: function (value, legalName) {
            config = value;
            $legalNameEnabled.prop("checked", legalName);
            legalNameEnabled = legalName;
            renderColumnGroups();
            renderOrder();
            renderExtensionCatalog();
            persistToField();
            setStatus("Imported configuration is ready to save.");
            $form.trigger("submit");
          }
        });
      });
  }
});
