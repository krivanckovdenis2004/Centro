# Account registration decision

**Status:** Accepted  
**Decision:** Register with email + password and sign in with email or CENTRO ID + password.

## Current Firebase implementation

- Firebase Authentication stores and verifies passwords.
- Email verification is required before a profile becomes readable to other signed-in users.
- Password reset uses Firebase Authentication.
- User email is stored only in Firebase Auth and the owner-only `users_private` document.
- Public profile fields and identifiers live in `users_public`; identity lookup documents contain a UID only.

## CENTRO ID sign-in

A public CENTRO-ID-to-email lookup is not allowed. The protected, rate-limited server-side resolver remains a separate implementation step. Until it is ready, sign-in uses the verified email address.

## Recovery and abuse protection

Firebase Authentication handles password reset and provider-side protections. Phone sign-in and passwordless codes are outside the current account model.
