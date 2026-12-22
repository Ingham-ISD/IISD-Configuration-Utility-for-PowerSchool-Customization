require(["jquery"], function ($j) {
  "use strict";
  $j(function () {
    var api = window.IISDGenericPages;
    function fail(message) {
      console.error("IISD Generic Pages: " + message);
      $j("<p>").attr("role", "alert").text("IISD generic page configuration was not applied: " + message)
        .prependTo("body");
    }
    $j.ajax({ url: "/admin/iisd_generic_poc/generic-page-catalog.json", dataType: "json", cache: false })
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
          if (!Object.prototype.hasOwnProperty.call(config.pages, page.id) ||
            !config.pages[page.id].fields.length) { cleanupTemplates(); return; }
          window.IISDGenericRegistrations.load($j, page.id, { fields: [], studentFields: [], extensionFields: [] }, [],
            function (errors, manifests) {
              if (errors.length || !manifests) {
                cleanupTemplates();
                fail("Registration loading failed: " + errors.join(" "));
                return;
              }
              try { api.apply($j, page, api.fieldsForPage(page, manifests), config.pages[page.id]); }
              catch (error) { fail(error.message); }
              finally { cleanupTemplates(); }
            });
        } catch (error) { fail(error.message); }
      }).fail(function () { fail("Page catalog could not be loaded."); });
  });
});
