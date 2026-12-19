/* Move existing field contents into inline-block containers for horizontal groups. */
window.IISDGroupLayout = {
  horizontal: function ($j, group, headers, members, $body) {
    var rows = [];
    members.forEach(function ($row) {
      if (!rows.some(function (existing) { return existing[0] === $row[0]; })) rows.push($row);
    });
    if (!$body.length || headers.length > 1 || headers.concat(rows).some(function ($row) {
      return !$row.parent().is($body);
    })) {
      console.error("IISD Configuration: horizontal group rows must share the form table body:", group.label);
      return null;
    }
    if (headers.some(function ($header) {
      return $header.find("input, select, textarea, button, a").length > 0;
    })) {
      console.error("IISD Configuration: horizontal group header contains interactive content:", group.label);
      return null;
    }

    var $row = $j("<tr>").addClass("iisd-horizontal-group");
    var label = headers.length ? headers[0].text().replace(/\s+/g, " ").trim() : "";
    var $label = $j("<th>").attr("scope", "row").css("vertical-align", "top").text(label || group.label);
    var $content = $j("<td>");
    var $fields = $j("<div>").addClass("iisd-horizontal-group-fields");
    $row.append($label, $content.append($fields));
    var $anchor = headers[0] || rows[0];
    if ($anchor) $anchor.before($row);
    else $body.append($row);
    var allHidden = rows.length > 0;
    function copyAttributes(source, $target) {
      for (var index = 0; index < source.attributes.length; index += 1) {
        var attribute = source.attributes[index];
        if (["colspan", "rowspan", "headers", "scope"].indexOf(attribute.name.toLowerCase()) === -1) {
          $target.attr(attribute.name, attribute.value);
        }
      }
    }
    rows.forEach(function ($member) {
      var hidden = $member.css("display") === "none";
      if (!hidden) allHidden = false;
      var $field = $j("<div>");
      copyAttributes($member[0], $field);
      $field.addClass("iisd-horizontal-group-field")
        .css("display", hidden ? "none" : "inline-block")
        .css("vertical-align", "top");
      while ($member[0].childNodes.length) {
        var child = $member[0].childNodes[0];
        if (child.nodeType === 1 && /^(td|th)$/i.test(child.tagName)) {
          var $cell = $j("<div>");
          copyAttributes(child, $cell);
          while (child.childNodes.length) $cell[0].appendChild(child.childNodes[0]);
          $field[0].appendChild($cell[0]);
          $member[0].removeChild(child);
        } else {
          $field[0].appendChild(child);
        }
      }
      $member.remove();
      $fields.append($field);
    });
    if (allHidden) {
      $row.hide();
    }
    return $row;
  }
};
