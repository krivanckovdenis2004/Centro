# CENTRO visual theme decision

**Status:** Accepted

CENTRO will support both light and dark themes.

## Requirements

- Provide light and dark themes across the web application.
- Allow users to switch themes manually in settings or from an accessible theme control.
- Support a system-default option that follows the operating system preference.
- Persist the user's explicit theme preference across sessions.
- Avoid flashes of the wrong theme during initial page load where practical.
- Ensure both themes meet accessible contrast and focus-visibility requirements.
- Use shared design tokens for colors, surfaces, borders, typography, and states so components remain consistent.

## Initial visual direction

Use a modern, minimal interface with clear hierarchy and restrained accent colors. Final brand colors, typography, logo, and component styling will be defined in the design system before implementation.

## Implementation note

Represent the preference as `system`, `light`, or `dark`. The system setting is the default for new accounts until the user chooses otherwise.
