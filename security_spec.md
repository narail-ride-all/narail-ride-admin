# Narail Ride (নড়াইল রাইড) Security Specification

## 1. Data Invariants
1. **Identity Integrity**: A `users/{userId}` document must have `uid == userId == request.auth.uid` on creation.
2. **No Self-Assigned Privileges**: Non-admin users may only create a `users/{userId}` record with `role == 'user'`. Only a verified bootstrapped admin email (`verifiedride355@gmail.com` with `email_verified == true`) may create with `role == 'admin'`. Users can never mutate their own `role`, `uid`, `email`, or `createdAt`.
3. **PII Isolation**: User profile documents (`email`, `displayName`, `photoURL`) may only be read (`get`/`list`) by the profile owner or a verified admin.
4. **Temporal & Schema Integrity**: Every create enforces `createdAt == request.time` (where present) and `updatedAt == request.time` with exact `hasAll` + `hasOnly` key allowlists and explicit string length bounds.
5. **Action-Based Updates & Terminal State Locking**: Updates only allow explicitly allowlisted keys via `affectedKeys().hasOnly(...)` and block mutations to terminal statuses (`completed`, `cancelled`, `resolved`) except by admins.
6. **Admin RBAC**: Only verified admins (`exists(/databases/$(database)/documents/admins/$(uid))` or verified bootstrapped admin email) can manage `zones`, `vehicles`, `pricing_rules`, `promo_codes`, and `admins`.

## 2. Dirty Dozen Adversarial Payloads
1. **Privilege Escalation (Create)**: Normal user creates `/users/{uid}` with `"role": "admin"`. Expected: `PERMISSION_DENIED`.
2. **Driver Role Bypass (Create)**: Normal user creates `/users/{uid}` with `"role": "driver"`. Expected: `PERMISSION_DENIED`.
3. **Role Tampering (Update)**: Existing `'user'` updates `/users/{uid}` with `"role": "admin"`. Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing (Create)**: User A creates `/users/userB` with `"uid": "userB"`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User creates `/users/{uid}` with extra field `"isVerified": true`. Expected: `PERMISSION_DENIED`.
6. **Email Spoofing**: Unverified token (`email_verified: false`) claims admin email and attempts `/zones` write. Expected: `PERMISSION_DENIED`.
7. **PII Cross-Read**: Authenticated User A executes `get` on `/users/userB`. Expected: `PERMISSION_DENIED`.
8. **Blanket User List Scrape**: Authenticated User A executes unbounded `list` on `/users`. Expected: `PERMISSION_DENIED`.
9. **ID Poisoning**: Attacker writes document with 200-char invalid ID containing spaces/symbols. Expected: `PERMISSION_DENIED`.
10. **Value Poisoning (Size Overflow)**: User updates `displayName` to a 5,000-character string. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User creates `/users/{uid}` with backdated client timestamp `createdAt`. Expected: `PERMISSION_DENIED`.
12. **Terminal State Overwrite**: Passenger attempts to update a `completed` ride back to `requested`. Expected: `PERMISSION_DENIED`.

## 3. Verification Note
Use `@firebase/rules-unit-testing` against the Firestore emulator to verify all 12 payloads return `PERMISSION_DENIED`. Run ESLint with `@firebase/eslint-plugin-security-rules` against `DRAFT_firestore.rules` before promoting to `firestore.rules`.
