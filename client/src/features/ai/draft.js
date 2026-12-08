import { parseTags } from '@/lib/media';

/**
 * Puts the AI's draft into the upload form without overwriting the artist: empty fields are
 * filled, tags are added to theirs (up to 10). Returns the new form and what was filled in.
 */
export function applyDraft(form, draft) {
  const next = { ...form };
  const filled = [];
  if (!form.title.trim() && draft.titles?.[0]) {
    next.title = draft.titles[0];
    filled.push('title');
  }
  if (!form.description.trim() && draft.description) {
    next.description = draft.description;
    filled.push('description');
  }
  if (!form.medium && draft.medium) {
    next.medium = draft.medium;
    filled.push('medium');
  }
  const mine = parseTags(form.tags);
  const added = (draft.tags ?? []).filter((t) => !mine.includes(t));
  if (added.length && mine.length < 10) {
    next.tags = [...mine, ...added].slice(0, 10).join(', ');
    filled.push('tags');
  }
  return { form: next, filled };
}

/** ["title", "medium", "tags"] → "the title, medium and tags" */
export function listFilled(fields) {
  if (!fields.length) return '';
  if (fields.length === 1) return `the ${fields[0]}`;
  return `the ${fields.slice(0, -1).join(', ')} and ${fields.at(-1)}`;
}
