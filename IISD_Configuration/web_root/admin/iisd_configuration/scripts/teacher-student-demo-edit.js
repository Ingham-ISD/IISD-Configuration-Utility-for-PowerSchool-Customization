window.IISDTeacherStudentDemoRows = {
  locate: function ($j, definition) {
    function normalize(value) {
      return (value || "").replace(/\s+/g, " ").trim();
    }
    var rows = Object.create(null);
    var nativeRows = [];
    var invalid = [];
    definition.teacherFields.forEach(function (field) {
      var matches = [];
      if (field.rowId) {
        var $template = $j("[id='" + field.rowId + "']").filter("tr");
        if ($template.length === 1 && $template.closest(".iisd-extension-templates").length) {
          matches.push($template);
        }
      } else {
        var label = normalize($j("#iisd-teacher-label-" + field.key).text());
        $j("td").each(function () {
          if ($j(this).closest(".iisd-extension-templates").length) return;
          if (!label || normalize($j(this).text()) !== label) return;
          var $row = $j(this).closest("tr");
          if ($row.length && !matches.some(function (item) { return item[0] === $row[0]; })) matches.push($row);
        });
      }
      if (matches.length !== 1) {
        invalid.push(field.key);
      } else {
        rows[field.key] = matches[0];
        if (!field.rowId) nativeRows.push(matches[0]);
      }
    });
    var $body = nativeRows.length ? nativeRows[0].parent() : $j();
    var elements = nativeRows.map(function ($row) { return $row[0]; });
    if (invalid.length || !$body.length || nativeRows.some(function ($row) {
      return !$row.parent().is($body);
    }) || elements.some(function (row, index) { return elements.indexOf(row) !== index; })) {
      throw new Error("Teacher demographics rows are missing, ambiguous, or in different tables: " + invalid.join(", "));
    }
    return { rows: rows, body: $body, anchor: nativeRows[0] };
  }
};
