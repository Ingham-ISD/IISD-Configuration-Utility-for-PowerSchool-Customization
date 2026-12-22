require(["jquery"], function ($j) {
  "use strict";
  $j(function () {
    var api = window.IISDGenericPages;
    function fail(message) {
      console.error("IISD Generic Pages: " + message);
      $j("<p>").attr("role", "alert").text("IISD generic page configuration was not applied: " + message)
        .prependTo("body");
    }
    if (window.location.pathname.indexOf("/teachers/studentpages/") === 0) {
      try {
        var $snapshot = $j("#iisd-generic-teacher-snapshot");
        if ($snapshot.length !== 1) throw new Error("The teacher snapshot is missing or duplicated.");
        var snapshotText = ($snapshot.val() || "").trim();
        if (!snapshotText) throw new Error("The teacher snapshot is empty. Ask an administrator to save Generic Page Configuration.");
        var snapshot;
        try { snapshot = JSON.parse(snapshotText); }
        catch (error) { throw new Error("The teacher snapshot is invalid. Ask an administrator to save Generic Page Configuration."); }
        if (!snapshot || snapshot.version !== 1 || !snapshot.catalog || !snapshot.registrations ||
          typeof snapshot.registrations !== "object" || Array.isArray(snapshot.registrations) || !snapshot.config) {
          throw new Error("Invalid teacher snapshot. Ask an administrator to save Generic Page Configuration.");
        }
        api.validateCatalog(snapshot.catalog);
        if (snapshot.catalog.pages.some(function (item) { return item.section !== "teacher"; })) {
          throw new Error("Invalid teacher page catalog.");
        }
        var teacherPage = snapshot.catalog.pages.filter(function (item) {
          return item.path === window.location.pathname;
        })[0];
        if (!teacherPage) throw new Error("The teacher page is not in the published snapshot.");
        var manifests = snapshot.registrations[teacherPage.id];
        if (!Array.isArray(manifests) || manifests.some(function (entry) {
          return !entry || !entry.data || !entry.data.pages || !entry.data.pages[teacherPage.id];
        })) throw new Error("Teacher registrations are missing or invalid.");
        var errors = window.IISDGenericRegistrations.merge(manifests, teacherPage.id,
          api.registrationDefinition(teacherPage), []);
        if (errors.length) throw new Error("Teacher registrations are invalid: " + errors.join(" "));
        var fields = api.fieldsForPage(teacherPage, manifests);
        var teacherConfig = api.parseConfig(JSON.stringify(snapshot.config));
        if (Object.keys(teacherConfig.pages).some(function (id) {
          return !snapshot.catalog.pages.some(function (page) { return page.id === id; });
        })) throw new Error("Teacher snapshot contains an unknown page configuration.");
        var layout = teacherConfig.pages[teacherPage.id];
        var nativeReset = !!(layout && layout.nativeDefault && teacherPage.id !== "teacher-student-504");
        if (!layout || layout.nativeDefault) layout = api.defaultConfigForPage(teacherPage, fields, nativeReset);
        if (layout.fields.some(function (item) { return item.type === "submit"; })) {
          throw new Error("Submit buttons are unavailable on teacher pages.");
        }
        api.apply($j, teacherPage, fields, layout, nativeReset);
      } catch (error) {
        fail(error.message);
      } finally {
        $j("table.iisd-extension-templates").remove();
      }
      return;
    }
    $j.ajax({ url: "/admin/iisd_configuration/generic-page-catalog.json", dataType: "json", cache: false })
      .done(function (catalog) {
        try {
          api.validateCatalog(catalog);
          var page = catalog.pages.filter(function (item) { return item.path === window.location.pathname; })[0];
          if (!page || page.settingsOnly) return;
          function cleanupTemplates() { $j("table.iisd-extension-templates").remove(); }
          if ($j("#iisd-generic-runtime-config").length !== 1) {
            cleanupTemplates();
            fail("The generic configuration preference is missing or duplicated.");
            return;
          }
          var config;
          try { config = api.parseConfig(($j("#iisd-generic-runtime-config").val() || "").trim()); }
          catch (error) { cleanupTemplates(); fail(error.message); return; }
          var layout = config.pages[page.id];
          if (!layout || (!layout.nativeDefault && !layout.fields.length)) { cleanupTemplates(); return; }
          window.IISDGenericRegistrations.load($j, page.id, api.registrationDefinition(page), [],
            function (errors, manifests) {
              if (errors.length || !manifests) {
                cleanupTemplates();
                fail("Registration loading failed: " + errors.join(" "));
                return;
              }
              try {
                var fields = api.fieldsForPage(page, manifests);
                api.apply($j, page, fields,
                  layout.nativeDefault ? api.defaultConfigForPage(page, fields, true) : layout,
                  !!layout.nativeDefault);
              }
              catch (error) { fail(error.message); }
              finally { cleanupTemplates(); }
            });
        } catch (error) { fail(error.message); }
      }).fail(function () { fail("Page catalog could not be loaded."); });
  });
});
