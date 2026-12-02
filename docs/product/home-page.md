# CENTRO web home page — initial product specification

**Status:** Initial proposal for review  
**Scope:** Authenticated home page for the first web MVP

## Product goal

The home page should make it easy to discover posts, publish updates, open messages, and reach the core areas of CENTRO without overwhelming the user. The interface combines a familiar social feed with clear access to messaging and short-form video.

## Desktop layout

Use a three-column layout:

- **Left navigation (fixed or sticky):** CENTRO logo, Home, Messages, Reels, Stories, Communities, Notifications, Bookmarks, Profile, and Settings. Show unread badges where relevant. Include a prominent Create button.
- **Center content (primary):** feed tabs, story row, post composer, and chronological/recommended post cards.
- **Right sidebar (contextual):** search, suggested people or communities, trending topics, and a compact account/profile summary. Keep this column optional at narrower desktop widths.

## Mobile layout

- Use a compact top bar with the CENTRO mark and search/actions.
- Use a bottom navigation bar for Home, Reels, Create, Messages, and Profile.
- Keep secondary destinations available through profile/settings or a More menu.
- Make the feed a single-column layout with touch-friendly controls.
- Avoid desktop-style sidebars on narrow screens.

## Feed structure

1. **Default feed:** For You is the default and first-open feed. The feed may recommend relevant public posts beyond followed accounts. A Following feed can be added as a secondary tab later; it is not the default.
2. **Stories row:** horizontal list of followed accounts' active stories, plus the user's Add Story entry.
3. **Post composer:** text, image, and video entry points. Clearly show upload progress and failure states.
4. **Post card:** avatar, display name, @username, timestamp, optional audience indicator, post text/media, and actions for like, comment, share, and bookmark.
5. **Pagination:** use a reliable load-more or infinite-scroll approach with loading, empty, and error states.

## Core navigation destinations

- Home / Feed
- Messages
- Reels
- Stories
- Communities
- Notifications
- Bookmarks
- Profile
- Settings

Destinations may be introduced incrementally. The first clickable MVP should prioritize Home, Profile, Messages, and Reels; other entries can be staged or hidden until implemented.

## Visual system

- Monochrome black-and-white brand identity with neutral grays.
- Support Light, Dark, and System theme preferences.
- Use restrained borders and surface contrast instead of heavy shadows.
- Keep typography readable and spacing consistent.
- Use accessible focus states, semantic controls, and sufficient contrast.
- The C emblem may be used in compact navigation; use the full CENTRO wordmark where space permits.

## Interaction and responsive behavior

- Desktop: three-column layout at wide widths; collapse the right sidebar before compressing the feed.
- Tablet: two-column layout with the left navigation compacted.
- Mobile: single-column feed and bottom navigation.
- Preserve scroll position when opening a post and returning to the feed where practical.
- Provide clear loading, empty, offline, and error states.
- Ensure all actions are keyboard accessible.

## MVP boundaries

Include in the first usable shell:
- Responsive navigation
- Theme switcher
- Feed tabs and sample post cards
- Story strip presentation
- Post composer UI
- Profile and message navigation entry points

Do not claim features are functional until their backend and permissions exist. Initial mock content must be clearly separated from real user data.

## Open design questions

- Final feed ranking and moderation rules.
- Whether stories appear above the composer or below it; initial proposal is stories above composer.
- Exact post media behavior and upload limits.
- Which secondary destinations ship in the first MVP.
