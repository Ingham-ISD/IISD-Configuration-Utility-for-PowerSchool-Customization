window.IISDTeacherStudent504Definition = (function () {
  var definition = {
    registrationPage: "teacher-student-504",
    fields: [],
    teacherFields: [],
    studentFields: [],
    extensionFields: [],
    codeSets: [],
    builtInKey: function () { return ""; },
    makeDefaultConfig: function () {
      var mappings = definition.studentFields.map(function (field, index) {
        return {
          label: field.label,
          field: field.field,
          source: "student",
          table: "",
          coreTable: field.coreTable,
          alternateCoreTable: field.alternateCoreTable || "",
          joinKey: "",
          writeBack: "",
          orderId: "mapping-504-" + (index + 1)
        };
      });
      return {
        version: 1,
        order: mappings.map(function (mapping) { return "mapping:" + mapping.orderId; }),
        columnGroups: [],
        disabledDefaultGroups: [],
        readOnlyFields: mappings.map(function (mapping) { return "mapping:" + mapping.orderId; }),
        hiddenFields: [],
        additionalFields: mappings,
        autocompleteSettings: {}
      };
    },
    migrateLegacyConfig: function (value) {
      if (!value || typeof value !== "object" || Array.isArray(value) ||
        value.version !== 1 || !Array.isArray(value.order) ||
        !Array.isArray(value.readOnlyFields) || !Array.isArray(value.hiddenFields)) {
        throw new Error("The saved 504 teacher configuration is invalid.");
      }
      return value;
    }
  };
  return definition;
})();
