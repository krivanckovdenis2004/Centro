# Account registration decision

**Status:** Accepted  
**Decision:** Users can register and sign in using either an email address or a phone number.

## User experience

- During registration, the user chooses email or phone.
- The selected contact method must be verified before the account becomes fully active.
- Users can add and verify the alternative contact method later in account settings.
- A user may sign in using any verified contact method linked to their account.
- A CENTRO ID and unique username will identify the account inside the platform; email addresses and phone numbers are private account credentials, not public profile identifiers.

## Security requirements

- Never store plaintext passwords. Use a modern password-hashing algorithm such as Argon2id.
- Verification codes must be cryptographically random, short-lived, single-use, and stored as hashes.
- Rate-limit code requests and verification attempts; add abuse detection and resend cooldowns.
- Avoid revealing whether an email address or phone number already has an account.
- Protect authentication endpoints against brute force, credential stuffing, and account enumeration.
- Keep secrets and provider credentials in environment variables or a secrets manager.
- Design account recovery before launch; changing or losing access to a contact method must not silently transfer account ownership.

## Implementation notes

The authentication model should support email and phone as separate verified login identifiers associated with one internal user ID. Do not use email or phone as the primary database identity.

Phone verification requires an SMS provider. Email verification requires an email delivery provider. Provider selection and costs will be evaluated before implementation.

## Sign-in decision

**Status:** Accepted

Users may choose either of these sign-in methods:

1. Email or phone number + password.
2. A one-time verification code sent to their verified email address or phone number, without entering a password.

The passwordless option must use short-lived, single-use codes with rate limits, resend cooldowns, and abuse detection. It must not weaken account recovery or contact-change protections.

## Remaining implementation decisions

- Which SMS and email delivery providers to use.
- Account recovery and multi-factor authentication policy.
