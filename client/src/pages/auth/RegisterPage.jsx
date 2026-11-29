import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { ROLES } from '@/lib/roles';
import { toFieldErrors } from '@/lib/errors';
import { validateRegister } from '@/lib/validation';
import { Alert, Button, Input } from '@/components/ui';
import { AuthShell } from './AuthShell';
import { useAuthCard } from '@/features/auth/AuthLayout';
import { passwordStrength } from '@/features/auth/card';

const ROLE_OPTIONS = [
  {
    value: ROLES.BIDDER,
    title: 'Collect art',
    text: 'Bid in live auctions and get notified the moment you win.',
  },
  {
    value: ROLES.ARTIST,
    title: 'Sell my art',
    text: 'Build a profile, upload original work and run timed auctions.',
  },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    role: searchParams.get('role') === ROLES.ARTIST ? ROLES.ARTIST : ROLES.BIDDER,
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // the new membership card "prints" as you type; its gold edge glows with password strength
  const showOnCard = useAuthCard();
  useEffect(
    () =>
      showOnCard({
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role === ROLES.ARTIST ? 'artist' : 'bidder',
        strength: passwordStrength(form.password),
      }),
    [showOnCard, form.name, form.email, form.role, form.password]
  );

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validateRegister(form);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      await register({
        role: form.role,
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Join ArtBid"
      title="Create your account"
      description="One account, whether you're here to collect or to create."
      footer={
        <>
          Already have an account?{' '}
          <Link to={paths.login} state={location.state} className="text-accent underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert>{formError}</Alert>}

        <fieldset>
          <legend className="mb-3 text-sm font-medium text-fg">I'm joining to…</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="group relative cursor-pointer rounded-lg border border-line-strong bg-surface p-4 transition-colors duration-200 hover:border-fg-subtle has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40"
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={form.role === option.value}
                  onChange={update('role')}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-4 top-4 size-4 rounded-full border border-line-strong transition-colors group-has-[:checked]:border-accent group-has-[:checked]:bg-accent group-has-[:checked]:shadow-[inset_0_0_0_3px_var(--surface)]"
                />
                <span className="block pr-6 font-display text-xl font-semibold">{option.title}</span>
                <span className="mt-1 block text-sm text-fg-muted">{option.text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Input
          label={form.role === ROLES.ARTIST ? 'Artist name' : 'Full name'}
          autoComplete="name"
          value={form.name}
          onChange={update('name')}
          error={errors.name}
          hint={form.role === ROLES.ARTIST ? 'Shown on your public profile. You can change it later.' : undefined}
          required
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
          required
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          required
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={update('confirmPassword')}
          error={errors.confirmPassword}
          required
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {form.role === ROLES.ARTIST ? 'Create artist account' : 'Create collector account'}
        </Button>
      </form>
    </AuthShell>
  );
}
