import { useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, ConfirmDialog, Input, Textarea } from '@/components/ui';
import { ACCEPTED_IMAGE_TYPES, ACCEPT_ATTR, MAX_UPLOAD_MB } from '@/lib/media';
import { responsiveImage } from '@/lib/images';
import { toFieldErrors } from '@/lib/errors';
import { cn } from '@/lib/cn';
import { artworksApi } from './api';
import { MAX_STAGES, STAGE_PLACEHOLDERS, processLockReason, stageName } from './process';

function IconButton({ label, className, children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'grid size-9 place-items-center rounded-md text-fg-muted transition-colors hover:bg-hover hover:text-fg disabled:pointer-events-none disabled:opacity-35 pointer-coarse:size-11',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

const Arrow = ({ flip }) => (
  <svg viewBox="0 0 20 20" className={cn('size-4', flip && 'rotate-180')} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5l-5 5 5 5" />
  </svg>
);

/** One stage: its image, name and studio note (saved on its own), and the move/remove controls. */
function StageCard({ artworkId, stage, index, count, locked, busy, onSaved, onMove, onRemove }) {
  const [label, setLabel] = useState(stage.label ?? '');
  const [note, setNote] = useState(stage.note ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState({});
  const dirty = label.trim() !== (stage.label ?? '') || note.trim() !== (stage.note ?? '');
  const name = stageName(stage, index);

  useEffect(() => {
    if (!saved) return undefined;
    const timer = setTimeout(() => setSaved(false), 2200);
    return () => clearTimeout(timer);
  }, [saved]);

  async function save(event) {
    event.preventDefault();
    if (!dirty || locked) return;
    setSaving(true);
    setErrors({});
    try {
      const artwork = await artworksApi.updateStage(artworkId, stage.id, { label: label.trim(), note: note.trim() });
      onSaved(artwork);
      setLabel(label.trim());
      setNote(note.trim());
      setSaved(true);
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(Object.keys(fieldErrors).length ? fieldErrors : { form: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <li data-stage={stage.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <div className="relative bg-surface-sunken">
        <img {...responsiveImage(stage, { width: 480 })} alt="" className="aspect-[4/3] w-full object-contain" />
        <span className="absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-xs tabular-nums text-white backdrop-blur-md">
          Stage {index + 1}
        </span>
      </div>
      <form onSubmit={save} className="flex flex-1 flex-col gap-3 p-4" aria-label={`Stage ${index + 1}`}>
        <Input
          label="Stage name"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder={STAGE_PLACEHOLDERS[index] ?? 'Stage'}
          maxLength={40}
          disabled={locked}
          error={errors.label}
        />
        <Textarea
          label="Studio note"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What changed here, and why"
          maxLength={280}
          hint={`${note.length}/280`}
          disabled={locked}
          error={errors.note}
        />
        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
        <div className="mt-auto flex items-center gap-1 pt-1">
          <Button type="submit" size="sm" variant="secondary" disabled={locked || (!dirty && !saved)} loading={saving}>
            {saved && !dirty ? 'Saved' : 'Save'}
          </Button>
          <span className="ml-auto flex items-center">
            <IconButton
              label={`Move “${name}” earlier`}
              data-move="earlier"
              disabled={locked || busy || index === 0}
              onClick={() => onMove(index, -1)}
            >
              <Arrow />
            </IconButton>
            <IconButton
              label={`Move “${name}” later`}
              data-move="later"
              disabled={locked || busy || index === count - 1}
              onClick={() => onMove(index, 1)}
            >
              <Arrow flip />
            </IconButton>
            <IconButton
              label={`Remove “${name}”`}
              disabled={locked || busy}
              onClick={() => onRemove(stage, index)}
              className="hover:bg-danger/10 hover:text-danger"
            >
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h12M8 6V4.5h4V6m-6.5 0 .7 9.5h7.6l.7-9.5" />
              </svg>
            </IconButton>
          </span>
        </div>
      </form>
    </li>
  );
}

/**
 * The studio side of Process Reveal: sketches and works in progress, each with a studio note,
 * shown before the finished piece on the artwork's page. Every change saves straight away.
 */
export function ProcessEditor({ artwork }) {
  const [stages, setStages] = useState(artwork.process ?? []);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [removing, setRemoving] = useState(null); // { stage, index } awaiting confirmation
  const [removeState, setRemoveState] = useState({ loading: false, error: '' });
  const [focus, setFocus] = useState(null); // where focus goes after the list changes
  const fileInput = useRef(null);
  const addButton = useRef(null);
  const listRef = useRef(null);
  const sectionRef = useRef(null);
  const lockReason = processLockReason(artwork);
  const locked = Boolean(lockReason);
  const cover = artwork.images?.[0];

  const apply = (saved) => setStages(saved.process ?? []);

  // Arriving from the artwork's page ("Add process stages") lands here
  useEffect(() => {
    if (window.location.hash === '#process') sectionRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  // After adding or moving a stage, keep the keyboard where the person was working
  useEffect(() => {
    if (!focus) return;
    if (focus === 'add') addButton.current?.focus();
    else {
      const card = listRef.current?.querySelector(`[data-stage="${focus.id}"]`);
      const target =
        focus.target === 'label'
          ? card?.querySelector('input')
          : card?.querySelector(`[data-move="${focus.target}"]:not(:disabled)`) ?? card?.querySelector('[data-move]:not(:disabled)');
      target?.focus();
    }
    setFocus(null);
  }, [focus, stages]);

  async function add(file) {
    setError('');
    setNotice('');
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError(`"${file.name}" isn't a supported image (JPG, PNG, WebP, AVIF or GIF).`);
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`"${file.name}" is larger than ${MAX_UPLOAD_MB} MB.`);
      return;
    }
    setAdding(true);
    try {
      const data = new FormData();
      data.append('image', file);
      const saved = await artworksApi.addStage(artwork.id, data);
      apply(saved);
      const added = saved.process.at(-1);
      setNotice('Stage added. Give it a name and a note.');
      if (added) setFocus({ id: added.id, target: 'label' });
    } catch (err) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  }

  async function move(index, delta) {
    const ids = stages.map((stage) => stage.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id);
    setBusy(true);
    setError('');
    try {
      apply(await artworksApi.reorderStages(artwork.id, ids));
      setNotice(`Moved to stage ${index + delta + 1}.`);
      setFocus({ id, target: delta < 0 ? 'earlier' : 'later' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    setRemoveState({ loading: true, error: '' });
    try {
      apply(await artworksApi.removeStage(artwork.id, removing.stage.id));
      setRemoving(null);
      setRemoveState({ loading: false, error: '' });
      setNotice('Stage removed.');
      setFocus('add');
    } catch (err) {
      setRemoveState({ loading: false, error: err.message });
    }
  }

  const canAdd = !locked && stages.length < MAX_STAGES;

  return (
    <section ref={sectionRef} id="process" aria-labelledby="process-heading" className="scroll-mt-24 space-y-5 border-t border-line pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="process-heading" className="eyebrow text-fg-subtle">
            Process
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">
            Show how the piece came together: a sketch, the underpainting, a work in progress. On the artwork's page,
            collectors drag across the image to watch it emerge, ending on the finished piece. Up to {MAX_STAGES} stages,
            earliest first. Changes here save straight away.
          </p>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT_ATTR}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) add(file);
          }}
        />
        {canAdd && (
          <Button ref={addButton} variant="outline" onClick={() => fileInput.current?.click()} loading={adding}>
            {adding ? 'Uploading…' : stages.length ? 'Add another stage' : 'Add a stage'}
          </Button>
        )}
      </div>

      {lockReason && <Alert tone="info">{lockReason}</Alert>}
      {error && <Alert>{error}</Alert>}
      <p aria-live="polite" className="sr-only">
        {notice}
      </p>

      <ol ref={listRef} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stages.map((stage, index) => (
          <StageCard
            key={stage.id}
            artworkId={artwork.id}
            stage={stage}
            index={index}
            count={stages.length}
            locked={locked}
            busy={busy}
            onSaved={apply}
            onMove={move}
            onRemove={(s, i) => setRemoving({ stage: s, index: i })}
          />
        ))}
        {cover && (
          <li className="flex flex-col overflow-hidden rounded-xl border border-dashed border-line-strong">
            <div className="relative bg-surface-sunken">
              <img {...responsiveImage(cover, { width: 480 })} alt="" className="aspect-[4/3] w-full object-contain" />
              <Badge tone="accent" className="absolute left-3 top-3 bg-canvas/80">
                Finished
              </Badge>
            </div>
            <p className="p-4 text-sm text-fg-muted">
              {stages.length
                ? 'The finished piece (your cover image) always comes last.'
                : 'Your cover image will close the reveal. Add the stages that led to it.'}
            </p>
          </li>
        )}
      </ol>

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => {
          setRemoving(null);
          setRemoveState({ loading: false, error: '' });
        }}
        onConfirm={confirmRemove}
        loading={removeState.loading}
        error={removeState.error}
        title="Remove this stage?"
        description={removing ? `“${stageName(removing.stage, removing.index)}” and its image will be deleted. This cannot be undone.` : ''}
        confirmLabel="Remove stage"
      />
    </section>
  );
}
