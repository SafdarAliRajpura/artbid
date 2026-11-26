import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { homeFor, roleLabel, ROLES } from '@/lib/roles';
import { Button } from '@/components/ui';

export default function AccessDenied({ requiredRoles = [] }) {
  const { user } = useAuth();
  const needed = requiredRoles.includes(ROLES.ARTIST) ? 'artists' : 'collectors';
  const isArtist = user.role === ROLES.ARTIST;

  return (
    <section className="mx-auto max-w-xl py-16 text-center motion-safe:animate-fade-up">
      <p className="eyebrow text-danger">403 · Restricted</p>
      <h1 className="mt-4 text-display-md">This room is for {needed}</h1>
      <p className="mt-3 text-fg-muted">
        You're signed in with a {roleLabel(user.role).toLowerCase()} account, so this page isn't available to you.
      </p>
      <Button as={Link} to={homeFor(user)} variant="outline" className="mt-8">
        {isArtist ? 'Go to your studio' : 'Browse auctions'}
      </Button>
    </section>
  );
}
