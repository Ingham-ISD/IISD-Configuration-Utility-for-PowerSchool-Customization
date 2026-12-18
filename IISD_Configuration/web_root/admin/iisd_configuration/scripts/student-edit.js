// Use PowerSchool's RequireJS-provided jQuery rather than assuming a global `$`.
require(["jquery"], function ($j) {
  "use strict";

  // Wait for the page DOM, then briefly defer work so PowerSchool's dynamic form is ready.
  $j(function () {
    $j("#iisd-student-district-of-residence, #iisd-student-oper-isdesa, #iisd-student-resident-county, #iisd-student-resident-membership, " +
      "#iisd-student-learning-setting, #iisd-student-pupil-code, #def-ethnicIndian, #def-ethnicAsian, " +
      "#def-ethnicBlack, #def-ethnicPacific, #def-ethnicWhite, #def-ethnicHispanic").each(function () {
      var $select = $j(this);
      $select.val($j.trim($select.attr("data-current") || ""));
    });

    $j("body").delay(250).queue(function (next) {
      var $transferConfig = $j("#iisd-student-edittransfer1-config");
      var $emergencyConfig = $j("#iisd-student-emergency-config");
      var $teacherConfig = $j("#iisd-teacher-student-demo-config");
      var $teacher504Config = $j("#iisd-teacher-student-504-config");
      var $activeTeacherConfig = $teacher504Config.length ? $teacher504Config : $teacherConfig;
      var transferDefinition = $transferConfig.length ? window.IISDTransferDefinition : null;
      var emergencyDefinition = $emergencyConfig.length ? window.IISDEmergencyDefinition : null;
      var teacherDefinition = $teacherConfig.length ? window.IISDTeacherStudentDemoDefinition : null;
      if ($teacher504Config.length) {
        teacherDefinition = window.IISDTeacherStudent504Definition;
      }
      if ($teacherConfig.length) {
        $j("#iisd-teacher-student-demo-templates select[data-current]").each(function () {
          var $select = $j(this);
          var current = $select.attr("data-current") || "";
          if (!$select.find("option").filter(function () { return $j(this).val() === current; }).length) {
            $select.append($j("<option>").val(current).text(current));
          }
          $select.val(current);
        });
      }
      var demographicsDefinition = $transferConfig.length || $emergencyConfig.length || $teacherConfig.length || $teacher504Config.length
        ? null : window.IISDStudentDemographicsDefinition;
      if (($transferConfig.length && !transferDefinition) || ($emergencyConfig.length && !emergencyDefinition) ||
        ($teacherConfig.length && (!teacherDefinition || !window.IISDTeacherStudentDemoRows)) ||
        ($teacher504Config.length && !teacherDefinition) ||
        (!$transferConfig.length && !$emergencyConfig.length && !$teacherConfig.length && !$teacher504Config.length && !demographicsDefinition)) {
        console.error("IISD Student: page definition could not be loaded.");
        if ($teacherConfig.length) $j(".iisd-extension-templates").remove();
        next();
        return;
      }
      var configValue = $teacher504Config.length ? $teacher504Config.val() :
        teacherDefinition ? $teacherConfig.val() : transferDefinition ? $transferConfig.val() :
        emergencyDefinition ? $emergencyConfig.val() : $j("#iisd-student-edit-config").val();
      if (typeof configValue !== "string") {
        console.warn("IISD Student Edit: configuration element was not found.");
        next();
        return;
      }

      var config;
      var hasSavedConfiguration = configValue.trim().length > 0;
      try {
        config = JSON.parse(configValue.trim() || "{}");
        if (!config || typeof config !== "object" || Array.isArray(config)) {
          throw new Error("Configuration must be an object.");
        }
      } catch (error) {
        console.error("IISD Student Edit: saved configuration is not valid JSON.", error);
        if (teacherDefinition) {
          $activeTeacherConfig.after($j("<p>").addClass("feedback-error").attr("role", "alert").text(
            "The saved teacher configuration is invalid. Contact an administrator."));
          $j(".iisd-extension-templates").remove();
        }
        next();
        return;
      }

      var defaultExtensionMappings = demographicsDefinition ? demographicsDefinition.defaultExtensionMappings : [];
      if (!hasSavedConfiguration) {
        config = (teacherDefinition || transferDefinition || emergencyDefinition || demographicsDefinition).makeDefaultConfig();
      } else {
        if (!Array.isArray(config.additionalFields)) config.additionalFields = [];
        if (!Array.isArray(config.order)) config.order = [];
      }

      function styleStudentGroup(rows, headers) {
        var visibleRows = rows.filter(function ($row) { return $row.css("display") !== "none"; });
        visibleRows.forEach(function ($row, rowIndex) {
          var $cells = $row.children("td, th");
          var isHeader = headers.some(function ($header) { return $header[0] === $row[0]; });
          if (isHeader) {
            $cells.first().css("padding-left", "");
          } else {
            $cells.first().css("padding-left", "2em");
          }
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

      /**
       * Merge deployment-provided groups into the preference without overwriting user groups.
       * Invalid IDs/member row selectors are ignored so a bad defaults file cannot create unsafe selectors.
       */
      function applyDeployedColumnGroups(defaultsConfig) {
        if (!defaultsConfig || !Array.isArray(defaultsConfig.groups)) {
          console.warn("IISD Student Edit: default column-group configuration is invalid.");
          return;
        }
        defaultsConfig.groups.forEach(function (group) {
          if (!group || !Array.isArray(group.members)) return;
          group.members.forEach(function (member) {
            if (!member) return;
            var defaultMapping = defaultExtensionMappings.filter(function (entry) {
              return member.fieldKey === "mapping:" + entry.orderId;
            })[0];
            if (!defaultMapping) return;
            var actual = config.additionalFields.filter(function (entry) {
              return entry && entry.source === "extension" && typeof entry.table === "string" &&
                typeof entry.field === "string" && entry.table.toLowerCase() === defaultMapping.table.toLowerCase() &&
                entry.field.toLowerCase() === defaultMapping.field.toLowerCase();
            })[0];
            if (actual && actual.orderId) member.fieldKey = "mapping:" + actual.orderId;
          });
        });
        var groups = Array.isArray(config.columnGroups) ? config.columnGroups : [];
        var disabledGroups = Array.isArray(config.disabledDefaultGroups)
          ? config.disabledDefaultGroups
          : [];
        var order = Array.isArray(config.order) ? config.order : [];
        defaultsConfig.groups.forEach(function (defaultGroup) {
          if (!defaultGroup || typeof defaultGroup.groupId !== "string" ||
            !/^group-[A-Za-z0-9_-]+$/.test(defaultGroup.groupId) ||
            typeof defaultGroup.label !== "string" ||
            !((defaultGroup.headerMode === "existing" && defaultGroup.label.trim()) ||
              (defaultGroup.headerMode === "new" && defaultGroup.label.trim()) ||
              ((defaultGroup.headerMode === "existingId" || !defaultGroup.headerMode) &&
                typeof defaultGroup.headerRowId === "string" &&
                /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(defaultGroup.headerRowId))) ||
            (typeof defaultGroup.layout !== "undefined" &&
              ["vertical", "horizontal"].indexOf(defaultGroup.layout) === -1) ||
            !Array.isArray(defaultGroup.members) ||
            disabledGroups.indexOf(defaultGroup.groupId) !== -1) return;
          var existingGroup = groups.find(function (group) {
            return group && group.groupId === defaultGroup.groupId;
          });
          // A saved group is authoritative, including intentionally removed members.
          if (existingGroup) return;
          
          var members = [];
          var memberRowIds = {};
          defaultGroup.members.forEach(function (member) {
            if (!member || typeof member.fieldKey !== "string" ||
              (member.fieldKey.indexOf("mapping:") === 0 && !config.additionalFields.some(function (mapping) {
                return mapping && "mapping:" + mapping.orderId === member.fieldKey;
              })) ||
              groups.some(function (group) {
                return group && Array.isArray(group.members) && group.members.indexOf(member.fieldKey) !== -1;
              }) ||
              (typeof member.rowIds !== "undefined" &&
                (!Array.isArray(member.rowIds) || !member.rowIds.every(function (rowId) {
                  return typeof rowId === "string" &&
                    /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(rowId);
                }))) ||
              (typeof member.rowId !== "undefined" &&
                (typeof member.rowId !== "string" ||
                  !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(member.rowId)))) return;
            members.push(member.fieldKey);
            if (Array.isArray(member.rowIds)) memberRowIds[member.fieldKey] = member.rowIds;
            else if (typeof member.rowId === "string") memberRowIds[member.fieldKey] = [member.rowId];
          });
          if (!members.length && defaultGroup.members.some(function (member) {
            return member && typeof member.fieldKey === "string" && member.fieldKey.indexOf("mapping:") === 0;
          })) return;
          var group = {
            groupId: defaultGroup.groupId,
            label: defaultGroup.label,
            headerMode: defaultGroup.headerMode || "existingId",
            members: members,
            memberRowIds: memberRowIds,
            memberOrder: []
          };
          if (defaultGroup.layout) group.layout = defaultGroup.layout;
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
          if (defaultGroup.headerRowId) group.headerRowId = defaultGroup.headerRowId;
          // Replace the members with their group at the earliest prior member position;
          // when none were ordered yet, append the group instead of guessing a position.
          var memberPositions = members.map(function (member) {
            return order.indexOf(member);
          }).filter(function (index) { return index !== -1; });
          var insertAt = memberPositions.length
            ? Math.min.apply(Math, memberPositions)
            : order.length;
          order = order.filter(function (key) { return members.indexOf(key) === -1; });
          order.splice(insertAt, 0, "group:" + group.groupId);
          groups.push(group);
        });
        config.columnGroups = groups;
        config.order = order;
      }

      /**
       * Resolve configured fields/groups to rows, create explicitly requested group headers,
       * and reorder those rows.
       * Unmatched rows are left in place rather than removed from the PowerSchool form.
       */
      function applyStudentPageChanges() {
        // Row IDs are the most stable locator on the edit page; validation keys below
        // provide a fallback for page versions that render different IDs.
        var rowIds = demographicsDefinition ? demographicsDefinition.rowIds : {};
        var validationKeys = demographicsDefinition ? demographicsDefinition.validationKeys : {};

        var mappings = Array.isArray(config.additionalFields) ? config.additionalFields : [];
        var mappingRows = {};
        var providerRows = {};
        var providerErrors = {};
        var pageDefinition = teacherDefinition || transferDefinition || emergencyDefinition || demographicsDefinition;
        var teacherRows;
        if (teacherDefinition && !$teacher504Config.length) {
          try {
            teacherRows = window.IISDTeacherStudentDemoRows.locate($j, teacherDefinition);
          } catch (error) {
            console.error("IISD Teacher Student Demographics: " + error.message);
            $teacherConfig.after($j("<p>").addClass("feedback-error").attr("role", "alert").text(
              "Teacher demographics fields could not be located. Contact an administrator."));
            $j(".iisd-extension-templates").remove();
            return;
          }
          teacherDefinition.teacherFields.forEach(function (field) {
            if (field.rowId) teacherRows.body.append(teacherRows.rows[field.key].detach());
          });
        }
        var $anchorRow = $teacher504Config.length ? $j("#iisd-configuration-table") :
          teacherRows ? teacherRows.anchor : transferDefinition ? $j("#fieldEntryDate").closest("tr") :
          emergencyDefinition ? $j("#emergencyPageTREmergContact1") : $j("#generalDemoPageTRLastFirst");
        if ($teacher504Config.length && ($anchorRow.length !== 1 || !$anchorRow.is("table"))) {
          console.error("IISD Teacher Student 504: the target table is missing or duplicated.");
          $activeTeacherConfig.after($j("<p>").addClass("feedback-error").attr("role", "alert").text(
            "The 504 field table could not be found. Contact an administrator."));
          return;
        }
        var $studentTable = $anchorRow.is("table") ? $anchorRow : $anchorRow.closest("table");
        var $studentTableBody = $anchorRow.is("table")
          ? ($studentTable.children("tbody").first().length ? $studentTable.children("tbody").first() :
            $j("<tbody>").appendTo($studentTable))
          : $anchorRow.closest("tbody");
        $studentTableBody.children("tr").children("td, th").css({
          "padding-left": "",
          "border-top": "",
          "border-bottom": "",
          "border-left": "",
          "border-right": ""
        });
        var teacherAnchor = teacherRows ? document.createComment("IISD teacher field order") : null;
        if (teacherAnchor) $anchorRow.before(teacherAnchor);
        function getTransferDistrictHeaders() {
          return $studentTableBody.children("tr").filter(isHeaderRow).filter(function () {
            return /\b(?:gaining|losing|loosing)\s+district\b/i.test($j(this).text());
          });
        }
        function isTransferDistrictGroupUnavailable(group) {
          return Array.isArray(group.members) && group.members.every(function (fieldKey) {
            return transferDefinition.fields.some(function (field) {
              return field[0] === fieldKey && field[3] &&
                !$j("[id='" + field[2].substring(1) + "']").length;
            });
          });
        }
        function getInvalidTransferFields() {
          var transferRows = [];
          return transferDefinition.fields.filter(function (field) {
            var $controls = $j("[id='" + field[2].substring(1) + "']");
            if (!$controls.length && field[3]) return false;
            var $row = $controls.closest("tr");
            if ($controls.length !== 1 || $row.length !== 1 ||
              !$row.parent().is($studentTableBody) || transferRows.indexOf($row[0]) !== -1) return true;
            transferRows.push($row[0]);
            return false;
          });
        }
        function getInvalidEmergencyFields() {
          return emergencyDefinition.fields.filter(function (field) {
            var $rows = $j("[id='" + field[2].substring(1) + "']").filter("tr");
            return $rows.length !== 1 || !$rows.parent().is($studentTableBody);
          });
        }
        if (transferDefinition && (!$anchorRow.length || !$studentTableBody.length)) {
          console.error("IISD Student Current Enrollment: the Entry Date row or its table body was not found.");
          return;
        }
        if (transferDefinition) {
          var invalidFields = getInvalidTransferFields();
          if (invalidFields.length) {
            console.error("IISD Student Current Enrollment: fields were missing, duplicated, or outside the enrollment table:",
              invalidFields.map(function (field) { return field[0]; }).join(", "));
            return;
          }
          var districtGroup = (Array.isArray(config.columnGroups) ? config.columnGroups : []).some(function (group) {
            return group && group.groupId === "group-transfer-district" && group.headerMode === "existing" &&
              !isTransferDistrictGroupUnavailable(group);
          });
          if (districtGroup && getTransferDistrictHeaders().length !== 1) {
            console.error("IISD Student Current Enrollment: expected one Gaining or Loosing District header; no changes were applied.");
            return;
          }
        }
        if (emergencyDefinition) {
          var invalidEmergencyFields = getInvalidEmergencyFields();
          if (!$studentTableBody.length || invalidEmergencyFields.length) {
            console.error("IISD Student Medical Contacts: rows were missing, duplicated, or outside the medical contacts table:",
              invalidEmergencyFields.map(function (field) { return field[0]; }).join(", "));
            return;
          }
        }

        /** Resolve a mapping order key to its normalized saved mapping. */
        function getMappingByOrderKey(orderKey) {
          if (typeof orderKey !== "string" || orderKey.indexOf("mapping:") !== 0) return null;
          var orderId = orderKey.substring("mapping:".length);
          for (var index = 0; index < mappings.length; index += 1) {
            if (mappings[index] && mappings[index].orderId === orderId) return mappings[index];
          }
          return null;
        }

        /** Parse a row-level group order key; reject malformed row IDs before using them as selectors. */
        function getGroupRowOrderEntry(orderKey) {
          if (typeof orderKey !== "string" || orderKey.indexOf("field-row:") !== 0) return null;
          var separator = orderKey.lastIndexOf(":");
          if (separator <= "field-row:".length) return null;
          var entry = {
            fieldKey: orderKey.substring("field-row:".length, separator),
            rowId: orderKey.substring(separator + 1)
          };
          return /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(entry.rowId) ? entry : null;
        }

        /** Resolve a group order key against the groups currently active in the preference. */
        function getGroupByOrderKey(orderKey) {
          if (typeof orderKey !== "string" || orderKey.indexOf("group:") !== 0) return null;
          var groupId = orderKey.substring("group:".length);
          var groups = Array.isArray(config.columnGroups) ? config.columnGroups : [];
          for (var index = 0; index < groups.length; index += 1) {
            if (groups[index].groupId === groupId) return groups[index];
          }
          return null;
        }

        /** Create a stable, plugin-owned row ID for each configured mapping. */
        function getMappingRowId(mapping) {
          return "iisd-field-" + mapping.orderId;
        }

        /**
         * Find the server-rendered extension row by its fragment-authored ID.
         * The field name stays in fragment markup so PowerSchool can resolve it before submission.
         */
        function getExtensionTemplate(mapping) {
          return $j("#iisdExtension_" + (mapping.table + "_" + mapping.field).toLowerCase())
            .filter("tr").first();
        }

        function reportProviderGroupError(groupId, message) {
          console.error("IISD Student Edit: " + message, groupId);
          if (providerErrors[groupId]) return;
          providerErrors[groupId] = true;
          $j($teacher504Config.length ? "#iisd-teacher-student-504-config" : teacherDefinition ? "#iisd-teacher-student-demo-config" : transferDefinition ? "#iisd-student-edittransfer1-config" :
            emergencyDefinition ? "#iisd-student-emergency-config" : "#iisd-student-edit-config")
            .after($j("<p>").addClass("feedback-error").attr("role", "alert").text(
              "A provider field group could not be displayed (" + groupId +
              "). Contact an administrator; see the browser console for details."));
        }

        function prepareProviderGroups() {
          (pageDefinition.providerGroups || []).forEach(function (provider) {
            var group = (Array.isArray(config.columnGroups) ? config.columnGroups : []).filter(function (candidate) {
              return candidate && candidate.groupId === provider.id && candidate.providerGroup === true;
            })[0];
            if (!group || !Array.isArray(group.members) || !group.members.length) return;
            if (!$studentTableBody.length || group.headerMode !== "existingId" ||
              group.headerRowId !== provider.containerId || group.layout !== "horizontal") {
              reportProviderGroupError(provider.id, "invalid provider group configuration:");
              return;
            }
            var $row = $j("[id='" + provider.containerId + "']").filter("tr");
            var $cells = $row.children("td, th");
            if ($row.length !== 1 || !$row.closest(".iisd-extension-templates").length ||
              $cells.length !== 2) {
              reportProviderGroupError(provider.id, "provider group must be one template row with two cells:");
              return;
            }
            var $content = $cells.eq(1);
            var fields = [];
            var valid = true;
            var inputNames = [];
            provider.members.forEach(function (member) {
              var $field = $j("[id='" + member.rowId + "']").filter("div");
              if ($field.length !== 1 || !$field.parent().is($content)) valid = false;
              var inputName = $field.find("input, select, textarea").first().attr("name");
              if (!inputName || inputName.indexOf("[") !== -1 ||
                inputNames.indexOf(inputName.toLowerCase()) !== -1 ||
                $studentTable.find("[name]").filter(function () {
                  return ($j(this).attr("name") || "").toLowerCase() === inputName.toLowerCase();
                }).length) {
                valid = false;
              } else {
                inputNames.push(inputName.toLowerCase());
              }
              fields.push({ definition: member, element: $field });
            });
            if ($content.children("div").length !== fields.length) valid = false;
            $content.find("input, select, textarea").each(function () {
              var control = this;
              if (!fields.some(function (field) { return field.element.has(control).length; })) valid = false;
            });
            var selected = [];
            group.members.forEach(function (fieldKey) {
              var mapping = getMappingByOrderKey(fieldKey);
              if (!mapping || mapping.source !== "extension" || typeof mapping.field !== "string" ||
                typeof mapping.table !== "string" || typeof mapping.orderId !== "string" ||
                !/^[A-Za-z][A-Za-z0-9_-]*$/.test(mapping.orderId)) {
                valid = false;
                return;
              }
              var matched = mapping && fields.filter(function (field) {
                return field.definition.field.toLowerCase() === mapping.field.toLowerCase() &&
                  (field.definition.table.toLowerCase() === mapping.table.toLowerCase() ||
                    field.definition.dbTableName.toLowerCase() === mapping.table.toLowerCase());
              })[0];
              if (!matched || selected.some(function (entry) {
                return entry.mapping.orderId === mapping.orderId || entry.field === matched;
              })) {
                valid = false;
                return;
              }
              selected.push({ key: fieldKey, mapping: mapping, field: matched });
            });
            var ordered = Array.isArray(group.memberOrder) && group.memberOrder.length
              ? group.memberOrder : group.members.map(function (fieldKey) { return { fieldKey: fieldKey }; });
            if (ordered.length !== selected.length || ordered.some(function (entry, index) {
              return !entry || entry.rowId || !selected.some(function (item) { return item.key === entry.fieldKey; }) ||
                ordered.some(function (other, otherIndex) {
                  return otherIndex < index && other && other.fieldKey === entry.fieldKey;
                });
            })) valid = false;
            if (!valid) {
              reportProviderGroupError(provider.id, "provider group fields, bindings, or order are invalid:");
              return;
            }
            fields.forEach(function (field) { field.element.hide(); });
            ordered.forEach(function (entry) {
              var item = selected.filter(function (candidate) { return candidate.key === entry.fieldKey; })[0];
              item.field.element.css("display", "inline-block");
              $content.append(item.field.element);
              mappingRows[item.mapping.orderId] = item.field.element;
            });
            $studentTableBody.append($row.detach());
            providerRows[provider.id] = { row: $row, selected: selected };
          });
        }

        function markStudentOptions($input, mapping) {
          var optionsDefinition = teacherDefinition || demographicsDefinition;
          var entry = optionsDefinition && window.IISDRegistrations &&
            window.IISDRegistrations.findCodeSet(optionsDefinition, mapping);
          if (!entry || !$input.length) return;
          $input.attr("data-iisd-student-options-key", entry.key);
          if (entry.optionsKind === "datalist") $input.attr("list", entry.optionsId);
          else $input.attr("data-iisd-autocomplete", "");
        }

        function applyTemplateTitle($row, $template) {
          var title = $template.children("td, th").first().attr("title");
          if (title) $row.children("td, th").first().attr("title", title);
        }

        function getStudentMappingRow(mapping) {
          var fieldName = mapping.field.toLowerCase();
          var templateFieldName = fieldName === "balance1" ? "lunchbalance" :
            (fieldName === "attendance_letter" ? "attendancelettersent" : fieldName);
          var $template = $j("#iisdStudent_" + templateFieldName).filter("tr").first();
          var templateInputName = emergencyDefinition || teacherDefinition
            ? $template.find("input, select, textarea").first().attr("name") : "";
          if (emergencyDefinition && (!templateInputName || templateInputName.indexOf("[") !== -1)) {
            console.error("IISD Student Medical Contacts: PowerSchool did not resolve the student field name:", mapping.field);
            return $j();
          }
          if (teacherDefinition && templateInputName && templateInputName.indexOf("[") !== -1) {
            console.error("IISD Teacher Student Demographics: PowerSchool did not resolve the student field name:", mapping.field);
            return $j();
          }
          var $existing = $studentTable.find("input, select, textarea").filter(function () {
            var $control = $j(this);
            var controlName = ($control.attr("name") || "").toLowerCase();
            if ((templateInputName && templateInputName.indexOf("[") === -1 &&
              controlName === templateInputName.toLowerCase()) ||
              controlName === fieldName || controlName === "[students]" + fieldName ||
              ($control.attr("id") || "").toLowerCase() === fieldName) return true;
            var validationData = $control.attr("data-validation");
            if (!validationData) return false;
            try {
              var validation = JSON.parse(validationData);
              return validation && typeof validation.key === "string" &&
                validation.key.toLowerCase() === "students." + fieldName;
            } catch (error) {
              console.warn("IISD Student Edit: could not read a student field validation key.", error);
              return false;
            }
          }).first();
          if ($existing.length) {
            var $existingRow = $existing.closest("tr");
            applyTemplateTitle($existingRow, $template);
            markStudentOptions($existing, mapping);
            return $existingRow;
          }

          if (!$template.length) {
            console.warn("IISD Student Demographics: no PowerSchool-rendered student field or template exists for mapping:", mapping.field);
            return $j();
          }
          $template.find("label").first().text(mapping.label);
          markStudentOptions($template.find("input, select, textarea").first(), mapping);
          if (emergencyDefinition) $template.find("input, select, textarea").prop("disabled", false);
          $template.detach().attr("id", getMappingRowId(mapping));
          $studentTableBody.append($template);
          return $template;
        }

        prepareProviderGroups();
        if ($studentTableBody.length) {
          for (var mappingIndex = 0; mappingIndex < mappings.length; mappingIndex += 1) {
            var mapping = mappings[mappingIndex];
            if (!mapping || !mapping.orderId || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(mapping.orderId) ||
              typeof mapping.field !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(mapping.field)) {
              continue;
            }
            if (mapping.source !== "student" && mapping.source !== "extension") continue;
            if (mapping.source === "extension" &&
              (typeof mapping.table !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(mapping.table))) {
              console.warn("IISD Student Edit: extension mapping has an invalid extension name:", mapping.field);
              continue;
            }
            var mappingProvider = mapping.source === "extension" && window.IISDRegistrations &&
              window.IISDRegistrations.findProviderGroup(pageDefinition, mapping);
            if (mappingProvider) {
              if (!mappingRows[mapping.orderId]) {
                reportProviderGroupError(mappingProvider.id, "provider field is not in its configured group: " + mapping.field);
              }
              continue;
            }

            var $newRow;
            if (mapping.source === "extension") {
              // Extension rows are complete server-rendered fragments. Move the entire row so
              // PowerSchool's translated control name and the fragment-authored cells stay intact.
              var $template = getExtensionTemplate(mapping);
              if (!$template.length) {
                console.warn("IISD Student Edit: no server-rendered extension field template exists for:", mapping.table, mapping.field);
                continue;
              }
              var $input = $template.find("input, select, textarea").first();
              markStudentOptions($input, mapping);
              var inputName = $input.attr("name");
              if (!inputName || inputName.indexOf("[") !== -1) {
                console.warn("IISD Student Edit: PowerSchool did not resolve the extension field name in its fragment:", mapping.table, mapping.field);
                continue;
              }
              var $existingInput = $studentTable.find("[name]").filter(function () {
                return ($j(this).attr("name") || "").toLowerCase() === inputName.toLowerCase();
              }).first();
              if ($existingInput.length) {
                // Reuse a control already rendered by PowerSchool rather than submitting duplicates.
                var $existingExtensionRow = $existingInput.closest("tr");
                applyTemplateTitle($existingExtensionRow, $template);
                markStudentOptions($existingInput, mapping);
                mappingRows[mapping.orderId] = $existingExtensionRow;
                continue;
              }
              $newRow = $template.detach().attr("id", getMappingRowId(mapping));
            } else {
              mappingRows[mapping.orderId] = getStudentMappingRow(mapping);
              continue;
            }
            if (!$studentTableBody.length) continue;
            $studentTableBody.append($newRow);
          }
        } else if (mappings.length) {
          console.warn("IISD Student Edit: could not find a student form table for configured mappings.");
        }
        var templateSelector = ".iisd-extension-templates";
        var configuredGroups = Array.isArray(config.columnGroups) ? config.columnGroups : [];
        configuredGroups.forEach(function (group) {
          if (!group || group.headerMode !== "existingId" ||
            typeof group.headerRowId !== "string" ||
            !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(group.headerRowId)) return;
          var $header = $j("#" + group.headerRowId).filter("tr").first();
          if ($header.length && $header.closest(templateSelector).length) {
            $studentTableBody.append($header.detach());
          }
        });
        // Remove unused source rows after configured rows have been moved into the form.
        $j(templateSelector).remove();

        function isHeaderRow() {
          return /(?:^|\s)headerrow(?:\s|$)/i.test($j(this).attr("class") || "");
        }

        /**
         * Resolve an order/group member key to matching table rows.
         * Prefer explicit row IDs, then plugin-created mapping IDs, known page IDs, and finally
         * PowerSchool validation keys to tolerate differences between page versions.
         */
        function getRowsByFieldName(fieldName, includeHeader, configuredRowIds) {
          if (typeof configuredRowIds === "string") configuredRowIds = [configuredRowIds];
          if (Array.isArray(configuredRowIds) && configuredRowIds.length) {
            var configuredRows = [];
            configuredRowIds.forEach(function (rowId) {
              if (typeof rowId !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(rowId)) return;
              var $rows = $j("#" + rowId + ", tr[id$='" + rowId + "']").filter("tr");
              $rows.each(function () {
                var $row = $j(this);
                if (!configuredRows.some(function (existingRow) {
                  return existingRow[0] === $row[0];
                })) configuredRows.push($row);
              });
            });
            return configuredRows;
          }
          var mapping = getMappingByOrderKey(fieldName);
          if (mapping) {
            if (mappingRows[mapping.orderId] && mappingRows[mapping.orderId].length) {
              return [mappingRows[mapping.orderId]];
            }
            var rowId = getMappingRowId(mapping);
            var $mappingRow = $j("#" + rowId);
            return $mappingRow.length ? [$mappingRow] : [];
          }
          if (teacherRows && teacherRows.rows[fieldName]) return [teacherRows.rows[fieldName]];

          var knownRows = [];
          var groupHeaders = {
            HomeAddress: "Home Address",
            MailingAddress: "Mailing Address - Copy From Home Address",
            PhoneNumbers: "Phone Numbers",
            Ethnicity: "Federal Ethnicity and Race"
          };
          if (groupHeaders[fieldName]) {
            if (includeHeader !== false) {
              $j("tr").filter(isHeaderRow).filter(function () {
                return $j(this).text().replace(/\s+/g, " ").trim() === groupHeaders[fieldName];
              }).each(function () {
                knownRows.push($j(this));
              });
            }
          }

          var knownRowIds = rowIds[fieldName];
          if (knownRowIds) {
            if (typeof knownRowIds === "string") knownRowIds = [knownRowIds];
            for (var knownIndex = 0; knownIndex < knownRowIds.length; knownIndex += 1) {
              var $knownRow = $j("#" + knownRowIds[knownIndex]);
              if ($knownRow.length) knownRows.push($knownRow);
            }
          }
          var fallbackSelectors = {
            LegalName: "#legalLastName",
            HomeAddress: "#homeAddressSelect", MailingAddress: "#mailingAddressSelect",
            PhoneNumbers: "#phoneNumbersSelect", OldGuardianship: "#guardianshipSelect",
            Ethnicity: "#ethnicitySelect"
          };
          if (transferDefinition) {
            fallbackSelectors = {};
            transferDefinition.fields.forEach(function (field) { fallbackSelectors[field[0]] = field[2]; });
          }
          if (emergencyDefinition) {
            fallbackSelectors = {};
            emergencyDefinition.fields.forEach(function (field) { fallbackSelectors[field[0]] = field[2]; });
          }
          if (fallbackSelectors[fieldName]) {
            var $fallback = $j(fallbackSelectors[fieldName]).closest("tr");
            if ($fallback.length && !knownRows.some(function (row) { return row[0] === $fallback[0]; })) {
              knownRows.push($fallback);
            }
          }
          if (knownRows.length) return knownRows;

          var result = $j();
          var validationKey = validationKeys[fieldName];
          $j("input, select, textarea").each(function () {
            var $control = $j(this);
            if ($control.attr("name") === fieldName || $control.attr("id") === fieldName) {
              result = $control.closest("tr");
            }

            var validationData = $control.attr("data-validation");
            if (!result.length && validationKey && validationData) {
              try {
                var validation = JSON.parse(validationData);
                if (validation.key === validationKey) result = $control.closest("tr");
              } catch (error) {
                console.warn("IISD Student Edit: could not read a student field validation key.", error);
              }
            }
            if (result.length) return false;
          });
          return result.length ? [result] : [];
        }

        /** Lock controls without disabling them, so PowerSchool still receives their values. */
        function setRowsReadOnly(rows) {
          rows.forEach(function ($row) {
            var $controls = $row.filter("input, select, textarea")
              .add($row.find("input, select, textarea"));
            var snapshots = [];
            $controls.each(function () {
              var $control = $j(this);
              var controlType = ($control.attr("type") || ($control.is("input") ? "text" : "")).toLowerCase();
              if ($control.is("input") &&
                ["hidden", "button", "submit", "reset", "image"].indexOf(controlType) !== -1) return;
              var supportsReadOnly = $control.is("textarea") ||
                ($control.is("input") && [
                  "text", "search", "url", "tel", "email", "password",
                  "date", "month", "week", "time", "datetime-local", "number"
                ].indexOf(controlType) !== -1);
              snapshots.push({
                element: this,
                value: $control.val(),
                checked: $control.prop("checked")
              });
              $control.prop("readOnly", true).attr("aria-readonly", "true");
              if (supportsReadOnly) return;
              $control.on("mousedown.iisdStudentReadonly keydown.iisdStudentReadonly", function (event) {
                if (event.type === "keydown" && event.which === 9) return;
                event.preventDefault();
                if (event.type === "mousedown") $control.trigger("focus");
              });
              $control.on("change.iisdStudentReadonly", function () {
                snapshots.forEach(function (snapshot) {
                  $j(snapshot.element)
                    .val(snapshot.value)
                    .prop("checked", snapshot.checked);
                });
              });
            });
          });
        }

        function applyFieldAccess(fieldKeys, hidden) {
          if (!Array.isArray(fieldKeys)) return;
          fieldKeys.forEach(function (fieldKey) {
            if (typeof fieldKey !== "string") return;
            var rowEntry = getGroupRowOrderEntry(fieldKey);
            var mapping = getMappingByOrderKey(rowEntry ? rowEntry.fieldKey : fieldKey);
            if (mapping && mapping.source === "table") return;
            var rows = rowEntry
              ? getRowsByFieldName(rowEntry.fieldKey, false, [rowEntry.rowId])
              : getRowsByFieldName(fieldKey, !hidden);
            if (!rows.length) {
              console.warn("IISD Student Edit: configured " + (hidden ? "hidden" : "read-only") +
                " field was not found:", fieldKey);
              return;
            }
            if (hidden) {
              rows.forEach(function ($row) { $row.hide(); });
            } else {
              setRowsReadOnly(rows);
            }
          });
        }
        applyFieldAccess(config.readOnlyFields, false);
        applyFieldAccess(config.hiddenFields, true);

        var groupHeaderStates = [];
        var horizontalHeaders = [];
        function recordGroupHeaderVisibility(headers, members) {
          var allHidden = members.length > 0 && members.every(function ($row) {
            return $row.css("display") === "none";
          });
          headers.forEach(function ($header) {
            var state = groupHeaderStates.filter(function (entry) {
              return entry.row[0] === $header[0];
            })[0];
            if (state) {
              state.allHidden = state.allHidden && allHidden;
            } else {
              groupHeaderStates.push({ row: $header, allHidden: allHidden });
            }
          });
        }

        function hideFullyHiddenGroupHeaders() {
          groupHeaderStates.forEach(function (state) {
            if (state.allHidden) state.row.hide();
          });
          horizontalHeaders.forEach(function ($header) {
            if (!groupHeaderStates.some(function (state) { return state.row[0] === $header[0]; })) {
              $header.hide();
            }
          });
        }

        /**
         * Collect a group's header and member rows in configured order, avoiding duplicate rows.
         * Vertical groups move complete rows; horizontal groups reuse their existing contents.
         */
        function getRowsForColumnGroup(group) {
          var groupRows = [];
          if (!group || typeof group.groupId !== "string" ||
            !/^[A-Za-z][A-Za-z0-9_-]*$/.test(group.groupId) ||
            typeof group.label !== "string" || !Array.isArray(group.members)) {
            return groupRows;
          }
          if (group.groupId === "group-michigan-general" && group.members.length === 0) return groupRows;
          if (group.providerGroup === true) {
            var providerRow = providerRows[group.groupId];
            if (!providerRow) {
              reportProviderGroupError(group.groupId, "provider group is unavailable:");
              return [];
            }
            if (providerRow.selected.every(function (entry) {
              return entry.field.element.css("display") === "none";
            })) providerRow.row.hide();
            return [providerRow.row];
          }

          if (group.headerMode === "existingId" &&
            typeof group.headerRowId === "string" &&
            /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(group.headerRowId)) {
            var $headerById = $j("#" + group.headerRowId).filter("tr");
            if ($headerById.length) groupRows.push($headerById);
            else console.warn("IISD Student Edit: configured header row ID was not found:", group.headerRowId);
          } else if (transferDefinition && group.groupId === "group-transfer-district" &&
            group.headerMode === "existing") {
            if (isTransferDistrictGroupUnavailable(group)) return [];
            getTransferDistrictHeaders().each(function () { groupRows.push($j(this)); });
            if (groupRows.length !== 1) {
              console.error("IISD Student Current Enrollment: expected one Gaining or Loosing District header.");
              return [];
            }
          } else if (group.headerMode === "existing") {
            $j("tr").filter(isHeaderRow).filter(function () {
              return $j(this).text().replace(/\s+/g, " ").trim() === group.label.trim();
            }).each(function () {
              groupRows.push($j(this));
            });
            if (!groupRows.length) {
              console.warn("IISD Student Edit: no existing header row matched the column-group label:", group.label);
            }
          } else if (group.headerMode === "new") {
            var generatedHeaderId = "iisdStudentEditHeader_" + group.groupId;
            var $generatedHeader = $studentTableBody.find("#" + generatedHeaderId).filter("tr").first();
            if (!$generatedHeader.length) {
              // Generate a header only for an administrator-selected new group. Derive the
              // span from an existing form row and render the configured label as text.
              var columnCount = 0;
              $studentTableBody.children("tr").not(isHeaderRow).first().children("td, th").each(function () {
                var span = parseInt($j(this).attr("colspan"), 10);
                columnCount += span > 0 ? span : 1;
              });
              if (!columnCount) columnCount = 2;
              $generatedHeader = $j("<tr>")
                .attr("id", generatedHeaderId)
                .addClass("headerrow iisd-student-edit-generated-header")
                .append($j("<td>").attr("colspan", columnCount).addClass("bold").text(group.label));
              $studentTableBody.append($generatedHeader);
            }
            groupRows.push($generatedHeader);
          } else {
            console.warn("IISD Student Edit: column group has an unsupported header mode:", group.label);
          }

          var headerRows = groupRows.slice();
          var resolvedMembers = [];
          var orderedMembers = Array.isArray(group.memberOrder) && group.memberOrder.length
            ? group.memberOrder
            : group.members.map(function (memberKey) {
              return { fieldKey: memberKey };
            });
          for (var memberIndex = 0; memberIndex < orderedMembers.length; memberIndex += 1) {
            var member = orderedMembers[memberIndex];
            if (!member || typeof member.fieldKey !== "string") continue;
            var memberRowIds = typeof member.rowId === "string"
              ? [member.rowId]
              : group.memberRowIds && group.memberRowIds[member.fieldKey];
            var memberRows = getRowsByFieldName(member.fieldKey, false, memberRowIds);
            for (var rowIndex = 0; rowIndex < memberRows.length; rowIndex += 1) {
              resolvedMembers.push(memberRows[rowIndex]);
              if (!groupRows.some(function (existingRow) {
                return existingRow[0] === memberRows[rowIndex][0];
              })) {
                groupRows.push(memberRows[rowIndex]);
                var $memberRow = $j(memberRows[rowIndex]);
                $memberRow.addClass("iisd-group-member");
              }
            }
          }
          if (group.layout === "horizontal") {
            if (!window.IISDGroupLayout) {
              console.error("IISD Student Edit: horizontal group layout script is unavailable.");
            } else {
              var $horizontal = window.IISDGroupLayout.horizontal($j, group, headerRows, resolvedMembers, $studentTableBody);
              if ($horizontal) {
                horizontalHeaders = horizontalHeaders.concat(headerRows);
                return [$horizontal];
              }
            }
          }
          styleStudentGroup(groupRows, headerRows);
          recordGroupHeaderVisibility(headerRows, resolvedMembers);
          return groupRows;
        }

        function createSubmitRows(order, $table, $body) {
          var rows = {};
          if (!order.some(function (key) {
            return typeof key === "string" && /^submit:submit-[A-Za-z0-9_-]{1,70}$/.test(key);
          })) return rows;
          if (!$body.length) {
            console.error("IISD Student Edit: unable to find the demographics table for additional Submit buttons.");
            return rows;
          }
          var $form = $table.closest("form");
          var $candidates = $form.find("button[name=submit], button[type=submit], button:not([type]), input[type=submit], input[type=image]")
            .filter(function () { return this.form === $form[0]; });
          var $footerCandidates = $candidates.filter(function () { return $j(this).closest(".button-row").length; });
          var $original = $footerCandidates.length === 1 ? $footerCandidates : $candidates;
          if ($original.length !== 1) {
            console.error("IISD Student Edit: unable to identify the original Submit button; additional buttons are disabled.");
          }
          var buttons = [];
          var columnCount = 0;
          $body.children("tr").not(isHeaderRow).first().children("td, th").each(function () {
            var span = parseInt($j(this).attr("colspan"), 10);
            columnCount += span > 0 ? span : 1;
          });
          order.forEach(function (key) {
            if (typeof key !== "string" || !/^submit:submit-[A-Za-z0-9_-]{1,70}$/.test(key) || rows[key]) return;
            var $button = $j("<button>").attr("type", "button").text("Submit");
            if ($original.length === 1) {
              $button.on("click", function () { $original[0].click(); });
              buttons.push($button);
            } else {
              $button.prop("disabled", true).attr("title", "Original Submit button not found. Use the original Submit button.");
            }
            var $cell = $j("<td>").attr("colspan", columnCount || 2).css("text-align", "right").append($button);
            if ($original.length !== 1) $cell.append($j("<span>").text(" Additional Submit button unavailable; use the original Submit button."));
            var $row = $j("<tr>").addClass("iisd-student-edit-submit-row").append($cell);
            $body.append($row);
            rows[key] = [$row];
          });
          if ($original.length === 1 && typeof window.MutationObserver === "function") {
            var syncDisabled = function () {
              buttons.forEach(function ($button) { $button.prop("disabled", $original.is(":disabled")); });
            };
            var observer = new window.MutationObserver(syncDisabled);
            observer.observe($original[0], { attributes: true, attributeFilter: ["disabled"] });
            $original.parents("fieldset").each(function () {
              observer.observe(this, { attributes: true, attributeFilter: ["disabled"] });
            });
            syncDisabled();
          }
          return rows;
        }

        function positionFirstSubmitRow(orderedRows, submitRows, $body) {
          if (!Object.prototype.hasOwnProperty.call(submitRows, orderedRows[0].field)) return;
          var $firstSubmit = orderedRows[0].row;
          var firstExisting = orderedRows.filter(function (entry) {
            return !Object.prototype.hasOwnProperty.call(submitRows, entry.field) &&
              entry.row.parent().is($firstSubmit.parent());
          })[0];
          if (firstExisting) firstExisting.row.before($firstSubmit);
          else $body.prepend($firstSubmit);
        }

        if (Array.isArray(config.order)) {
          var submitRows = createSubmitRows(config.order, $studentTable, $studentTableBody);
          // Resolve every configured key first; the same row can be referenced by both a group
          // and a field key, so collect each DOM row only once.
          var orderedRows = [];
          for (var orderIndex = 0; orderIndex < config.order.length; orderIndex += 1) {
            var fieldName = config.order[orderIndex];
            var columnGroup = getGroupByOrderKey(fieldName);
            var rowEntry = getGroupRowOrderEntry(fieldName);
            var fieldRows = Object.prototype.hasOwnProperty.call(submitRows, fieldName) ? submitRows[fieldName] : (columnGroup
              ? getRowsForColumnGroup(columnGroup)
              : rowEntry
                ? getRowsByFieldName(rowEntry.fieldKey, false, [rowEntry.rowId])
                : getRowsByFieldName(fieldName));
            for (var fieldRowIndex = 0; fieldRowIndex < fieldRows.length; fieldRowIndex += 1) {
              var $row = fieldRows[fieldRowIndex];
              var alreadyAdded = false;
              for (var rowIndex = 0; rowIndex < orderedRows.length; rowIndex += 1) {
                if (orderedRows[rowIndex].row[0] === $row[0]) {
                  alreadyAdded = true;
                  break;
                }
              }
              if (!alreadyAdded) {
                orderedRows.push({ field: fieldName, row: $row });
              }
            }
          }

          hideFullyHiddenGroupHeaders();

          if (orderedRows.length) {
            if (teacherAnchor) $j(teacherAnchor).after(orderedRows[0].row);
            positionFirstSubmitRow(orderedRows, submitRows, $studentTableBody);
            // Only reorder rows sharing the first row's tbody; moving rows across tables would
            // break page structure and could detach unrelated PowerSchool controls.
            var $parent = orderedRows[0].row.parent();
            var sameParentRows = [];
            for (var parentIndex = 0; parentIndex < orderedRows.length; parentIndex += 1) {
              if (orderedRows[parentIndex].row.parent().is($parent)) {
                sameParentRows.push(orderedRows[parentIndex]);
              }
            }
            orderedRows = sameParentRows;

            // Keep the first matched row in place, then position each following existing row
            // directly after the previous row using their IDs. This preserves complete rows.
            for (var orderRowIndex = 0; orderRowIndex < orderedRows.length; orderRowIndex += 1) {
              if (!orderedRows[orderRowIndex].row.attr("id")) {
                orderedRows[orderRowIndex].row.attr("id", "iisdStudentEditOrderRow" + orderRowIndex);
              }
            }
            for (var moveIndex = 1; moveIndex < orderedRows.length; moveIndex += 1) {
              var previousRowId = orderedRows[moveIndex - 1].row.attr("id");
              var currentRowId = orderedRows[moveIndex].row.attr("id");
              var $previousRow = $j("#" + previousRowId);
              var $currentRow = $j("#" + currentRowId);
              if ($previousRow.length && $currentRow.length) {
                $previousRow.after($currentRow);
              }
            }

            var orderedFieldNames = orderedRows.map(function (entry) { return entry.field; });
            console.info("IISD Student Edit: ordered matching student fields:", orderedFieldNames.join(", "));
          } else {
            console.warn("IISD Student Edit: no configured student fields matched this page.");
          }
        }
        if (teacherAnchor && teacherAnchor.parentNode) teacherAnchor.parentNode.removeChild(teacherAnchor);

        for (var relatedIndex = 0; relatedIndex < mappings.length; relatedIndex += 1) {
          var relatedMapping = mappings[relatedIndex];
          if (relatedMapping && relatedMapping.source === "table") {
            // Related tables remain metadata-only until a district-specific binding is implemented.
            console.info("IISD Student Edit: mapping requires a district-specific data binding and is not rendered:", relatedMapping.field);
          }
        }

      }

      function initializeStudentAutocomplete() {
        $j("[data-iisd-student-options-key]").each(function () {
          var $input = $j(this);
          var settingKey = $input.attr("data-iisd-student-options-key");
          var entry = ((teacherDefinition || demographicsDefinition).codeSets || []).filter(function (candidate) {
            return candidate.key === settingKey;
          })[0];
          if (!entry) {
            console.error("IISD Student Edit: option registration is missing for " + settingKey + ".");
            $input.after($j("<span>").text(" Option validation is unavailable; contact an administrator."));
            return;
          }
          var isList = entry.optionsKind === "datalist";
          var fieldLabel = entry.field;
          var sourceLabel = isList ? entry.listLabel + " list" : entry.codeType + " CodeSet";
          if ($input.prop("tagName").toLowerCase() !== "input") {
            var $replacement = $j("<input>").attr("type", "text");
            var attributes = $input[0].attributes;
            for (var index = 0; index < attributes.length; index += 1) {
              var attribute = attributes[index];
              if (attribute.name !== "type" && attribute.name !== "value" && attribute.name !== "multiple") {
                $replacement.attr(attribute.name, attribute.value);
              }
            }
            $replacement.val($input.val() || "");
            if ($input.attr("aria-readonly") === "true") $replacement.prop("readOnly", true);
            $input.replaceWith($replacement);
            $input = $replacement;
          }
          var options = [];
          var $source = $j("#" + entry.optionsId);
          var $options = isList ? $source.find("option") :
            ($source.length ? $j("<div>").html($source.val()).find("option") : $j());
          $options.each(function () {
            var value = $j(this).val();
            if (value) options.push(value);
          });
          if (!options.length) {
            console.error("IISD Student Edit: the " + sourceLabel + " has no available values.");
            $input.after($j("<span>").text(" " + sourceLabel + " has no available values; contact an administrator."));
          }
          var setting = (config.autocompleteSettings || {})[settingKey];
          var allowFreeForm = !!setting && setting.allowFreeForm === true;

          function validate() {
            var value = $input.val() || "";
            var valid = $input[0].disabled || $input[0].readOnly || allowFreeForm ||
              !value || options.indexOf(value) !== -1;
            if ($input[0].setCustomValidity) {
              $input[0].setCustomValidity(valid ? "" :
                (options.length ? "Choose a value from the " + sourceLabel + "." :
                  "The " + sourceLabel + " has no available values; contact an administrator."));
            }
            return valid;
          }

          $input.on("input change", validate);
          $input.on("blur", function () {
            if (!validate() && $input[0].reportValidity) $input[0].reportValidity();
          });
          var $form = $input.closest("form");
          if (!$form.length) {
            console.error("IISD Student Edit: " + fieldLabel + " is not inside a form; submission validation is unavailable.");
            $input.after($j("<span>").text(" " + fieldLabel + " validation is unavailable; contact an administrator."));
            return;
          }
          $form.on("submit", function (event) {
            if (!validate()) {
              event.preventDefault();
              if ($input[0].reportValidity) $input[0].reportValidity();
            }
          });
          function blockInvalidSubmission(event) {
            if (!validate()) {
              event.preventDefault();
              event.stopImmediatePropagation();
              if ($input[0].reportValidity) $input[0].reportValidity();
            }
          }
          $form[0].addEventListener("submit", blockInvalidSubmission, true);
          $form[0].addEventListener("click", function (event) {
            var target = event.target;
            while (target && target !== $form[0]) {
              var tag = (target.tagName || "").toLowerCase();
              var type = (target.type || (tag === "button" ? "submit" : "")).toLowerCase();
              if ((tag === "button" || tag === "input") && (type === "submit" || type === "image")) {
                blockInvalidSubmission(event);
                return;
              }
              target = target.parentNode;
            }
          }, true);
          $form[0].addEventListener("keydown", function (event) {
            var target = event.target;
            if ((event.key !== "Enter" && event.keyCode !== 13) || event.isComposing ||
              !target || (target.tagName || "").toLowerCase() !== "input") return;
            var type = (target.type || "text").toLowerCase();
            if (["button", "submit", "reset", "checkbox", "radio", "image", "file"].indexOf(type) !== -1) return;
            // Let the browser accept a native datalist suggestion before validating submission.
            if (isList && target === $input[0]) return;
            var widget = $j(target).data("ui-autocomplete") || $j(target).data("autocomplete");
            if (widget && widget.menu && widget.menu.active && widget.menu.active.length &&
              widget.menu.element.is(":visible")) return;
            blockInvalidSubmission(event);
          }, true);
          if (!isList && typeof $input.autocomplete === "function" && !$input[0].disabled && !$input[0].readOnly) {
            $input.autocomplete({
              source: function (request, response) {
                var term = request.term.toLowerCase();
                response(options.filter(function (option) { return option.toLowerCase().indexOf(term) !== -1; }));
              },
              minLength: 0,
              change: validate
            });
            $input.on("focus", function () {
              if ($input.val() === "") $input.autocomplete("search", "");
            });
          } else if (!isList && typeof $input.autocomplete !== "function") {
            console.warn("IISD Student Edit: jQuery UI autocomplete is unavailable; " + sourceLabel + " validation remains active.");
          }
        });
      }

      function loadDefaultsAndApply() {
        var defaultsRequest = teacherDefinition || transferDefinition || emergencyDefinition
          ? $j.Deferred().resolve({ groups: [] }).promise()
          : $j.getJSON("/admin/iisd_configuration/student-demographics-default-column-groups.json?v=26.12.171");
        defaultsRequest
          .done(function (defaultsConfig) {
            if (!hasSavedConfiguration) applyDeployedColumnGroups(defaultsConfig);
          })
          .fail(function () {
            console.warn("IISD Student Edit: default column-group configuration could not be loaded.");
          })
          .always(function () {
            applyStudentPageChanges();
            initializeStudentAutocomplete();
            next();
          });
      }

      if (!window.IISDRegistrations) {
        console.error("IISD Student Edit: registration loader could not be loaded.");
        $j($teacher504Config.length ? "#iisd-teacher-student-504-config" : teacherDefinition ? "#iisd-teacher-student-demo-config" : transferDefinition ? "#iisd-student-edittransfer1-config" :
          emergencyDefinition ? "#iisd-student-emergency-config" : "#iisd-student-edit-config").after($j("<p>").text(
          "Student registrations could not be loaded; plugin defaults and option validation may be unavailable. Contact an administrator."));
        if (teacherDefinition) {
          $j(".iisd-extension-templates").remove();
          next();
        } else loadDefaultsAndApply();
      } else {
        var registrationDefinition = teacherDefinition || transferDefinition || emergencyDefinition || demographicsDefinition;
        var registrationPage = $teacher504Config.length ? "teacher-student-504" :
          teacherDefinition ? "teacher-student-demo" : transferDefinition ? "student-edittransfer1" :
          emergencyDefinition ? "student-emergency" : "student-demographics";
        window.IISDRegistrations.load($j, registrationPage, registrationDefinition, config.additionalFields, function (errors) {
          if (teacherDefinition && hasSavedConfiguration) {
            try {
              config = teacherDefinition.migrateLegacyConfig(config);
            } catch (error) {
              console.error("IISD Teacher Student Demographics: saved configuration could not be loaded.", error);
              $activeTeacherConfig.after($j("<p>").addClass("feedback-error").attr("role", "alert").text(
                "Teacher configuration could not be loaded: " + error.message));
              $j(".iisd-extension-templates").remove();
              next();
              return;
            }
          }
          window.IISDRegistrations.applyProviderGroupLayouts(registrationDefinition, config);
          if (hasSavedConfiguration && config.additionalFields.some(function (mapping) {
            if (!mapping || (mapping.source !== "student" && mapping.source !== "extension") ||
              typeof mapping.field !== "string") return false;
            var fields = mapping.source === "student" ? (registrationDefinition.studentFields || []) :
              registrationDefinition.extensionFields;
            return !fields.some(function (field) {
              return field.field.toLowerCase() === mapping.field.toLowerCase() &&
                (mapping.source !== "extension" || (typeof mapping.table === "string" &&
                  (field.table.toLowerCase() === mapping.table.toLowerCase() ||
                    field.dbTableName.toLowerCase() === mapping.table.toLowerCase())));
            });
          })) {
            errors.push("One or more saved fields are missing their registrations.");
            console.warn("IISD Student Edit: one or more saved fields are missing their registrations.");
          }
          if (errors.length) $j($teacher504Config.length ? "#iisd-teacher-student-504-config" : teacherDefinition ? "#iisd-teacher-student-demo-config" : transferDefinition ? "#iisd-student-edittransfer1-config" :
            emergencyDefinition ? "#iisd-student-emergency-config" : "#iisd-student-edit-config").after($j("<p>").text(
            "Student registration warnings: " + errors.join(" ") + " Plugin defaults or option validation may be unavailable."));
          if (!hasSavedConfiguration && (teacherDefinition || demographicsDefinition)) {
            config = (teacherDefinition || demographicsDefinition).makeDefaultConfig();
          }
          loadDefaultsAndApply();
        }, !!teacherDefinition);
      }
    });
  });
});
