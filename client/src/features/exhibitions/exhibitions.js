/**
 * Curated exhibitions. Each one gathers artworks that carry ANY of its tags, so adding a tag
 * to an artwork (in the studio) is all it takes to hang it in a show. Edit this list to
 * curate: the order here is the order on /exhibitions.
 */
export const EXHIBITIONS = [
  {
    slug: 'cities-at-first-light',
    title: 'Cities at First Light',
    kicker: 'Streets, rooftops & old pols',
    statement:
      'Before the traffic and the noise, a city shows its bones: courtyards, sea walls, window grilles and paper-thin skylines. These works catch Indian cities in their quietest hours — and in the light that only lasts a few minutes.',
    tags: ['city', 'urban', 'dawn', 'architecture', 'heritage', 'mumbai', 'ahmedabad'],
    accent: '#d9a45b',
  },
  {
    slug: 'elements',
    title: 'Elements',
    kicker: 'Fire, water, rain & growth',
    statement:
      'Flame frozen in glass, tides drawn by code, monsoon light on wet stone. Elements brings together artists who treat nature not as scenery but as material — something to sculpt, simulate and listen to.',
    tags: ['fire', 'ocean', 'rain', 'monsoon', 'sunset', 'botanical'],
    accent: '#d9673a',
  },
  {
    slug: 'made-by-machines',
    title: 'Made by Machines',
    kicker: 'Code, render & geometry',
    statement:
      'Algorithms, renderers and pure mathematics, steered by a human hand. These pieces ask where the artist ends and the system begins — and find beauty right on that line.',
    tags: ['code-art', 'render', 'maths', 'sculpture', 'abstract'],
    accent: '#7c9cc9',
  },
  {
    slug: 'festival-season',
    title: 'Festival Season',
    kicker: 'Kites, colour & celebration',
    statement:
      "Uttarayan skies crowded with kites, saffron evenings and the warm chaos of a festival street. A small, joyful room for the moments a whole city looks up at once.",
    tags: ['festival', 'kites', 'uttarayan', 'warm'],
    accent: '#e0b23b',
  },
];

export const findExhibition = (slug) => EXHIBITIONS.find((e) => e.slug === slug) ?? null;

/** Query parameters for the artworks in an exhibition. */
export const exhibitionQuery = (exhibition) => ({ tags: exhibition.tags.join(',') });
