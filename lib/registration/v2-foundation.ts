// Isolated contract only. No runtime route, database adapter, real identity or storage access.
export type Kind = 'registered' | 'individual';
export type Draft = Readonly<{ id: string; owner: string; revision: number; kind: Kind; name: string; status: 'draft' | 'submitted'; submissionKey: string | null }>;
export type Actor = Readonly<{ userId: string }>;
export type Evidence = Readonly<{ kind: 'br' | 'nic'; numberPresent: boolean; documentPresent: boolean }>;
export type DraftPatch = Readonly<{ kind: Kind; name: string }>;
function authenticated(actor: Actor | null): string {
  if (!actor || typeof actor.userId !== 'string' || !actor.userId.trim()) throw new Error('unauthorized');
  return actor.userId;
}
function owned(actor: Actor | null, draft: Draft) {
  if (authenticated(actor) !== draft.owner) throw new Error('not_found');
}
function clean(patch: DraftPatch): DraftPatch {
  if (patch.kind !== 'registered' && patch.kind !== 'individual') throw new Error('invalid_kind');
  if (typeof patch.name !== 'string' || patch.name.trim().length > 160) throw new Error('invalid_name');
  return {kind: patch.kind, name: patch.name.trim()};
}
export function createDraft(actor: Actor | null, id: string, patch: DraftPatch): Draft {
  const owner = authenticated(actor);
  if (typeof id !== 'string' || !id.trim() || id.length > 128) throw new Error('invalid_id');
  return {id, owner, ...clean(patch), revision: 0, status: 'draft', submissionKey: null};
}
export function readDraft(actor: Actor | null, draft: Draft): Draft {
  owned(actor,draft);
  return {...draft};
}
export function saveDraft(actor: Actor | null, draft: Draft, expectedRevision: number, patch: DraftPatch): Draft {
  owned(actor,draft);
  if (draft.status !== 'draft') throw new Error('immutable');
  if (draft.revision !== expectedRevision) throw new Error('revision_conflict');
  return {...draft,...clean(patch),revision:draft.revision+1};
}
// Evidence is a synthetic trusted-repository assertion, NEVER a client payload.
// This checks completeness only, not authenticity, tax obligations, or approval.
export function submitDraft(actor: Actor | null, draft: Draft, expectedRevision: number, key: string, evidence: Evidence): Draft {
  owned(actor,draft);
  if (typeof key !== 'string' || !key.trim() || key.length > 128) throw new Error('invalid_key');
  if (draft.status === 'submitted') {
    if (draft.submissionKey === key) return {...draft};
    throw new Error('immutable');
  }
  if (draft.revision !== expectedRevision) throw new Error('revision_conflict');
  if (!draft.name) throw new Error('missing_name');
  if (evidence.kind !== (draft.kind === 'registered' ? 'br' : 'nic') || evidence.numberPresent !== true || evidence.documentPresent !== true) throw new Error('missing_evidence');
  return {...draft,status:'submitted',submissionKey:key,revision:draft.revision+1};
}
// Explicit projection, never spread a private record into public output.
export function publicDraftProjection(draft: Draft) {
  return {kind:draft.kind,name:draft.name};
}
