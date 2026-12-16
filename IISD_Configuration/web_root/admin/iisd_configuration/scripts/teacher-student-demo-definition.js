window.IISDTeacherStudentDemoDefinition = (function () {
  var fields = [
    { key: "studentName", label: "Student Name", cellValues: ["~[text]psx.html.teachers_studentpages.demo.name_last_first_mi[/text]"] },
    { key: "address", label: "Address", cellValues: ["~[text]psx.html.teachers_studentpages.demo.address[/text]"] },
    { key: "homePhone", label: "Home Phone", cellValues: ["~[text]psx.html.teachers_studentpages.demo.home_phone[/text]"] },
    { key: "mobilePhone", label: "Mobile Phone", rowId: "iisdStudent_mobilephone" },
    { key: "schoolEmail", label: "School Email", rowId: "iisdExtension_u_iisd_students_school_email" },
    { key: "personalEmail", label: "Personal Email", rowId: "iisdExtension_u_iisd_students_personal_email" },
    { key: "age", label: "Age", cellValues: ["~[text]psx.html.teachers_studentpages.demo.age[/text]"] },
    {
      key: "membershipYtd",
      label: "Aggregate Days Of Membership",
      cellValues: [
        "~[text]psx.html.teachers_studentpages.demo.aggregate_days_of[/text]",
        "~[text]psx.html.teachers_studentpages.demo.membership_ytd[/text]"
      ]
    },
    { key: "areaNeighborhood", label: "Area/Neighborhood", cellValues: ["~[text]psx.html.teachers_studentpages.demo.areaneighborhood[/text]"] },
    { key: "dateOfBirth", label: "Date of Birth", cellValues: ["~[text]psx.html.teachers_studentpages.demo.dob[/text]"] },
    { key: "ethnicity", label: "Ethnicity", cellValues: ["~[text]psx.html.teachers_studentpages.demo.ethnicity[/text]"] },
    { key: "fathersEmployer", label: "Father's Employer", cellValues: ["~[text]psx.html.teachers_studentpages.demo.fathers_employer[/text]"] },
    { key: "fathersHomePhone", label: "Father's Home Phone", cellValues: ["~[text]psx.html.teachers_studentpages.demo.fathers_home_phone[/text]"] },
    { key: "fathersName", label: "Father's Name", cellValues: ["~[text]psx.html.teachers_studentpages.demo.fathers_name[/text]"] },
    { key: "fathersDayPhone", label: "Father's Day Phone", cellValues: ["~[text]psx.html.teachers_studentpages.demo.fathers_day_phone[/text]"] },
    { key: "gender", label: "Gender", cellValues: ["~[text]psx.html.teachers_studentpages.demo.gender[/text]"] },
    { key: "gradeLevel", label: "Grade Level", cellValues: ["~[text]psx.html.teachers_studentpages.demo.grade_level[/text]"] },
    { key: "graduationYear", label: "Graduation Year", cellValues: ["~[text]psx.html.teachers_studentpages.demo.graduation_year[/text]"] },
    { key: "guardianship", label: "Guardianship", cellValues: ["~[text]psx.html.teachers_studentpages.demo.guardianship[/text]"] },
    { key: "guardianEmail", label: "Guardian Email", cellValues: ["~[text]psx.html.teachers_studentpages.demo.guardian_email[/text]"] },
    { key: "homeRoom", label: "Home Room", cellValues: ["~[text]psx.html.teachers_studentpages.demo.home_room[/text]"] },
    { key: "studentWebId", label: "Student Web ID", rowId: "iisdStudent_student_web_id" },
    { key: "lockerCombination", label: "Locker Combination", cellValues: ["~[text]psx.html.teachers_studentpages.demo.locker_combination[/text]"] },
    { key: "lockerNumber", label: "Locker Number", cellValues: ["~[text]psx.html.teachers_studentpages.demo.locker_number[/text]"] },
    { key: "mailingAddress", label: "Mailing Address", cellValues: ["~[text]psx.html.teachers_studentpages.demo.mailing_address[/text]"] },
    { key: "mothersEmployer", label: "Mother's Employer", cellValues: ["~[text]psx.html.teachers_studentpages.demo.mothers_employer[/text]"] },
    { key: "mothersHomePhone", label: "Mother's Home Phone", cellValues: ["~[text]psx.html.teachers_studentpages.demo.mothers_home_phone[/text]"] },
    { key: "mothersName", label: "Mother's Name", cellValues: ["~[text]psx.html.teachers_studentpages.demo.mothers_name[/text]"] },
    { key: "mothersDayPhone", label: "Mother's Day Phone", cellValues: ["~[text]psx.html.teachers_studentpages.demo.mothers_day_phone[/text]"] },
    { key: "studentId", label: "Student ID", cellValues: ["~[text]psx.html.teachers_studentpages.demo.student_id[/text]"] },
    { key: "studentNumber", label: "Student Number", cellValues: ["~[text]psx.html.teachers_studentpages.demo.student_number[/text]"] },
    { key: "stateStudentNumber", label: "State Student Number", cellValues: ["~[text]psx.html.teachers_studentpages.demo.state_student_number[/text]"] }
  ];

  function makeDefaultConfig() {
    var mappings = ["indian", "asian", "black", "pacific", "white", "hispanic"].map(function (suffix) {
      var field = definition.extensionFields.filter(function (entry) {
        return entry.table.toLowerCase() === "s_mi_stu_gc_x" &&
          entry.field.toLowerCase() === "ethnic" + suffix;
      })[0];
      if (!field) return null;
      return {
        label: field.label, field: field.field, source: "extension", table: field.table,
        coreTable: field.coreTable, alternateCoreTable: field.alternateCoreTable || "",
        joinKey: "DCID", writeBack: "", orderId: "mapping-iisd-ethnic-" + suffix
      };
    }).filter(function (mapping) { return !!mapping; });
    var groups = [
      { groupId: "group-homeaddress", label: "Home Address", members: ["address", "areaNeighborhood"] },
      { groupId: "group-mailingaddress", label: "Mailing Address - Copy From Home Address", members: ["mailingAddress"] },
      { groupId: "group-phonenumbewrs", label: "Phone Numbers", members: ["homePhone", "mobilePhone"] },
      { groupId: "group-ethnicity", label: "Federal Ethnicity and Race", members: ["ethnicity"] },
      { groupId: "group-oldguardianship", label: "Legacy Guardianship", members: [
        "guardianEmail", "guardianship", "fathersName", "fathersDayPhone", "fathersEmployer", "fathersHomePhone",
        "mothersName", "mothersDayPhone", "mothersEmployer", "mothersHomePhone"
      ] }
    ];
    var mappingKeys = mappings.map(function (mapping) { return "mapping:" + mapping.orderId; });
    if (mappingKeys.length) groups.splice(4, 0, {
      groupId: "group-ethnic-codes", label: "Ethnic Codes", members: mappingKeys
    });
    var order = fields.map(function (field) { return field.key; }).concat(mappingKeys);
    groups.forEach(function (group) {
      group.headerMode = "new";
      group.layout = "vertical";
      group.memberRowIds = {};
      group.memberOrder = group.members.map(function (key) { return { fieldKey: key }; });
      var insertAt = Math.min.apply(Math, group.members.map(function (key) { return order.indexOf(key); }));
      order = order.filter(function (key) { return group.members.indexOf(key) === -1; });
      order.splice(insertAt, 0, "group:" + group.groupId);
    });
    return {
      version: 1,
      order: order,
      columnGroups: groups,
      disabledDefaultGroups: [],
      readOnlyFields: fields.map(function (field) { return field.key; }).concat(mappingKeys),
      hiddenFields: [],
      additionalFields: mappings,
      autocompleteSettings: {}
    };
  }

  function registeredRowId(field) {
    var name = field.field.toLowerCase();
    return field.source === "student"
      ? "iisdStudent_" + (name === "balance1" ? "lunchbalance" :
        name === "attendance_letter" ? "attendancelettersent" : name)
      : "iisdExtension_" + (field.table + "_" + field.field).toLowerCase();
  }

  var definition = {
    fields: fields.map(function (field) { return [field.key, field.label]; }),
    teacherFields: fields,
    studentFields: [],
    extensionFields: [],
    makeDefaultConfig: makeDefaultConfig,
    registeredRowId: registeredRowId,
    builtInKey: function (field) {
      var rowId = registeredRowId(field);
      var existing = fields.filter(function (item) { return item.rowId === rowId; })[0];
      if (existing) return existing.key;
      if (field.source === "student") {
        if (field.field.toLowerCase() === "home_room") return "homeRoom";
        if (field.field.toLowerCase() === "state_studentnumber") return "stateStudentNumber";
      }
      return "";
    },
    migrateLegacyConfig: function (value) {
      if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1 ||
        !Array.isArray(value.order) || !Array.isArray(value.readOnlyFields) || !Array.isArray(value.hiddenFields)) {
        throw new Error("The saved teacher configuration is invalid.");
      }
      if (typeof value.columnGroups !== "undefined") return value;
      if (typeof value.additionalFields !== "undefined" && !Array.isArray(value.additionalFields)) {
        throw new Error("The saved teacher field list is invalid.");
      }
      var catalog = definition.studentFields.concat(definition.extensionFields);
      var mappings = [];
      var keys = Object.create(null);
      (value.additionalFields || []).forEach(function (legacy, index) {
        if (!legacy || typeof legacy.label !== "string" || !legacy.label.trim() ||
          typeof legacy.rowId !== "string" || keys["mapping:" + legacy.rowId]) {
          throw new Error("A saved teacher field is invalid or duplicated.");
        }
        var matches = catalog.filter(function (field) { return registeredRowId(field) === legacy.rowId; });
        if (matches.length !== 1) {
          throw new Error("Registration is unavailable for saved teacher field " + legacy.label + ".");
        }
        var field = matches[0];
        var orderId = "mapping-teacher-" + (index + 1);
        keys["mapping:" + legacy.rowId] = "mapping:" + orderId;
        mappings.push({
          label: legacy.label, field: field.field, source: field.source,
          table: field.table || "", coreTable: field.coreTable,
          alternateCoreTable: field.alternateCoreTable || "",
          joinKey: field.source === "extension" ? "DCID" : "", writeBack: "", orderId: orderId
        });
      });
      function translate(items) {
        return items.map(function (key) {
          if (typeof key !== "string") throw new Error("A saved teacher field key is invalid.");
          if (key.indexOf("mapping:") === 0 && !keys[key]) {
            throw new Error("A saved teacher mapping is missing: " + key);
          }
          return keys[key] || key;
        });
      }
      var order = translate(value.order);
      fields.forEach(function (field) { if (order.indexOf(field.key) === -1) order.push(field.key); });
      return {
        version: 1, order: order, columnGroups: [], disabledDefaultGroups: [],
        readOnlyFields: translate(value.readOnlyFields), hiddenFields: translate(value.hiddenFields),
        additionalFields: mappings, autocompleteSettings: {}
      };
    }
  };
  return definition;
})();
