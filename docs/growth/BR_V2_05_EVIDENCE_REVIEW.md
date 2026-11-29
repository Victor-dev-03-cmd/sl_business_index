# BR-V2-05 evidence security checkpoint

## Scope
05.01 conditional evidence policy and 05.02 byte preflight, synthetic only. BR certificate or accepted official equivalent plus BR number; individual NIC number + NIC image; personal photo optional. TIN applicability unresolved and blocks real submission until decided. Accepted-for-review is not authenticity, ownership, tax compliance, admin approval or verified badge.

## Proposed upload boundary (not implemented)
Authenticated server resolves owner and editable draft; authorize exact kind; enforce size while streaming (10 MiB provisional aligned with existing bucket), random opaque object keys, declared MIME and actual decoded format; reject malformed images/PDF, strip image metadata, quarantine before full content scan, then issue owner/draft-bound receipt. Do not trust original filename, user metadata, client booleans or magic bytes as proof of validity. No public bucket or public URL. Short-lived authorized staff access, audited, no raw identifiers in logs, AI, public payloads or analytics. Key custody, encryption, retention/deletion and scan mechanism must be reviewed before connecting storage. BR-A01 legacy public registration_number privilege and projection containment remains a mandatory release gate for live identity collection. No live SQL or storage change authorized in this candidate.

## Branch sequencing
Independent branch from released main fe9ff3a, while PR #261 BR-V2-04 CI remains under owner review. Reconcile handoff and rebase after BR04 merge; no competing production release, no new data collection. Test prefixes are deliberately synthetic, not real valid image/PDF documents.

## 05.03 private storage boundary
Opaque generated UUID object key; private owner/draft metadata; only quarantined object preparation, not object creation. Proposed server-only metadata schema and separate nonpublic bucket; use no public URLs, never accept a caller-supplied path, enforce create-only writes and verify trusted receipt before advancing. Disposable SQL tests deny direct anon/auth access; service fixture role is synthetic, not production authorization. Future server owner/admin access must verify identity, scope, status, audit, signed URL expiry/revocation limitations and retention. Object/metadata orphan cleanup, encryption, full content validation and retention remain unimplemented.
