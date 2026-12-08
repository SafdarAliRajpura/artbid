import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { aiApi } from './api';
import { applyDraft, listFilled } from './draft';
import { Sparkle } from './Sparkle';

/**
 * On the upload form: the AI curator looks at the cover image and drafts the listing (title
 * ideas, a description, the medium and tags). It fills only what's empty; title ideas and a
 * description the artist didn't use stay on offer here.
 */
export function AiDraftPanel({ file, form, setForm, clearErrors }) {
  const [state, setState] = useState({ status: 'idle', draft: null, filled: [], error: '' });
  // a new cover means a new draft
  useEffect(() => setState({ status: 'idle', draft: null, filled: [], error: '' }), [file]);

  async function draft() {
    setState({ status: 'loading', draft: null, filled: [], error: '' });
    try {
      const result = await aiApi.draft(file);
      const { form: next, filled } = applyDraft(form, result);
      setForm(next);
      clearErrors(filled);
      setState({ status: 'done', draft: result, filled, error: '' });
    } catch (err) {
      setState({ status: 'error', draft: null, filled: [], error: err.message });
    }
  }

  const { status, draft: result, filled } = state;
  const unusedDescription = result && form.description.trim() !== result.description.trim();

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border p-4 transition-colors',
        status === 'done' ? 'border-accent/40 bg-accent-soft/40' : 'border-line bg-surface'
      )}
    >
      {status === 'loading' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,transparent_30%,color-mix(in_oklab,var(--accent)_14%,transparent)_50%,transparent_70%)] bg-[length:200%_100%] motion-reduce:hidden"
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Sparkle className="size-[1.1rem]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">Let the AI curator draft it</p>
          <p className="text-xs text-fg-muted" aria-live="polite">
            {status === 'loading'
              ? 'Looking closely at your work…'
              : status === 'done'
                ? filled.length
                  ? `Filled in ${listFilled(filled)}. Change anything you like.`
                  : 'Your details are already filled in; its ideas are below.'
                : file
                  ? 'It looks at your cover image and suggests a title, description, medium and tags.'
                  : 'Add an image first, and it will suggest a title, description, medium and tags.'}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={status === 'done' ? 'ghost' : 'outline'}
          onClick={draft}
          disabled={!file}
          loading={status === 'loading'}
        >
          {status === 'done' ? 'Try again' : 'Draft from my image'}
        </Button>
      </div>

      {status === 'error' && <p className="mt-3 text-xs text-danger">{state.error}</p>}

      {status === 'done' && (
        <div className="mt-4 space-y-3 border-t border-accent/20 pt-3">
          {result.titles.length > 0 && (
            <div>
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-fg-subtle">Title ideas</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {result.titles.map((title) => (
                  <button
                    key={title}
                    type="button"
                    aria-pressed={form.title === title}
                    onClick={() => {
                      setForm({ ...form, title });
                      clearErrors(['title']);
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1 font-display text-sm transition-colors',
                      form.title === title
                        ? 'border-accent bg-accent text-accent-fg'
                        : 'border-line-strong text-fg hover:border-accent/60 hover:text-accent'
                    )}
                  >
                    {title}
                  </button>
                ))}
              </div>
            </div>
          )}
          {unusedDescription && (
            <details className="group text-sm">
              <summary className="cursor-pointer text-xs text-accent hover:underline">
                See its description of your work
              </summary>
              <p className="mt-2 whitespace-pre-line text-fg-muted">{result.description}</p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="-ml-3 mt-1"
                onClick={() => setForm({ ...form, description: result.description })}
              >
                Use this description
              </Button>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
