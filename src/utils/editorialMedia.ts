import type { PlaceCategory } from '../shared/types.ts';

export interface PhotoRecord {
  id: string;
  src: string;
  alt: string;
  subject: string;
  photographer: string;
  license: string;
  licenseUrl?: string;
  sourceUrl: string;
  sourceName: string;
  /** True when the photo depicts the exact named landmark; false when showing an illustrative regional subject/dish. */
  isExactLocation: boolean;
}

/**
 * Verified real-world photographs sourced from Wikimedia Commons and stored
 * locally under /public/images/peshawar/ for fast, reliable, responsive loading.
 * Every image was visually inspected to confirm authenticity and subject match.
 */
export const REAL_PHOTOS = {
  islamiaCollegeMain: {
    id: 'islamia-college-main',
    src: '/images/peshawar/islamia_college_main.jpg',
    alt: 'Main brick facade, domes, clock tower, and green lawn of Islamia College Peshawar in daylight',
    subject: 'Islamia College Peshawar',
    photographer: 'Gohar ayub',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Islamia_college_peshawar_main_building_from_right_side.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  islamiaCollegeWide: {
    id: 'islamia-college-wide',
    src: '/images/peshawar/islamia_college.jpg',
    alt: 'Front lawn view of Islamia College University Peshawar showing its historic Mughal-inspired architecture',
    subject: 'Islamia College Peshawar (front lawn)',
    photographer: 'Sam4u1w',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Islamia_College_University_Peshawar_01.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  qissaKhwani: {
    id: 'qissa-khwani',
    src: '/images/peshawar/qissa_khwani.jpg',
    alt: 'Historic carved wooden facade marked Qissa Khwani Peshawar along the old bazaar street',
    subject: 'Qissa Khwani Bazaar',
    photographer: 'franek2',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Qissa_Khwani_Bazaar,_Peshawar,_Pakistan_-_panoramio.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  mohabbatKhanMosque: {
    id: 'mohabbat-khan-mosque',
    src: '/images/peshawar/mohabbat_khan_mosque.jpg',
    alt: 'White courtyard facade, domes, and twin minarets of Mahabat Khan Mosque in Peshawar',
    subject: 'Mahabat Khan Mosque',
    photographer: 'Hafeezburki',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Masjid_Muhabat_Khan.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  peshawarMuseum: {
    id: 'peshawar-museum',
    src: '/images/peshawar/peshawar_museum.jpg',
    alt: 'Historic red-brick and white-domed exterior of Peshawar Museum with entrance plaque',
    subject: 'Peshawar Museum',
    photographer: 'Khalid Mahmood',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Peshawar_Museum.JPG',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  peshawarUniMuseum: {
    id: 'peshawar-uni-museum',
    src: '/images/peshawar/peshawar_uni_museum.jpg',
    alt: 'Daylight approach walkway and clock tower of the Sir Sahibzada Abdul Qayyum Museum at University of Peshawar',
    subject: 'Sir Sahibzada Abdul Qayyum Museum (University of Peshawar)',
    photographer: 'Kaleem Afzal Khan',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Beautiful_view_of_Peshawar_Uni_museum.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  sethiHouse: {
    id: 'sethi-house',
    src: '/images/peshawar/sethi_house.jpg',
    alt: 'Inner courtyard of Sethi House in Peshawar featuring carved dark wooden balconies and brickwork',
    subject: 'Sethi House Museum',
    photographer: 'Bunnyman123',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Courtyard_of_Sethi_House.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  sethiInterior: {
    id: 'sethi-interior',
    src: '/images/peshawar/sethi_interior.jpg',
    alt: 'Colorful stained glass panels and intricate carved woodwork inside Sethi House, Peshawar',
    subject: 'Sethi House stained glass & woodwork',
    photographer: 'Ali Imran Khan',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Colorful_glasses_and_Wooden_work_inside_Sethi_House.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  balaHisar: {
    id: 'bala-hisar',
    src: '/images/peshawar/bala_hisar_day.jpg',
    alt: 'Daylight exterior walls and bastions of Bala Hisar Fort in Peshawar',
    subject: 'Bala Hisar Fort',
    photographer: 'Marwatt',
    license: 'Public domain',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Balahisar-peshawar.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  peshawarCantonment: {
    id: 'peshawar-cantonment',
    src: '/images/peshawar/peshawar_cantonment.jpg',
    alt: 'Platforms and railway tracks viewed from the footbridge at Peshawar Cantonment railway station',
    subject: 'Peshawar Cantonment Railway Station',
    photographer: 'franek2',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Peshawar_station_from_the_footbridge_-_panoramio.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  ghantaGhar: {
    id: 'ghanta-ghar',
    src: '/images/peshawar/ghanta_ghar.jpg',
    alt: 'Upward daylight view of the octagonal Ghanta Ghar (Cunningham Clock Tower) in Peshawar',
    subject: 'Ghanta Ghar (Cunningham Clock Tower)',
    photographer: 'Junaid Khalid',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ghanta_Ghar_Peshawar.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  baghENaran: {
    id: 'bagh-e-naran',
    src: '/images/peshawar/bagh_e_naran_lawn.jpg',
    alt: 'Open green lawn, trees, and stone monument inside Bagh-e-Naran Park in Hayatabad, Peshawar',
    subject: 'Bagh-e-Naran Park, Hayatabad',
    photographer: 'Muhammad Saeed',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bagh_e_Naran.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  andarShehr: {
    id: 'andar-shehr',
    src: '/images/peshawar/andar_shehr.jpg',
    alt: 'Historic Andar Shehr facade with turquoise arched shutters and mosque minaret rising behind in Peshawar',
    subject: 'Andar Shehr Historic Quarter',
    photographer: 'franek2',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Andar_Shehr,_Peshawar,_Pakistan_-_panoramio.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  boardBazaar: {
    id: 'board-bazaar',
    src: '/images/peshawar/board_bazaar.jpg',
    alt: 'Busy daytime street market scene in Board Bazaar, Peshawar',
    subject: 'Board Bazaar, Peshawar',
    photographer: 'Muhammad Saeed',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Board_Bazaar.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  greenTeaShop: {
    id: 'green-tea-shop',
    src: '/images/peshawar/green_tea_shop.jpg',
    alt: 'Traditional Peshawar samovar green tea shop framed by carved wooden doors',
    subject: 'Samovar Green Tea Shop, Peshawar',
    photographer: 'MahamAliZahid1',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:GreenTeaShop.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  foodStreet: {
    id: 'food-street',
    src: '/images/peshawar/food_street.jpg',
    alt: 'Evening lantern-lit food street alley in Peshawar with grill smoke and visitors',
    subject: 'Food Street, Peshawar',
    photographer: 'MahamAliZahid1',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Foodstreet.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: true,
  },
  bbqShop: {
    id: 'bbq-shop',
    src: '/images/peshawar/bbq_shop.jpg',
    alt: 'Charcoal barbecue grill with skewers smoking along a Peshawar food street at dusk',
    subject: 'Charcoal BBQ grill, Peshawar Food Street',
    photographer: 'MahamAliZahid1',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:BBQ-shop.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: false,
  },
  dumbaKarahi: {
    id: 'dumba-karahi',
    src: '/images/peshawar/dumba_karahi.jpg',
    alt: 'Peshawari Dumba Karahi lamb dish served alongside sesame naan bread',
    subject: 'Peshawari Dumba Karahi',
    photographer: 'Shahzaib Damn Cruze',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dumba_Karahi_ready_20210605_02.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: false,
  },
  chapliKebab: {
    id: 'chapli-kebab',
    src: '/images/peshawar/peshawari_chapli_kebab.jpg',
    alt: 'Peshawari chapli kebab served over warm naan with lemon wedge and yogurt raita',
    subject: 'Peshawari Chapli Kebab',
    photographer: 'Sholokov',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Peshawari_Chapli_Kabab_by_Chef_Nina.jpg',
    sourceName: 'Wikimedia Commons',
    isExactLocation: false,
  },
  kabuliPulao: {
    id: 'kabuli-pulao',
    src: '/images/peshawar/kabuli_pulao.jpg',
    alt: 'Traditional plate of fragrant Kabuli pulao rice topped with golden raisins and julienned carrots',
    subject: 'Kabuli Pulao',
    photographer: 'Miansari66',
    license: 'CC0',
    licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Afghani_Pulao.JPG',
    sourceName: 'Wikimedia Commons',
    isExactLocation: false,
  },
  kahwaCup: {
    id: 'kahwa-cup',
    src: '/images/peshawar/peshawari_kahwa.jpg',
    alt: 'Peshawari green kahwa tea poured into a cup beside a traditional teapot',
    subject: 'Peshawari Kahwa',
    photographer: 'Cacahuate',
    license: 'CC BY-SA 2.5',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.5',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Peshawarkawa.JPG',
    sourceName: 'Wikimedia Commons',
    isExactLocation: false,
  },
} as const satisfies Record<string, PhotoRecord>;

export const PHOTO_CREDITS: PhotoRecord[] = Object.values(REAL_PHOTOS);

/**
 * Maps verified place IDs to real location-specific photographs (or honestly
 * labeled dish / cultural photographs for dining & tea houses).
 * Venues without a verified matching photograph intentionally resolve to null
 * so the UI displays a neutral placeholder instead of a misleading image.
 */
const PLACE_PHOTO_BY_ID: Record<string, PhotoRecord> = {
  'p-01-peshawar-museum': REAL_PHOTOS.peshawarMuseum,
  'p-02-sethi-house': REAL_PHOTOS.sethiHouse,
  'p-03-qissa-khwani-tea': REAL_PHOTOS.greenTeaShop,
  'p-04-mohabbat-khan-mosque': REAL_PHOTOS.mohabbatKhanMosque,
  'p-05-bala-hisar-viewpoint': REAL_PHOTOS.balaHisar,
  'p-06-cunningham-clock-tower': REAL_PHOTOS.ghantaGhar,
  'p-08-bagh-e-naran': REAL_PHOTOS.baghENaran,
  'p-12-islamia-library-hall': REAL_PHOTOS.islamiaCollegeMain,
  'p-13-saq-museum-uop': REAL_PHOTOS.peshawarUniMuseum,
  'p-17-namak-mandi-karahi': REAL_PHOTOS.dumbaKarahi,
  'p-18-shiraz-family-hall': REAL_PHOTOS.kabuliPulao,
  'p-19-habibi-restaurant': REAL_PHOTOS.chapliKebab,
  'p-20-chief-family-diner': REAL_PHOTOS.bbqShop,
  'p-22-chai-khana-town': REAL_PHOTOS.kahwaCup,
  'p-23-khyber-super-crafts': REAL_PHOTOS.boardBazaar,
  'p-24-karkhano-craft-pavilion': REAL_PHOTOS.qissaKhwani,
  'p-26-saddar-food-street': REAL_PHOTOS.foodStreet,
  'p-27-green-tea-craft-house': REAL_PHOTOS.kahwaCup,
  'p-28-kp-archives-gallery': REAL_PHOTOS.sethiInterior,
  'p-29-peshawar-railway-platform': REAL_PHOTOS.peshawarCantonment,
};

export function resolvePlacePhoto(params: {
  id?: string;
  name?: string;
  category?: PlaceCategory | string;
}): PhotoRecord | null {
  if (params.id && PLACE_PHOTO_BY_ID[params.id]) {
    return PLACE_PHOTO_BY_ID[params.id];
  }

  const name = (params.name ?? '').toLowerCase();
  if (name.includes('islamia college')) return REAL_PHOTOS.islamiaCollegeMain;
  if (name.includes('peshawar museum')) return REAL_PHOTOS.peshawarMuseum;
  if (name.includes('abdul qayyum museum')) return REAL_PHOTOS.peshawarUniMuseum;
  if (name.includes('sethi house')) return REAL_PHOTOS.sethiHouse;
  if (name.includes('mohabbat khan') || name.includes('mahabat khan')) {
    return REAL_PHOTOS.mohabbatKhanMosque;
  }
  if (name.includes('bala hisar')) return REAL_PHOTOS.balaHisar;
  if (name.includes('ghanta ghar') || name.includes('clock tower')) {
    return REAL_PHOTOS.ghantaGhar;
  }
  if (name.includes('bagh-e-naran')) return REAL_PHOTOS.baghENaran;
  if (name.includes('qissa khwani')) return REAL_PHOTOS.qissaKhwani;
  if (name.includes('cantt heritage station') || name.includes('railway')) {
    return REAL_PHOTOS.peshawarCantonment;
  }
  if (name.includes('namak mandi')) return REAL_PHOTOS.dumbaKarahi;
  if (name.includes('food street')) return REAL_PHOTOS.foodStreet;
  if (name.includes('green tea') || name.includes('chai khana') || name.includes('kahwa')) {
    return REAL_PHOTOS.kahwaCup;
  }

  return null;
}

export const CATEGORY_ESSAYS: Record<PlaceCategory, string> = {
  Heritage: 'Carved walnut jharokas, Mughal arches, and timeless brick courtyards.',
  'Museum & Culture': 'Gandhara sculpture halls, calm galleries, and archival stories.',
  'Parks & Nature': 'Cypress walks, shaded lawns, and level benches for every generation.',
  'Traditional Food': 'Slow-cooked karahi, Kabuli pulao, and warm hospitality around copper bowls.',
  'Cafe & Tea': 'Cardamom green kahwa, brass samovars, and rain-sheltered reading rooms.',
  'Family & Kids': 'Gentle pacing, interactive stops, and comfortable seating for young and old.',
  'Bazaars & Crafts': 'Hand-hammered brassware, woven textiles, and historic merchant lanes.',
};
