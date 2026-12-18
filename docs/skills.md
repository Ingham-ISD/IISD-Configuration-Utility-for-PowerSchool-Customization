# Repository skills

The files in [`.github/skills`](../.github/skills/) describe repeatable page-creation tasks for an AI assistant working in this repository. Provide the requested page name and identify the appropriate skill in your request. Availability and invocation depend on your assistant and its configuration.

| Skill | Use it to create | Page template | Page location |
|---|---|---|---|
| [create-admin-staff-page](../.github/skills/create-admin-staff-page.md) | A configurable administrator-portal staff page | `pageTemplates/admin_staff.html` | `IISD_Staff_Extensions/web_root/admin/faculty` |
| [create-admin-student-page](../.github/skills/create-admin-student-page.md) | A configurable administrator-portal student page | `pageTemplates/admin_student.html` | `IISD_Student_Extensions/web_root/admin/students` |
| [create-teacher-student-page](../.github/skills/create-teacher-student-page.md) | A configurable teacher-portal student page | `pageTemplates/teacher_student.html` | `IISD_Student_Extensions/web_root/teachers/studentpages` |

For example: “Use create-teacher-student-page to create a student page named My Page.”

Each skill calls for the page's configuration, registration and runtime integration, navigation, and focused tests, not just a page template. The skills do not automatically copy an existing field catalog or add extension fields. The teacher-page skill defaults fields to Read-only because the template has no data-entry form by default. Read-only display is not a security restriction.

Review the resulting changes and deployment instructions, and verify behavior in a non-production PowerSchool instance before deploying.
