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
import { DataTable, PageHeader, Toolbar, useQueryFilter } from '@/features/admin/listing';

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
  const [target, setTarget] = useState(null);
  const list = usePagedList((page, signal) => adminApi.users({ role, active, q, page, limit: 20 }, signal), [role, active, q]);
  const counts = list.meta?.counts ?? {};

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Manage"
        title="Users"
        description="Everyone with an ArtBid account. A deactivated account is signed out everywhere and can't sign in, bid or sell until it's reactivated."
      />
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
        row={(u) => [
          <span key="u" className="flex items-center gap-3">
            <Avatar name={u.name} src={u.avatarUrl} />
            <span className="min-w-0">
              <span className="block truncate text-fg">{u.name}</span>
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
            <Button
              key="x"
              size="sm"
              variant="ghost"
              className={u.isActive ? 'text-danger hover:text-danger' : 'text-success hover:text-success'}
              onClick={() => setTarget(u)}
            >
              {u.isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
          ),
        ]}
      />

      <ReasonDialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        tone={target?.isActive ? 'danger' : 'primary'}
        title={target?.isActive ? `Deactivate ${target?.name}?` : `Reactivate ${target?.name}?`}
        description={
          target?.isActive
            ? "They'll be signed out straight away and can't sign in again until you reactivate the account. Their artworks, bids and payments stay as they are."
            : 'They can sign in again straight away.'
        }
        confirmLabel={target?.isActive ? 'Deactivate' : 'Reactivate'}
        onConfirm={async ({ reason }) => {
          const result = await adminApi.setUserActive(target.id, !target.isActive, reason);
          list.updateItem(target.id, (item) => ({ ...item, isActive: result.isActive }));
          toast.show({ tone: 'success', title: result.isActive ? 'Account reactivated' : 'Account deactivated' });
        }}
      />
    </div>
  );
}
