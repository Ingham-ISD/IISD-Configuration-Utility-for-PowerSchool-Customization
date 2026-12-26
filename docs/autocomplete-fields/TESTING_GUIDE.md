# Testing Guide - jQuery UI Autocomplete for Faculty Fields

> Historical: this describes the retired staff-specific implementation. See [current staff CodeSet guidance](../faculty_demographics/field-mappings-and-runtime.md#codeset-backed-fields).

## Pre-Implementation Checklist
- [ ] Backup the plugin files
- [ ] Clear browser cache
- [ ] Ensure jQuery UI is loaded on the page (should be part of PowerSchool core)

## Testing Scenarios

### 1. Faculty Edit/New Page - Basic Autocomplete
**Precondition:** Ensure IISD Faculty Dept, Program, and Sprvsr CodeSets have values in PowerSchool

**Test Case 1.1: Type to Filter**
1. Navigate to Staff Demographics or New Staff Member page
2. Click on the Department field (should be a text input, not a select)
3. Type "High" to filter CodeSet values
4. Expected: Display only CodeSet entries containing "High"
5. Verify: Filtering is case-insensitive

<!--
![Faculty Department field with filtered autocomplete suggestions](../screenshots/faculty-autocomplete.png)
-->

**Test Case 1.2: Show All Values on Focus**
1. Click on empty Department field
2. Expected: Dropdown appears showing all available department values
3. Click the field again (it already has focus)
4. Type a character
5. Expected: List filters based on typed input

**Test Case 1.3: Select from Dropdown**
1. Click on Department field dropdown arrow or scroll through suggestions
2. Click on a suggestion
3. Expected: Value is populated in the field

**Test Case 1.4: Keyboard Navigation**
1. Click on Department field
2. Press Down arrow key multiple times
3. Expected: Can navigate through suggestions
4. Press Up arrow to go backward
5. Press Enter to select
6. Expected: Selected value populates the field

**Test Case 1.5: Escape to Close**
1. Click on Department field (dropdown open)
2. Press Escape key
3. Expected: Dropdown closes; field value is preserved

### 2. Configuration Page - Allow Free-Form Toggle

**Precondition:** The faculty fields have CodeSet values configured.

**Test Case 2.1: Toggle Allow Free-Form Off (Restrict to CodeSet)**
1. Navigate to Staff Demographics Settings page
2. Find Department in Faculty Field Order or its column group
3. Verify "Allow Free-Form" checkbox is currently unchecked
4. Click Save
5. Navigate to Staff Demographics page
6. Try typing a value NOT in the CodeSet for Department (e.g., "InvalidDept")
7. Click elsewhere or press Tab to trigger validation
8. Expected: The field reports an error without clearing the value.
9. Press Enter or click Submit while the value is invalid. The error remains visible and the loading dialog must not start.
10. Select a CodeSet value and verify the error clears and submission proceeds.

**Test Case 2.2: Toggle Allow Free-Form On**
1. Navigate to Staff Demographics Settings page
2. Find Department in Faculty Field Order or its column group
3. Check the "Allow Free-Form" checkbox
4. Click Save
5. Navigate to Staff Demographics page
6. Type a value NOT in the CodeSet for Department (e.g., "CustomValue")
7. Click elsewhere to blur the field
8. Expected: Custom value is preserved; still shows CodeSet suggestions

**Test Case 2.3: Configuration Persistence**
1. Toggle Allow Free-Form checkbox on for Department
2. Click Save
3. Close the browser or navigate away
4. Return to Staff Demographics Settings
5. Expected: Checkbox remains checked for Department field

### 3. Configuration Reload on Add/Remove

**Test Case 3.1: Remove Field Clears Settings**
1. Navigate to Staff Demographics Settings
2. Add a new extension field mapping (e.g., SMARTID)
3. Check "Allow Free-Form" for SMARTID
4. Click Save
5. Return to the main field order table
6. Click "Remove" button for SMARTID
7. Click Save
8. Add SMARTID back via "IISD custom faculty fields" table
9. Expected: Allow Free-Form checkbox is unchecked (default state restored)

### 4. Edge Cases

**Test Case 4.1: Empty CodeSet**
1. Create a new CodeSet with no values in PowerSchool
2. Navigate to Staff Demographics page
3. Focus on a field using that empty CodeSet
4. Expected: Text field works normally, just with no suggestions

**Test Case 4.2: Existing Values on Load**
1. Navigate to edit a faculty member with existing Department value
2. Expected: Department field shows the saved value
3. Click the field
4. Expected: Autocomplete opens showing all options with current value highlighted

**Test Case 4.3: Mixed Mode (Some Restricted, Some Free-Form)**
1. Set Department to restricted (unchecked)
2. Set Program to allow free-form (checked)
3. Save
4. Try to enter:
   - Invalid Department: cleared on blur
   - Invalid Program: preserved on blur
5. Expected: Behavior differs per field setting

### 5. Browser DevTools Verification

**Test Case 5.1: Verify HTML Structure**
1. Open Staff Demographics page
2. Open DevTools (F12)
3. Inspect Department input field
4. Expected to see:
   - `<input type="text" ... class="iisd-autocomplete-field" data-iisd-code-set="IISD Faculty Dept">`
   - No `<select>` element (changed to text input)

**Test Case 5.2: Verify JavaScript Initialization**
1. Open Staff Demographics page
2. Open DevTools Console
3. Run: `$j(".iisd-autocomplete-field").autocomplete("instance")` 
4. Expected: Returns autocomplete instance for each field (not null/undefined)

**Test Case 5.3: Check Console for Warnings**
1. Open Staff Demographics page
2. Open DevTools Console
3. Try entering invalid value with Allow Free-Form disabled
4. Click elsewhere to blur
5. Expected console message: `IISD Faculty Edit: value 'InvalidValue' is not in the allowed CodeSet for IISD Faculty Dept`

## Regression Testing

**Test Case 6.1: Form Submission**
1. Navigate to Staff Demographics page
2. Fill required fields including Department/Program/Supervised By
3. Submit the form
4. Expected: Form submits successfully, PowerSchool validation passes

**Test Case 6.2: Read-Only Fields**
1. Configure Department as Read-Only in settings
2. Navigate to Staff Demographics page
3. Expected: Department field still autocomplete but should not be editable (depends on PowerSchool's read-only implementation)

**Test Case 6.3: Hidden Fields**
1. Configure Program as Hidden in settings
2. Navigate to Staff Demographics page
3. Expected: Program field not visible but still submitted with its value

## Cleanup & Rollback

If issues arise:
1. Clear browser cache (Ctrl+Shift+Delete)
2. Close all PowerSchool browser windows
3. Reload the plugin or restore from backup
4. Test that original select dropdowns work again

## Success Criteria

✅ All text fields filter and show autocomplete suggestions
✅ Validation respects Allow Free-Form setting per field
✅ Configuration page settings persist after save
✅ No console errors (warnings about missing CodeSets are OK if they're not in use)
✅ Form submission works with both valid and free-form values
✅ Keyboard navigation is smooth and intuitive
