import React from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { REAL_PHOTOS, type PhotoRecord } from '../utils/editorialMedia.ts';
import { EditorialImage } from './EditorialImage.tsx';

interface WelcomeViewProps {
  onStartPlanning: () => void;
  onStartFamilyPreset: () => void;
  onExplorePlaces: () => void;
  placesCount: number;
  offersCount: number;
}

const FEATURED_DISPATCHES: Array<{
  kicker: string;
  title: string;
  excerpt: string;
  meta: string;
  photo: PhotoRecord;
}> = [
  {
    kicker: 'Heritage · Old City',
    title: 'Mahabat Khan Mosque & Sethi House courtyards',
    excerpt:
      'Step beneath seventeenth-century white domes, twin minarets, and carved walnut jharokas in the quiet heart of Ander Shehr.',
    meta: 'Low walking · Historic quarter',
    photo: REAL_PHOTOS.mohabbatKhanMosque,
  },
  {
    kicker: 'Bazaars & Crafts · Qissa Khwani',
    title: 'Qissa Khwani Bazaar & storied merchant lanes',
    excerpt:
      'Time morning walks through historic wooden facades, copperware lanes, and storytelling alleys before midday peak traffic.',
    meta: 'Morning light · Old City walk',
    photo: REAL_PHOTOS.qissaKhwani,
  },
  {
    kicker: 'Museum & Culture · Saddar',
    title: 'Peshawar Museum — Gandhara halls for every generation',
    excerpt:
      'Level brick-and-plaster galleries built for unhurried visits, with generous resting benches and simulated family waivers.',
    meta: 'Fully indoor · Seating available',
    photo: REAL_PHOTOS.peshawarMuseum,
  },
  {
    kicker: 'Cantonment & Heritage · Saddar',
    title: 'Peshawar Cantonment & Sethi House interiors',
    excerpt:
      'Explore the historic railway junction, Saddar avenues, and shaded heritage interiors paired seamlessly with rain-safe stops.',
    meta: 'Accessible hubs · City landmarks',
    photo: REAL_PHOTOS.peshawarCantonment,
  },
];

const AGENT_CHAPTERS = [
  {
    number: '01',
    title: 'Discovers places suited to your party',
    body: 'Calls searchPlaces across 30 local records, filtering by walking comfort, seating, rain safety, opening hours, and mild kid-friendly menus.',
    tool: 'searchPlaces',
  },
  {
    number: '02',
    title: 'Verifies real sample savings',
    body: 'Inspects 18 illustrative PKR offers via getAvailableOffers, rejecting expired or unmet deals and never stacking or double-counting a discount.',
    tool: 'getAvailableOffers',
  },
  {
    number: '03',
    title: 'Measures travel & rain buffers',
    body: 'Uses estimateTravel to size transport for your whole group, add rush-hour or wet-road buffers, and compute transparent PKR fares per leg.',
    tool: 'estimateTravel',
  },
  {
    number: '04',
    title: 'Audits budgets & awaits your approval',
    body: 'Runs validateBudget before finalizing two distinct options. When rain or closures strike midday, it proposes indoor replacements you explicitly approve.',
    tool: 'validateBudget',
  },
];

export const WelcomeView: React.FC<WelcomeViewProps> = ({
  onStartPlanning,
  onStartFamilyPreset,
  onExplorePlaces,
  placesCount,
  offersCount,
}) => {
  return (
    <div className="bg-[#FAF6F0]">
      {/* Full-Width Photographic Editorial Hero */}
      <section className="relative w-full min-h-[76vh] lg:min-h-[82vh] flex items-end overflow-hidden bg-[#162922]">
        <div className="absolute inset-0">
          <EditorialImage
            photo={REAL_PHOTOS.islamiaCollegeMain}
            fallbackTitle="Islamia College Peshawar"
            fallbackCategory="Heritage"
            priority
            imgClassName="w-full h-full object-cover object-center"
          />
        </div>
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,28,23,0.32) 0%, rgba(16,28,23,0.44) 42%, rgba(15,24,20,0.88) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs sm:text-[13px] tracking-[0.18em] text-[#E6CFA0] font-medium">
              A Local Travel Companion · Old City, Saddar, University Town &amp; Hayatabad
            </p>

            <h1 className="font-display text-4xl sm:text-6xl lg:text-[68px] font-medium tracking-tight text-[#FAF6F0] leading-[1.04] text-balance">
              Your Peshawar. Your pace. Your day.
            </h1>

            <p className="text-base sm:text-lg text-[#EBE3D6] leading-relaxed max-w-xl font-normal">
              An intelligent local planner shaped like a travel journal. Set your budget,
              mobility comfort, and curiosity — our multi-tool agent composes two distinct
              itineraries, reconciles every rupee, and adapts gracefully when the weather turns.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onStartPlanning}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold text-[#164236] bg-[#FAF6F0] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#162922] focus-visible:ring-[#E6CFA0]"
              >
                <span>Plan Your Day</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartFamilyPreset}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-[#FAF6F0] border border-[#FAF6F0]/45 hover:bg-white/10 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6CFA0]"
              >
                <span>Try Family of 5 · Rs 8,000 Demo</span>
              </button>
            </div>
          </div>
          <p className="mt-8 text-[11px] text-[#DCE6E1]/85">
            Photo:{' '}
            <a
              href={REAL_PHOTOS.islamiaCollegeMain.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#E6CFA0]/50 hover:text-[#FAF6F0]"
            >
              {REAL_PHOTOS.islamiaCollegeMain.subject}
            </a>{' '}
            by {REAL_PHOTOS.islamiaCollegeMain.photographer} ({REAL_PHOTOS.islamiaCollegeMain.license},{' '}
            {REAL_PHOTOS.islamiaCollegeMain.sourceName})
          </p>
        </div>
      </section>

      {/* Quiet Editorial Edition Strip */}
      <section className="border-b border-[#DED5C7] bg-[#F3ECE1]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="font-display text-2xl font-medium text-[#164236] tabular-nums">
              {placesCount}
            </p>
            <p className="text-xs text-[#5A5147] mt-0.5">Curated simulated venues</p>
          </div>
          <div>
            <p className="font-display text-2xl font-medium text-[#164236] tabular-nums">
              {offersCount}
            </p>
            <p className="text-xs text-[#5A5147] mt-0.5">Sample offers with validation</p>
          </div>
          <div>
            <p className="font-display text-2xl font-medium text-[#9A6E26]">Four tools</p>
            <p className="text-xs text-[#5A5147] mt-0.5">Places, offers, travel &amp; budget</p>
          </div>
          <div>
            <p className="font-display text-2xl font-medium text-[#9E4A32]">Two plans</p>
            <p className="text-xs text-[#5A5147] mt-0.5">Compared routes &amp; rain replan</p>
          </div>
        </div>
      </section>

      {/* Curated Editorial Magazine Spread: Destinations & Experiences */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#DED5C7] pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium tracking-[0.14em] text-[#9A6E26]">
              Selected Dispatches
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#1E1A16] tracking-tight leading-tight text-balance">
              Experiences woven through the city&rsquo;s older quarters and calm tables
            </h2>
          </div>
          <button
            type="button"
            onClick={onExplorePlaces}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#164236] hover:text-[#9E4A32] border-b border-[#164236]/40 hover:border-[#9E4A32] pb-0.5 transition-colors cursor-pointer self-start md:self-auto whitespace-nowrap shrink-0"
          >
            <span>Explore all {placesCount} places</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Asymmetric 3-Tier Editorial Layout */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Lead Editorial Story */}
          <figure className="lg:col-span-7 space-y-4 editorial-photo">
            <div className="aspect-[4/3] bg-[#E8DED0] overflow-hidden">
              <EditorialImage
                photo={FEATURED_DISPATCHES[0].photo}
                fallbackTitle={FEATURED_DISPATCHES[0].photo.subject}
                fallbackCategory="Heritage"
                showCreditBadge
              />
            </div>
            <figcaption className="space-y-2 pt-1">
              <p className="text-xs tracking-wide text-[#9E4A32] font-medium">
                {FEATURED_DISPATCHES[0].kicker} · {FEATURED_DISPATCHES[0].meta}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#1E1A16] leading-snug">
                {FEATURED_DISPATCHES[0].title}
              </h3>
              <p className="text-[15px] text-[#5A5147] leading-relaxed max-w-xl">
                {FEATURED_DISPATCHES[0].excerpt}
              </p>
            </figcaption>
          </figure>

          {/* Right Column: Secondary Stacked Pair */}
          <div className="lg:col-span-5 divide-y divide-[#DED5C7]">
            {FEATURED_DISPATCHES.slice(1, 3).map((item) => (
              <figure
                key={item.title}
                className="py-6 first:pt-0 last:pb-0 grid grid-cols-12 gap-4 items-center editorial-photo"
              >
                <div className="col-span-5 aspect-[4/3] bg-[#E8DED0] overflow-hidden">
                  <EditorialImage
                    photo={item.photo}
                    fallbackTitle={item.photo.subject}
                    fallbackCategory="Heritage"
                  />
                </div>
                <figcaption className="col-span-7 space-y-1.5">
                  <p className="text-[11px] tracking-wide text-[#9A6E26] font-medium">
                    {item.kicker}
                  </p>
                  <h3 className="font-display text-lg font-medium text-[#1E1A16] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#5A5147] leading-relaxed line-clamp-2">
                    {item.excerpt}
                  </p>
                  <p className="text-[10px] text-[#7C7164]">
                    Photo:{' '}
                    <a
                      href={item.photo.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#D4CBB9] hover:text-[#164236]"
                    >
                      {item.photo.photographer}
                    </a>{' '}
                    ({item.photo.license})
                  </p>
                </figcaption>
              </figure>
            ))}

            {/* 4th Dispatch: Quiet Horizontal Feature */}
            <figure className="pt-6 grid grid-cols-12 gap-4 items-center editorial-photo">
              <div className="col-span-5 aspect-[4/3] bg-[#E8DED0] overflow-hidden">
                <EditorialImage
                  photo={FEATURED_DISPATCHES[3].photo}
                  fallbackTitle={FEATURED_DISPATCHES[3].photo.subject}
                  fallbackCategory="Heritage"
                />
              </div>
              <figcaption className="col-span-7 space-y-1.5">
                <p className="text-[11px] tracking-wide text-[#164236] font-medium">
                  {FEATURED_DISPATCHES[3].kicker}
                </p>
                <h3 className="font-display text-lg font-medium text-[#1E1A16] leading-snug">
                  {FEATURED_DISPATCHES[3].title}
                </h3>
                <p className="text-xs text-[#5A5147] leading-relaxed line-clamp-2">
                  {FEATURED_DISPATCHES[3].excerpt}
                </p>
                <p className="text-[10px] text-[#7C7164]">
                  Photo:{' '}
                  <a
                    href={FEATURED_DISPATCHES[3].photo.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[#D4CBB9] hover:text-[#164236]"
                  >
                    {FEATURED_DISPATCHES[3].photo.photographer}
                  </a>{' '}
                  ({FEATURED_DISPATCHES[3].photo.license})
                </p>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Table & Tea Diptych */}
        <div className="grid md:grid-cols-2 gap-8 pt-6 border-t border-[#DED5C7]">
          <figure className="space-y-3 editorial-photo">
            <div className="aspect-[16/10] bg-[#E8DED0] overflow-hidden">
              <EditorialImage
                photo={REAL_PHOTOS.greenTeaShop}
                fallbackTitle="Samovar Green Tea Shop, Peshawar"
                fallbackCategory="Cafe & Tea"
                showCreditBadge
              />
            </div>
            <figcaption className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#9A6E26] font-medium">
                  Fig. 05 · Evening Kahwa Ritual
                </p>
                <h3 className="font-display text-xl font-medium text-[#1E1A16] mt-0.5">
                  Samovar pauses for tired feet
                </h3>
              </div>
              <p className="text-xs text-[#7C7164] italic font-display shrink-0">
                Old City · Rain-safe seating
              </p>
            </figcaption>
          </figure>

          <figure className="space-y-3 editorial-photo">
            <div className="aspect-[16/10] bg-[#E8DED0] overflow-hidden">
              <EditorialImage
                photo={REAL_PHOTOS.dumbaKarahi}
                fallbackTitle="Peshawari Dumba Karahi"
                fallbackCategory="Traditional Food"
                showCreditBadge
              />
            </div>
            <figcaption className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-[#9E4A32] font-medium">
                  Fig. 06 · Around the Table
                </p>
                <h3 className="font-display text-xl font-medium text-[#1E1A16] mt-0.5">
                  Dumba karahi, pulao &amp; family halls
                </h3>
              </div>
              <p className="text-xs text-[#7C7164] italic font-display shrink-0">
                University Town &amp; Namak Mandi
              </p>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Deep Forest Green Band: How the AI Planner Works */}
      <section className="relative bg-[#164236] text-[#FAF6F0] jali-lattice-dark border-y border-[#0F3229]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-24 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs tracking-[0.16em] text-[#E6CFA0] font-medium">
              Behind the Itinerary
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-medium leading-[1.12] tracking-tight text-balance">
              Thoughtful reasoning, grounded in real tool checks — never guesswork.
            </h2>
            <p className="text-[15px] text-[#DCE6E1] leading-relaxed">
              Instead of printing a static list, Peshawar DayMate operates as an
              inspectable four-tool planning agent that checks every venue, offer, route,
              and rupee before you decide.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 pt-4 border-t border-[#FAF6F0]/15">
            {AGENT_CHAPTERS.map((ch) => (
              <article key={ch.number} className="space-y-3 pt-2">
                <p className="font-display text-3xl font-normal text-[#E6CFA0] tabular-nums">
                  {ch.number}
                </p>
                <h3 className="font-display text-xl font-medium text-[#FAF6F0] leading-snug">
                  {ch.title}
                </h3>
                <p className="text-sm text-[#D6E0DB] leading-relaxed">{ch.body}</p>
                <p className="font-mono text-[11px] text-[#E6CFA0]/90 pt-1">
                  Tool · {ch.tool}
                </p>
              </article>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pt-8 border-t border-[#FAF6F0]/15">
            <p className="font-display italic text-xl sm:text-2xl text-[#FAF6F0] max-w-2xl leading-snug">
              &ldquo;Built for a family of five with Rs 8,000, two young children, and a
              grandparent who deserves benches, shade, and a calm backup plan when it rains.&rdquo;
            </p>
            <button
              type="button"
              onClick={onStartFamilyPreset}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#164236] bg-[#E6CFA0] hover:bg-[#EFE0BF] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>Run Family Demo</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Editorial Note on Simulated Data */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-16 text-center space-y-4">
        <div className="editorial-rule text-[#9A6E26] text-xs font-medium tracking-[0.14em]">
          <span>◆</span>
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1E1A16]">
          Transparent local demo data
        </h2>
        <p className="text-sm text-[#5A5147] leading-relaxed max-w-2xl mx-auto">
          All PKR prices, sample offers, opening hours, and zone-to-zone travel estimates in
          Peshawar DayMate are simulated local records — never
          live bookings or scraped customer data.
        </p>
      </section>
    </div>
  );
};
