/* Import and export the settings-page preference without changing its storage format. */
window.IISDConfigurationTransfer = {
  setStatus: function ($status, message, severity) {
    var level = severity || "info";
    var label = level === "error" ? "Error: " : level === "warning" ? "Warning: " : "Status: ";
    var $form = $status.closest("form");
    var text = message ? label + message : "";
    var feedbackClass = level === "error" ? "feedback-error" :
      level === "warning" ? "feedback-caution" : "feedback-confirm";
    function render($element, value) {
      $element.removeClass("feedback-confirm feedback-caution feedback-error");
      if (value) $element.addClass(feedbackClass);
      $element.text(value);
    }
    if ($status.attr("id") === "config-status") {
      render($form.find("#config-info"), level === "info" ? text : "");
      $status.attr("data-severity", level);
      render($status, level === "info" ? "" : text);
    } else {
      $status.attr("data-severity", level);
      render($status, text);
    }
    $form.find("#status-messages").prop("hidden",
      !$form.find("#config-status").text() && !$form.find("#registration-status").text());
  },
  validateConfig: function (value, type, validMapping, validColumnGroup) {
    function stringArray(items) {
      return Array.isArray(items) && items.every(function (item) { return typeof item === "string"; });
    }
    if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1 ||
      !stringArray(value.order) || !stringArray(value.disabledDefaultGroups) ||
      !stringArray(value.readOnlyFields) || !stringArray(value.hiddenFields) ||
      !Array.isArray(value.additionalFields) || !value.additionalFields.every(validMapping) ||
      !Array.isArray(value.columnGroups) || !value.columnGroups.every(function (group) {
        return validColumnGroup(group) && stringArray(group.members);
      }) ||
      (type === "faculty" && (!value.autocompleteSettings ||
        typeof value.autocompleteSettings !== "object" || Array.isArray(value.autocompleteSettings))) ||
      ((type === "student" || type === "student-edittransfer1" || type === "student-emergency" || type === "teacher-student-demo" || type === "teacher-student-504") && typeof value.autocompleteSettings !== "undefined" &&
        (!value.autocompleteSettings || typeof value.autocompleteSettings !== "object" ||
          Array.isArray(value.autocompleteSettings)))) {
      throw new Error("The configuration data is invalid or unsupported.");
    }
    return value;
  },
  setup: function ($j, options) {
    var $input = $j("#import-config-file");
    var $status = $j("#config-status");

    $j("#export-config").on("click", function () {
      try {
        var config = options.getConfig();
        var exported = {};
        Object.keys(config).forEach(function (key) { exported[key] = config[key]; });
        exported.iisdExport = { type: options.type, version: 1 };
        if (options.type === "student") {
          exported.iisdExport.legalNameEnabled = $j("#student-legal-name-enabled").prop("checked");
        }
        var blob = new Blob([JSON.stringify(exported, null, 2) + "\n"],
          { type: "application/json;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "iisd-" + options.type +
          (options.type === "student" || options.type === "faculty" ? "-demographics" : "") + "-configuration.json";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        window.IISDConfigurationTransfer.setStatus($status, "Configuration exported, including any unsaved changes.");
      } catch (error) {
        console.error("Configuration export failed:", error);
        window.IISDConfigurationTransfer.setStatus($status, "Configuration export failed. See the browser console for details.", "error");
      }
    });

    $j("#import-config").on("click", function () { $input.trigger("click"); });
    $input.on("change", function () {
      var file = this.files && this.files[0];
      this.value = "";
      if (!file) return;
      var reader = new FileReader();
      reader.onerror = function () {
        window.IISDConfigurationTransfer.setStatus($status, "The selected configuration file could not be read.", "error");
      };
      reader.onload = function () {
        var imported;
        try {
          var value = JSON.parse(reader.result);
          var metadata = value && value.iisdExport;
          if (!value || typeof value !== "object" || Array.isArray(value) ||
            !metadata || typeof metadata !== "object" || Array.isArray(metadata) || metadata.version !== 1) {
            throw new Error("The file is not a supported configuration JSON export.");
          }
          if (metadata.type !== options.type) {
            throw new Error("This file is not a " + options.type + " configuration.");
          }
          if (options.type === "student" && typeof metadata.legalNameEnabled !== "boolean") {
            throw new Error("The legal-name setting is missing or invalid.");
          }
          imported = {
            config: options.validateConfig(value),
            legalName: options.type === "student" && metadata.legalNameEnabled
          };
        } catch (error) {
          window.IISDConfigurationTransfer.setStatus($status, "Import failed: " + error.message, "error");
          return;
        }
        if (!window.confirm("Importing will replace the current " + options.type +
          " configuration and discard unsaved changes. Continue?")) return;
        try {
          options.applyConfig(imported.config, imported.legalName);
        } catch (error) {
          console.error("Configuration import failed:", error);
          window.IISDConfigurationTransfer.setStatus($status, "Import could not be submitted. See the browser console for details.", "error");
        }
      };
      reader.readAsText(file, "UTF-8");
    });
    $j("#export-config, #import-config").prop("disabled", false);
  }
};
