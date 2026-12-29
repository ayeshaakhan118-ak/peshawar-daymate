import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  Check,
  Clock,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Umbrella,
  X,
} from 'lucide-react';
import type { PeshawarZone, Place, PlaceCategory } from '../shared/types.ts';
import { resolvePlacePhoto } from '../utils/editorialMedia.ts';
import { EditorialImage } from './EditorialImage.tsx';
import { PlaceDetailModal } from './PlaceDetailModal.tsx';

export type DiscoveryCategoryId =
  | 'all'
  | 'historical-landmarks'
  | 'museums-culture'
  | 'parks-outdoors'
  | 'food-restaurants'
  | 'hidden-gems';

interface DiscoveryCategoryConfig {
  id: Exclude<DiscoveryCategoryId, 'all'>;
  label: string;
  shortSubtitle: string;
  sourceCategories: PlaceCategory[];
  featuredEssay: string;
}

const DISCOVERY_CATEGORIES: DiscoveryCategoryConfig[] = [
  {
    id: 'historical-landmarks',
    label: 'Historical landmarks',
    shortSubtitle: 'Forts, Mughal arches & carved havelis',
    sourceCategories: ['Heritage'],
    featuredEssay:
      'Timeless brick facades, Mughal courtyards, and carved deodar jharokas tracing Peshawar’s architectural story.',
  },
  {
    id: 'museums-culture',
    label: 'Museums and culture',
    shortSubtitle: 'Gandhara galleries, archives & arts',
    sourceCategories: ['Museum & Culture'],
    featuredEssay:
      'Calm, weather-proof halls showcasing Gandhara sculpture, historical photographs, and regional Pashtun craft.',
  },
  {
    id: 'parks-outdoors',
    label: 'Parks and outdoor spaces',
    shortSubtitle: 'Shaded lawns, rose gardens & strolling lanes',
    sourceCategories: ['Parks & Nature'],
    featuredEssay:
      'Century-old banyan shade, botanical lawns, and family picnic grounds for unhurried mornings and breezy evenings.',
  },
  {
    id: 'food-restaurants',
    label: 'Food and restaurants',
    shortSubtitle: 'Karahi halls, Kabuli pulao & samovar kahwa',
    sourceCategories: ['Traditional Food', 'Cafe & Tea'],
    featuredEssay:
      'From sheltered Old City samovar tea houses to classic family dining rooms serving mild-or-spiced Peshawari staples.',
  },
  {
    id: 'hidden-gems',
    label: 'Hidden gems',
    shortSubtitle: 'Craft studios, covered arcades & family corners',
    sourceCategories: ['Bazaars & Crafts', 'Family & Kids'],
    featuredEssay:
      'Tucked-away craft pavilions, hands-on clay studios, and quieter family lounges beyond the headline monuments.',
  },
];

const ZONES: Array<'All' | PeshawarZone> = [
  'All',
  'Old City',
  'Saddar',
  'University Town',
  'Hayatabad',
  'Ring Road',
  'G.T. Road',
];

function getDiscoveryCategoryForPlace(place: Place): DiscoveryCategoryConfig {
  return (
    DISCOVERY_CATEGORIES.find((c) => c.sourceCategories.includes(place.category)) ??
    DISCOVERY_CATEGORIES[0]
  );
}

function formatHour(hour: number): string {
  const whole = Math.floor(hour);
  const mins = Math.round((hour - whole) * 60);
  const period = whole >= 12 ? 'PM' : 'AM';
  const h12 = whole % 12 === 0 ? 12 : whole % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${h} hr` : `${h} hr ${rem} min`;
}

function prioritizePhotographedPlaces(list: Place[]): Place[] {
  return [...list].sort((a, b) => {
    const photoA = resolvePlacePhoto({ id: a.id, name: a.name, category: a.category });
    const photoB = resolvePlacePhoto({ id: b.id, name: b.name, category: b.category });
    const scoreA = photoA ? (photoA.isExactLocation ? 2 : 1) : 0;
    const scoreB = photoB ? (photoB.isExactLocation ? 2 : 1) : 0;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return a.name.localeCompare(b.name);
  });
}

interface ExplorePlacesViewProps {
  places: Place[];
  isLoading: boolean;
  error: string | null;
  hasActivePlan: boolean;
  activePlanPlaceIds: string[];
  shortlistPlaceIds: string[];
  isAddingBusy?: boolean;
  groupSize?: number;
  isRaining?: boolean;
  onAddToDay: (place: Place) => void;
  onBuildPlanFromShortlist: () => void;
  onClearShortlist: () => void;
  onOpenItinerary: () => void;
  onRetry?: () => void;
}

export const ExplorePlacesView: React.FC<ExplorePlacesViewProps> = ({
  places,
  isLoading,
  error,
  hasActivePlan,
  activePlanPlaceIds,
  shortlistPlaceIds,
  isAddingBusy = false,
  groupSize = 2,
  isRaining = false,
  onAddToDay,
  onBuildPlanFromShortlist,
  onClearShortlist,
  onOpenItinerary,
  onRetry,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DiscoveryCategoryId>('all');
  const [selectedZone, setSelectedZone] = useState<'All' | PeshawarZone>('All');
  const [rainSafeOnly, setRainSafeOnly] = useState(false);
  const [lowWalkingOnly, setLowWalkingOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [activePlace, setActivePlace] = useState<Place | null>(null);

  const isInDay = (placeId: string) =>
    hasActivePlan
      ? activePlanPlaceIds.includes(placeId)
      : shortlistPlaceIds.includes(placeId);

  const activeCategoryConfig = useMemo(
    () =>
      selectedCategory === 'all'
        ? null
        : DISCOVERY_CATEGORIES.find((c) => c.id === selectedCategory) ?? null,
    [selectedCategory]
  );

  // Category counts (computed over full dataset so users see how many venues live in each chapter)
  const categoryCounts = useMemo(() => {
    const counts: Record<DiscoveryCategoryId, number> = {
      all: places.length,
      'historical-landmarks': 0,
      'museums-culture': 0,
      'parks-outdoors': 0,
      'food-restaurants': 0,
      'hidden-gems': 0,
    };
    for (const p of places) {
      const cat = getDiscoveryCategoryForPlace(p);
      counts[cat.id] += 1;
    }
    return counts;
  }, [places]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = places.filter((p) => {
      if (activeCategoryConfig && !activeCategoryConfig.sourceCategories.includes(p.category)) {
        return false;
      }
      if (selectedZone !== 'All' && p.zone !== selectedZone) return false;
      if (rainSafeOnly && !p.rainSafe) return false;
      if (lowWalkingOnly && !p.accessibility.lowWalkingRequired) return false;
      if (freeOnly && p.estimatedPricePerPersonPkr > 0) return false;
      if (q) {
        const discoveryLabel = getDiscoveryCategoryForPlace(p).label;
        const hay = [
          p.name,
          p.neighborhood,
          p.zone,
          p.description,
          p.category,
          discoveryLabel,
          ...p.highlights,
          ...p.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return prioritizePhotographedPlaces(matched);
  }, [places, query, activeCategoryConfig, selectedZone, rainSafeOnly, lowWalkingOnly, freeOnly]);

  const hasFilters =
    Boolean(query.trim()) ||
    selectedZone !== 'All' ||
    rainSafeOnly ||
    lowWalkingOnly ||
    freeOnly;

  const showEditorialShelves = selectedCategory === 'all' && !hasFilters && !isLoading && !error;

  const heroPlace = useMemo(() => {
    if (!showEditorialShelves || places.length === 0) return null;
    return (
      places.find((p) => p.id === 'p-12-islamia-library-hall') ??
      places.find((p) => p.id === 'p-01-peshawar-museum') ??
      filtered[0] ??
      null
    );
  }, [showEditorialShelves, places, filtered]);

  const shelves = useMemo(() => {
    if (!showEditorialShelves) return [];
    return DISCOVERY_CATEGORIES.map((cat) => {
      const catPlaces = prioritizePhotographedPlaces(
        places.filter((p) => cat.sourceCategories.includes(p.category))
      );
      return {
        config: cat,
        totalCount: catPlaces.length,
        featured: catPlaces.slice(0, 3),
      };
    }).filter((s) => s.totalCount > 0);
  }, [showEditorialShelves, places]);

  const shortlistPlaces = useMemo(
    () =>
      shortlistPlaceIds
        .map((id) => places.find((p) => p.id === id))
        .filter((p): p is Place => Boolean(p)),
    [shortlistPlaceIds, places]
  );

  const clearAllFilters = () => {
    setQuery('');
    setSelectedZone('All');
    setRainSafeOnly(false);
    setLowWalkingOnly(false);
    setFreeOnly(false);
  };

  const renderCard = (place: Place) => {
    const photo = resolvePlacePhoto({
      id: place.id,
      name: place.name,
      category: place.category,
    });
    const added = isInDay(place.id);
    const discoveryCat = getDiscoveryCategoryForPlace(place);

    return (
      <article
        key={place.id}
        className="group bg-[#FFFDF9] border border-[#DED5C7] hover:border-[#C5B8A0] transition-colors flex flex-col overflow-hidden editorial-photo"
      >
        {/* Image-led Card Masthead */}
        <button
          type="button"
          onClick={() => setActivePlace(place)}
          className="relative aspect-[4/3] w-full bg-[#E8DED0] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#164236]"
          aria-label={`View details for ${place.name}`}
        >
          <EditorialImage
            photo={photo}
            fallbackTitle={place.name}
            fallbackCategory={place.category}
            imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            showCreditBadge
          />
          {place.rainSafe && (
            <span
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 bg-[#164236]/88 text-[#FAF6F0] text-[10px] font-medium tracking-wide rounded-[2px] backdrop-blur-[2px]"
              title="Rain-safe / covered venue"
            >
              <Umbrella className="w-3 h-3" aria-hidden="true" />
              <span>Rain-safe</span>
            </span>
          )}
        </button>

        {/* Card Editorial Body */}
        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium tracking-wide text-[#9A6E26] truncate">
                {discoveryCat.label}
              </span>
              <span className="font-mono tabular-nums text-[#7C7164] shrink-0">
                {formatDuration(place.durationMinutes)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActivePlace(place)}
              className="text-left cursor-pointer focus-visible:outline-none focus-visible:underline"
            >
              <h3 className="font-display text-xl font-medium text-[#1E1A16] group-hover:text-[#164236] transition-colors leading-snug">
                {place.name}
              </h3>
            </button>

            <p className="inline-flex items-center gap-1 text-xs text-[#7C7164]">
              <MapPin className="w-3.5 h-3.5 text-[#9E4A32] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {place.neighborhood}, {place.zone}
              </span>
            </p>

            <p className="text-xs sm:text-[13px] text-[#5A5147] leading-relaxed line-clamp-2 pt-0.5">
              {place.description}
            </p>
          </div>

          {/* Card Footer: Price/Hours + Actions */}
          <div className="space-y-3 pt-3 border-t border-[#EAE2D6]">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-mono tabular-nums font-semibold text-[#164236]">
                {place.estimatedPricePerPersonPkr === 0
                  ? 'Free entry'
                  : `Rs ${place.estimatedPricePerPersonPkr.toLocaleString()} / person`}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#7C7164] shrink-0">
                {formatHour(place.openingHour)}–{formatHour(place.closingHour)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActivePlace(place)}
                className="text-xs font-medium text-[#5A5147] hover:text-[#164236] underline decoration-[#D4CBB9] underline-offset-4 cursor-pointer min-h-[36px] inline-flex items-center"
              >
                Read guide
              </button>

              <button
                type="button"
                disabled={isAddingBusy}
                onClick={() => onAddToDay(place)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[36px] ${
                  added
                    ? 'bg-[#E9F0EC] text-[#164236] border border-[#BBD0C6]'
                    : 'bg-[#164236] hover:bg-[#0F3229] text-[#FAF6F0]'
                }`}
              >
                {added ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{hasActivePlan ? 'In your day' : 'Added'}</span>
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add to My Day</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="pb-16">
      {/* Subtle Editorial Masthead Banner with Peshawar Jali Pattern */}
      <header className="border-b border-[#DED5C7] bg-[#F3ECE1]/65 jali-lattice">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#9A6E26]">
              The Peshawar Field Guide · {places.length} Places
            </p>
            <p className="text-[11px] text-[#5A5147] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#9A6E26]" aria-hidden="true" />
              <span>Simulated local demo data — verify live hours before visiting</span>
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-2.5">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-medium text-[#1E1A16] tracking-tight leading-[1.06] text-balance">
                Explore Peshawar
              </h1>
              <p className="text-[15px] sm:text-base text-[#5A5147] max-w-2xl leading-relaxed">
                {activeCategoryConfig
                  ? activeCategoryConfig.featuredEssay
                  : 'An image-led guide to historic landmarks, quiet galleries, shaded parks, local kitchens, and hidden craft corners across the city.'}
              </p>
            </div>

            {/* Live Search Field */}
            <div className="lg:col-span-5">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#7C7164] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by venue, neighborhood, dish, or tag..."
                  aria-label="Search Peshawar destinations"
                  className="w-full pl-10 pr-10 py-3 text-sm bg-[#FFFDF9] border border-[#C9B99F] rounded-sm text-[#1E1A16] placeholder:text-[#8A7F72] focus:outline-none focus:ring-2 focus:ring-[#164236]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#7C7164] hover:text-[#1E1A16] cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-7 space-y-10">
        {/* Category Filter Tabs + Quick Facet Controls */}
        <section aria-label="Filter destinations" className="space-y-4">
          <div
            role="tablist"
            aria-label="Destination categories"
            className="flex items-center gap-5 sm:gap-7 border-b border-[#DED5C7] overflow-x-auto max-w-full"
          >
            <button
              role="tab"
              type="button"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`pb-3 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer inline-flex items-baseline gap-1.5 ${
                selectedCategory === 'all'
                  ? 'border-[#164236] text-[#164236]'
                  : 'border-transparent text-[#5A5147] hover:text-[#1E1A16]'
              }`}
            >
              <span>All places</span>
              <span className="font-mono tabular-nums text-[10px] text-[#7C7164]">
                {categoryCounts.all}
              </span>
            </button>

            {DISCOVERY_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`pb-3 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer inline-flex items-baseline gap-1.5 ${
                    active
                      ? 'border-[#164236] text-[#164236]'
                      : 'border-transparent text-[#5A5147] hover:text-[#1E1A16]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="font-mono tabular-nums text-[10px] text-[#7C7164]">
                    {categoryCounts[cat.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[#1E1A16]">
              <label className="inline-flex items-center gap-2">
                <span className="text-[#7C7164]">Zone</span>
                <select
                  value={selectedZone}
                  onChange={(e) => setSelectedZone(e.target.value as 'All' | PeshawarZone)}
                  className="bg-[#FFFDF9] border border-[#D4CBB9] rounded-sm px-2.5 py-1.5 text-xs text-[#1E1A16] focus:outline-none focus:ring-2 focus:ring-[#164236] cursor-pointer"
                >
                  {ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z === 'All' ? 'All zones' : z}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rainSafeOnly}
                  onChange={(e) => setRainSafeOnly(e.target.checked)}
                  className="accent-[#164236]"
                />
                <span>Rain-safe</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowWalkingOnly}
                  onChange={(e) => setLowWalkingOnly(e.target.checked)}
                  className="accent-[#164236]"
                />
                <span>Low walking</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeOnly}
                  onChange={(e) => setFreeOnly(e.target.checked)}
                  className="accent-[#164236]"
                />
                <span>Free entry</span>
              </label>
            </div>

            <div className="flex items-center gap-3">
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-xs font-medium text-[#9E4A32] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
              <span className="font-mono tabular-nums text-[#7C7164]">
                {filtered.length} {filtered.length === 1 ? 'destination' : 'destinations'}
              </span>
            </div>
          </div>
        </section>

        {/* Pre-plan Shortlist Banner (shown when user queues stops before generating a plan) */}
        {!hasActivePlan && shortlistPlaces.length > 0 && (
          <section
            aria-label="My Day shortlist"
            className="bg-[#164236] text-[#FAF6F0] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#0F3229]"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-[11px] font-medium tracking-[0.12em] uppercase text-[#E6CFA0]">
                My Day Shortlist · {shortlistPlaces.length} selected
              </p>
              <p className="text-xs sm:text-[13px] text-[#DCE6E1] truncate">
                {shortlistPlaces.map((p) => p.name).join(' · ')}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onClearShortlist}
                className="text-xs text-[#DCE6E1] hover:text-[#FAF6F0] underline cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={onBuildPlanFromShortlist}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#FAF6F0] text-[#164236] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Plan My Day</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* Loading & Error States */}
        {isLoading && (
          <div className="py-16 flex flex-col items-center gap-2 text-[#5A5147]">
            <Loader2 className="w-5 h-5 animate-spin text-[#164236]" aria-hidden="true" />
            <p className="font-display text-lg italic">Curating Peshawar destinations...</p>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="px-4 py-3.5 bg-[#F6EBE7] border border-[#D9AEA0] text-sm text-[#7D2E18] flex flex-wrap items-center justify-between gap-3"
          >
            <span>{error}</span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#7D2E18] bg-[#FFFDF9] hover:bg-[#FAF6F0] border border-[#D9AEA0] rounded-sm cursor-pointer shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && filtered.length === 0 && (
          <div className="bg-[#FFFDF9] border border-[#DED5C7] p-12 text-center space-y-3">
            <p className="font-display text-2xl font-medium text-[#1E1A16]">
              No destinations match your filters
            </p>
            <p className="text-sm text-[#5A5147] max-w-md mx-auto">
              Try clearing your search term or relaxing a filter to explore all {places.length}{' '}
              illustrative Peshawar destinations.
            </p>
            <button
              type="button"
              onClick={() => {
                clearAllFilters();
                setSelectedCategory('all');
              }}
              className="mt-2 px-4 py-2 text-xs font-medium text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] rounded-sm transition-colors cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        )}

        {/* Magazine View (All + No active search/filters): Feature Hero + 5 Curated Category Shelves */}
        {showEditorialShelves && heroPlace && (
          <div className="space-y-14">
            {/* Editorial Feature Spread */}
            <article className="bg-[#FFFDF9] border border-[#DED5C7] grid lg:grid-cols-12 overflow-hidden editorial-photo">
              <button
                type="button"
                onClick={() => setActivePlace(heroPlace)}
                className="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[390px] bg-[#E8DED0] overflow-hidden relative cursor-pointer group text-left"
                aria-label={`Read feature guide for ${heroPlace.name}`}
              >
                <EditorialImage
                  photo={resolvePlacePhoto({
                    id: heroPlace.id,
                    name: heroPlace.name,
                    category: heroPlace.category,
                  })}
                  fallbackTitle={heroPlace.name}
                  fallbackCategory={heroPlace.category}
                  imgClassName="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  priority
                  showCreditBadge
                />
              </button>

              <div className="lg:col-span-5 p-6 sm:p-9 lg:p-11 flex flex-col justify-between gap-7">
                <div className="space-y-3.5">
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#9E4A32]">
                    Editor’s Pick · {getDiscoveryCategoryForPlace(heroPlace).label}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActivePlace(heroPlace)}
                    className="text-left cursor-pointer"
                  >
                    <h2 className="font-display text-3xl sm:text-[34px] font-medium text-[#1E1A16] hover:text-[#164236] transition-colors leading-[1.14]">
                      {heroPlace.name}
                    </h2>
                  </button>
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#7C7164]">
                    <MapPin className="w-3.5 h-3.5 text-[#9E4A32]" aria-hidden="true" />
                    <span>
                      {heroPlace.neighborhood}, {heroPlace.zone}
                    </span>
                  </p>
                  <p className="text-sm sm:text-[15px] text-[#5A5147] leading-relaxed">
                    {heroPlace.description}
                  </p>
                </div>

                <div className="space-y-5 pt-5 border-t border-[#EAE2D6]">
                  <dl className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <dt className="text-[#7C7164]">Est. entry</dt>
                      <dd className="font-mono tabular-nums font-semibold text-[#164236] mt-0.5">
                        {heroPlace.estimatedPricePerPersonPkr === 0
                          ? 'Free'
                          : `Rs ${heroPlace.estimatedPricePerPersonPkr.toLocaleString()}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#7C7164] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>Duration</span>
                      </dt>
                      <dd className="font-mono tabular-nums font-medium text-[#1E1A16] mt-0.5">
                        {formatDuration(heroPlace.durationMinutes)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#7C7164]">Demo hours</dt>
                      <dd className="font-mono tabular-nums font-medium text-[#1E1A16] mt-0.5">
                        {formatHour(heroPlace.openingHour)}–{formatHour(heroPlace.closingHour)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isAddingBusy}
                      onClick={() => onAddToDay(heroPlace)}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-[13px] font-semibold rounded-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${
                        isInDay(heroPlace.id)
                          ? 'bg-[#E9F0EC] text-[#164236] border border-[#BBD0C6]'
                          : 'bg-[#164236] hover:bg-[#0F3229] text-[#FAF6F0]'
                      }`}
                    >
                      {isInDay(heroPlace.id) ? (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>{hasActivePlan ? 'In your day' : 'Added'}</span>
                        </>
                      ) : (
                        <>
                          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                          <span>Add to My Day</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePlace(heroPlace)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-[13px] font-medium text-[#1E1A16] bg-[#FAF6F0] hover:bg-[#F3ECE1] border border-[#D4CBB9] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>View details</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>

            {/* Five Curated Category Chapters */}
            {shelves.map(({ config, totalCount, featured }) => (
              <section key={config.id} className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#DED5C7] pb-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#9A6E26]">
                      {config.shortSubtitle}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1E1A16]">
                      {config.label}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(config.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-[#164236] hover:text-[#0F3229] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Explore all {totalCount}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featured.map((place) => renderCard(place))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Filtered / Category Grid View */}
        {!isLoading && !error && !showEditorialShelves && filtered.length > 0 && (
          <section className="space-y-6">
            {activeCategoryConfig && (
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1E1A16]">
                  {activeCategoryConfig.label}
                </h2>
                <p className="text-sm text-[#5A5147] max-w-2xl">
                  {activeCategoryConfig.shortSubtitle}
                </p>
              </div>
            )}

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((place) => renderCard(place))}
            </div>
          </section>
        )}

        {/* Bottom Simulated Data Notice */}
        <p className="text-xs text-[#7C7164] text-center pt-6 border-t border-[#DED5C7]">
          All entry estimates, opening hours, travel times, and accessibility notes are simulated
          local demo records created for planning preview — please verify live venue details before
          your visit.
        </p>
      </div>

      {/* Destination Detail View Modal */}
      <PlaceDetailModal
        place={activePlace}
        discoveryCategoryLabel={
          activePlace ? getDiscoveryCategoryForPlace(activePlace).label : undefined
        }
        isInDay={activePlace ? isInDay(activePlace.id) : false}
        hasActivePlan={hasActivePlan}
        isAddingBusy={isAddingBusy}
        groupSize={groupSize}
        isRaining={isRaining}
        onClose={() => setActivePlace(null)}
        onAddToDay={onAddToDay}
        onOpenItinerary={onOpenItinerary}
        onSelectNearby={(nearbyPlace) => setActivePlace(nearbyPlace)}
      />
    </div>
  );
};
