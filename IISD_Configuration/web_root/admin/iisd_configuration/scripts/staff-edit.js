// Use PowerSchool's RequireJS-provided jQuery rather than assuming a global `$`.
require(["jquery"], function ($j) {
  "use strict";

  // Wait for the page DOM, then briefly defer work so PowerSchool's dynamic form is ready.
  $j(function () {
    $j("body").delay(250).queue(function (next) {
      var definition = window.IISDStaffPageDefinition;
      if (!definition || typeof definition.findFormTable !== "function" ||
        typeof definition.makeDefaultConfig !== "function" ||
        typeof definition.defaultColumnGroupsFile !== "string" ||
        !/^[A-Za-z0-9_-]+\.json$/.test(definition.defaultColumnGroupsFile)) {
        console.error("IISD Faculty: page definition could not be loaded.");
        next();
        return;
      }
      var configValue = $j("#iisd-faculty-edit-config").val();
      if (typeof configValue !== "string") {
        console.warn("IISD Faculty Edit: configuration element was not found.");
        next();
        return;
      }

      var config;
      var hasSavedConfiguration = configValue.trim().length > 0;
      try {
        config = hasSavedConfiguration ? JSON.parse(configValue) : definition.makeDefaultConfig();
      } catch (error) {
        console.error("IISD Faculty Edit: saved configuration is not valid JSON.", error);
        next();
        return;
      }

      if (!Array.isArray(config.additionalFields)) config.additionalFields = [];
      if (!Array.isArray(config.order)) config.order = [];
      if (typeof definition.normalizeExtensionMapping === "function") {
        config.additionalFields.forEach(definition.normalizeExtensionMapping);
      }
      function styleFacultyGroup(rows, headers) {
        var visibleRows = rows.filter(function ($row) { return $row.css("display") !== "none"; });
        visibleRows.forEach(function ($row, rowIndex) {
          var $cells = $row.children("td, th");
          var isHeader = headers.some(function ($header) { return $header[0] === $row[0]; });
          if (!isHeader) $cells.first().css("padding-left", "2em");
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
          console.warn("IISD Faculty Edit: default column-group configuration is invalid.");
          return;
        }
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
          // Add only missing, unassigned defaults; retain saved row selections and order.
          if (existingGroup) {
            var existingMembers = Array.isArray(existingGroup.members) ? existingGroup.members : [];
            var memberRowIds = existingGroup.memberRowIds || {};
            var memberOrder = Array.isArray(existingGroup.memberOrder) ? existingGroup.memberOrder : [];
            if (!memberOrder.length) {
              existingMembers.forEach(function (fieldKey) {
                var ids = memberRowIds[fieldKey];
                if (Array.isArray(ids) && ids.length) {
                  ids.forEach(function (rowId) { memberOrder.push({ fieldKey: fieldKey, rowId: rowId }); });
                } else memberOrder.push({ fieldKey: fieldKey });
              });
            }
            defaultGroup.members.forEach(function (member) {
              if (!member || typeof member.fieldKey !== "string") return;
              if (existingMembers.indexOf(member.fieldKey) !== -1 || groups.some(function (group) {
                return group !== existingGroup && Array.isArray(group.members) &&
                  group.members.indexOf(member.fieldKey) !== -1;
              })) return;
              existingMembers.push(member.fieldKey);
              if (Array.isArray(member.rowIds)) {
                memberRowIds[member.fieldKey] = member.rowIds;
              } else if (typeof member.rowId === "string") {
                memberRowIds[member.fieldKey] = [member.rowId];
              }
              var rowIds = memberRowIds[member.fieldKey];
              if (Array.isArray(rowIds) && rowIds.length) {
                rowIds.forEach(function (rowId) {
                  memberOrder.push({ fieldKey: member.fieldKey, rowId: rowId });
                });
              } else {
                memberOrder.push({ fieldKey: member.fieldKey });
              }
            });
            existingGroup.members = existingMembers;
            existingGroup.memberRowIds = memberRowIds;
            existingGroup.memberOrder = memberOrder;
            return;
          }
          
          var members = [];
          var memberRowIds = {};
          defaultGroup.members.forEach(function (member) {
            if (!member || typeof member.fieldKey !== "string" ||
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
          var group = {
            groupId: defaultGroup.groupId,
            label: defaultGroup.label,
            headerMode: defaultGroup.headerMode || "existingId",
            members: members,
            memberRowIds: memberRowIds,
            memberOrder: [],
            headerRowId: defaultGroup.headerRowId || ""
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
      function applyFacultyPageChanges() {
        // Row IDs are the most stable locator on the create/edit pages; validation keys below
        // provide a fallback for page versions that render different IDs.
        var rowIds = definition.rowIds;
        var validationKeys = definition.validationKeys;

        var mappings = Array.isArray(config.additionalFields) ? config.additionalFields : [];
        var $facultyTable = definition.findFormTable($j);
        var $facultyTableBody = $facultyTable.find("tbody").first();

        /** Resolve a mapping order key to its normalized saved mapping. */
        function getMappingByOrderKey(orderKey) {
          if (typeof orderKey !== "string" || orderKey.indexOf("mapping:") !== 0) return null;
          var orderId = orderKey.substring("mapping:".length);
          for (var index = 0; index < mappings.length; index += 1) {
            if (mappings[index].orderId === orderId) return mappings[index];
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

        function getMappingCodeSet(mapping) {
          if (!mapping || mapping.source !== "extension") return "";
          return (definition.codeSets || []).filter(function (entry) {
            return entry.source === "extension" && entry.table.toLowerCase() === mapping.table.toLowerCase() &&
              entry.field.toLowerCase() === mapping.field.toLowerCase();
          })[0];
        }

        /**
         * Find the server-rendered extension row by its fragment-authored ID.
         * The field name stays in fragment markup so PowerSchool can resolve it before submission.
         */
        function getExtensionTemplate(mapping) {
          return $j("#iisdExtension_" + (mapping.table + "_" + mapping.field).toLowerCase())
            .filter("tr").first();
        }

        if ($facultyTableBody.length) {
          for (var mappingIndex = 0; mappingIndex < mappings.length; mappingIndex += 1) {
            var mapping = mappings[mappingIndex];
            if (!mapping || !mapping.orderId || !/^[A-Za-z][A-Za-z0-9_-]*$/.test(mapping.orderId) ||
              typeof mapping.field !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(mapping.field)) {
              continue;
            }
            if (mapping.source !== "teacher" && mapping.source !== "extension") continue;
            if (mapping.source === "extension" &&
              (typeof mapping.table !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(mapping.table))) {
              console.warn("IISD Faculty Edit: extension mapping has an invalid extension name:", mapping.field);
              continue;
            }

            var codeSet = getMappingCodeSet(mapping);
            var $newRow;
            if (mapping.source === "extension") {
              // Extension rows are complete server-rendered fragments. Move the entire row so
              // PowerSchool's translated control name and the fragment-authored cells stay intact.
              var $template = getExtensionTemplate(mapping);
              if (!$template.length) {
                console.warn("IISD Faculty Edit: no server-rendered extension field template exists for:", mapping.table, mapping.field);
                continue;
              }
              var $input = $template.find("input, select, textarea").first();
              var inputName = $input.attr("name");
              if (!inputName || inputName.indexOf("[") !== -1) {
                console.warn("IISD Faculty Edit: PowerSchool did not resolve the extension field name in its fragment:", mapping.table, mapping.field);
                continue;
              }
              var $existingInput = $facultyTable.find("[name]").filter(function () {
                return ($j(this).attr("name") || "").toLowerCase() === inputName.toLowerCase();
              }).first();
              if ($existingInput.length) {
                // Reuse a control already rendered by PowerSchool rather than submitting duplicates.
                $existingInput.closest("tr").attr("id", getMappingRowId(mapping));
                if (codeSet) $existingInput.attr("data-iisd-codeset-key", codeSet.key)
                  .attr("data-iisd-legacy-label", mapping.label);
                continue;
              }
              $newRow = $template.detach().attr("id", getMappingRowId(mapping));
              if (codeSet) $input.attr("data-iisd-codeset-key", codeSet.key)
                .attr("data-iisd-legacy-label", mapping.label);
            } else {
              // Teacher mappings must refer to controls already rendered by PowerSchool.
              // Reuse and move that native row instead of synthesizing a replacement control or cells.
              var teacherInputName = mapping.field;
              var $existingTeacherInput = $facultyTable.find("[name]").filter(function () {
                return ($j(this).attr("name") || "").toLowerCase() === teacherInputName.toLowerCase();
              }).first();
              if ($existingTeacherInput.length) {
                $existingTeacherInput.closest("tr").attr("id", getMappingRowId(mapping));
                continue;
              }
              console.warn("IISD Faculty Edit: no PowerSchool-rendered teacher field exists for mapping:", mapping.field);
              continue;
            }
            if (!$facultyTableBody.length) continue;
            $facultyTableBody.append($newRow);
          }
        } else if (mappings.length) {
          console.warn("IISD Faculty Edit: could not find a faculty form table for configured mappings.");
        }
        // Remove unused source rows after configured rows have been moved into the form.
        $j(".iisd-extension-templates").remove();

        function isHeaderRow() {
          return /(?:^|\s)headerrow(?:\s|$)/i.test($j(this).attr("class") || "");
        }

        /**
         * Resolve an order/group member key to matching table rows.
         * Prefer explicit row IDs, then plugin-created mapping IDs, known page IDs, and finally
         * PowerSchool validation keys to tolerate differences between page versions.
         */
        function getRowsByFieldName(fieldName, includeEthnicityHeader, configuredRowIds) {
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
            var rowId = getMappingRowId(mapping);
            var $mappingRow = $j("#" + rowId);
            return $mappingRow.length ? [$mappingRow] : [];
          }

          var knownRows = [];
          if (fieldName === "Ethnicity") {
            // Ethnicity is a visual group made of a header and multiple controls, not one row.
            if (includeEthnicityHeader !== false) {
              $j("tr").filter(isHeaderRow).filter(function () {
                return $j(this).text().replace(/\s+/g, " ").trim() === "Federal Ethnicity and Race";
              }).each(function () {
                knownRows.push($j(this));
              });
            }

            var ethnicitySelectors = [
              "tr[id$='TRFedEthnicity']",
              "tr[id$='TRRace']",
              "tr[id$='TREthnicity']",
              "#ethnicitySelect"
            ];
            for (var selectorIndex = 0; selectorIndex < ethnicitySelectors.length; selectorIndex += 1) {
              $j(ethnicitySelectors[selectorIndex]).each(function () {
                var $element = $j(this);
                var $row = $element.is("tr") ? $element : $element.closest("tr");
                var alreadyIncluded = false;
                for (var ethnicityIndex = 0; ethnicityIndex < knownRows.length; ethnicityIndex += 1) {
                  if (knownRows[ethnicityIndex][0] === $row[0]) {
                    alreadyIncluded = true;
                    break;
                  }
                }
                if ($row.length && !alreadyIncluded) knownRows.push($row);
              });
            }
            if (knownRows.length) return knownRows;
          }

          var knownRowIds = rowIds[fieldName];
          if (knownRowIds) {
            if (typeof knownRowIds === "string") knownRowIds = [knownRowIds];
            for (var knownIndex = 0; knownIndex < knownRowIds.length; knownIndex += 1) {
              var $knownRow = $j("#" + knownRowIds[knownIndex]);
              if ($knownRow.length) knownRows.push($knownRow);
            }
            if (knownRows.length) return knownRows;
          }

          if (fieldName === "homeschool") {
            var $homeSchoolRow = $j("#homeschool").closest("tr");
            if ($homeSchoolRow.length) return [$homeSchoolRow];
          }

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
                console.warn("IISD Faculty Edit: could not read a faculty field validation key.", error);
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
              $control.on("mousedown.iisdFacultyReadonly keydown.iisdFacultyReadonly", function (event) {
                if (event.type === "keydown" && event.which === 9) return;
                event.preventDefault();
                if (event.type === "mousedown") $control.trigger("focus");
              });
              $control.on("change.iisdFacultyReadonly", function () {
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
              console.warn("IISD Faculty Edit: configured " + (hidden ? "hidden" : "read-only") +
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

          if (group.headerMode === "existingId" &&
            typeof group.headerRowId === "string" &&
            /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(group.headerRowId)) {
            var $headerById = $j("#" + group.headerRowId).filter("tr");
            if ($headerById.length) groupRows.push($headerById);
            else console.warn("IISD Faculty Edit: configured header row ID was not found:", group.headerRowId);
          } else if (group.headerMode === "existing") {
            $j("tr").filter(isHeaderRow).filter(function () {
              return $j(this).text().replace(/\s+/g, " ").trim() === group.label.trim();
            }).each(function () {
              groupRows.push($j(this));
            });
            if (!groupRows.length) {
              console.warn("IISD Faculty Edit: no existing header row matched the column-group label:", group.label);
            }
          } else if (group.headerMode === "new") {
            var generatedHeaderId = "iisdFacultyEditHeader_" + group.groupId;
            var $generatedHeader = $facultyTableBody.find("#" + generatedHeaderId).filter("tr").first();
            if (!$generatedHeader.length) {
              // Generate a header only for an administrator-selected new group. Derive the
              // span from an existing form row and render the configured label as text.
              var columnCount = 0;
              $facultyTableBody.children("tr").not(isHeaderRow).first().children("td, th").each(function () {
                var span = parseInt($j(this).attr("colspan"), 10);
                columnCount += span > 0 ? span : 1;
              });
              if (!columnCount) columnCount = 2;
              $generatedHeader = $j("<tr>")
                .attr("id", generatedHeaderId)
                .addClass("headerrow iisd-faculty-edit-generated-header")
                .append($j("<td>").attr("colspan", columnCount).addClass("bold").text(group.label));
              $facultyTableBody.append($generatedHeader);
            }
            groupRows.push($generatedHeader);
          } else {
            console.warn("IISD Faculty Edit: column group has an unsupported header mode:", group.label);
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
              console.error("IISD Faculty Edit: horizontal group layout script is unavailable.");
            } else {
              var $horizontal = window.IISDGroupLayout.horizontal($j, group, headerRows, resolvedMembers, $facultyTableBody);
              if ($horizontal) {
                horizontalHeaders = horizontalHeaders.concat(headerRows);
                return [$horizontal];
              }
            }
          }
          styleFacultyGroup(groupRows, headerRows);
          recordGroupHeaderVisibility(headerRows, resolvedMembers);
          return groupRows;
        }

        function createSubmitRows(order, $table, $body) {
          var rows = {};
          if (!order.some(function (key) {
            return typeof key === "string" && /^submit:submit-[A-Za-z0-9_-]{1,70}$/.test(key);
          })) return rows;
          if (!$body.length) {
            console.error("IISD Faculty Edit: unable to find the demographics table for additional Submit buttons.");
            return rows;
          }
          var $form = $table.closest("form");
          var $candidates = $form.find("button[name=submit], button[type=submit], button:not([type]), input[type=submit], input[type=image]")
            .filter(function () { return this.form === $form[0]; });
          var $footerCandidates = $candidates.filter(function () { return $j(this).closest(".button-row").length; });
          var $original = $footerCandidates.length === 1 ? $footerCandidates : $candidates;
          if ($original.length !== 1) {
            console.error("IISD Faculty Edit: unable to identify the original Submit button; additional buttons are disabled.");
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
            var $row = $j("<tr>").addClass("iisd-faculty-edit-submit-row").append($cell);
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
          var submitRows = createSubmitRows(config.order, $facultyTable, $facultyTableBody);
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
            positionFirstSubmitRow(orderedRows, submitRows, $facultyTableBody);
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
                orderedRows[orderRowIndex].row.attr("id", "iisdFacultyEditOrderRow" + orderRowIndex);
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
            console.info("IISD Faculty Edit: ordered matching faculty fields:", orderedFieldNames.join(", "));
          } else {
            console.warn("IISD Faculty Edit: no configured faculty fields matched this page.");
          }
        }

        for (var relatedIndex = 0; relatedIndex < mappings.length; relatedIndex += 1) {
          var relatedMapping = mappings[relatedIndex];
          if (relatedMapping && relatedMapping.source === "table") {
            // Related tables remain metadata-only until a district-specific binding is implemented.
            console.info("IISD Faculty Edit: mapping requires a district-specific data binding and is not rendered:", relatedMapping.field);
          }
        }

        function styleTrailingFacultyGroups(orderedRows) {
          if (!orderedRows || !orderedRows.length) return;
          var $allRows = $facultyTableBody.children("tr");
          var lastOrderedRowIndex = $allRows.index(orderedRows[orderedRows.length - 1].row);
          if (lastOrderedRowIndex !== -1) {
            var trailingRows = $allRows.slice(lastOrderedRowIndex + 1);
            var currentHeaderRow = null;
            var memberRowsUnderHeader = [];

            trailingRows.each(function () {
              var $row = $j(this);
              var isHeader = /(?:^|\s)headerrow(?:\s|$)/i.test($row.attr("class") || "");

              if (isHeader) {
                if (memberRowsUnderHeader.length) {
                  var headers = currentHeaderRow ? [currentHeaderRow] : [];
                  styleFacultyGroup(headers.concat(memberRowsUnderHeader), headers);
                }
                currentHeaderRow = $row;
                memberRowsUnderHeader = [];
              } else {
                // This is a member row under the current header
                memberRowsUnderHeader.push($row);
              }
            });

            if (memberRowsUnderHeader.length) {
              var lastHeaders = currentHeaderRow ? [currentHeaderRow] : [];
              styleFacultyGroup(lastHeaders.concat(memberRowsUnderHeader), lastHeaders);
            }
          }
        }
        styleTrailingFacultyGroups(orderedRows);
      }

      /** Initialize jQuery UI autocomplete on CodeSet-backed input fields. */
      function initializeAutocomplete() {
        var codeSets = definition.codeSets || [];
        var forms = [];

        function getCodeSetOptions(entry) {
          var $textarea = $j("#" + entry.optionsId);
          var options = [];
          if ($textarea.length) {
            var $temp = $j("<div>").html($textarea.val());
            $temp.find("option").each(function () {
              var value = $j(this).val();
              if (value) options.push(value);
            });
          }
          return options;
        }

        codeSets.filter(function (entry) { return entry.source === "standard"; }).forEach(function (entry) {
          var $row = $j("#" + entry.rowId);
          var $control = $row.filter("input, select, textarea")
            .add($row.find("input, select, textarea")).first();
          if (!$control.length) {
            $control = $j("input, select, textarea").filter(function () {
              try { return JSON.parse($j(this).attr("data-validation") || "{}").key === entry.validationKey; }
              catch (error) { return false; }
            }).first();
          }
          if ($control.length) $control.attr("data-iisd-codeset-key", entry.key);
        });

        $j("[data-iisd-codeset-key]").each(function () {
          var $input = $j(this);
          var entry = codeSets.filter(function (candidate) {
            return candidate.key === $input.attr("data-iisd-codeset-key");
          })[0];
          if (!entry) return;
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
          var codeSetOptions = getCodeSetOptions(entry);
          if (!codeSetOptions.length) {
            console.error("IISD Faculty: CodeSet options are missing or empty for " + entry.key + ".");
            $input.after($j("<span>").text(" CodeSet has no available values. Contact an administrator."));
          }
          var settings = config.autocompleteSettings || {};
          var setting = settings[entry.key] || settings[entry.legacyLabel] ||
            settings[$input.attr("data-iisd-legacy-label")] || settings[$input.attr("name")];
          var allowFreeForm = !!setting && setting.allowFreeForm === true;
          var originalValue = $input.val() || "";

          function validate() {
            var value = $input.val() || "";
            var valid = $input[0].disabled || $input[0].readOnly || allowFreeForm ||
              !value || value === originalValue || codeSetOptions.indexOf(value) !== -1;
            if ($input[0].setCustomValidity) {
              $input[0].setCustomValidity(valid ? "" : "Choose a value from the CodeSet.");
            }
            return valid;
          }

          $input.on("input change", validate);
          $input.on("blur", function () {
            if (!validate() && $input[0].reportValidity) $input[0].reportValidity();
          });
          var $form = $input.closest("form");
          $form.on("submit", function (event) {
            if (!validate()) {
              event.preventDefault();
              if ($input[0].reportValidity) $input[0].reportValidity();
            }
          });
          if ($form.length) {
            var formEntry = forms.filter(function (item) { return item.element === $form[0]; })[0];
            if (!formEntry) {
              formEntry = { element: $form[0], fields: [] };
              forms.push(formEntry);
            }
            formEntry.fields.push({ validate: validate, input: $input[0] });
          }
          if (typeof $input.autocomplete === "function") {
            $input.autocomplete({
              source: function (request, response) {
                var term = request.term.toLowerCase();
                response(codeSetOptions.filter(function (option) {
                  return option.toLowerCase().indexOf(term) !== -1;
                }));
              },
              minLength: 0,
              change: validate
            });
            $input.on("focus", function () {
              if ($input.val() === "") $input.autocomplete("search", "");
            });
          } else {
            console.warn("IISD Faculty Edit: jQuery UI autocomplete is unavailable; CodeSet validation remains active.");
          }
        });

        forms.forEach(function (formEntry) {
          function blockInvalidSubmission(event) {
            var firstInvalid = null;
            formEntry.fields.forEach(function (field) {
              if (!field.validate() && !firstInvalid) firstInvalid = field.input;
            });
            if (firstInvalid) {
              event.preventDefault();
              event.stopImmediatePropagation();
              if (firstInvalid.reportValidity) firstInvalid.reportValidity();
            }
          }

          formEntry.element.addEventListener("submit", blockInvalidSubmission, true);
          formEntry.element.addEventListener("click", function (event) {
            var target = event.target;
            while (target && target !== formEntry.element) {
              var tag = (target.tagName || "").toLowerCase();
              var type = (target.type || (tag === "button" ? "submit" : "")).toLowerCase();
              if ((tag === "button" || tag === "input") && (type === "submit" || type === "image")) {
                blockInvalidSubmission(event);
                return;
              }
              target = target.parentNode;
            }
          }, true);
          formEntry.element.addEventListener("keydown", function (event) {
            var target = event.target;
            if ((event.key !== "Enter" && event.keyCode !== 13) || event.isComposing ||
              !target || (target.tagName || "").toLowerCase() !== "input") return;
            var type = (target.type || "text").toLowerCase();
            if (["button", "submit", "reset", "checkbox", "radio", "image", "file"].indexOf(type) !== -1) return;
            var widget = $j(target).data("ui-autocomplete") || $j(target).data("autocomplete");
            if (widget && widget.menu && widget.menu.active && widget.menu.active.length &&
              widget.menu.element.is(":visible")) return;
            blockInvalidSubmission(event);
          }, true);
        });
      }

      // Load deployment defaults before resolving order keys so newly merged groups are visible.
      // Always apply the page changes: if the defaults request fails, saved configuration still works.
      function loadDefaultsAndApply() {
        $j.getJSON("/admin/iisd_configuration/" + definition.defaultColumnGroupsFile + "?v=26.12.155")
          .done(function (defaultsConfig) {
            if (!hasSavedConfiguration) applyDeployedColumnGroups(defaultsConfig);
          })
          .fail(function () {
            console.warn("IISD Faculty Edit: default column-group configuration could not be loaded.");
          })
          .always(function () {
            applyFacultyPageChanges();
            initializeAutocomplete();
            next();
          });
      }
      if (!window.IISDRegistrations) {
        console.error("IISD Faculty: registration loader could not be loaded.");
        $j("#iisd-faculty-edit-config").after($j("<p>").text(
          "Faculty registrations could not be loaded; CodeSet validation is unavailable. Contact an administrator."));
        loadDefaultsAndApply();
      } else {
        window.IISDRegistrations.load($j, "staff-edit", definition, config.additionalFields, function (errors) {
          if (errors.length) $j("#iisd-faculty-edit-config").after($j("<p>").text(
            "Faculty registration warnings: " + errors.join(" ") + " CodeSet validation may be unavailable."));
          loadDefaultsAndApply();
        });
      }
    });
  });
});
