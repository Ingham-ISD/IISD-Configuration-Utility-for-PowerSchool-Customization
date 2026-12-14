# Documentation screenshots

Store screenshots in this directory and place them next to the instructions they illustrate, rather than collecting them in the project README. The following captures have commented-out image slots in the relevant documents:

| Filename | Capture | Documentation |
|---|---|---|
| `plugin-registrations.png` | Plugin Registrations page showing a registration being added | [New plugin guide](../new-plugin-developer-guide.md#step-6-package-and-register-the-plugin), [conversion guide](../existing-plugin-conversion-guide.md#step-5-coordinate-installation-and-registration) |
| `staff-demographics-settings.png` | Staff field order, access options, and a column group | [Faculty architecture](../faculty_demographics/architecture.md) |
| `student-demographics-settings.png` | Student field order and an additional mapping | [Student architecture](../student_demographics/architecture.md) |
| `student-current-enrollment-settings.png` | Current enrollment settings and district group | [Current enrollment](../student_edittransfer1/architecture.md) |
| `faculty-autocomplete.png` | A faculty field with its filtered suggestions visible | [Autocomplete testing guide](../autocomplete-fields/TESTING_GUIDE.md#1-faculty-editnew-page---basic-autocomplete) |

## Adding a capture

1. Use a non-production SIS with synthetic data. Remove or obscure names, IDs, contact information, URLs, credentials, and other sensitive information; check the entire image before committing it.
2. Crop to the relevant controls while retaining enough context to identify the page. Use PNG for readable UI screenshots and replace outdated images when the UI changes.
3. Save the image under the filename above. In each linked document, remove the `<!--` and `-->` lines surrounding its image markup. For other screenshots, use a descriptive filename and alt text, and link relative to the document. For example, from a file directly under `docs`, use:

   ```markdown
   ![Description of the relevant interface](screenshots/example.png)
   ```

4. Preview the Markdown to verify that the image renders and supports the surrounding instructions. Keep the text usable without the image.

No screenshots are included yet; the commented slots do not render broken images.
