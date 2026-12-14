import { Link } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { homeFor, roleLabel, ROLES } from '@/lib/roles';
import { Button } from '@/components/ui';

export default function AccessDenied({ requiredRoles = [] }) {
  const { user } = useAuth();
  const staffOnly = requiredRoles.includes(ROLES.ADMIN);
  const audience = requiredRoles.includes(ROLES.ARTIST) ? 'artists' : 'collectors';
  const role = roleLabel(user.role).toLowerCase();
  const article = /^[aeiou]/.test(role) ? 'an' : 'a';
  const goLabel =
    user.role === ROLES.ARTIST ? 'Go to your studio' : user.role === ROLES.ADMIN ? 'Go to the dashboard' : 'Browse auctions';

  return (
    <section className="mx-auto max-w-xl py-16 text-center motion-safe:animate-fade-up">
      <p className="eyebrow text-danger">403 · Restricted</p>
      <h1 className="mt-4 text-display-md">
        {staffOnly ? 'This area is for ArtBid staff' : `This room is for ${audience}`}
      </h1>
      <p className="mt-3 text-fg-muted">
        You're signed in with {article} {role} account, so this page isn't available to you.
      </p>
      <Button as={Link} to={homeFor(user)} variant="outline" className="mt-8">
        {goLabel}
      </Button>
    </section>
  );
}
