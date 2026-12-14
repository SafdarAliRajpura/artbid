import { Link } from 'react-router';
import { SectionHeading, Skeleton } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { artworksApi } from '@/features/artworks/api';
import { EXHIBITIONS, exhibitionQuery } from '@/features/exhibitions/exhibitions';
import { responsiveImage } from '@/lib/images';
import { paths } from '@/routes/paths';

/** Up to three works per show, for the poster collage and the count. */
function loadPosters(signal) {
  return Promise.all(
    EXHIBITIONS.map((exhibition) =>
      artworksApi
        .list({ ...exhibitionQuery(exhibition), limit: 3, sort: 'newest' }, signal)
        .then((res) => ({ slug: exhibition.slug, works: res.items, total: res.meta?.total ?? res.items.length }))
        .catch(() => ({ slug: exhibition.slug, works: [], total: 0 }))
    )
  ).then((rows) => Object.fromEntries(rows.map((row) => [row.slug, row])));
}

function Poster({ exhibition, data, index }) {
  const works = data?.works ?? [];
  return (
    <Link
      to={paths.exhibition(exhibition.slug)}
      viewTransition
      data-theme="night"
      className="group relative isolate block overflow-hidden rounded-2xl border border-line motion-safe:animate-fade-up"
      style={{ animationDelay: `${index * 90}ms` }}
    >
      {/* collage of the show's works, softly lit in its accent colour */}
      <div className="grid aspect-[16/10] grid-cols-3 gap-px bg-line">
        {works.length
          ? works.slice(0, 3).map((work, i) => {
              const cover = work.coverImage ?? work.images?.[0];
              return (
                <div key={work.id} className={i === 0 ? 'col-span-2 row-span-2 overflow-hidden' : 'overflow-hidden'}>
                  {cover && (
                    <img
                      {...responsiveImage(cover, { sizes: i === 0 ? '(min-width: 1024px) 30vw, 66vw' : '(min-width: 1024px) 15vw, 33vw' })}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-[1200ms] ease-gallery group-hover:scale-[1.05]"
                    />
                  )}
                </div>
              );
            })
          : [0, 1, 2].map((i) => <div key={i} className={i === 0 ? 'col-span-2 row-span-2 bg-surface-sunken' : 'bg-surface-sunken'} />)}
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-0"
        style={{ background: `linear-gradient(to top, rgb(11 11 13 / 0.95) 18%, rgb(11 11 13 / 0.35) 55%, transparent), radial-gradient(70% 60% at 15% 100%, ${exhibition.accent}33, transparent 70%)` }}
      />
      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
        <p className="eyebrow" style={{ color: exhibition.accent }}>
          {exhibition.kicker}
        </p>
        <h2 className="mt-2 text-display-md">{exhibition.title}</h2>
        <p className="mt-2 text-sm text-fg-muted">
          {data ? `${data.total} ${data.total === 1 ? 'work' : 'works'} on view` : ' '}
          <span className="ml-3 inline-block translate-x-0 text-accent transition-transform duration-300 group-hover:translate-x-1">
            Enter <span aria-hidden="true">→</span>
          </span>
        </p>
      </div>
    </Link>
  );
}

export default function ExhibitionsPage() {
  usePageMeta({ title: 'Exhibitions', description: 'Curated rooms of original art on ArtBid.' });
  const posters = useAsync(loadPosters, []);

  return (
    <div className="space-y-12">
      <SectionHeading
        as="h1"
        eyebrow="Now showing"
        title="Exhibitions"
        description="Curated rooms that gather work across artists around a single idea. Wander in, then bid on what stays with you."
      />
      <div data-reveal-stagger className="grid gap-6 md:grid-cols-2">
        {EXHIBITIONS.map((exhibition, index) =>
          posters.status === 'loading' ? (
            <Skeleton key={exhibition.slug} className="aspect-[16/10] w-full rounded-2xl" />
          ) : (
            <Poster key={exhibition.slug} exhibition={exhibition} data={posters.data?.[exhibition.slug]} index={index} />
          )
        )}
      </div>
    </div>
  );
}
