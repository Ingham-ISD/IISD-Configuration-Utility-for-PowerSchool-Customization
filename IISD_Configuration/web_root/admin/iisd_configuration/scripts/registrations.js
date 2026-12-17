window.IISDRegistrations = (function () {
  "use strict";

  var directory = "/admin/iisd_configuration/registrations/";
  var filenamePattern = /^registration_[A-Za-z0-9_-]+\.json$/;
  var identifierPattern = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
  var fieldIdPattern = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;
  var rowPattern = /^[A-Za-z][A-Za-z0-9_-]{0,159}$/;
  var pagePaths = {
    "staff-new": true, "staff-edit": true, "student-demographics": true,
    "student-edittransfer1": true, "student-emergency": true, "teacher-student-demo": true,
    "teacher-student-504": true
  };

  function key(field) {
    return (field.source || "extension").toLowerCase() + ":" +
      ((field.table || "").toLowerCase()) + ":" + field.field.toLowerCase();
  }

  function validateManifest(manifest, filename) {
    if (!manifest || manifest.version !== 1 || typeof manifest.plugin !== "string" ||
      filename !== "registration_" + manifest.plugin + ".json" ||
      !manifest.pages || typeof manifest.pages !== "object" || Array.isArray(manifest.pages) ||
      !Array.isArray(manifest.fields)) throw new Error("Invalid registration structure.");
    if (typeof manifest.codeSets !== "undefined" && !Array.isArray(manifest.codeSets)) {
      throw new Error("Invalid CodeSet registrations.");
    }
    (manifest.codeSets || []).forEach(function (entry) {
      var isStudent = entry && typeof entry.page === "string" &&
        (entry.page.indexOf("student-") === 0 || entry.page === "teacher-student-demo");
      if (!entry || typeof entry.key !== "string" || !identifierPattern.test(entry.key) ||
        (!isStudent && (typeof entry.legacyLabel !== "string" || !entry.legacyLabel.trim() || entry.legacyLabel.length > 200)) ||
        typeof entry.field !== "string" || !identifierPattern.test(entry.field) ||
        typeof entry.optionsId !== "string" || !rowPattern.test(entry.optionsId) ||
        (typeof entry.codeType !== "undefined" &&
          (typeof entry.codeType !== "string" || !entry.codeType.trim() || entry.codeType.length > 200)) ||
        (isStudent && ((entry.page !== "student-demographics" && entry.page !== "teacher-student-demo") ||
          (entry.optionsKind !== "codeset" && entry.optionsKind !== "datalist") ||
          (entry.optionsKind === "codeset" && !entry.codeType) ||
          (entry.optionsKind === "datalist" && (typeof entry.listLabel !== "string" ||
            !entry.listLabel.trim() || entry.listLabel.length > 200)))) ||
        (isStudent ? (entry.source !== "student" && entry.source !== "extension") :
          (typeof entry.page !== "undefined" || (entry.source !== "standard" && entry.source !== "extension"))) ||
        (entry.source === "extension" && (typeof entry.table !== "string" || !identifierPattern.test(entry.table))) ||
        (entry.source === "standard" && (typeof entry.rowId !== "string" || !rowPattern.test(entry.rowId) ||
          typeof entry.validationKey !== "string" || !fieldIdPattern.test(entry.validationKey)))) {
        throw new Error("Invalid CodeSet registration.");
      }
      if (isStudent) {
        if (!manifest.pages[entry.page] || !manifest.fields.some(function (field) {
          return field && field.source === entry.source && typeof field.field === "string" &&
            field.field.toLowerCase() === entry.field.toLowerCase() &&
            (entry.source !== "extension" || (typeof field.table === "string" &&
              field.table.toLowerCase() === entry.table.toLowerCase())) &&
            field.rows && field.rows[entry.page];
        })) throw new Error("Student option registration requires a matching field and fragment.");
      } else if (!manifest.pages["staff-new"] || !manifest.pages["staff-edit"] ||
        (entry.source === "extension" && !manifest.fields.some(function (field) {
          return field && field.source === "extension" && typeof field.table === "string" &&
            typeof field.field === "string" && field.table.toLowerCase() === entry.table.toLowerCase() &&
            field.field.toLowerCase() === entry.field.toLowerCase() && field.rows &&
            field.rows["staff-new"] && field.rows["staff-edit"];
        }))) {
        throw new Error("CodeSet registration requires matching faculty fragments and fields.");
      }
    });
    Object.keys(manifest.pages).forEach(function (page) {
      if (!Object.prototype.hasOwnProperty.call(pagePaths, page) ||
        typeof manifest.pages[page] !== "string" ||
        !/^\/[A-Za-z0-9_./-]+\.txt$/.test(manifest.pages[page]) ||
        manifest.pages[page].indexOf("..") !== -1 || manifest.pages[page].indexOf("//") !== -1) {
        throw new Error("Invalid page fragment: " + page);
      }
    });
    manifest.fields.forEach(function (field) {
      if (!field || typeof field.id !== "string" || !fieldIdPattern.test(field.id) ||
        typeof field.label !== "string" || !field.label.trim() || field.label.length > 200 ||
        typeof field.field !== "string" || !identifierPattern.test(field.field) ||
        typeof field.coreTable !== "string" || !identifierPattern.test(field.coreTable) ||
        (field.source !== "extension" && field.source !== "student") ||
        !field.rows || typeof field.rows !== "object" || Array.isArray(field.rows) ||
        !Object.keys(field.rows).length) throw new Error("Invalid field registration.");
      if (field.source === "extension" &&
        (typeof field.table !== "string" || !identifierPattern.test(field.table) ||
          typeof field.dbTableName !== "string" || !identifierPattern.test(field.dbTableName))) {
        throw new Error("Invalid extension identifiers: " + field.id);
      }
      if (field.alternateCoreTable &&
        (typeof field.alternateCoreTable !== "string" || !identifierPattern.test(field.alternateCoreTable))) {
        throw new Error("Invalid alternate core table: " + field.id);
      }
      Object.keys(field.rows).forEach(function (page) {
        var row = field.rows[page];
        if (!Object.prototype.hasOwnProperty.call(manifest.pages, page) ||
          typeof row !== "string" || !rowPattern.test(row)) {
          throw new Error("Invalid row for " + field.id + " on " + page);
        }
      });
    });
    if (typeof manifest.columnGroups !== "undefined" && !Array.isArray(manifest.columnGroups)) {
      throw new Error("Invalid provider column groups.");
    }
    var groupIds = Object.create(null);
    var groupContainers = Object.create(null);
    var groupedFields = Object.create(null);
    (manifest.columnGroups || []).forEach(function (group) {
      if (!group || typeof group.id !== "string" || !/^group-[A-Za-z0-9_-]{1,73}$/.test(group.id) ||
        typeof group.page !== "string" ||
        (group.page.indexOf("student-") !== 0 && group.page !== "teacher-student-demo") ||
        !Object.prototype.hasOwnProperty.call(manifest.pages, group.page) ||
        typeof group.label !== "string" || !group.label.trim() || group.label.length > 200 ||
        group.layout !== "horizontal" || typeof group.containerId !== "string" ||
        !/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(group.containerId) ||
        !Array.isArray(group.members) || !group.members.length) {
        throw new Error("Invalid provider column group.");
      }
      var id = group.id.toLowerCase();
      var container = group.page + ":" + group.containerId.toLowerCase();
      if (groupIds[id] || groupContainers[container]) throw new Error("Duplicate provider column group.");
      groupIds[id] = true;
      groupContainers[container] = true;
      group.members.forEach(function (memberId) {
        if (typeof memberId !== "string" || !fieldIdPattern.test(memberId)) {
          throw new Error("Invalid provider column group member.");
        }
        var memberKey = group.page + ":" + memberId.toLowerCase();
        var matches = manifest.fields.filter(function (field) {
          return field.id.toLowerCase() === memberId.toLowerCase() &&
            field.source === "extension" && field.rows[group.page];
        });
        if (groupedFields[memberKey] || matches.length !== 1) {
          throw new Error("Duplicate or unknown provider column group member: " + memberId);
        }
        groupedFields[memberKey] = true;
      });
    });
  }

  function expectedRow(field) {
    if (field.source === "extension") return "iisdExtension_" + (field.table + "_" + field.field).toLowerCase();
    var name = field.field.toLowerCase();
    if (name === "balance1") name = "lunchbalance";
    if (name === "attendance_letter") name = "attendancelettersent";
    return "iisdStudent_" + name;
  }

  function merge(manifests, page, definition, savedMappings) {
    var errors = [];
    var knownIds = Object.create(null);
    var registered = Object.create(null);
    var claimedRows = Object.create(null);
    var studentFields = definition.studentFields || [];
    definition.studentFields = studentFields;
    var extensionFields = definition.extensionFields;
    var known = Object.create(null);
    var standard = Object.create(null);
    definition.fields.forEach(function (field) { standard[field[0].toLowerCase()] = true; });
    studentFields.concat(extensionFields).forEach(function (field) {
      known[key(field)] = field;
      claimedRows[expectedRow(field).toLowerCase()] = key(field);
    });

    manifests.forEach(function (entry) {
      var manifest = entry.data;
      try {
        validateManifest(manifest, entry.filename);
      } catch (error) {
        errors.push(entry.filename + ": " + error.message);
        return;
      }
      var acceptedFields = Object.create(null);
      manifest.fields.forEach(function (field) {
        var id = field.id.toLowerCase();
        var fieldKey = key(field);
        var duplicate = knownIds[id] || registered[fieldKey];
        if (duplicate) {
          errors.push(entry.filename + ": duplicate registration " + field.id + ".");
          return;
        }
        knownIds[id] = true;
        registered[fieldKey] = true;
        if (!field.rows[page]) return;
        if (page === "staff-edit" &&
          (!field.rows["staff-new"] || field.rows["staff-new"] !== expectedRow(field))) {
          errors.push(field.id + ": New Staff Member row is missing or incompatible.");
          return;
        }
        if (field.source === "student" && page.indexOf("staff-") === 0) {
          errors.push(field.id + ": student fields are not supported on faculty pages.");
          return;
        }
        if (field.rows[page] !== expectedRow(field)) {
          errors.push(field.id + ": row ID does not match the runtime template convention.");
          return;
        }
        var rowKey = field.rows[page].toLowerCase();
        if (claimedRows[rowKey] && claimedRows[rowKey] !== fieldKey) {
          errors.push(field.id + ": duplicate row ID " + field.rows[page] + ".");
          return;
        }
        claimedRows[rowKey] = fieldKey;
        var existing = known[fieldKey];
        if (!existing && field.source === "extension") {
          existing = extensionFields.filter(function (candidate) {
            return candidate.field.toLowerCase() === field.field.toLowerCase() &&
              (candidate.dbTableName.toLowerCase() === field.table.toLowerCase() ||
                candidate.table.toLowerCase() === field.dbTableName.toLowerCase());
          })[0];
        }
        if (existing) {
          if (existing.coreTable.toLowerCase() !== field.coreTable.toLowerCase() ||
            (field.source === "extension" && existing.dbTableName.toLowerCase() !== field.dbTableName.toLowerCase())) {
            errors.push(field.id + ": conflicts with an existing catalog field.");
          } else {
            acceptedFields[fieldKey] = true;
          }
          return;
        }
        if (field.source === "student" && standard[field.field.toLowerCase()]) {
          errors.push(field.id + ": duplicates a standard field.");
          return;
        }
        var conflictingMapping = savedMappings.some(function (mapping) {
          if (!mapping || typeof mapping.field !== "string" || mapping.source !== field.source ||
            mapping.field.toLowerCase() !== field.field.toLowerCase()) return false;
          if (field.source === "extension" && (typeof mapping.table !== "string" ||
            (mapping.table.toLowerCase() !== field.table.toLowerCase() &&
              mapping.table.toLowerCase() !== field.dbTableName.toLowerCase()))) return false;
          return typeof mapping.coreTable === "string" && mapping.coreTable &&
            mapping.coreTable.toLowerCase() !== field.coreTable.toLowerCase();
        });
        if (conflictingMapping) {
          errors.push(field.id + ": conflicts with a saved mapping.");
          return;
        }
        var catalogField = {
          label: field.label, field: field.field, source: field.source,
          table: field.table || "", dbTableName: field.dbTableName || "",
          coreTable: field.coreTable, alternateCoreTable: field.alternateCoreTable || ""
        };
        (field.source === "student" ? studentFields : extensionFields).push(catalogField);
        known[fieldKey] = catalogField;
        acceptedFields[fieldKey] = true;
      });
      (manifest.columnGroups || []).forEach(function (group) {
        if (group.page !== page) return;
        var members = group.members.map(function (memberId) {
          return manifest.fields.filter(function (field) {
            return field.id.toLowerCase() === memberId.toLowerCase();
          })[0];
        });
        if (members.some(function (field) { return !acceptedFields[key(field)]; })) {
          errors.push(group.id + ": one or more group fields are unavailable.");
          return;
        }
        if (!definition.providerGroups) definition.providerGroups = [];
        if (definition.providerGroups.some(function (existing) {
          return existing.id.toLowerCase() === group.id.toLowerCase() ||
            existing.containerId.toLowerCase() === group.containerId.toLowerCase() ||
            existing.members.some(function (existingMember) {
              return members.some(function (member) { return key(existingMember) === key(member); });
            });
        })) {
          errors.push(group.id + ": duplicate provider group, container, or field.");
          return;
        }
        definition.providerGroups.push({
          id: group.id, label: group.label, containerId: group.containerId, layout: group.layout,
          members: members.map(function (field) {
            return {
              source: field.source, table: field.table, dbTableName: field.dbTableName,
              field: field.field, rowId: field.rows[page]
            };
          })
        });
      });
      if (!manifest.pages[page]) return;
      if (!definition.codeSets) definition.codeSets = [];
      (manifest.codeSets || []).forEach(function (entry) {
        if (entry.page ? entry.page !== page : page.indexOf("staff-") !== 0) return;
        if ((entry.source === "standard" && !standard[entry.field.toLowerCase()]) ||
          (entry.source !== "standard" && !acceptedFields[key(entry)])) {
          errors.push(entry.key + ": CodeSet field is unavailable or conflicts with another registration.");
          return;
        }
        var duplicate = definition.codeSets.some(function (existing) {
          return existing.key.toLowerCase() === entry.key.toLowerCase() ||
            existing.optionsId.toLowerCase() === entry.optionsId.toLowerCase() ||
            (existing.source === entry.source && existing.field.toLowerCase() === entry.field.toLowerCase() &&
              (entry.source !== "extension" || existing.table.toLowerCase() === entry.table.toLowerCase()));
        });
        if (duplicate) {
          errors.push(entry.key + ": duplicate CodeSet registration.");
          return;
        }
        definition.codeSets.push(entry);
      });
    });
    return errors;
  }

  function load($j, page, definition, savedMappings, complete, useTeacherSnapshot) {
    var errors = [];
    function report(message) {
      errors.push(message);
      console.warn("IISD Registrations: " + message);
    }
    if (useTeacherSnapshot) {
      var snapshotField = typeof document === "undefined" ? null :
        document.getElementById(page === "teacher-student-504"
          ? "iisd-teacher-student-504-registration-snapshot"
          : "iisd-teacher-registration-snapshot");
      var snapshot;
      try {
        snapshot = JSON.parse(snapshotField ? snapshotField.value : "");
        if ((page !== "teacher-student-demo" && page !== "teacher-student-504") ||
          !snapshot || snapshot.version !== 1 ||
          !Array.isArray(snapshot.manifests) || snapshot.manifests.some(function (entry) {
            return !entry || typeof entry.filename !== "string" || !filenamePattern.test(entry.filename) ||
              !entry.data || !entry.data.pages || !entry.data.pages[page];
          })) throw new Error("Invalid teacher registration snapshot.");
      } catch (error) {
        report("Teacher registration metadata is missing or invalid. Ask an administrator to open and save " +
          "the matching Teacher Student Page Settings page to refresh it.");
        complete(errors);
        return;
      }
      merge(snapshot.manifests, page, definition, savedMappings).forEach(report);
      complete(errors);
      return;
    }
    function loadIndex(index) {
      if (!index || index.version !== 1 || !Array.isArray(index.files) ||
        index.files.some(function (name) { return typeof name !== "string" || !filenamePattern.test(name); })) {
        report("Registration index is invalid.");
        complete(errors);
        return;
      }
      var filenames = [];
      index.files.forEach(function (name) {
        if (filenames.indexOf(name) !== -1) report("Duplicate filename in registration index: " + name);
        else filenames.push(name);
      });
      var manifests = new Array(filenames.length);
      var remaining = filenames.length;
      function finish() {
        var loaded = manifests.filter(function (entry) { return !!entry; });
        merge(loaded, page, definition, savedMappings).forEach(report);
        complete(errors, loaded);
      }
      if (!remaining) { finish(); return; }
      filenames.forEach(function (name, index) {
        $j.ajax({ url: directory + name, dataType: "json", cache: false })
          .done(function (data) { manifests[index] = { filename: name, data: data }; })
          .fail(function (xhr, status) {
            if (xhr && xhr.status === 404) {
              console.info("IISD Registrations: " + name + " was not found; its plugin may not be installed or enabled.");
              return;
            }
            report("Could not load " + name + " (HTTP " + (xhr ? xhr.status : "unknown") +
              ", " + (status || "error") + "); check plugin availability and server access.");
          })
          .always(function () { remaining -= 1; if (!remaining) finish(); });
      });
    }
    var preference = typeof document === "undefined" ? null : document.getElementById("iisd-registration-preference");
    var value = preference ? preference.value.trim() : "";
    if (value) {
      var index;
      try {
        index = JSON.parse(value);
      } catch (error) {
        report("Saved registration list is invalid JSON.");
        complete(errors);
        return;
      }
      loadIndex(index);
      return;
    }
    $j.ajax({ url: directory + "index.json", dataType: "json", cache: false })
      .done(loadIndex)
      .fail(function () {
        report("Registration index could not be loaded.");
        complete(errors);
      });
  }

  function findCodeSet(definition, mapping) {
    if (!mapping || typeof mapping.field !== "string") return null;
    return (definition.codeSets || []).filter(function (entry) {
      if (entry.source !== mapping.source || entry.field.toLowerCase() !== mapping.field.toLowerCase()) return false;
      if (entry.source !== "extension") return true;
      if (typeof mapping.table !== "string") return false;
      if (entry.table.toLowerCase() === mapping.table.toLowerCase()) return true;
      return (definition.extensionFields || []).some(function (field) {
        return field.field.toLowerCase() === entry.field.toLowerCase() &&
          field.table.toLowerCase() === entry.table.toLowerCase() &&
          field.dbTableName.toLowerCase() === mapping.table.toLowerCase();
      });
    })[0] || null;
  }

  function findProviderGroup(definition, mapping) {
    if (!mapping || mapping.source !== "extension" || typeof mapping.field !== "string" ||
      typeof mapping.table !== "string") return null;
    return (definition.providerGroups || []).filter(function (group) {
      return group.members.some(function (member) {
        return member.field.toLowerCase() === mapping.field.toLowerCase() &&
          (member.table.toLowerCase() === mapping.table.toLowerCase() ||
            member.dbTableName.toLowerCase() === mapping.table.toLowerCase());
      });
    })[0] || null;
  }

  function applyProviderGroupLayouts(definition, config) {
    (Array.isArray(config.columnGroups) ? config.columnGroups : []).forEach(function (group) {
      if (!group || group.providerGroup !== true) return;
      var provider = (definition.providerGroups || []).filter(function (entry) {
        return entry.id === group.groupId;
      })[0];
      if (provider) group.layout = provider.layout;
    });
  }

  return {
    load: load, merge: merge, findCodeSet: findCodeSet, findProviderGroup: findProviderGroup,
    applyProviderGroupLayouts: applyProviderGroupLayouts, validateManifest: validateManifest
  };
}());
