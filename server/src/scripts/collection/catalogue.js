/**
 * The sample collection: eight painters and printmakers whose works are in the public domain,
 * three present-day artists, a circle of collectors, and the works themselves. Images are
 * public-domain scans from Wikimedia Commons, hosted on Cloudinary (see images.json for each
 * file's source page and licence).
 *
 * Lots are scheduled relative to the moment the seed or refresh script runs:
 *   ['live', startedHoursAgo, endsInHours, bids]
 *   ['soon', startsInHours, lastsHours]
 *   ['sold', endedHoursAgo, lastedHours, bids, 'paid' | 'awaiting']
 *   no lot: on the artist's page, available for a future auction
 */

export const ARTISTS = {
  vangogh: {
    name: 'Vincent van Gogh',
    email: 'vincent@artbid.test',
    slug: 'vincent-van-gogh',
    location: 'Arles · Auvers-sur-Oise, France',
    bio: 'Dutch painter (1853–1890) whose thick, rhythmic brushwork and blazing colour changed modern art. He made around 860 oil paintings in barely a decade, most of them in the last two years of his life in the south of France.',
    specialties: ['painting'],
    cover: 'wheat-field-with-cypresses',
    avatar: 'self-portrait-straw-hat',
  },
  monet: {
    name: 'Claude Monet',
    email: 'claude@artbid.test',
    slug: 'claude-monet',
    location: 'Giverny, France',
    bio: 'French painter (1840–1926) and a founder of Impressionism, the movement named after his "Impression, Sunrise". He painted the same subject again and again (haystacks, poplars, cathedrals, water lilies) to catch how light changes it from hour to hour.',
    specialties: ['painting'],
    cover: 'water-lilies',
  },
  hokusai: {
    name: 'Katsushika Hokusai',
    email: 'hokusai@artbid.test',
    slug: 'katsushika-hokusai',
    location: 'Edo (Tokyo), Japan',
    bio: 'Japanese painter and printmaker (1760–1849) of the ukiyo-e school. His series Thirty-six Views of Mount Fuji, which includes The Great Wave off Kanagawa, made the landscape print a genre of its own and inspired a generation of European artists.',
    specialties: ['printmaking', 'painting'],
    cover: 'great-wave',
  },
  hiroshige: {
    name: 'Utagawa Hiroshige',
    email: 'hiroshige@artbid.test',
    slug: 'utagawa-hiroshige',
    location: 'Edo (Tokyo), Japan',
    bio: 'Japanese ukiyo-e master (1797–1858) known for poetic landscapes of rain, snow and moonlight. His last great series, One Hundred Famous Views of Edo, was copied by Van Gogh and admired by Monet and Whistler.',
    specialties: ['printmaking'],
    cover: 'minowa-kanasugi-mikawashima',
  },
  cezanne: {
    name: 'Paul Cézanne',
    email: 'paul@artbid.test',
    slug: 'paul-cezanne',
    location: 'Aix-en-Provence, France',
    bio: 'French Post-Impressionist (1839–1906) who built his pictures from patient blocks of colour, the bridge between Impressionism and Cubism. He painted Mont Sainte-Victoire, the mountain near his home in Provence, more than sixty times.',
    specialties: ['painting'],
    cover: 'mont-sainte-victoire',
  },
  degas: {
    name: 'Edgar Degas',
    email: 'edgar@artbid.test',
    slug: 'edgar-degas',
    location: 'Paris, France',
    bio: 'French artist (1834–1917) famous for dancers, racehorses and scenes of Parisian life, caught from unusual angles as if by chance. Though he showed with the Impressionists, he preferred to call himself a realist.',
    specialties: ['painting'],
    cover: 'dance-class',
  },
  renoir: {
    name: 'Pierre-Auguste Renoir',
    email: 'renoir@artbid.test',
    slug: 'pierre-auguste-renoir',
    location: 'Paris, France',
    bio: 'French Impressionist (1841–1919) who loved painting people at leisure: dances, boating parties, families and friends. His feathery brushwork and warm light make even a crowded scene feel easy and joyful.',
    specialties: ['painting'],
    cover: 'moulin-de-la-galette',
  },
  ravivarma: {
    name: 'Raja Ravi Varma',
    email: 'ravi@artbid.test',
    slug: 'raja-ravi-varma',
    location: 'Kilimanoor, Kerala, India',
    bio: 'Indian painter (1848–1906) who joined European realism to Indian subjects, best known for scenes from the epics and portraits of women in saris. His press in Bombay printed affordable oleographs of his paintings, bringing art into homes across India.',
    specialties: ['painting', 'printmaking'],
    cover: 'hamsa-damayanti',
  },
  meera: {
    name: 'Meera Kapadia',
    email: 'meera@artbid.test',
    slug: 'meera-kapadia',
    location: 'Ahmedabad, India',
    bio: 'Painter working in the old miniature traditions: birds, gardens and quiet everyday moments in fine brushwork and mineral colour. Her work draws on Mughal album pages and the bazaar paintings of Kalighat.',
    specialties: ['painting', 'illustration'],
    cover: 'great-hornbill',
  },
  arjun: {
    name: 'Arjun Desai',
    email: 'arjun@artbid.test',
    slug: 'arjun-desai',
    location: 'Mumbai, India',
    bio: "Photographer who works with nineteenth-century processes (albumen and salt prints from large glass negatives) to picture Bombay's old buildings and India's hill railways the way the first photographers saw them.",
    specialties: ['photography'],
    cover: 'victoria-terminus',
  },
  zoya: {
    name: 'Zoya Merchant',
    email: 'zoya@artbid.test',
    slug: 'zoya-merchant',
    location: 'Pune, India',
    bio: 'Paper-cut artist who hand-cuts stencils in persimmon-stained mulberry paper, in the Japanese katagami tradition: chrysanthemums, fans, cranes, and patterns of rain and wind.',
    specialties: ['printmaking', 'mixed-media'],
    cover: 'chrysanthemum-drift',
    unverified: true,
  },
};

export const COLLECTORS = [
  { name: 'Rohan Shah', email: 'rohan@artbid.test', joinedDaysAgo: 80 },
  { name: 'Aisha Khan', email: 'aisha@artbid.test', joinedDaysAgo: 64 },
  { name: 'Dev Patel', email: 'dev@artbid.test', joinedDaysAgo: 58 },
  { name: 'Isha Menon', email: 'isha@artbid.test', joinedDaysAgo: 47 },
  { name: 'Kabir Singh', email: 'kabir@artbid.test', joinedDaysAgo: 33 },
  { name: 'Neha Joshi', email: 'neha@artbid.test', joinedDaysAgo: 21 },
  { name: 'Vikram Rao', email: 'vikram@artbid.test', joinedDaysAgo: 12 },
  { name: 'Tara Nair', email: 'tara@artbid.test', joinedDaysAgo: 5 },
  { name: 'Sameer Ali', email: 'sameer@artbid.test', joinedDaysAgo: 2 },
];

// prettier-ignore
export const CATALOGUE = [
  // Vincent van Gogh
  { slug: 'starry-night', artist: 'vangogh', title: 'The Starry Night', year: 1889, medium: 'painting', price: 35000, step: 1000,
    tags: ['night', 'sky', 'landscape', 'post-impressionism'], lot: ['live', 26, 0.6, 11],
    description: 'Painted from memory in June 1889, while Van Gogh was staying at the asylum in Saint-Rémy-de-Provence. A cypress flickers like a flame in the foreground, and the village sleeps under a sky of swirling stars and a crescent moon.' },
  { slug: 'wheat-field-with-cypresses', artist: 'vangogh', title: 'A Wheatfield, with Cypresses', year: 1889, medium: 'painting', price: 30000, step: 1000,
    tags: ['landscape', 'summer', 'provence', 'post-impressionism'], lot: ['soon', 1, 72],
    description: 'Ripe wheat, dark cypresses and rolling clouds near Saint-Rémy, painted in the summer of 1889. Van Gogh wrote that he found the cypresses as beautiful in line and proportion as an Egyptian obelisk.' },
  { slug: 'bedroom-in-arles', artist: 'vangogh', title: 'The Bedroom', year: 1889, medium: 'painting', price: 32000, step: 1000,
    tags: ['interior', 'arles', 'post-impressionism'], lot: ['sold', 3, 72, 12, 'awaiting'],
    description: "Van Gogh's own room in the Yellow House at Arles, painted in flat, bright colours that he hoped would suggest rest and sleep. He liked the picture so much that he painted it three times." },
  { slug: 'self-portrait-straw-hat', artist: 'vangogh', title: 'Self-Portrait with Straw Hat', year: 1887, medium: 'painting', price: 28000, step: 1000,
    tags: ['portrait', 'paris', 'post-impressionism'],
    description: 'Painted in Paris in 1887, soon after Van Gogh discovered the bright colours and short, broken brushstrokes of the Impressionists and Pointillists.' },

  // Claude Monet
  { slug: 'water-lilies', artist: 'monet', title: 'Water Lilies', year: 1916, medium: 'painting', price: 32000, step: 1000,
    tags: ['water', 'garden', 'giverny', 'impressionism'], lot: ['live', 6, 20, 5],
    description: 'One of the large late canvases of the lily pond in Monet’s own garden at Giverny, where sky, water and flowers dissolve into one another.' },
  { slug: 'poplars', artist: 'monet', title: 'Poplars', year: 1891, medium: 'painting', price: 22000, step: 1000,
    tags: ['trees', 'river', 'impressionism'], lot: ['soon', 36, 72],
    description: 'From a series of poplars along the river Epte, painted from a boat in 1891. When the trees were sold for timber, Monet paid the buyer to leave them standing until he had finished.' },
  { slug: 'haystacks-snow-effect', artist: 'monet', title: 'Haystacks, Snow Effect', year: 1891, medium: 'painting', price: 26000, step: 1000,
    tags: ['winter', 'snow', 'giverny', 'impressionism'], lot: ['sold', 144, 72, 10, 'paid'],
    description: 'One of Monet’s famous series of grain stacks in the fields beside his home at Giverny, here under the cold, pinkish light of a winter afternoon.' },
  { slug: 'gare-saint-lazare', artist: 'monet', title: 'Arrival of the Normandy Train, Gare Saint-Lazare', year: 1877, medium: 'painting', price: 24000, step: 1000,
    tags: ['paris', 'railway', 'steam', 'impressionism'],
    description: 'Steam, smoke and glass at the Paris station where trains arrived from Normandy. Monet painted the station twelve times in 1877.' },

  // Katsushika Hokusai
  { slug: 'great-wave', artist: 'hokusai', title: 'The Great Wave off Kanagawa', year: 1831, medium: 'printmaking', price: 28000, step: 1000,
    tags: ['ukiyo-e', 'woodblock', 'sea', 'fuji'], lot: ['live', 48, 2, 9],
    description: 'A towering wave about to crash over three boats, with Mount Fuji small and calm in the distance. The most famous image in Japanese art, from the series Thirty-six Views of Mount Fuji.' },
  { slug: 'fine-wind-clear-weather', artist: 'hokusai', title: 'Fine Wind, Clear Morning (Red Fuji)', year: 1831, medium: 'printmaking', price: 24000, step: 1000,
    tags: ['ukiyo-e', 'woodblock', 'fuji', 'mountain'], lot: ['soon', 3, 48],
    description: 'Mount Fuji turned red by the early autumn sun, under a sky of mackerel clouds. From Thirty-six Views of Mount Fuji.' },
  { slug: 'fuji-from-gotenyama', artist: 'hokusai', title: 'Goten-yama Hill, Shinagawa on the Tōkaidō', year: 1831, medium: 'printmaking', price: 16000, step: 500,
    tags: ['ukiyo-e', 'woodblock', 'cherry-blossom', 'fuji'], lot: ['sold', 10, 48, 8, 'paid'],
    description: 'Cherry blossom on Goten-yama, a favourite spring outing for the people of Edo, with Fuji on the far horizon.' },
  { slug: 'sunset-over-ryogoku', artist: 'hokusai', title: 'Sunset over Ryōgoku Bridge', year: 1831, medium: 'printmaking', price: 15000, step: 500,
    tags: ['ukiyo-e', 'woodblock', 'river', 'dusk'],
    description: 'A ferry crosses the Sumida river at dusk while Fuji darkens against the evening sky. From Thirty-six Views of Mount Fuji.' },

  // Utagawa Hiroshige
  { slug: 'minowa-kanasugi-mikawashima', artist: 'hiroshige', title: 'Minowa, Kanasugi, Mikawashima', year: 1857, medium: 'printmaking', price: 14000, step: 500,
    tags: ['ukiyo-e', 'woodblock', 'cranes', 'edo'], lot: ['sold', 48, 72, 5, 'paid'],
    description: 'Japanese cranes feeding in the rice fields north of Edo, from One Hundred Famous Views of Edo.' },
  { slug: 'sudden-shower-ohashi', artist: 'hiroshige', title: 'Sudden Shower over Shin-Ōhashi Bridge and Atake', year: 1857, medium: 'printmaking', price: 14000, step: 500,
    tags: ['ukiyo-e', 'woodblock', 'rain', 'bridge'], lot: ['live', 3, 9, 4],
    description: 'Travellers hurry across a bridge in a sudden summer downpour. Van Gogh painted his own copy of this print in 1887.' },
  { slug: 'foxfires-oji', artist: 'hiroshige', title: "New Year's Eve Foxfires at the Changing Tree, Ōji", year: 1857, medium: 'printmaking', price: 12000, step: 500,
    tags: ['ukiyo-e', 'woodblock', 'night', 'folklore'],
    description: 'Legend said that foxes from all over the region gathered beneath this tree on New Year’s Eve, their ghostly fires lighting up the fields.' },

  // Paul Cézanne
  { slug: 'mont-sainte-victoire', artist: 'cezanne', title: 'Mont Sainte-Victoire Seen from the Bibémus Quarry', year: 1897, medium: 'painting', price: 26000, step: 1000,
    tags: ['mountain', 'provence', 'post-impressionism'], lot: ['live', 0.5, 120, 0],
    description: 'The mountain near Aix rises behind the orange rocks of an old quarry, built up in blocks of colour.' },
  { slug: 'the-buffet', artist: 'cezanne', title: 'The Buffet', year: 1877, medium: 'painting', price: 20000, step: 1000,
    tags: ['still-life', 'interior', 'post-impressionism'], lot: ['sold', 24, 72, 6, 'paid'],
    description: 'Fruit, cups and a blue glass on a sideboard with a crumpled white cloth: an early sign of Cézanne’s patient, structured way of seeing.' },
  { slug: 'still-life-1895', artist: 'cezanne', title: 'Still Life with Apples', year: 1895, medium: 'painting', price: 22000, step: 1000,
    tags: ['still-life', 'apples', 'post-impressionism'],
    description: 'Apples, a jug and a fruit bowl on a tilting table among folds of white cloth, painted between 1895 and 1898.' },

  // Edgar Degas
  { slug: 'dance-class', artist: 'degas', title: 'The Dance Class', year: 1875, medium: 'painting', price: 24000, step: 1000,
    tags: ['ballet', 'dancers', 'paris'], lot: ['live', 12, 48, 4],
    description: 'Young dancers wait, stretch and fidget while the old ballet master Jules Perrot leads a class at the Paris Opera.' },
  { slug: 'dancers-at-the-barre', artist: 'degas', title: 'Dancers at the Barre', year: 1900, medium: 'painting', price: 21000, step: 1000,
    tags: ['ballet', 'dancers'], lot: ['soon', 72, 96],
    description: 'Two dancers stretch at the barre, painted in the bold, broken colour of Degas’s late work.' },
  { slug: 'before-the-performance', artist: 'degas', title: 'Before the Performance', year: 1896, medium: 'painting', price: 18000, step: 500,
    tags: ['ballet', 'dancers', 'theatre'],
    description: 'Dancers in yellow and orange tutus warm up on the stage in the last moments before the curtain rises.' },

  // Pierre-Auguste Renoir
  { slug: 'moulin-de-la-galette', artist: 'renoir', title: 'Dance at Le Moulin de la Galette', year: 1876, medium: 'painting', price: 30000, step: 1000,
    tags: ['paris', 'dance', 'crowd', 'impressionism'], lot: ['live', 24, 36, 6],
    description: 'A Sunday afternoon dance in the open-air garden of a Montmartre café, with sunlight falling through the trees onto the crowd.' },
  { slug: 'two-sisters', artist: 'renoir', title: 'Two Sisters (On the Terrace)', year: 1881, medium: 'painting', price: 26000, step: 1000,
    tags: ['portrait', 'summer', 'impressionism'], lot: ['soon', 8, 72],
    description: 'Two girls on a terrace beside the Seine at Chatou, their hats and a basket of wool bright against the leaves.' },
  { slug: 'grands-boulevards', artist: 'renoir', title: 'The Grands Boulevards', year: 1875, medium: 'painting', price: 22000, step: 1000,
    tags: ['paris', 'street', 'impressionism'],
    description: 'A sunny day on the new tree-lined boulevards of Paris, busy with carriages and people strolling.' },

  // Raja Ravi Varma
  { slug: 'hamsa-damayanti', artist: 'ravivarma', title: 'Damayanti and the Swan', year: 1899, medium: 'painting', price: 22000, step: 500,
    tags: ['portrait', 'mahabharata', 'india'], lot: ['live', 20, 5, 7],
    description: 'From the story of Nala and Damayanti in the Mahabharata: the princess listens as a royal swan tells her about King Nala.' },
  { slug: 'mohini-on-a-swing', artist: 'ravivarma', title: 'Mohini on a Swing', year: 1894, medium: 'painting', price: 18000, step: 500,
    tags: ['portrait', 'india'], lot: ['soon', 24, 48],
    description: 'A young woman on a swing among the trees, one of Ravi Varma’s best-loved paintings.' },
  { slug: 'maharashtrian-lady', artist: 'ravivarma', title: 'The Maharashtrian Lady', medium: 'painting', price: 16000, step: 500,
    tags: ['portrait', 'india', 'saree'], lot: ['sold', 36, 48, 9, 'paid'],
    description: 'A woman in a nine-yard Maharashtrian sari carries a tray of fruit, painted with Ravi Varma’s soft light and careful detail.' },

  // Meera Kapadia
  { slug: 'crimson-pheasant', artist: 'meera', title: 'Crimson Horned Pheasant', year: 2025, medium: 'painting', price: 9000, step: 500,
    tags: ['birds', 'miniature', 'gouache'], lot: ['live', 2, 72, 2],
    description: 'A satyr tragopan in profile, its chestnut plumage dotted with white, in watercolour and gouache after the natural-history albums made for collectors in eighteenth-century India.' },
  { slug: 'great-hornbill', artist: 'meera', title: 'Great Hornbill', year: 2026, medium: 'painting', price: 11000, step: 500,
    tags: ['birds', 'miniature', 'mughal'], lot: ['soon', 120, 72],
    description: 'A great hornbill on a rock, its golden casque picked out in fine brushwork, set in a gilded floral border like the Mughal emperors’ album pages.' },
  { slug: 'the-ear-cleaner', artist: 'meera', title: 'The Ear Cleaner', year: 2025, medium: 'painting', price: 6500, step: 250,
    tags: ['kalighat', 'everyday', 'watercolour'],
    description: 'A barber cleans a woman’s ear: a playful everyday scene in the bold outlines and flat colour of Kalighat bazaar painting.' },

  // Arjun Desai
  { slug: 'victoria-terminus', artist: 'arjun', title: 'Victoria Terminus', year: 2026, medium: 'photography', price: 7500, step: 250,
    tags: ['mumbai', 'architecture', 'albumen'], lot: ['live', 1, 96, 1],
    description: 'The great Gothic railway station at Bori Bunder, as an albumen print toned in warm sepia.' },
  { slug: 'elphinstone-circle', artist: 'arjun', title: 'Elphinstone Circle from the Town Hall', year: 2025, medium: 'photography', price: 8000, step: 250,
    tags: ['mumbai', 'architecture', 'albumen'], lot: ['sold', 72, 48, 4, 'paid'],
    description: 'Looking out over the gardens of Elphinstone Circle (today Horniman Circle) from the steps of the Town Hall.' },
  { slug: 'darjeeling-loop', artist: 'arjun', title: 'The Loop, Darjeeling Railway', year: 2025, medium: 'photography', price: 6500, step: 250,
    tags: ['darjeeling', 'railway', 'hills'],
    description: 'The narrow-gauge Darjeeling Himalayan Railway doubling back on itself to climb the hill.' },

  // Zoya Merchant
  { slug: 'feather-crest', artist: 'zoya', title: 'Feather Crest', year: 2026, medium: 'printmaking', price: 6500, step: 250,
    tags: ['katagami', 'paper-cut', 'stencil'], lot: ['soon', 48, 48],
    description: 'A family crest under an arch of curling fronds, hand-cut in persimmon-stained paper.' },
  { slug: 'chrysanthemum-drift', artist: 'zoya', title: 'Chrysanthemum Drift', year: 2025, medium: 'printmaking', price: 7000, step: 250,
    tags: ['katagami', 'paper-cut', 'flowers'], lot: ['sold', 96, 48, 3, 'paid'],
    description: 'Chrysanthemums scattered over a ground of fine scrolling lines, cut as a single repeating stencil.' },
  { slug: 'crane-under-the-arc', artist: 'zoya', title: 'Crane under the Arc', year: 2026, medium: 'printmaking', price: 6000, step: 250,
    tags: ['katagami', 'paper-cut', 'cranes'],
    description: 'A crane in flight beneath a fan of radiating feathers, hand-cut as a single stencil.' },
];

/** Older sales (the last ~75 days) so the artist pages and the admin charts have a history. */
// prettier-ignore
export const ARCHIVE = [
  { slug: 'green-field', artist: 'vangogh', title: 'Green Wheat Field', year: 1889, medium: 'painting', price: 24000, tags: ['landscape', 'post-impressionism'] },
  { slug: 'the-rocks', artist: 'vangogh', title: 'The Rocks', year: 1888, medium: 'painting', price: 20000, tags: ['landscape', 'arles'] },
  { slug: 'peony-garden', artist: 'monet', title: 'Peony Garden', year: 1887, medium: 'painting', price: 18000, tags: ['garden', 'flowers'] },
  { slug: 'shadows-on-the-sea', artist: 'monet', title: 'Shadows on the Sea, the Cliffs at Pourville', year: 1882, medium: 'painting', price: 21000, tags: ['sea', 'cliffs'] },
  { slug: 'fuji-from-kanaya', artist: 'hokusai', title: 'Fuji from Kanaya on the Tōkaidō', year: 1831, medium: 'printmaking', price: 14000, tags: ['ukiyo-e', 'fuji', 'river'] },
  { slug: 'under-mannen-bridge', artist: 'hokusai', title: 'Under Mannen Bridge at Fukagawa', year: 1831, medium: 'printmaking', price: 13000, tags: ['ukiyo-e', 'fuji', 'bridge'] },
  { slug: 'kazusa-sea-route', artist: 'hokusai', title: 'The Kazusa Sea Route', year: 1831, medium: 'printmaking', price: 11000, tags: ['ukiyo-e', 'sea', 'boats'] },
  { slug: 'five-pines-onagi-canal', artist: 'hiroshige', title: 'Five Pines, Onagi Canal', year: 1856, medium: 'printmaking', price: 10000, tags: ['ukiyo-e', 'canal', 'pines'] },
  { slug: 'tanabata-festival', artist: 'hiroshige', title: 'The City Flourishing, Tanabata Festival', year: 1857, medium: 'printmaking', price: 12000, tags: ['ukiyo-e', 'festival', 'edo'] },
  { slug: 'banks-of-the-marne', artist: 'cezanne', title: 'Banks of the Marne', year: 1888, medium: 'painting', price: 19000, tags: ['river', 'landscape'] },
  { slug: 'waiting', artist: 'degas', title: 'Waiting', year: 1882, medium: 'painting', price: 16000, tags: ['ballet', 'pastel'] },
  { slug: 'four-dancers', artist: 'degas', title: 'Four Dancers', year: 1899, medium: 'painting', price: 22000, tags: ['ballet', 'dancers'] },
  { slug: 'afternoon-at-wargemont', artist: 'renoir', title: "Children's Afternoon at Wargemont", year: 1884, medium: 'painting', price: 20000, tags: ['portrait', 'children'] },
  { slug: 'fog-on-guernsey', artist: 'renoir', title: 'Fog on Guernsey', year: 1883, medium: 'painting', price: 15000, tags: ['sea', 'coast'] },
  { slug: 'portrait-of-a-lady', artist: 'ravivarma', title: 'Portrait of a Lady', year: 1893, medium: 'painting', price: 17000, tags: ['portrait', 'india'] },
  { slug: 'vasantika', artist: 'ravivarma', title: 'Vasantika', year: 1910, medium: 'printmaking', price: 9000, tags: ['oleograph', 'india'] },
  { slug: 'diving-dipper', artist: 'meera', title: 'Diving Dipper and Other Birds', year: 2025, medium: 'painting', price: 9000, tags: ['birds', 'miniature'] },
  { slug: 'the-family-visit', artist: 'meera', title: 'The Family Visit', year: 2024, medium: 'painting', price: 7000, tags: ['kalighat', 'everyday'] },
  { slug: 'elephanta-pillars', artist: 'arjun', title: 'Pillars, Elephanta Caves', year: 2024, medium: 'photography', price: 7000, tags: ['mumbai', 'albumen'] },
  { slug: 'sailors-home', artist: 'arjun', title: "The Sailors' Home, Bombay", year: 2025, medium: 'photography', price: 6000, tags: ['mumbai', 'architecture'] },
  { slug: 'street-scene-bombay', artist: 'arjun', title: 'Bombay Street, Morning', year: 2025, medium: 'photography', price: 6500, tags: ['mumbai', 'street'] },
  { slug: 'open-fan', artist: 'zoya', title: 'Open Fan', year: 2025, medium: 'printmaking', price: 5500, tags: ['katagami', 'paper-cut'] },
  { slug: 'mountain-steps', artist: 'zoya', title: 'Mountain Steps', year: 2024, medium: 'printmaking', price: 6000, tags: ['katagami', 'pattern'] },
  { slug: 'rain-script', artist: 'zoya', title: 'Rain Script', year: 2025, medium: 'printmaking', price: 5000, tags: ['katagami', 'pattern'] },
  { slug: 'fern-wind', artist: 'zoya', title: 'Fern Wind', year: 2025, medium: 'printmaking', price: 6500, tags: ['katagami', 'leaves'] },
  { slug: 'maple-current', artist: 'zoya', title: 'Maple Current', year: 2024, medium: 'printmaking', price: 6000, tags: ['katagami', 'leaves'] },
];
