require(["jquery"], function ($j) {
  "use strict";

  var $form = $j("#registration-form");
  if (!$form.length) return;
  var directory = "/admin/iisd_configuration/registrations/";
  var pattern = /^registration_[A-Za-z0-9_-]+\.json$/;
  var $value = $j("#registration-value");
  var $message = $j("#registration-message");
  var $save = $j("#save-registrations");
  var $browse = $j("#discover-registrations");
  var $check = $j("#check-registration");
  var $filename = $j("#registration-filename");
  var $selected = $j("#selected-registrations");
  var $available = $j("#available-registrations");
  var files = [];
  var addButtons = Object.create(null);
  var ready = false;
  var browsing = false;

  function message(text) {
    $message.text(text);
  }

  function renderSelected() {
    $selected.empty();
    if (!files.length) $selected.append($j("<li>").text("No registrations selected."));
    files.forEach(function (name) {
      var $remove = $j("<button>").attr("type", "button").text("Remove")
        .attr("aria-label", "Remove " + name).on("click", function () {
          files = files.filter(function (file) { return file !== name; });
          renderSelected();
        });
      $selected.append($j("<li>").append($j("<span>").text(name + " "), $remove));
    });
    Object.keys(addButtons).forEach(function (name) {
      addButtons[name].forEach(function ($button) {
        $button.prop("disabled", files.indexOf(name) !== -1);
      });
    });
  }

  function initialize(index) {
    if (!index || index.version !== 1 || !Array.isArray(index.files) ||
      index.files.some(function (name) { return typeof name !== "string" || !pattern.test(name); })) {
      message("The saved registration list or packaged index is invalid. No changes can be saved.");
      return;
    }
    files = index.files.filter(function (name, position) { return index.files.indexOf(name) === position; });
    renderSelected();
    ready = true;
    $save.prop("disabled", false);
    $browse.prop("disabled", false);
    $check.prop("disabled", false);
  }

  function showCandidate(name) {
    var $row = $j("<li>").text(name + ": checking...");
    $available.append($row);
    $j.ajax({ url: directory + name, dataType: "json", cache: false })
      .done(function (manifest) {
        try {
          window.IISDGenericRegistrations.validateManifest(manifest, name);
        } catch (error) {
          $row.text(name + ": invalid registration (" + error.message + ")");
          return;
        }
        var $add = $j("<button>").attr("type", "button").text("Add")
          .attr("aria-label", "Add " + name).on("click", function () {
            if (files.indexOf(name) === -1) files.push(name);
            renderSelected();
          });
        if (!addButtons[name]) addButtons[name] = [];
        addButtons[name].push($add);
        $add.prop("disabled", files.indexOf(name) !== -1);
        $row.empty().append($j("<span>").text(name + " "), $add);
      })
      .fail(function (xhr, status) {
        $row.text(name + ": could not load (HTTP " + xhr.status + ", " + status + ").");
      });
  }

  $browse.on("click", function () {
    if (!ready || browsing) return;
    browsing = true;
    $browse.prop("disabled", true);
    $available.empty();
    addButtons = Object.create(null);
    message("Loading registration files...");
    $j.ajax({
      url: "/ws/cpm/tree",
      data: { path: directory, maxDepth: 1 },
      dataType: "json",
      cache: false
    }).done(function (result) {
      if (!result || !result.folder || !Array.isArray(result.folder.pages)) {
        message("CPM returned an unexpected file list. Check access and PowerSchool compatibility.");
        return;
      }
      var names = [];
      result.folder.pages.forEach(function (entry) {
        if (entry && typeof entry.text === "string" && pattern.test(entry.text) &&
          names.indexOf(entry.text) === -1) names.push(entry.text);
      });
      names.sort().forEach(showCandidate);
      message(names.length ? "Select files to add, then save your changes." :
        "No registration files were found. Check that the plugins are installed and enabled.");
    }).fail(function (xhr, status) {
      message("Could not browse registration files (HTTP " + xhr.status + ", " + status +
        "). Check Custom Page Management access and try again.");
    }).always(function () {
      browsing = false;
      $browse.prop("disabled", false);
    });
  });

  $check.on("click", function () {
    var name = ($filename.val() || "").trim();
    if (!pattern.test(name)) {
      message("Enter a filename in the form registration_Plugin_Name.json.");
      return;
    }
    showCandidate(name);
    message("Checking " + name + ".");
  });

  $form.on("submit", function (event) {
    if (!ready) {
      event.preventDefault();
      message("The current registration list could not be loaded; changes cannot be saved.");
      return;
    }
    $value.val(JSON.stringify({ version: 1, files: files }));
  });

  var saved = ($value.val() || "").trim();
  if (saved) {
    try {
      initialize(JSON.parse(saved));
    } catch (error) {
      message("The saved registration list is invalid JSON. No changes can be saved.");
    }
  } else {
    $j.ajax({ url: "/admin/iisd_configuration/registrations/index.json", dataType: "json", cache: false })
      .done(initialize)
      .fail(function (xhr, status) {
        message("Could not load the current registration index (HTTP " + xhr.status + ", " + status +
          "). No changes can be saved.");
      });
  }
});
