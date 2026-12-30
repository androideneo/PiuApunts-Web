# Security Spec — PiuApunts Firestore Rules

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}/...` and requires `request.auth.uid == userId` and `request.auth.token.email_verified == true` for writes.
2. PII (`email`, full name, municipality, school) is isolated in `/users/{userId}/private/{docId}` and never readable by other users.
3. Every document enforces `ownerId == request.auth.uid`, immutable `ownerId` and `createdAt`, server timestamps (`request.time`), strict key allowlists (`hasAll` + `hasOnly`), and explicit string length/enum checks.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.

## 2. The "Dirty Dozen" Attack Payloads
1. Cross-user read of `/users/otherUid/private/profile` -> `PERMISSION_DENIED`
2. Cross-user list of `/users/otherUid/notes` -> `PERMISSION_DENIED`
3. Unverified email write to `/users/uid/notes/n1` -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) on profile create -> `PERMISSION_DENIED`
5. Identity spoofing (`ownerId: "victimUid"`) on note create -> `PERMISSION_DENIED`
6. Path poisoning ID (`a!@#$%` or >128 chars) on task create -> `PERMISSION_DENIED`
7. Oversized `content` string (>12000 chars) on note create -> `PERMISSION_DENIED`
8. Invalid `planId` enum (`"unlimited_free"`) on profile update -> `PERMISSION_DENIED`
9. Negative `points` or `streak` integer on profile update -> `PERMISSION_DENIED`
10. Client-forged `updatedAt` timestamp (not `request.time`) -> `PERMISSION_DENIED`
11. Mutating immutable `createdAt` or `ownerId` during note update -> `PERMISSION_DENIED`
12. Accessing undeclared collection `/adminSecrets/global` -> `PERMISSION_DENIED`
