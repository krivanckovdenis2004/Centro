# CENTRO

**CENTRO** is a social platform combining messaging, communities, profiles, stories, and short-form video.

The first release targets the web. The product will be built incrementally, with security, privacy, accessibility, and maintainability treated as core requirements.

## Product modules

- **CENTRO ID** — user identity and account settings
- **CENTRO Messages** — private and group messaging
- **CENTRO Calls** — audio and video calls, with a separately designed private-call mode
- **CENTRO Profile** — user profiles and posts
- **CENTRO Stories** — temporary posts
- **CENTRO Reels** — short-form video feed

## Planned architecture

The initial technical direction is a TypeScript web application using Next.js and React, backed by a Node.js API and PostgreSQL. Realtime messaging will use WebSockets; audio/video calling will use WebRTC. Media storage will use an S3-compatible object store.

These choices are an initial proposal and will be validated before implementation. In particular, private calls must use a properly designed end-to-end encryption protocol rather than a UI-only privacy label.

## Development roadmap

1. Repository foundation, application shell, and design system
2. Account creation, authentication, and user profiles
3. Posts, feed, follows, and communities
4. Private and group messaging
5. Audio/video calls and private-call security design
6. Stories and short videos
7. Moderation, administration, security review, and deployment

## Development principles

- Ship a usable web MVP before expanding to other platforms.
- Keep secrets out of source control; use environment variables.
- Validate and authorize all server-side operations.
- Add tests alongside core functionality.
- Document security-sensitive decisions and data flows.

## Status

Project initialized. The application scaffold and implementation will follow in the next commits.


## Run locally

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## CENTRO ID and authentication

The selected account model is email + password registration, with sign-in by email or CENTRO ID + password. Supabase Auth is the planned authentication provider; PostgreSQL profile records hold a unique public CENTRO ID in the format `CTR-XXXXXXXX`.

The initial identity migration is in `supabase/migrations/`. Apply it to a Supabase project before enabling account creation. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel using the names in `.env.example`. Never add a Supabase service-role key to client-side environment variables or commit secrets.

**Security note:** a public CENTRO-ID-to-email lookup is intentionally not exposed. A protected, rate-limited server-side resolver is required before CENTRO ID sign-in can safely be enabled. Authentication must be connected and tested before calling registration production-ready.

## Current implementation status

The repository now contains the initial Next.js App Router scaffold and a responsive monochrome home-feed prototype. The theme toggle, feed tabs, and local demo post interactions work in the browser.

The current feed uses mock data. Authentication, persistent posts, uploads, messaging, notifications, recommendations, and production moderation are not connected yet.
