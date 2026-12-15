import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { artworksApi } from '@/features/artworks/api';
import { ImageDropzone } from '@/features/artworks/ImageDropzone';
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, PageLoader, Select, Textarea } from '@/components/ui';
import { paths } from '@/routes/paths';
import { toFieldErrors } from '@/lib/errors';
import { MEDIUMS, mediumLabel, parseTags } from '@/lib/media';
import { responsiveImage } from '@/lib/images';
import { AiDraftPanel } from '@/features/ai/AiDraftPanel';
import { ProcessEditor } from '@/features/artworks/ProcessEditor';
import { useAiEnabled } from '@/features/ai/useAiEnabled';

const CURRENT_YEAR = new Date().getFullYear();
const EMPTY = { title: '', medium: '', year: '', description: '', tags: '', width: '', height: '' };

const fromArtwork = (a) => ({
  title: a.title ?? '',
  medium: a.medium ?? '',
  year: a.year ? String(a.year) : '',
  description: a.description ?? '',
  tags: (a.tags ?? []).join(', '),
  width: a.dimensions?.width ? String(a.dimensions.width) : '',
  height: a.dimensions?.height ? String(a.dimensions.height) : '',
});

function validateArtwork(form, files, isEdit) {
  const errors = {};
  if (form.title.trim().length < 2) errors.title = 'Title must be at least 2 characters';
  if (!form.medium) errors.medium = 'Choose a medium';
  if (form.year && (!/^\d{4}$/.test(form.year) || +form.year < 1000 || +form.year > CURRENT_YEAR + 1)) {
    errors.year = `Enter a year between 1000 and ${CURRENT_YEAR + 1}`;
  }
  for (const key of ['width', 'height']) {
    if (form[key] && !/^\d+$/.test(form[key])) errors[key] = 'Whole pixels only';
  }
  const tags = parseTags(form.tags);
  if (tags.length > 10) errors.tags = 'Up to 10 tags';
  else if (tags.some((t) => t.length > 30)) errors.tags = 'Each tag must be 30 characters or fewer';
  if (form.description.length > 2000) errors.description = 'Keep the description under 2000 characters';
  if (!isEdit && !files.length) errors.images = 'Add at least one image';
  return errors;
}

export default function ArtworkFormPage() {
  const { artworkId } = useParams();
  const isEdit = Boolean(artworkId);
  const { user } = useAuth();
  const navigate = useNavigate();
  const ai = useAiEnabled();

  const existing = useAsync(
    (signal) => (isEdit ? artworksApi.get(artworkId, signal) : Promise.resolve(null)),
    [artworkId]
  );

  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (existing.data) setForm(fromArtwork(existing.data));
  }, [existing.data]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  if (isEdit && existing.status === 'loading') return <PageLoader label="Loading artwork" title="Edit artwork" />;

  if (isEdit && (existing.status === 'error' || existing.data?.artist !== user.id)) {
    return (
      <EmptyState
        as="h1"
        title={existing.status === 'error' ? "We couldn't load this artwork" : 'This artwork belongs to another artist'}
        description={existing.error?.message}
        action={
          <Button as={Link} to={paths.studio} variant="outline">
            Back to your studio
          </Button>
        }
      />
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validateArtwork(form, files, isEdit);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }

    const tags = parseTags(form.tags);
    setSubmitting(true);

    try {
      let saved;
      if (isEdit) {
        saved = await artworksApi.update(artworkId, {
          title: form.title.trim(),
          medium: form.medium,
          description: form.description.trim(),
          tags,
          // An emptied field is sent as null so the server clears it
          year: form.year ? Number(form.year) : null,
          width: form.width ? Number(form.width) : null,
          height: form.height ? Number(form.height) : null,
        });
      } else {
        const data = new FormData();
        data.append('title', form.title.trim());
        data.append('medium', form.medium);
        if (form.description.trim()) data.append('description', form.description.trim());
        if (tags.length) data.append('tags', tags.join(','));
        if (form.year) data.append('year', form.year);
        if (form.width) data.append('width', form.width);
        if (form.height) data.append('height', form.height);
        files.forEach((file) => data.append('images', file));

        saved = await artworksApi.create(data, (e) => {
          if (e.total) setProgress(Math.round((e.loaded / e.total) * 100));
        });
      }
      navigate(paths.artwork(saved.id));
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(err.message);
      setSubmitting(false);
      setProgress(0);
    }
  }

  const tagPreview = parseTags(form.tags);

  return (
    <div className="space-y-10">
      <PageHeader
        back={
          <Link to={paths.studio} className="tap-link text-sm text-fg-muted transition-colors hover:text-fg">
            <span aria-hidden="true">←</span> Back to studio
          </Link>
        }
        eyebrow={isEdit ? 'Edit artwork' : 'New artwork'}
        title={isEdit ? form.title || 'Edit artwork' : 'Add a piece to your portfolio'}
      />

      <form onSubmit={handleSubmit} noValidate className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
        <section className="space-y-4">
          <h2 className="eyebrow text-fg-subtle">Images</h2>
          {isEdit ? (
            <Card className="p-4">
              <div className="grid grid-cols-3 gap-3">
                {existing.data.images.map((img, index) => (
                  <div key={img.url} className="relative overflow-hidden rounded-md border border-line">
                    <img {...responsiveImage(img, { width: 160 })} alt="" className="aspect-square w-full object-cover" />
                    {index === 0 && (
                      <Badge tone="accent" className="absolute left-2 top-2 bg-canvas/80">
                        Cover
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-fg-subtle">
                Images are locked after upload so auction records stay accurate.
              </p>
            </Card>
          ) : (
            <ImageDropzone
              files={files}
              onChange={(next) => {
                setFiles(next);
                setErrors((current) => ({ ...current, images: undefined }));
              }}
              error={errors.images}
            />
          )}
          {!isEdit && (
            <p className="text-xs text-fg-subtle">
              Once it's published, you can add the sketches and works in progress that led to it from the edit page.
            </p>
          )}
        </section>

        <section className="space-y-5">
          <h2 className="eyebrow text-fg-subtle">Details</h2>
          {formError && <Alert>{formError}</Alert>}

          {ai && !isEdit && (
            <AiDraftPanel
              file={files[0]}
              form={form}
              setForm={setForm}
              clearErrors={(fields) =>
                setErrors((current) => ({ ...current, ...Object.fromEntries(fields.map((f) => [f, undefined])) }))
              }
            />
          )}

          <Input label="Title" value={form.title} onChange={update('title')} error={errors.title} required maxLength={120} />

          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Medium" value={form.medium} onChange={update('medium')} error={errors.medium} required>
              <option value="">Choose a medium…</option>
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>
                  {mediumLabel(m)}
                </option>
              ))}
            </Select>
            <Input
              label="Year"
              inputMode="numeric"
              placeholder={String(CURRENT_YEAR)}
              value={form.year}
              onChange={update('year')}
              error={errors.year}
            />
          </div>

          <Textarea
            label="Description"
            rows={5}
            placeholder="The story, process or inspiration behind this piece…"
            value={form.description}
            onChange={update('description')}
            error={errors.description}
            hint={`${form.description.length}/2000`}
          />

          <div className="space-y-2">
            <Input
              label="Tags"
              placeholder="sunset, ahmedabad, warm"
              value={form.tags}
              onChange={update('tags')}
              error={errors.tags}
              hint="Comma separated, up to 10. Tags help collectors find your work."
            />
            {tagPreview.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tagPreview.map((tag) => (
                  <Badge key={tag}>#{tag}</Badge>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Width (px)" inputMode="numeric" value={form.width} onChange={update('width')} error={errors.width} />
            <Input
              label="Height (px)"
              inputMode="numeric"
              value={form.height}
              onChange={update('height')}
              error={errors.height}
              hint={isEdit ? undefined : 'Leave blank to use the cover image size'}
            />
          </div>

          {submitting && !isEdit && (
            <div className="space-y-1.5" aria-live="polite">
              <div className="h-1 overflow-hidden rounded-full bg-surface-sunken">
                <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-xs text-fg-subtle">
                {progress < 100 ? `Uploading… ${progress}%` : 'Processing images…'}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 border-t border-line pt-6">
            <Button type="submit" size="lg" loading={submitting}>
              {isEdit ? 'Save changes' : 'Publish artwork'}
            </Button>
            <Button as={Link} to={paths.studio} variant="ghost" size="lg">
              Cancel
            </Button>
          </div>
        </section>
      </form>

      {isEdit && <ProcessEditor artwork={existing.data} />}
    </div>
  );
}
