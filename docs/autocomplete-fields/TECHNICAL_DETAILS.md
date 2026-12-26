# Implementation Details - jQuery UI Autocomplete for Faculty Fields

> Historical: this describes the retired staff-specific implementation. See [current staff CodeSet guidance](../faculty_demographics/field-mappings-and-runtime.md#codeset-backed-fields).

## Architecture Overview

### Component Interaction Diagram
```
Faculty Edit/New Page
  ↓
  ├─ Configuration (JSON in preference)
  │   └─ Contains autocompleteSettings for each field
  │
  ├─ Hidden CodeSet Selects (server-rendered)
  │   ├─ IISD Faculty Dept
  │   ├─ IISD Faculty Program
  │   └─ IISD Faculty Sprvsr
  │
  ├─ Autocomplete Input Fields
  │   ├─ Department (data-iisd-code-set="IISD Faculty Dept")
  │   ├─ Program (data-iisd-code-set="IISD Faculty Program")
  │   └─ Supervised By (data-iisd-code-set="IISD Faculty Sprvsr")
  │
  └─ JavaScript Initialization
      ├─ Loads config
      ├─ Extracts CodeSet options from hidden selects
      ├─ Initializes jQuery UI autocomplete on each input
      └─ Applies validation rules based on allowFreeForm setting
```

## Data Flow

### 1. Configuration Load
```
Admin saves config on Settings page
  ↓
JSON stored in [pref]iisd_staff_demographics_config
  ↓
Faculty Edit page loads config from hidden textarea
  ↓
JavaScript reads config.autocompleteSettings
  ↓
Validation rules applied per field
```

### 2. Autocomplete Interaction
```
User clicks Faculty field
  ↓
Field receives focus
  ↓
If empty, show all CodeSet options
  ↓
User types character
  ↓
Options filter by substring (case-insensitive)
  ↓
User selects option or blurs field
  ↓
If allowFreeForm=false, validate against CodeSet
  ↓
Save or clear based on validation
```

## Configuration Schema

### Full Configuration Object Structure
```json
{
  "version": 1,
  "order": ["Last_Name", "email_addr", "mapping:mapping-iisd-department", ...],
  "columnGroups": [],
  "disabledDefaultGroups": [],
  "readOnlyFields": [],
  "hiddenFields": [],
  "additionalFields": [
    {
      "orderId": "mapping-iisd-department",
      "label": "Department",
      "field": "Department",
      "source": "extension",
      "table": "U_IISD_Teachers",
      "coreTable": "Users",
      "alternateCoreTable": "Teachers",
      "joinKey": "DCID",
      "writeBack": ""
    },
    ...
  ],
  "autocompleteSettings": {
    "Department": {
      "allowFreeForm": false
    },
    "Program": {
      "allowFreeForm": true
    },
    "Supervised By": {
      "allowFreeForm": false
    }
  }
}
```

## File Dependencies

### Runtime Dependencies
- PowerSchool's jQuery (provided via RequireJS)
- jQuery UI (must be available; typically loaded by PowerSchool)
- PowerSchool form framework

### HTML Files That Changed
1. `web_root/admin/faculty/edit.iisd_configuration.content.footer.txt`
   - Replaced select elements with text inputs
   - Added data attributes for CodeSet mapping
   - Added class for autocomplete targeting
   - Kept hidden select CodeSet options

2. `web_root/admin/faculty/new.iisd_configuration.content.footer.txt`
   - Same changes as edit page

3. `web_root/admin/iisd_configuration/adminportal/settings_staff_demographics.html`
   - Added table header column "Allow Free-Form"

### JavaScript Files That Changed
1. `web_root/admin/iisd_configuration/scripts/staff-edit.js`
   - Added `initializeAutocomplete()` function
   - Integrated with existing config loading
   - Respects admin configuration settings

2. `web_root/admin/iisd_configuration/scripts/staff-settings.js`
   - Updated `makeDefaultConfig()` to initialize `autocompleteSettings: {}`
   - Updated `readConfig()` to load/preserve autocompleteSettings
   - Updated `renderAdditional()` to render checkbox column
   - Added change handler for Allow Free-Form checkbox

## Key Implementation Details

### AutoComplete Initialization
```javascript
function initializeAutocomplete() {
  // 1. Find all fields with class "iisd-autocomplete-field"
  // 2. For each field:
  //    a. Get CodeSet name from data-iisd-code-set attribute
  //    b. Extract options from corresponding hidden select in #iisd-faculty-code-sets
  //    c. Read allowFreeForm setting from config.autocompleteSettings
  //    d. Initialize jQuery UI autocomplete with:
  //       - source: filtered list based on user input
  //       - minLength: 0 (show on focus)
  //       - change event: validate if free-form disabled
  //    e. Add focus handler to show all options on empty field
}
```

### Validation Logic
```javascript
// If allowFreeForm is FALSE:
if (!allowFreeForm && ui.item === null) {
  // User left focus or submitted
  if (currentValue && codeSetOptions.indexOf(currentValue) === -1) {
    // Value not in CodeSet
    $input.val("");  // Clear the field
    console.warn(...);  // Log warning
  }
}

// If allowFreeForm is TRUE:
// No validation, any value is accepted
// CodeSet options still provided as suggestions
```

### Field Key Resolution
Field settings are stored using the field's display label as key:
```javascript
var fieldKey = $input.attr("name") || codeSetName;
// Or on config page:
var fieldKey = field.label;  // "Department", "Program", etc.
```

This allows the same field to be referenced consistently across the edit and config pages.

## jQuery UI Autocomplete Features Used

### Methods Called
- `.autocomplete(options)` - Initialize autocomplete
- `.autocomplete("search", term)` - Trigger search with specific term
- `.autocomplete("instance")` - Get autocomplete instance (for debugging)

### Events Used
- `source` - Function called when user types; returns filtered matches
- `change` - Fires when input loses focus or selection made
- `focus` (jQuery) - Custom handler to show all options on empty field

### Configuration Options
- `source` - Array of strings or callback function
- `minLength` - Minimum characters before search starts (0 = show on focus)

## Backward Compatibility

### Old Configurations
When loading a saved config without `autocompleteSettings`:
```javascript
autocompleteSettings = {};  // Default to empty
// All fields default to allowFreeForm: false (CodeSet restricted)
```

### Upgrade Path
1. Old configs load without errors
2. autocompleteSettings initialized as empty on first load
3. Admin can optionally configure free-form settings
4. Settings saved to config and persist

## Performance Considerations

### Optimization Details
- CodeSet options extracted once per field on page load
- Filtering is done client-side (memory, not DOM queries)
- Substring matching is case-insensitive for user-friendly searches
- No AJAX calls; all data from server-rendered CodeSet options

### Memory Usage
- Each autocomplete instance: ~1KB overhead
- CodeSet cache per field: proportional to option count
- Typical faculty page: minimal impact (3-4 KB for 3-4 CodeSets)

## Security Considerations

### Input Validation
- **Client-side:** JavaScript validates against CodeSet if restricted
- **Server-side:** PowerSchool's existing validation should enforce restrictions
- **Recommendation:** Add server-side validation to ensure only valid CodeSet values are saved when restricted

### No Arbitrary Queries
- All CodeSet options come from server-rendered HTML
- No dynamic SQL or remote data loading
- Prevents injection attacks through autocomplete

## Testing Checklist

### Unit Test Ideas
- [ ] autocompleteSettings loads correctly from JSON
- [ ] Field key resolution works for different input types
- [ ] CodeSet options extracted from hidden select
- [ ] Filter function is case-insensitive
- [ ] Validation clears invalid values when restricted
- [ ] Free-form values bypass validation
- [ ] Focus handler shows all options on empty field

### Integration Test Ideas
- [ ] Form submits with autocomplete values
- [ ] PowerSchool validation still fires
- [ ] Read-only fields respect form-level restrictions
- [ ] Hidden fields still submit their values
- [ ] Multiple fields with different settings coexist

## Future Enhancement Ideas

1. **Remote CodeSet Loading**
   - Load CodeSet options from AJAX endpoint instead of hidden select
   - Useful for very large CodeSets

2. **Multi-select Support**
   - Allow selecting multiple departments/programs
   - Would require form field name modification

3. **Customizable Filtering**
   - Support exact match, starts-with, contains, regex
   - Add filter type to autocompleteSettings

4. **Custom Rendering**
   - Add descriptions or colors to CodeSet options
   - Provide visual indicator of custom values

5. **Validation Messages**
   - Show inline error message instead of just console warning
   - Add tooltip with allowed values

## Troubleshooting Guide

### Issue: Autocomplete not showing
- Check if jQuery UI is loaded (inspect jQuery UI object in console)
- Verify `.iisd-autocomplete-field` class is on input elements
- Check browser console for JavaScript errors

### Issue: CodeSet options not loading
- Verify hidden `#iisd-faculty-code-sets` exists on page
- Check that `data-code-set` attribute matches between input and select
- Review network tab to confirm CodeSet options in HTML

### Issue: Validation not working
- Verify `config.autocompleteSettings` exists in browser console
- Check that field key matches between edit page and config
- Inspect `allowFreeForm` setting value

### Issue: Config changes not persisting
- Clear browser cache
- Verify form is submitting via POST to correct handler
- Check server logs for preference save errors

## Related Configuration Options

The following existing settings interact with autocomplete fields:
- **Read-Only Fields:** Restricts editing (PowerSchool-level, not autocomplete-specific)
- **Hidden Fields:** Hides field from view but still submits value
- **Column Groups:** May nest autocomplete fields under group headers

## References

### jQuery UI Autocomplete Docs
- Widget documentation: https://api.jqueryui.com/autocomplete/
- Full configuration options available

### PowerSchool Integration Points
- Preference storage via [pref] tags
- Form submission and validation framework
- CodeSet rendering via ~[x:codesetoptions] tags

### Related Code Files
- Extension templates: `iisdExtension_u_iisd_teachers_*` row IDs
- Configuration functions: `getMappingOrderKey`, `getMappingCodeSet`
- Form apply logic: `applyFacultyPageChanges()`
