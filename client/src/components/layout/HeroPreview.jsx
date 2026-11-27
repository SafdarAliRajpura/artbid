import { Skeleton } from '@/components/ui';
import { aspectRatioOf } from '@/lib/media';
import { responsiveImage, SIZES } from '@/lib/images';
import { HERO_TRANSITION } from '@/lib/viewTransition';

/**
 * The artwork slot of a detail page while its data loads. If the visitor came from a card,
 * the card's image is shown immediately (and is the target of the gliding transition);
 * otherwise a skeleton.
 */
export function HeroPreview({ preview }) {
  if (!preview) return <Skeleton className="aspect-[4/5] w-full rounded-frame" />;
  return (
    <div className="grid place-items-center overflow-hidden rounded-frame bg-surface-sunken shadow-frame">
      <img
        {...responsiveImage(preview, { sizes: SIZES.detail })}
        alt=""
        className="max-h-[78vh] w-full object-contain"
        style={{ aspectRatio: aspectRatioOf(preview), viewTransitionName: HERO_TRANSITION }}
      />
    </div>
  );
}
