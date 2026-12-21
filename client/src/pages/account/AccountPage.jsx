import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { Alert, Avatar, Button, Card, Input, PageHeader } from '@/components/ui';
import { paths } from '@/routes/paths';
import { roleLabel, ROLES } from '@/lib/roles';
import { ACCEPT_ATTR, ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_MB } from '@/lib/media';
import { formatDate, formatDateTime } from '@/lib/format';

const fieldErrors = (err) => Object.fromEntries((err?.details ?? []).map((d) => [d.field, d.message]));

/** A short "Saved" (or similar) next to a button, read out once and gone after a moment. */
function useFlash(ms = 2500) {
  const [text, setText] = useState('');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = (value) => {
    clearTimeout(timer.current);
    setText(value);
    timer.current = setTimeout(() => setText(''), ms);
  };
  return [text, flash];
}

function Section({ id, title, description, children }) {
  return (
    <Card as="section" aria-labelledby={id} className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 id={id} className="font-display text-2xl">
          {title}
        </h2>
        {description && <p className="mt-2 text-sm text-fg-muted">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </Card>
  );
}

function PictureField() {
  const { user, artistProfile, uploadAvatar, removeAvatar } = useAuth();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [note, flash] = useFlash();

  if (user.role === ROLES.ARTIST) {
    return (
      <div className="flex items-center gap-4">
        <Avatar name={artistProfile?.displayName || user.name} src={artistProfile?.avatarUrl || user.avatarUrl} size="xl" />
        <p className="text-sm text-fg-muted">
          Your picture is the one on your public profile.{' '}
          <Link to={paths.studioProfile} className="text-accent underline-offset-2 hover:underline">
            Change it in your profile
          </Link>
          .
        </p>
      </div>
    );
  }

  async function upload(file) {
    setError('');
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return setError('Choose a JPG, PNG, WebP, AVIF or GIF image.');
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setError(`Choose an image under ${MAX_UPLOAD_MB} MB.`);
    setBusy('upload');
    try {
      await uploadAvatar(file);
      flash('Picture updated');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function remove() {
    setError('');
    setBusy('remove');
    try {
      await removeAvatar();
      flash('Picture removed');
      inputRef.current?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={user.name} src={user.avatarUrl} size="xl" />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" loading={busy === 'upload'} onClick={() => inputRef.current?.click()}>
            {user.avatarUrl ? 'Change picture' : 'Add a picture'}
          </Button>
          {user.avatarUrl && (
            <Button variant="ghost" size="sm" loading={busy === 'remove'} onClick={remove}>
              Remove
            </Button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a profile picture"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) upload(file);
          }}
        />
      </div>
      <p aria-live="polite" className="min-h-5 text-sm">
        {error ? <span className="text-danger">{error}</span> : note && <span className="text-success">{note}</span>}
      </p>
    </div>
  );
}

function NameForm() {
  const { user, updateMe } = useAuth();
  const [name, setName] = useState(user.name);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [note, flash] = useFlash();
  const dirty = name.trim() !== user.name;
  const tooShort = dirty && name.trim().length < 2;
  const roleHint = {
    [ROLES.ARTIST]: 'Shown on your account. Your artist name is set in your profile.',
    [ROLES.ADMIN]: 'Shown on your account.',
  };

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await updateMe({ name: name.trim() });
      flash('Saved');
    } catch (err) {
      setError(fieldErrors(err).name || err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Input
        label="Your name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={error}
        autoComplete="name"
        maxLength={60}
        // say why Save is off, rather than leaving a disabled button unexplained
        hint={tooShort ? 'Use at least 2 characters.' : roleHint[user.role] ?? 'Shown next to your bids.'}
      />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" loading={saving} disabled={!dirty || tooShort}>
          Save name
        </Button>
        <span aria-live="polite" className="text-sm text-success">
          {note}
        </span>
      </div>
    </form>
  );
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirm: '' };

function PasswordForm() {
  const { user, changePassword } = useAuth();
  const [values, setValues] = useState(EMPTY_PASSWORDS);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const currentRef = useRef(null);
  const newRef = useRef(null);
  const confirmRef = useRef(null);

  const set = (key) => (event) => {
    setValues((v) => ({ ...v, [key]: event.target.value }));
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }));
    setDone(false);
  };

  async function submit(event) {
    event.preventDefault();
    const local = {};
    if (!values.currentPassword) local.currentPassword = 'Enter your current password';
    if (values.newPassword.length < 8) local.newPassword = 'Use at least 8 characters';
    else if (!/[A-Za-z]/.test(values.newPassword) || !/\d/.test(values.newPassword))
      local.newPassword = 'Use at least one letter and one number';
    if (values.confirm !== values.newPassword) local.confirm = "The two new passwords don't match";
    if (Object.keys(local).length) {
      // render the messages first, so the field is announced with its error when focus lands
      flushSync(() => setErrors(local));
      // take the keyboard to the first field that needs fixing, as the server's errors do
      const first = local.currentPassword ? currentRef : local.newPassword ? newRef : confirmRef;
      first.current?.focus();
      return;
    }

    setSaving(true);
    try {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      setValues(EMPTY_PASSWORDS);
      setErrors({});
      setDone(true);
    } catch (err) {
      const byField = fieldErrors(err);
      setErrors(Object.keys(byField).length ? byField : { form: err.message });
      if (byField.currentPassword) currentRef.current?.focus();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {done && (
        <Alert tone="success">
          <strong className="font-medium">Password changed.</strong> You're still signed in here; any other devices
          have been signed out.
        </Alert>
      )}
      {errors.form && <Alert tone="danger">{errors.form}</Alert>}
      <Input
        ref={currentRef}
        type="password"
        label="Current password"
        autoComplete="current-password"
        value={values.currentPassword}
        onChange={set('currentPassword')}
        error={errors.currentPassword}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          ref={newRef}
          type="password"
          label="New password"
          autoComplete="new-password"
          value={values.newPassword}
          onChange={set('newPassword')}
          error={errors.newPassword}
          hint="8 or more characters, with a letter and a number."
        />
        <Input
          ref={confirmRef}
          type="password"
          label="Repeat new password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" loading={saving}>
          Change password
        </Button>
        {user.passwordChangedAt && (
          <span className="text-xs text-fg-subtle">Last changed {formatDateTime(user.passwordChangedAt)}</span>
        )}
      </div>
    </form>
  );
}

/**
 * Account settings for every member: picture and name, the sign-in email, and the password.
 * Changing the password keeps this device signed in and signs every other one out.
 */
export default function AccountPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`${roleLabel(user.role)} account`}
        title="Account"
        description="Your picture, name and password."
      />

      <Section id="account-profile" title="You" description="How you appear on ArtBid.">
        <div className="space-y-8">
          <PictureField />
          <NameForm />
        </div>
      </Section>

      <Section id="account-sign-in" title="Signing in" description="The email you sign in with can't be changed here.">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-fg-subtle">Email</dt>
            <dd className="mt-1 break-all text-fg">{user.email}</dd>
          </div>
          <div>
            <dt className="text-fg-subtle">Member since</dt>
            <dd className="mt-1 text-fg">{user.createdAt ? formatDate(user.createdAt) : '—'}</dd>
          </div>
        </dl>
      </Section>

      <Section id="account-password" title="Password" description="Use one you don't use anywhere else.">
        <PasswordForm />
      </Section>
    </div>
  );
}
