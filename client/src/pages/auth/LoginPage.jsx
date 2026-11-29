import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { toFieldErrors } from '@/lib/errors';
import { validateLogin } from '@/lib/validation';
import { Alert, Button, Input } from '@/components/ui';
import { AuthShell } from './AuthShell';
import { useAuthPaint } from '@/features/auth/AuthLayout';

const DEMO_ACCOUNTS = [
  { label: 'Artist · Meera', email: 'meera@artbid.test' },
  { label: 'Collector · Rohan', email: 'rohan@artbid.test' },
];
const DEMO_PASSWORD = 'Password@123';

export default function LoginPage() {
  const { login } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const paint = useAuthPaint(); // mistakes splash vermilion across the painting

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validateLogin(form);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      paint.error();
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      // GuestOnly redirects automatically once the session is set
    } catch (err) {
      const fieldErrors = toFieldErrors(err);
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) setFormError(err.message);
      setSubmitting(false);
      paint.error();
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to ArtBid"
      description="Pick up where you left off: your bids, your studio, your wins."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert>{formError}</Alert>}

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
          autoComplete="current-password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
          required
        />

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          Sign in
        </Button>
      </form>

      {import.meta.env.DEV && (
        <div className="mt-6 rounded-lg border border-dashed border-line-strong p-4">
          <p className="eyebrow text-fg-subtle">Dev · Demo accounts</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.email}
                size="sm"
                variant="secondary"
                onClick={() => {
                  setForm({ email: account.email, password: DEMO_PASSWORD });
                  setErrors({});
                  setFormError('');
                }}
              >
                {account.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
