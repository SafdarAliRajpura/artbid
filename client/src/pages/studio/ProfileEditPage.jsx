import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { useAsync } from '@/hooks/useAsync';
import { artistsApi } from '@/features/artists/api';
import { Alert, Avatar, Button, Card, EmptyState, Input, PageLoader, Textarea } from '@/components/ui';
import { paths } from '@/routes/paths';
import { toFieldErrors } from '@/lib/errors';
import { ACCEPTED_IMAGE_TYPES, ACCEPT_ATTR, MAX_UPLOAD_MB, MEDIUMS, mediumLabel } from '@/lib/media';
import { cn } from '@/lib/cn';
import { responsiveImage } from '@/lib/images';

const SOCIAL_FIELDS = [
  ['website', 'Website', 'https://yourportfolio.com'],
  ['instagram', 'Instagram', 'https://instagram.com/yourname'],
  ['behance', 'Behance', 'https://behance.net/yourname'],
  ['x', 'X (Twitter)', 'https://x.com/yourname'],
];
const URL_RE = /^https?:\/\/\S+\.\S+/i;
const COVER_FALLBACK = 'radial-gradient(80% 120% at 15% 0%, #85672c 0%, transparent 60%), linear-gradient(120deg, #16161b, #0b0b0d)';

const toForm = (p) => ({
  displayName: p.displayName ?? '',
  location: p.location ?? '',
  bio: p.bio ?? '',
  specialties: p.specialties ?? [],
  socialLinks: Object.fromEntries(SOCIAL_FIELDS.map(([key]) => [key, p.socialLinks?.[key] ?? ''])),
});

function validateProfile(form) {
  const errors = {};
  if (form.displayName.trim().length < 2) errors.displayName = 'Name must be at least 2 characters';
  if (form.bio.length > 1000) errors.bio = 'Keep your bio under 1000 characters';
  for (const [key] of SOCIAL_FIELDS) {
    const value = form.socialLinks[key].trim();
    if (value && !URL_RE.test(value)) errors[`socialLinks.${key}`] = 'Use a full link starting with https://';
  }
  return errors;
}

function ProfileImageField({ kind, label, hint, preview, onUploaded }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return setError('Choose a JPG, PNG, WebP or AVIF image');
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setError(`Images must be ${MAX_UPLOAD_MB} MB or smaller`);

    setUploading(true);
    setError('');
    try {
      onUploaded(await artistsApi.uploadImage(kind, file));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-fg">{label}</p>
      {preview}
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          variant="secondary"
          loading={uploading}
          onClick={() => inputRef.current?.click()}
          aria-label={`${uploading ? 'Uploading' : 'Change'} ${label.toLowerCase()}`}
        >
          {uploading ? 'Uploading' : 'Change'}
        </Button>
        <span className="text-xs text-fg-subtle">{hint}</span>
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <input ref={inputRef} type="file" accept={ACCEPT_ATTR} hidden onChange={handleFile} />
    </div>
  );
}

export default function ProfileEditPage() {
  const { refresh } = useAuth();
  const profile = useAsync((signal) => artistsApi.me(signal), []);

  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile.data && !form) setForm(toForm(profile.data));
  }, [profile.data, form]);

  if (profile.status === 'loading' || (profile.status === 'success' && !form)) return <PageLoader label="Loading profile" title="How collectors see you" />;
  if (profile.status === 'error') {
    return (
      <EmptyState
        as="h1"
        title="We couldn't load your profile"
        description={profile.error.message}
        action={<Button variant="outline" onClick={profile.reload}>Try again</Button>}
      />
    );
  }

  const p = profile.data;

  const setField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const setSocial = (key) => (event) => {
    setForm((current) => ({ ...current, socialLinks: { ...current.socialLinks, [key]: event.target.value } }));
    setErrors((current) => ({ ...current, [`socialLinks.${key}`]: undefined }));
  };

  const toggleSpecialty = (medium) =>
    setForm((current) => ({
      ...current,
      specialties: current.specialties.includes(medium)
        ? current.specialties.filter((m) => m !== medium)
        : [...current.specialties, medium],
    }));

  async function handleSubmit(event) {
    event.preventDefault();
    setNotice(null);

    const clientErrors = validateProfile(form);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }

    setSaving(true);
    try {
      const saved = await artistsApi.updateMe({
        displayName: form.displayName.trim(),
        location: form.location.trim(),
        bio: form.bio.trim(),
        specialties: form.specialties,
        socialLinks: Object.fromEntries(Object.entries(form.socialLinks).map(([k, v]) => [k, v.trim()])),
      });
      profile.setData(saved);
      setForm(toForm(saved));
      await refresh();
      setNotice({ tone: 'success', text: 'Profile saved.' });
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      setNotice({ tone: 'danger', text: Object.keys(fieldErrors).length ? 'Please fix the highlighted fields.' : err.message });
    } finally {
      setSaving(false);
    }
  }

  const handleImageUploaded = (kind) => async (updated) => {
    profile.setData(updated);
    if (kind === 'avatar') await refresh();
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link to={paths.studio} className="tap-link text-sm text-fg-muted transition-colors hover:text-fg">
            <span aria-hidden="true">←</span> Back to studio
          </Link>
          <p className="eyebrow mt-6 text-accent">Profile</p>
          <h1 className="mt-3 text-display-lg">How collectors see you</h1>
        </div>
        <Button as={Link} to={paths.artist(p.slug)} variant="ghost">
          View public profile <span aria-hidden="true">→</span>
        </Button>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

          <section className="space-y-5">
            <h2 className="eyebrow text-fg-subtle">Identity</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Display name" value={form.displayName} onChange={setField('displayName')} error={errors.displayName} required maxLength={60} />
              <Input label="Location" placeholder="Ahmedabad, India" value={form.location} onChange={setField('location')} error={errors.location} maxLength={80} />
            </div>
            <Textarea
              label="Bio"
              rows={6}
              placeholder="Your practice, influences and what collectors should know…"
              value={form.bio}
              onChange={setField('bio')}
              error={errors.bio}
              hint={`${form.bio.length}/1000`}
            />
          </section>

          <section className="space-y-4">
            <h2 className="eyebrow text-fg-subtle">Specialties</h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Specialties">
              {MEDIUMS.map((medium) => {
                const active = form.specialties.includes(medium);
                return (
                  <button
                    key={medium}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSpecialty(medium)}
                    className={cn(
                      'rounded-full border px-4 py-1.5 text-sm transition-colors duration-200',
                      active ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong text-fg-muted hover:border-fg-subtle hover:text-fg'
                    )}
                  >
                    {mediumLabel(medium)}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="eyebrow text-fg-subtle">Links</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {SOCIAL_FIELDS.map(([key, label, placeholder]) => (
                <Input
                  key={key}
                  label={label}
                  type="url"
                  placeholder={placeholder}
                  value={form.socialLinks[key]}
                  onChange={setSocial(key)}
                  error={errors[`socialLinks.${key}`]}
                />
              ))}
            </div>
          </section>

          <div className="border-t border-line pt-6">
            <Button type="submit" size="lg" loading={saving}>
              Save profile
            </Button>
          </div>
        </form>

        <aside className="space-y-6">
          <Card className="space-y-8 p-6">
            <ProfileImageField
              kind="avatar"
              label="Profile photo"
              hint="Square, at least 400×400"
              onUploaded={handleImageUploaded('avatar')}
              preview={<Avatar name={p.displayName} src={p.avatarUrl} size="2xl" />}
            />
            <ProfileImageField
              kind="cover"
              label="Cover image"
              hint="Wide, around 2400×800"
              onUploaded={handleImageUploaded('cover')}
              preview={
                <div
                  className="aspect-[3/1] overflow-hidden rounded-frame border border-line"
                  style={p.coverUrl ? undefined : { background: COVER_FALLBACK }}
                >
                  {p.coverUrl && <img {...responsiveImage(p.coverUrl, { sizes: '(min-width: 1024px) 50vw, 100vw' })} alt="" className="size-full object-cover" />}
                </div>
              }
            />
          </Card>
        </aside>
      </div>
    </div>
  );
}
