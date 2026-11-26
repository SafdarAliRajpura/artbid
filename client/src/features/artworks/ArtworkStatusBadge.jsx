import { Badge } from '@/components/ui';
import { ARTWORK_STATUS_LABELS } from '@/lib/media';

const TONES = { available: 'neutral', in_auction: 'accent', sold: 'success' };

export function ArtworkStatusBadge({ status, ...props }) {
  return (
    <Badge tone={TONES[status] ?? 'neutral'} {...props}>
      {ARTWORK_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}
