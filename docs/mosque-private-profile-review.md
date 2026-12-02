# Mosque administrative profile — review design (not implemented)

## Privacy boundary
Firestore rules currently permit guests to read the complete verified mosque document. Hiding a field in the UI is not access control. Do not add private committee names, private telephone numbers, or notes to /mosques/{id}, public cards, photos, CSV exports, public search, or QR verification responses.

## Proposed data model
Use a separate /mosque_admin/{mosqueId} document (same immutable ID as /mosques/{mosqueId}). Initial access: only the general administrator; extend to the scoped supervisor only after the owner approves the read policy. Existing contributor rights remain unchanged. No automatic copying of existing data.
- deputyImam: optional name, private
- committee: array of up to 30 entries with stable member IDs, position code, optional custom position label, name, optional telephone
- position codes: president, secretary, media, externalRelations, treasurer, other
- revision: positive integer
- updatedAt and updatedBy: validated metadata
Unknown information is omitted. Do not infer or require names.
Names approved for publication, if ever needed, require a distinct opt-in public field; never publish the administrative document itself.

## Required before implementation
- Exact Firestore field and type validation, bounded list/string sizes, deny anonymous/viewer/contributor reads and writes, test suspension and owner policy; validate parent mosque existence. No unconditional catch-all grants.
- Read administrative data only when an authorized administrator opens the profile; do not subscribe for other accounts. Close/clear on sign-out, suspension and scope change; do not store private information in local drafts. Review persistent Firestore cache on shared devices first.
- Use server-confirmed transaction with expected revision; allow independent updates to public and private information without overwriting either. Do not auto-delete administrative records when a mosque is removed before deciding retention policy. No real credentials in tests.
- Extend private backup and restore, with explicit versioning, authorized access, encryption at rest for exported archives and restoration tests; do not include administrative fields in public exports.
- Verify with Firebase Emulator and synthetic UI fixtures, including denied direct reads and denied writes outside allowed roles. Keep production rules unchanged until approved.
- Separate review and release of security rules and UI. No deployment from this branch.

## Current implementation
V88 adds public operating status, activity types, and types of affiliated structures, all optional and translated. Existing named institution links remain unchanged. This document is only the next-stage design, not a new collection or deployed feature.

## Implemented candidate (V88, not enabled in real mode)
The private editor is available in the synthetic demo only; the real-mode release flag remains false. Eight fixed role slots (five named roles and three custom roles) replace the proposed arbitrary array, allowing exact field/type/length validation in Firestore rules. Each slot can be left blank. The private profile is kept in /mosque_admin/{mosqueId}; reads are individual, listing and deletion are denied. Online REST calls with the current Firebase ID token, no-store caching and updateTime/exists preconditions avoid the SDK's persistent cache for this feature. The private UI is cleared on role changes and dialog close. There is no automatic migration. Existing public records, exports and local drafts do not receive the new private values. Before activation, implement and test a protected backup/restore path, real-mode REST integration and shared-device/browser testing, then obtain approval for rules deployment and activation. The current design limits general administrators to eight entries; extending the limit is a separate decision.

## Encrypted per-mosque archive candidate
Manual export of the last server-confirmed profile, not unsaved form values. Archive v1 uses Web Crypto AES-256-GCM (128-bit authentication tag), independent random 16-byte salt and 12-byte IV, PBKDF2-HMAC-SHA256 with 600,000 iterations and a passphrase of at least 16 characters. Only the encrypted payload contains the project ID, mosque ID, data and archive timestamp. Password confirmation is required on export; no password is intentionally persisted by the app. Password loss means the archive cannot be opened. No public CSV, QR card or ordinary backup includes the new private collection.
Restoration requires the matching project and immutable mosque ID, existing parent mosque, valid archive schema and authentication tag, current authorized administrator session and no existing private profile. A fresh server read and conditional create prevent overwriting a concurrent or existing profile. No bulk listing, deletion, replacement of an existing file or automatic backup. The synthetic demo is bound to a separate project marker. A full disaster-recovery policy including orphan records, protected archive storage, passphrase custody and periodic recovery drills remains to be approved. Browser/REST integration testing and release approval remain required; production flag stays false.
