import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  ArrowRight,
  CalendarPlus,
  Car,
  Check,
  Clock,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Sparkles,
  Umbrella,
  X,
} from 'lucide-react';
import type { Place, TravelEstimate } from '../shared/types.ts';
import { resolvePlacePhoto } from '../utils/editorialMedia.ts';
import { EditorialImage } from './EditorialImage.tsx';

export interface NearbyPlaceItem {
  place: Place;
  distanceKm: number;
  durationMinutes: number;
  estimatedTransportCostPkr: number;
  recommendedMode: TravelEstimate['recommendedMode'];
  sameZone: boolean;
  isIllustrative: true;
}

interface PlaceDetailModalProps {
  place: Place | null;
  discoveryCategoryLabel?: string;
  isInDay: boolean;
  hasActivePlan: boolean;
  isAddingBusy?: boolean;
  groupSize?: number;
  isRaining?: boolean;
  onClose: () => void;
  onAddToDay: (place: Place) => void;
  onOpenItinerary?: () => void;
  onSelectNearby: (place: Place) => void;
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

function ModeIcon({ mode }: { mode: TravelEstimate['recommendedMode'] }) {
  if (mode === 'Short Walk / Drop-off') {
    return <Footprints className="w-3 h-3 shrink-0" aria-hidden="true" />;
  }
  if (mode === 'Rickshaw' || mode === 'Two Rickshaws') {
    return <Navigation className="w-3 h-3 shrink-0" aria-hidden="true" />;
  }
  return <Car className="w-3 h-3 shrink-0" aria-hidden="true" />;
}

export const PlaceDetailModal: React.FC<PlaceDetailModalProps> = ({
  place,
  discoveryCategoryLabel,
  isInDay,
  hasActivePlan,
  isAddingBusy = false,
  groupSize = 2,
  isRaining = false,
  onClose,
  onAddToDay,
  onOpenItinerary,
  onSelectNearby,
}) => {
  const [nearby, setNearby] = useState<NearbyPlaceItem[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);

  useEffect(() => {
    if (!place) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [place, onClose]);

  useEffect(() => {
    if (!place) {
      setNearby([]);
      return;
    }

    let cancelled = false;
    setNearbyLoading(true);
    setNearbyError(null);

    fetch(
      `/api/places/${encodeURIComponent(place.id)}/nearby?groupSize=${encodeURIComponent(
        groupSize
      )}&isRaining=${isRaining ? 'true' : 'false'}&limit=4`
    )
      .then(async (res) => {
        const contentType = res.headers.get('content-type') ?? '';
        const text = await res.text();
        let data: { nearby?: NearbyPlaceItem[]; error?: string } | null = null;
        if (text.trim()) {
          try {
            data = JSON.parse(text) as { nearby?: NearbyPlaceItem[]; error?: string };
          } catch {
            throw new Error(`Unexpected response from server (${res.status}).`);
          }
        }
        if (!res.ok) {
          throw new Error(data?.error || 'Could not load nearby destinations.');
        }
        if (!contentType.toLowerCase().includes('application/json') || !data) {
          throw new Error('Could not load nearby destinations.');
        }
        if (!cancelled) {
          setNearby(Array.isArray(data.nearby) ? data.nearby : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNearbyError(err instanceof Error ? err.message : 'Unable to load nearby places.');
          setNearby([]);
        }
      })
      .finally(() => {
        if (!cancelled) setNearbyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [place, groupSize, isRaining]);

  if (!place) return null;

  const photo = resolvePlacePhoto({
    id: place.id,
    name: place.name,
    category: place.category,
  });

  const hasAgeDiscounts = place.childDiscountPercent > 0 || place.seniorDiscountPercent > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#151F1B]/70 backdrop-blur-[2px] p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="place-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF6F0] border border-[#DED5C7] w-full max-w-4xl max-h-[92vh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Scrollable Editorial Magazine Body */}
        <div className="overflow-y-auto flex-1">
          {/* Large Photographic Masthead */}
          <div className="relative aspect-[16/10] sm:aspect-[21/10] bg-[#E8DED0] overflow-hidden">
            <EditorialImage
              photo={photo}
              fallbackTitle={place.name}
              fallbackCategory={place.category}
              priority
            />
            <div
              className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#151F1B]/75 via-[#151F1B]/25 to-transparent pointer-events-none"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close destination details"
              className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-[#FAF6F0]/92 hover:bg-[#FFFDF9] text-[#1E1A16] flex items-center justify-center border border-[#DED5C7] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="absolute bottom-4 left-5 right-5 sm:left-8 sm:right-8 text-[#FAF6F0]">
              <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#E6CFA0]">
                {discoveryCategoryLabel ? `${discoveryCategoryLabel} · ` : ''}
                {place.category} · {place.zone}
              </p>
              <h2
                id="place-detail-title"
                className="font-display text-2xl sm:text-4xl font-medium leading-tight mt-1 text-balance drop-shadow-sm"
              >
                {place.name}
              </h2>
            </div>
          </div>

          {/* Photo Attribution Line (never hidden, honest Wikimedia Commons credit) */}
          {photo && (
            <div className="px-5 sm:px-8 py-2.5 bg-[#F3ECE1] border-b border-[#DED5C7] text-[11px] text-[#5A5147] flex flex-wrap items-center justify-between gap-2">
              <span>
                {photo.isExactLocation
                  ? 'Verified photograph: '
                  : 'Illustrative cultural/dish photograph: '}
                <a
                  href={photo.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#C9B99F] hover:text-[#164236]"
                >
                  {photo.subject}
                </a>{' '}
                by {photo.photographer} (
                {photo.licenseUrl ? (
                  <a
                    href={photo.licenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[#C9B99F] hover:text-[#164236]"
                  >
                    {photo.license}
                  </a>
                ) : (
                  photo.license
                )}
                )
              </span>
              <span className="text-[#7C7164]">Demo record · Not live data</span>
            </div>
          )}

          {/* Main Content Columns */}
          <div className="p-5 sm:p-8 space-y-8">
            {/* Key Practical Facts Grid — strictly from dataset */}
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#DED5C7] border border-[#DED5C7] text-xs">
              <div className="bg-[#FFFDF9] p-4 space-y-1">
                <dt className="inline-flex items-center gap-1.5 text-[#7C7164]">
                  <MapPin className="w-3.5 h-3.5 text-[#9E4A32]" aria-hidden="true" />
                  <span>Location</span>
                </dt>
                <dd className="font-medium text-[#1E1A16] leading-snug">{place.neighborhood}</dd>
                <dd className="text-[11px] text-[#7C7164]">{place.zone}, Peshawar</dd>
              </div>

              <div className="bg-[#FFFDF9] p-4 space-y-1">
                <dt className="inline-flex items-center gap-1.5 text-[#7C7164]">
                  <Clock className="w-3.5 h-3.5 text-[#9A6E26]" aria-hidden="true" />
                  <span>Est. visit duration</span>
                </dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#1E1A16]">
                  {formatDuration(place.durationMinutes)}
                </dd>
                <dd className="text-[11px] text-[#7C7164] capitalize">
                  {place.indoorOutdoor} setting
                </dd>
              </div>

              <div className="bg-[#FFFDF9] p-4 space-y-1">
                <dt className="text-[#7C7164]">Est. entry / spend</dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#164236]">
                  {place.estimatedPricePerPersonPkr === 0
                    ? 'Free entry'
                    : `Rs ${place.estimatedPricePerPersonPkr.toLocaleString()} / person`}
                </dd>
                <dd className="text-[11px] text-[#7C7164]">
                  {hasAgeDiscounts
                    ? `Child ${place.childDiscountPercent}% · Senior ${place.seniorDiscountPercent}% off`
                    : place.estimatedPricePerPersonPkr === 0
                    ? 'No ticket fee listed'
                    : 'Standard demo rate'}
                </dd>
              </div>

              <div className="bg-[#FFFDF9] p-4 space-y-1">
                <dt className="text-[#7C7164]">Demo opening hours</dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#1E1A16]">
                  {formatHour(place.openingHour)} – {formatHour(place.closingHour)}
                </dd>
                <dd className="text-[11px] text-[#7C7164]">Simulated schedule</dd>
              </div>
            </dl>

            {/* Story, Significance & Highlights */}
            <div className="grid md:grid-cols-12 gap-7 items-start">
              <div className="md:col-span-7 space-y-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#9A6E26]">
                    Overview &amp; Significance
                  </p>
                  <p className="font-display text-lg sm:text-[19px] text-[#1E1A16] leading-relaxed">
                    {place.description}
                  </p>
                </div>

                {place.highlights.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold text-[#164236] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Notable highlights</span>
                    </p>
                    <ul className="space-y-1.5 text-sm text-[#5A5147]">
                      {place.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-[#9A6E26] mt-0.5" aria-hidden="true">
                            ·
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {place.dietaryOptions.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <p className="text-xs font-semibold text-[#5A5147]">Dietary suitability</p>
                    <p className="text-xs text-[#1E1A16] capitalize">
                      {place.dietaryOptions.map((d) => d.replace(/-/g, ' ')).join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              {/* Accessibility & Weather Suitability Panel */}
              <aside className="md:col-span-5 bg-[#F3ECE1] border border-[#DED5C7] p-5 space-y-4 jali-lattice">
                <div className="flex items-center gap-2 border-b border-[#D8CCB6] pb-2.5">
                  <Accessibility className="w-4 h-4 text-[#164236]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-medium text-[#1E1A16]">
                    Accessibility &amp; Comfort
                  </h3>
                </div>

                <ul className="space-y-2 text-xs text-[#1E1A16]">
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[#5A5147]">Wheelchair access</span>
                    <span
                      className={`font-medium ${
                        place.accessibility.wheelchairAccessible
                          ? 'text-[#164236]'
                          : 'text-[#7C7164]'
                      }`}
                    >
                      {place.accessibility.wheelchairAccessible ? 'Accessible' : 'Limited / No'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[#5A5147]">Walking load</span>
                    <span className="font-medium text-[#1E1A16]">
                      {place.accessibility.lowWalkingRequired ? 'Low walking' : 'Moderate walking'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[#5A5147]">Seating available</span>
                    <span className="font-medium text-[#1E1A16]">
                      {place.accessibility.seatingAvailable ? 'Yes' : 'Limited'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[#5A5147]">Ramp / elevator</span>
                    <span className="font-medium text-[#1E1A16]">
                      {place.accessibility.elevatorOrRamp ? 'Available' : 'Not listed'}
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[#5A5147] inline-flex items-center gap-1">
                      <Umbrella className="w-3 h-3" aria-hidden="true" />
                      <span>Weather cover</span>
                    </span>
                    <span
                      className={`font-medium ${
                        place.rainSafe ? 'text-[#164236]' : 'text-[#9E4A32]'
                      }`}
                    >
                      {place.rainSafe ? 'Rain-safe' : 'Outdoor exposed'}
                    </span>
                  </li>
                </ul>

                <p className="text-xs text-[#5A5147] leading-relaxed pt-3 border-t border-[#D8CCB6]">
                  {place.accessibility.notes}
                </p>
              </aside>
            </div>

            {/* Nearby Destinations (fetched from mock_travel_matrix) */}
            <section className="pt-6 border-t border-[#DED5C7] space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-medium text-[#1E1A16]">
                  Nearby destinations
                </h3>
                <span className="text-[11px] text-[#7C7164]">
                  Illustrative travel estimates from {place.zone}
                </span>
              </div>

              {nearbyLoading && (
                <div className="flex items-center gap-2 text-xs text-[#5A5147] py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-[#164236]" aria-hidden="true" />
                  <span>Calculating nearby stops...</span>
                </div>
              )}

              {nearbyError && <p className="text-xs text-[#9E4A32]">{nearbyError}</p>}

              {!nearbyLoading && !nearbyError && nearby.length > 0 && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {nearby.map((item) => {
                    const thumb = resolvePlacePhoto({
                      id: item.place.id,
                      name: item.place.name,
                      category: item.place.category,
                    });
                    return (
                      <button
                        key={item.place.id}
                        type="button"
                        onClick={() => onSelectNearby(item.place)}
                        className="group text-left bg-[#FFFDF9] border border-[#DED5C7] hover:border-[#164236] transition-colors overflow-hidden flex flex-col cursor-pointer"
                      >
                        <div className="aspect-[16/10] bg-[#E8DED0] overflow-hidden w-full">
                          <EditorialImage
                            photo={thumb}
                            fallbackTitle={item.place.name}
                            fallbackCategory={item.place.category}
                          />
                        </div>
                        <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-[10px] font-medium text-[#9A6E26] truncate">
                              {item.sameZone ? `Same zone · ${item.place.zone}` : item.place.zone}
                            </p>
                            <p className="font-display text-sm font-medium text-[#1E1A16] group-hover:text-[#164236] leading-snug line-clamp-2 mt-0.5">
                              {item.place.name}
                            </p>
                          </div>
                          <p className="font-mono tabular-nums text-[10px] text-[#5A5147] inline-flex items-center gap-1 pt-1.5">
                            <ModeIcon mode={item.recommendedMode} />
                            <span>
                              ~{item.durationMinutes} min · {item.distanceKm.toFixed(1)} km
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Sticky Editorial Action Bar */}
        <div className="px-5 sm:px-8 py-4 bg-[#FFFDF9] border-t border-[#DED5C7] flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#7C7164] max-w-sm">
            Illustrative demo data: prices, opening hours, travel times, and accessibility notes
            are not verified live.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            {isInDay && hasActivePlan && onOpenItinerary && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenItinerary();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-[13px] font-medium text-[#164236] bg-[#E9F0EC] hover:bg-[#DCE7E1] border border-[#BBD0C6] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>View in My Day</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              disabled={isAddingBusy}
              onClick={() => onAddToDay(place)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-[13px] font-semibold rounded-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 ${
                isInDay
                  ? 'bg-[#E9F0EC] text-[#164236] border border-[#BBD0C6] hover:bg-[#DCE7E1]'
                  : 'bg-[#164236] hover:bg-[#0F3229] text-[#FAF6F0]'
              }`}
            >
              {isAddingBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : isInDay ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {isInDay
                  ? hasActivePlan
                    ? 'Already in your day'
                    : 'Added to shortlist'
                  : 'Add to My Day'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
