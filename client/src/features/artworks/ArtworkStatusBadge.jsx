import { Badge } from '@/components/ui';
import { ARTWORK_STATUS_LABELS } from '@/lib/media';
import { artworkStatusStyle } from './status';

export function ArtworkStatusBadge({ status, ...props }) {
  return (
    <Badge tone={artworkStatusStyle(status).tone} {...props}>
      {ARTWORK_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
