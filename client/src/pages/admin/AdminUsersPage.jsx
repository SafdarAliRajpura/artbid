import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import { adminApi } from '@/features/admin/api';
import { userPlaques } from '@/features/admin/adminMath';
import { ReasonDialog, SearchBox, Tabs } from '@/features/admin/components';
import { PageHeader, Toolbar, useQueryFilter, useReloadOn } from '@/features/admin/listing';
import { usePanel } from '@/features/admin/panels';
import { Icon } from '@/features/admin/icons';
import { Plaque } from '@/features/admin/HousePlaques';
import { MemberCards } from '@/features/admin/MemberCards';

const ROLE_TABS = [
  { value: '', label: 'Everyone' },
  { value: 'bidder', label: 'Collectors' },
  { value: 'artist', label: 'Artists' },
];
const STATE_TABS = [
  { value: '', label: 'Any' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Deactivated' },
];
/** Each plaque is a preset of the filters; clicking the one that's on clears them. */
const PLAQUE_FILTERS = {
  bidder: { role: 'bidder' },
  artist: { role: 'artist' },
  verified: { verified: 'true' },
  deactivated: { active: 'false' },
};
const FILTER_KEYS = ['role', 'active', 'verified'];

/** /admin/users — everyone with an account, as membership cards; verify artists, deactivate one that's misbehaving. */
export default function AdminUsersPage() {
  usePageMeta({ title: 'Users' });
  const { user: me } = useAuth();
  const toast = useToast();
  const [role] = useQueryFilter('role');
  const [active, setActive] = useQueryFilter('active');
  const [verified, setVerified] = useQueryFilter('verified');
  const [q, setQ] = useQueryFilter('q');
  const [, setParams] = useSearchParams();
  // Only artists carry the verified tick: leaving the Artists tab drops that filter in the same step
  const chooseRole = (next) =>
    setParams(
      (current) => {
        const out = new URLSearchParams(current);
        if (next) out.set('role', next);
        else out.delete('role');
        if (next !== 'artist') out.delete('verified');
        return out;
      },
      { replace: true }
    );
  const pressed = Object.keys(PLAQUE_FILTERS).find((key) => {
    const preset = PLAQUE_FILTERS[key];
    return FILTER_KEYS.every((k) => (preset[k] ?? '') === ({ role, active, verified }[k] ?? ''));
  });
  const choosePlaque = (key) =>
    setParams(
      (current) => {
        const out = new URLSearchParams(current);
        FILTER_KEYS.forEach((k) => out.delete(k));
        if (key !== pressed) Object.entries(PLAQUE_FILTERS[key]).forEach(([k, v]) => out.set(k, v));
        return out;
      },
      { replace: true }
    );
  const [target, setTarget] = useState(null); // { kind: 'active' | 'verify', user }
  const { open } = usePanel();
  const list = usePagedList(
    (page, signal) => adminApi.users({ role, active, verified, q, page, limit: 18 }, signal),
    [role, active, verified, q]
  );
  useReloadOn('users', list.reload);
  const counts = list.meta?.counts;
  const u = target?.user;
  const verifying = target?.kind === 'verify';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manage"
        title="Users"
        description="Everyone with an ArtBid account, as membership cards. Click a card for their bids, wins, payments and messages. Verify artists you trust; a deactivated account is signed out everywhere until it's reactivated."
      >
        <Button as="a" href={adminApi.exportUrl('users', { role, active, verified, q })} size="sm" variant="secondary" download>
          Export CSV
        </Button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-reveal-stagger>
        {userPlaques(counts).map((p) => (
          <Plaque
            key={p.key}
            as="button"
            type="button"
            aria-pressed={pressed === p.key}
            onClick={() => choosePlaque(p.key)}
            icon={p.icon}
            value={counts ? p.value : null}
            label={p.label}
            context={counts ? p.context : ' '}
            className={cn(pressed === p.key && 'border-accent/60 shadow-glow')}
          />
        ))}
      </div>

      <Toolbar>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            label="Filter by role"
            value={role}
            onChange={chooseRole}
            options={ROLE_TABS.map((t) => ({ ...t, count: t.value ? (counts?.[t.value] ?? 0) : undefined }))}
          />
          <Tabs label="Filter by status" value={active} onChange={setActive} options={STATE_TABS} />
          {verified && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setVerified('')}
              title="Stop filtering by the verified tick"
            >
              <Icon name="check" className="size-3.5" />{' '}
              {verified === 'true' ? 'Verified artists' : 'Unverified artists'}
              <Icon name="close" className="size-3.5" />
            </Button>
          )}
        </div>
        <SearchBox value={q} onChange={setQ} placeholder="Search by name or email" label="Search users" />
      </Toolbar>

      <MemberCards
        list={list}
        me={me}
        empty="No one matches."
        onOpen={(u) => open('user', u.id)}
        onToggleActive={(u) => setTarget({ kind: 'active', user: u })}
        onToggleVerified={(u) => setTarget({ kind: 'verify', user: u })}
      />

      <ReasonDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        tone={verifying ? (u?.profile?.isVerified ? 'danger' : 'primary') : u?.isActive ? 'danger' : 'primary'}
        title={
          verifying
            ? u?.profile?.isVerified
              ? `Remove ${u?.name}'s verified tick?`
              : `Verify ${u?.name}?`
            : u?.isActive
              ? `Deactivate ${u?.name}?`
              : `Reactivate ${u?.name}?`
        }
        description={
          verifying
            ? u?.profile?.isVerified
              ? 'The gold tick disappears from their name across the site, and they are told why.'
              : 'A gold tick shows next to their name across the site, and they appear first among artists.'
            : u?.isActive
              ? "They'll be signed out straight away and can't sign in again until you reactivate the account. Their artworks, bids and payments stay as they are."
              : 'They can sign in again straight away.'
        }
        confirmLabel={
          verifying
            ? u?.profile?.isVerified
              ? 'Remove tick'
              : 'Verify artist'
            : u?.isActive
              ? 'Deactivate'
              : 'Reactivate'
        }
        onConfirm={async ({ reason }) => {
          if (verifying) {
            const result = await adminApi.setArtistVerified(u.profile.id, !u.profile.isVerified, reason);
            list.updateItem(u.id, (item) => ({ ...item, profile: { ...item.profile, isVerified: result.isVerified } }));
            toast.show({ tone: 'success', title: result.isVerified ? 'Artist verified' : 'Verified tick removed' });
            return;
          }
          const result = await adminApi.setUserActive(u.id, !u.isActive, reason);
          list.updateItem(u.id, (item) => ({ ...item, isActive: result.isActive }));
          toast.show({ tone: 'success', title: result.isActive ? 'Account reactivated' : 'Account deactivated' });
        }}
      />
    </div>
  );
}
