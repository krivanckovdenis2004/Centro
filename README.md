# CENTRO

**CENTRO** is a web social platform for profiles, posts, stories, communities, and messaging.

## Current stack

- Next.js App Router, React, TypeScript
- Firebase Authentication with email and password
- Cloud Firestore Enterprise, database `centro` in `europe-north1`

Firebase config values are supplied through `NEXT_PUBLIC_FIREBASE_*` environment variables. These web-app settings are not service-account credentials. Do not put service-account keys in client variables or commit them.

## Run locally

Requirements: Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and fill `.env.local` with the web-app config from Firebase Project Settings.

## Account model

- Registration uses email and password; Firebase Auth manages passwords.
- Email verification is required before public profiles can be read.
- Each account receives a permanent `CTR-XXXXXXXX` CENTRO ID and a unique username.
- Public profile data lives in `users_public`. Email and verification state live in owner-only `users_private`.
- `centroIds` is a private ID-to-UID map that clients cannot read. `usernames` maps a public handle to a CENTRO ID and contains no Firebase UID.
- Sign-in by CENTRO ID needs a protected server resolver. Until that is added, users sign in with email.

## Firebase configuration

`firebase.json` targets the named Enterprise database `centro` in `europe-north1`. Its initial Security Rules deny all unmatched paths and validate profile fields and identity mappings. Review and harden the rules before opening registration broadly.

The account page supports email/password registration, email verification, sign-in, and password reset. Verified users can publish text posts, like and unlike posts, and add up to 1000-character comments. Posts and reactions persist in Firestore; counters update atomically with the corresponding like or comment. The profile page supports editing a name, username, bio, and photo URL; settings include account security and a saved appearance preference. The profile also has a Reels analytics tab, ready to display per-Reel statistics when video publishing is implemented. Follows, messages, uploads, stories, and moderation are not yet persisted.
