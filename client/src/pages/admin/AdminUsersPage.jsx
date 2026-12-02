import { useState } from 'react';
import { usePageMeta } from '@/hooks/usePageMeta';
import { usePagedList } from '@/hooks/usePagedList';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/context/ToastContext';
import { Avatar, Badge, Button } from '@/components/ui';
import { formatDateTime, formatRelative } from '@/lib/format';
import { roleLabel } from '@/lib/roles';
import { adminApi } from '@/features/admin/api';
import { compactRupees } from '@/features/admin/adminMath';
import { ReasonDialog, SearchBox, Tabs } from '@/features/admin/components';
import { DataTable, PageHeader, Toolbar, useQueryFilter, useReloadOn } from '@/features/admin/listing';
import { usePanel } from '@/features/admin/panels';
import { Icon } from '@/features/admin/icons';

const ROLE_TABS = [
  { value: '', label: 'Everyone' },
  { value: 'bidder', label: 'Collectors' },
  { value: 'artist', label: 'Artists' },
  { value: 'admin', label: 'Admins' },
];
const STATE_TABS = [
  { value: '', label: 'Any' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Deactivated' },
];
const ROLE_TONE = { artist: 'accent', bidder: 'info', admin: 'neutral' };

const COLUMNS = [
  { key: 'user', label: 'Member' },
  { key: 'role', label: 'Role' },
  { key: 'activity', label: 'Activity' },
  { key: 'joined', label: 'Joined' },
  { key: 'seen', label: 'Last sign-in' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: '', className: 'text-right' },
];

/** /admin/users — everyone with an account; deactivate one that's misbehaving. */
export default function AdminUsersPage() {
  usePageMeta({ title: 'Users' });
  const { user: me } = useAuth();
  const toast = useToast();
  const [role, setRole] = useQueryFilter('role');
  const [active, setActive] = useQueryFilter('active');
  const [q, setQ] = useQueryFilter('q');
  const [target, setTarget] = useState(null); // { kind: 'active' | 'verify', user }
  const { open } = usePanel();
  const list = usePagedList((page, signal) => adminApi.users({ role, active, q, page, limit: 20 }, signal), [role, active, q]);
  useReloadOn('users', list.reload);
  const counts = list.meta?.counts ?? {};
  const u = target?.user;
  const verifying = target?.kind === 'verify';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manage"
        title="Users"
        description="Everyone with an ArtBid account. Click a row for their bids, wins, payments and messages. Verify artists you trust; a deactivated account is signed out everywhere until it's reactivated."
      >
        <Button as="a" href={adminApi.exportUrl('users', { role, active, q })} size="sm" variant="secondary" download>
          Export CSV
        </Button>
      </PageHeader>
      <Toolbar>
        <div className="flex flex-wrap gap-2">
          <Tabs
            label="Filter by role"
            value={role}
            onChange={setRole}
            options={ROLE_TABS.map((t) => ({ ...t, count: t.value ? (counts[t.value] ?? 0) : undefined }))}
          />
          <Tabs label="Filter by status" value={active} onChange={setActive} options={STATE_TABS} />
        </div>
        <SearchBox value={q} onChange={setQ} placeholder="Search by name or email" label="Search users" />
      </Toolbar>

      <DataTable
        list={list}
        columns={COLUMNS}
        empty="No one matches."
        onRowClick={(row) => open('user', row.id)}
        row={(u) => [
          <span key="u" className="flex items-center gap-3">
            <Avatar name={u.name} src={u.avatarUrl} />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 truncate text-fg">
                {u.name}
                {u.profile?.isVerified && (
                  <Icon name="check" className="size-3.5 shrink-0 rounded-full bg-accent p-px text-accent-fg" strokeWidth={3} />
                )}
              </span>
              <a href={`mailto:${u.email}`} className="block truncate text-xs text-fg-subtle hover:text-accent">
                {u.email}
              </a>
            </span>
          </span>,
          <Badge key="r" tone={ROLE_TONE[u.role]}>
            {roleLabel(u.role)}
          </Badge>,
          <span key="a" className="text-xs text-fg-muted">
            {u.role === 'artist'
              ? `${u.stats.artworks} artworks · ${u.stats.sales} sold${u.stats.raised ? ` · ${compactRupees(u.stats.raised)}` : ''}`
              : u.role === 'bidder'
                ? `${u.stats.bids} bids · ${u.stats.wins} won`
                : '—'}
          </span>,
          <span key="j" className="whitespace-nowrap text-xs text-fg-muted" title={formatDateTime(u.createdAt)}>
            {formatRelative(u.createdAt)}
          </span>,
          <span key="s" className="whitespace-nowrap text-xs text-fg-muted">
            {u.lastLoginAt ? formatRelative(u.lastLoginAt) : 'Never'}
          </span>,
          u.isActive ? (
            <Badge key="st" tone="success" dot>
              Active
            </Badge>
          ) : (
            <Badge key="st" tone="danger" dot>
              Deactivated
            </Badge>
          ),
          u.role === 'admin' || u.id === me.id ? null : (
            <span key="x" className="flex justify-end gap-1">
              {u.profile && (
                <Button size="sm" variant="ghost" onClick={() => setTarget({ kind: 'verify', user: u })}>
                  {u.profile.isVerified ? 'Unverify' : 'Verify'}
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className={u.isActive ? 'text-danger hover:text-danger' : 'text-success hover:text-success'}
                onClick={() => setTarget({ kind: 'active', user: u })}
              >
                {u.isActive ? 'Deactivate' : 'Reactivate'}
              </Button>
            </span>
          ),
        ]}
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
          verifying ? (u?.profile?.isVerified ? 'Remove tick' : 'Verify artist') : u?.isActive ? 'Deactivate' : 'Reactivate'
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
