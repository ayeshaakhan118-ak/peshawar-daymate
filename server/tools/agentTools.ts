import { PESHAWAR_PLACES } from '../data/places.ts';
import { PESHAWAR_OFFERS } from '../data/offers.ts';
import { lookupTravelEstimate } from '../data/travelTimes.ts';
import type {
  DietaryOption,
  EvaluatedOffer,
  Offer,
  Place,
  PlaceCategory,
  PeshawarZone,
  TravelEstimate,
} from '../../src/shared/types.ts';

export const DEMO_REFERENCE_DATE = '2026-12-26';

export interface SearchPlacesArgs {
  interests?: PlaceCategory[];
  maxPricePerPersonPkr?: number;
  indoorOnly?: boolean;
  rainSafeOnly?: boolean;
  lowWalkingRequired?: boolean;
  wheelchairAccessible?: boolean;
  seatingAvailable?: boolean;
  kidFriendly?: boolean;
  dietaryPreferences?: DietaryOption[];
  openAtHour?: number;
  preferredZone?: PeshawarZone;
  excludePlaceIds?: string[];
  query?: string;
}

export interface SearchPlacesResult {
  dataSource: 'mock_local_dataset';
  isMockData: true;
  totalMatches: number;
  filtersApplied: SearchPlacesArgs;
  places: Array<{
    id: string;
    name: string;
    zone: PeshawarZone;
    neighborhood: string;
    category: PlaceCategory;
    indoorOutdoor: Place['indoorOutdoor'];
    rainSafe: boolean;
    estimatedPricePerPersonPkr: number;
    childDiscountPercent: number;
    seniorDiscountPercent: number;
    openingHour: number;
    closingHour: number;
    durationMinutes: number;
    kidFriendly: boolean;
    dietaryOptions: DietaryOption[];
    lowWalkingRequired: boolean;
    wheelchairAccessible: boolean;
    seatingAvailable: boolean;
    accessibilityNotes: string;
    highlights: string[];
  }>;
  emptyNotice?: string;
}

/**
 * Agent Tool 1: searchPlaces
 * Retrieves real records from the local Peshawar dataset matching interests,
 * budget, weather/indoor needs, accessibility, dietary options, and opening hours.
 * Never invents places when zero records match.
 */
export function searchPlaces(args: SearchPlacesArgs = {}): SearchPlacesResult {
  const excluded = new Set(args.excludePlaceIds ?? []);
  const interests = (args.interests ?? []).map((i) => i.toLowerCase());
  const dietary = (args.dietaryPreferences ?? []).map((d) => d.toLowerCase());
  const query = (args.query ?? '').trim().toLowerCase();

  const matches = PESHAWAR_PLACES.filter((place) => {
    if (excluded.has(place.id)) return false;

    if (args.indoorOnly && place.indoorOutdoor !== 'indoor') return false;
    if (args.rainSafeOnly && !place.rainSafe) return false;
    if (args.lowWalkingRequired && !place.accessibility.lowWalkingRequired) return false;
    if (args.wheelchairAccessible && !place.accessibility.wheelchairAccessible) return false;
    if (args.seatingAvailable && !place.accessibility.seatingAvailable) return false;
    if (args.kidFriendly && !place.kidFriendly) return false;
    if (args.preferredZone && place.zone !== args.preferredZone) return false;

    if (
      typeof args.maxPricePerPersonPkr === 'number' &&
      place.estimatedPricePerPersonPkr > args.maxPricePerPersonPkr
    ) {
      return false;
    }

    if (typeof args.openAtHour === 'number') {
      const hr = args.openAtHour;
      if (hr < place.openingHour || hr + 0.58 > place.closingHour) return false;
    }

    if (
      dietary.length > 0 &&
      place.category !== 'Museum & Culture' &&
      place.category !== 'Heritage' &&
      place.category !== 'Parks & Nature' &&
      place.category !== 'Bazaars & Crafts'
    ) {
      const hasAny = dietary.some((pref) =>
        place.dietaryOptions.map((d) => d.toLowerCase()).includes(pref)
      );
      if (!hasAny) return false;
    }

    if (interests.length > 0) {
      const catMatch = interests.includes(place.category.toLowerCase());
      const tagMatch = place.tags.some((t) =>
        interests.some((i) => i.includes(t.toLowerCase()) || t.toLowerCase().includes(i.split(' ')[0]))
      );
      if (!catMatch && !tagMatch) return false;
    }

    if (query) {
      const haystack = [
        place.name,
        place.neighborhood,
        place.zone,
        place.category,
        place.description,
        ...place.tags,
        ...place.highlights,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  matches.sort((a, b) => {
    if (a.rainSafe !== b.rainSafe) return a.rainSafe ? -1 : 1;
    if (a.accessibility.lowWalkingRequired !== b.accessibility.lowWalkingRequired) {
      return a.accessibility.lowWalkingRequired ? -1 : 1;
    }
    return a.estimatedPricePerPersonPkr - b.estimatedPricePerPersonPkr;
  });

  return {
    dataSource: 'mock_local_dataset',
    isMockData: true,
    totalMatches: matches.length,
    filtersApplied: args,
    places: matches.map((p) => ({
      id: p.id,
      name: p.name,
      zone: p.zone,
      neighborhood: p.neighborhood,
      category: p.category,
      indoorOutdoor: p.indoorOutdoor,
      rainSafe: p.rainSafe,
      estimatedPricePerPersonPkr: p.estimatedPricePerPersonPkr,
      childDiscountPercent: p.childDiscountPercent,
      seniorDiscountPercent: p.seniorDiscountPercent,
      openingHour: p.openingHour,
      closingHour: p.closingHour,
      durationMinutes: p.durationMinutes,
      kidFriendly: p.kidFriendly,
      dietaryOptions: p.dietaryOptions,
      lowWalkingRequired: p.accessibility.lowWalkingRequired,
      wheelchairAccessible: p.accessibility.wheelchairAccessible,
      seatingAvailable: p.accessibility.seatingAvailable,
      accessibilityNotes: p.accessibility.notes,
      highlights: p.highlights,
    })),
    emptyNotice:
      matches.length === 0
        ? 'No places in the local Peshawar dataset matched all filters. Relax a constraint (for example, remove zone or widen interests) rather than inventing a venue.'
        : undefined,
  };
}

/**
 * Single source-of-truth offer eligibility and savings evaluator.
 * Reused by both getAvailableOffers and deterministicEngine so displayed discounts
 * always match the exact offer record and never invent or double-count savings.
 */
export function evaluateSingleOffer(
  offer: Offer,
  context: {
    placeName?: string;
    groupSize?: number;
    estimatedSpendPkr?: number;
    visitHour?: number;
    referenceDate?: string;
    childSubtotalPkr?: number;
    childCount?: number;
    seniorSubtotalPkr?: number;
    seniorCount?: number;
  }
): EvaluatedOffer {
  const refDate = context.referenceDate ?? DEMO_REFERENCE_DATE;
  const reasons: string[] = [];

  if (offer.expiryDate < refDate) {
    reasons.push(`Expired on ${offer.expiryDate} (checked against ${refDate})`);
  }
  if (typeof context.groupSize === 'number' && context.groupSize < offer.minGroupSize) {
    reasons.push(`Requires group of ${offer.minGroupSize}+ (current: ${context.groupSize})`);
  }
  if (typeof context.estimatedSpendPkr === 'number' && context.estimatedSpendPkr < offer.minSpendPkr) {
    reasons.push(
      `Min spend Rs ${offer.minSpendPkr.toLocaleString()} not met (subtotal: Rs ${Math.round(context.estimatedSpendPkr).toLocaleString()})`
    );
  }
  if (typeof context.visitHour === 'number') {
    if (context.visitHour < offer.validFromHour || context.visitHour > offer.validUntilHour) {
      reasons.push(
        `Valid only ${formatHourCompact(offer.validFromHour)}–${formatHourCompact(offer.validUntilHour)} (arrival: ${formatHourCompact(context.visitHour)})`
      );
    }
  }

  let estimatedSavingsPkr = 0;
  if (reasons.length === 0 && typeof context.estimatedSpendPkr === 'number') {
    const subtotal = Math.max(0, Math.round(context.estimatedSpendPkr));
    if (offer.discountType === 'percent') {
      estimatedSavingsPkr = Math.round((subtotal * offer.discountValue) / 100);
    } else if (offer.discountType === 'flat_pkr') {
      estimatedSavingsPkr = Math.min(subtotal, offer.discountValue);
    } else if (offer.discountType === 'kids_free') {
      if ((context.childCount ?? 0) > 0 && (context.childSubtotalPkr ?? 0) > 0) {
        estimatedSavingsPkr = Math.round(context.childSubtotalPkr ?? 0);
      } else {
        reasons.push('No paying child tickets in group for kids-free waiver');
      }
    } else if (offer.discountType === 'senior_free') {
      if ((context.seniorCount ?? 0) > 0 && (context.seniorSubtotalPkr ?? 0) > 0) {
        estimatedSavingsPkr = Math.round(
          (context.seniorSubtotalPkr ?? 0) / Math.max(1, context.seniorCount ?? 1)
        );
      } else {
        reasons.push('No paying senior ticket in group for senior-free waiver');
      }
    }
  }

  const eligible = reasons.length === 0;
  return {
    ...offer,
    placeName: context.placeName ?? offer.placeId,
    eligible,
    rejectionReason: eligible ? undefined : reasons.join('; '),
    estimatedSavingsPkr: eligible && typeof context.estimatedSpendPkr === 'number' ? estimatedSavingsPkr : undefined,
    isMockData: true,
  };
}

export interface GetAvailableOffersArgs {
  placeIds?: string[];
  estimatedSpendPkr?: number;
  groupSize?: number;
  visitHour?: number;
  isRaining?: boolean;
  referenceDate?: string;
}

export interface GetAvailableOffersResult {
  dataSource: 'mock_local_dataset';
  isMockData: true;
  referenceDate: string;
  validCount: number;
  rejectedCount: number;
  validOffers: EvaluatedOffer[];
  rejectedOffers: EvaluatedOffer[];
  emptyNotice?: string;
}

/**
 * Agent Tool 2: getAvailableOffers
 * Retrieves and validates sample offers for expiry, minimum spend, group size, and time window.
 */
export function getAvailableOffers(args: GetAvailableOffersArgs = {}): GetAvailableOffersResult {
  const refDate = args.referenceDate ?? DEMO_REFERENCE_DATE;
  const placeFilter = args.placeIds && args.placeIds.length > 0 ? new Set(args.placeIds) : null;
  const placeById = new Map(PESHAWAR_PLACES.map((p) => [p.id, p]));

  const validOffers: EvaluatedOffer[] = [];
  const rejectedOffers: EvaluatedOffer[] = [];

  for (const offer of PESHAWAR_OFFERS) {
    if (placeFilter && !placeFilter.has(offer.placeId)) continue;
    const place = placeById.get(offer.placeId);
    const evaluated = evaluateSingleOffer(offer, {
      placeName: place?.name ?? offer.placeId,
      groupSize: args.groupSize,
      estimatedSpendPkr: args.estimatedSpendPkr,
      visitHour: args.visitHour,
      referenceDate: refDate,
      // When called standalone without composition breakdown, check general eligibility without rejecting kids/senior waivers prematurely
      childCount: offer.discountType === 'kids_free' && (args.groupSize ?? 0) >= 3 ? 1 : undefined,
      childSubtotalPkr: offer.discountType === 'kids_free' ? undefined : 0,
      seniorCount: offer.discountType === 'senior_free' && (args.groupSize ?? 0) >= 2 ? 1 : undefined,
      seniorSubtotalPkr: offer.discountType === 'senior_free' ? undefined : 0,
    });

    // Preserve standalone tool semantics when child/senior subtotals aren't supplied
    if (
      !evaluated.eligible &&
      typeof args.estimatedSpendPkr === 'number' &&
      (offer.discountType === 'kids_free' || offer.discountType === 'senior_free') &&
      evaluated.rejectionReason?.includes('No paying')
    ) {
      const baseCheck = evaluateSingleOffer(offer, {
        placeName: place?.name ?? offer.placeId,
        groupSize: args.groupSize,
        estimatedSpendPkr: args.estimatedSpendPkr,
        visitHour: args.visitHour,
        referenceDate: refDate,
      });
      if (baseCheck.rejectionReason && baseCheck.rejectionReason.includes('No paying')) {
        // Group meets spend/expiry/time/size; note condition instead of false rejection
        validOffers.push({
          ...offer,
          placeName: place?.name ?? offer.placeId,
          eligible: true,
          isMockData: true,
        });
        continue;
      }
    }

    if (evaluated.eligible) {
      validOffers.push(evaluated);
    } else {
      rejectedOffers.push(evaluated);
    }
  }

  if (args.isRaining) {
    validOffers.sort((a, b) => Number(Boolean(b.rainyDayBonus)) - Number(Boolean(a.rainyDayBonus)));
  }

  return {
    dataSource: 'mock_local_dataset',
    isMockData: true,
    referenceDate: refDate,
    validCount: validOffers.length,
    rejectedCount: rejectedOffers.length,
    validOffers,
    rejectedOffers,
    emptyNotice:
      validOffers.length === 0
        ? 'No eligible sample offers matched the requested venues and conditions.'
        : undefined,
  };
}

export interface EstimateTravelArgs {
  fromPlaceId?: string;
  toPlaceId?: string;
  fromZone?: PeshawarZone;
  toZone?: PeshawarZone;
  groupSize?: number;
  departureHour?: number;
  isRaining?: boolean;
}

/**
 * Agent Tool 3: estimateTravel
 * Retrieves illustrative zone-to-zone travel time, distance, and group-sized transport cost.
 */
export function estimateTravel(args: EstimateTravelArgs): TravelEstimate | { error: string } {
  const placeById = new Map(PESHAWAR_PLACES.map((p) => [p.id, p]));
  const fromPlace = args.fromPlaceId ? placeById.get(args.fromPlaceId) : undefined;
  const toPlace = args.toPlaceId ? placeById.get(args.toPlaceId) : undefined;

  const fromZone = fromPlace?.zone ?? args.fromZone;
  const toZone = toPlace?.zone ?? args.toZone;

  if (!fromZone || !toZone) {
    return { error: 'Please provide valid fromPlaceId/toPlaceId or fromZone/toZone values.' };
  }

  return lookupTravelEstimate({
    fromZone,
    toZone,
    fromPlaceId: fromPlace?.id,
    toPlaceId: toPlace?.id,
    fromPlaceName: fromPlace?.name,
    toPlaceName: toPlace?.name,
    groupSize: Math.max(1, Math.min(20, args.groupSize ?? 2)),
    departureHour: args.departureHour ?? 11,
    isRaining: Boolean(args.isRaining),
  });
}

export function getPlaceById(placeId: string): Place | undefined {
  return PESHAWAR_PLACES.find((p) => p.id === placeId);
}

export interface ValidateBudgetArgs {
  budgetPkr: number;
  placeIds: string[];
  adults?: number;
  children?: number;
  seniors?: number;
  groupSize?: number;
  startHour?: number;
  isRaining?: boolean;
  alreadySpentPkr?: number;
  originPlaceId?: string;
}

export interface ValidateBudgetResult {
  dataSource: 'deterministic_engine';
  isMockData: true;
  pricingConvention: string;
  budgetPkr: number;
  alreadySpentPkr: number;
  unknownPlaceIds: string[];
  stopBreakdown: Array<{
    placeId: string;
    placeName: string;
    grossCostPkr: number;
    ageDiscountSavingsPkr: number;
    appliedOfferLabel?: string;
    offerSavingsPkr: number;
    netStopCostPkr: number;
  }>;
  travelLegs: Array<{
    route: string;
    durationMinutes: number;
    rainBufferMinutes: number;
    estimatedTransportCostPkr: number;
  }>;
  grossActivitiesPkr: number;
  ageDiscountSavingsPkr: number;
  offerSavingsPkr: number;
  netActivitiesAndFoodPkr: number;
  transportCostPkr: number;
  projectedNewCostPkr: number;
  totalProjectedCostPkr: number;
  remainingBudgetPkr: number;
  withinBudget: boolean;
  overBudgetByPkr: number;
  warnings: string[];
}

/**
 * Agent Tool 4: validateBudget
 * Deterministically validates a candidate ordered list of placeIds against a PKR budget,
 * including age waivers, single-best eligible offers (never double-counted), and
 * zone-to-zone travel fares (with rain buffer when applicable).
 */
export function validateBudget(args: ValidateBudgetArgs): ValidateBudgetResult {
  const budgetPkr = Math.max(0, Math.round(Number(args.budgetPkr ?? 0)));
  const alreadySpentPkr = Math.max(0, Math.round(Number(args.alreadySpentPkr ?? 0)));
  const adults = Math.max(0, Math.round(Number(args.adults ?? args.groupSize ?? 2)));
  const children = Math.max(0, Math.round(Number(args.children ?? 0)));
  const seniors = Math.max(0, Math.round(Number(args.seniors ?? 0)));
  const totalGroup = Math.max(1, adults + children + seniors);
  const startHour = typeof args.startHour === 'number' && Number.isFinite(args.startHour) ? args.startHour : 10;
  const isRaining = Boolean(args.isRaining);

  const placeById = new Map(PESHAWAR_PLACES.map((p) => [p.id, p]));
  const unknownPlaceIds: string[] = [];
  const warnings: string[] = [];
  const stopBreakdown: ValidateBudgetResult['stopBreakdown'] = [];
  const travelLegs: ValidateBudgetResult['travelLegs'] = [];

  let grossActivitiesPkr = 0;
  let ageDiscountSavingsPkr = 0;
  let offerSavingsPkr = 0;
  let netActivitiesAndFoodPkr = 0;
  let transportCostPkr = 0;

  let cursorHour = startHour;
  let prevPlace: Place | undefined = args.originPlaceId ? placeById.get(args.originPlaceId) : undefined;

  for (const rawId of Array.isArray(args.placeIds) ? args.placeIds : []) {
    const place = placeById.get(rawId);
    if (!place) {
      unknownPlaceIds.push(rawId);
      continue;
    }

    if (prevPlace) {
      const travel = estimateTravel({
        fromPlaceId: prevPlace.id,
        toPlaceId: place.id,
        groupSize: totalGroup,
        departureHour: cursorHour,
        isRaining,
      });
      if (!('error' in travel)) {
        transportCostPkr += travel.estimatedTransportCostPkr;
        cursorHour += travel.durationMinutes / 60;
        travelLegs.push({
          route: `${prevPlace.name} → ${place.name}`,
          durationMinutes: travel.durationMinutes,
          rainBufferMinutes: travel.rainBufferMinutes,
          estimatedTransportCostPkr: travel.estimatedTransportCostPkr,
        });
      }
    }

    const unit = place.estimatedPricePerPersonPkr;
    const grossCostPkr = Math.round(unit * (adults + children + seniors));
    const adultCost = adults * unit;
    const childCost = children * unit * (1 - place.childDiscountPercent / 100);
    const seniorCost = seniors * unit * (1 - place.seniorDiscountPercent / 100);
    const afterAgeDiscountPkr = Math.round(adultCost + childCost + seniorCost);
    const stopAgeSavings = Math.max(0, grossCostPkr - afterAgeDiscountPkr);

    // Pick at most ONE best eligible offer (never stack or double-count)
    let bestSavings = 0;
    let bestLabel: string | undefined;
    for (const offer of PESHAWAR_OFFERS) {
      if (offer.placeId !== place.id) continue;
      const evaluated = evaluateSingleOffer(offer, {
        placeName: place.name,
        groupSize: totalGroup,
        estimatedSpendPkr: afterAgeDiscountPkr,
        visitHour: cursorHour,
        referenceDate: DEMO_REFERENCE_DATE,
        childSubtotalPkr: childCost,
        childCount: children,
        seniorSubtotalPkr: seniorCost,
        seniorCount: seniors,
      });
      const savings = evaluated.eligible ? Math.max(0, evaluated.estimatedSavingsPkr ?? 0) : 0;
      if (savings > bestSavings) {
        bestSavings = savings;
        bestLabel = offer.shortLabel;
      }
    }

    const netStopCostPkr = Math.max(0, afterAgeDiscountPkr - bestSavings);

    grossActivitiesPkr += grossCostPkr;
    ageDiscountSavingsPkr += stopAgeSavings;
    offerSavingsPkr += bestSavings;
    netActivitiesAndFoodPkr += netStopCostPkr;

    stopBreakdown.push({
      placeId: place.id,
      placeName: place.name,
      grossCostPkr,
      ageDiscountSavingsPkr: stopAgeSavings,
      appliedOfferLabel: bestLabel,
      offerSavingsPkr: bestSavings,
      netStopCostPkr,
    });

    if (cursorHour < place.openingHour || cursorHour + 0.5 > place.closingHour) {
      warnings.push(
        `${place.name} may be outside opening hours at ${formatHourCompact(cursorHour)} (open ${formatHourCompact(place.openingHour)}–${formatHourCompact(place.closingHour)}).`
      );
    }

    cursorHour += place.durationMinutes / 60;
    prevPlace = place;
  }

  if (unknownPlaceIds.length > 0) {
    warnings.push(`Ignored unknown place IDs: ${unknownPlaceIds.join(', ')}.`);
  }

  const projectedNewCostPkr = netActivitiesAndFoodPkr + transportCostPkr;
  const totalProjectedCostPkr = alreadySpentPkr + projectedNewCostPkr;
  const remainingBudgetPkr = budgetPkr - totalProjectedCostPkr;
  const withinBudget = remainingBudgetPkr >= 0;
  const overBudgetByPkr = withinBudget ? 0 : Math.abs(remainingBudgetPkr);

  if (!withinBudget) {
    warnings.push(
      `Over budget by Rs ${overBudgetByPkr.toLocaleString()} PKR. Replace a higher-cost venue or shorten cross-zone travel.`
    );
  }

  return {
    dataSource: 'deterministic_engine',
    isMockData: true,
    pricingConvention:
      'Net discounted pricing: Total = alreadySpent + activities & food (after age waivers and at most one valid offer per stop) + estimated transport.',
    budgetPkr,
    alreadySpentPkr,
    unknownPlaceIds,
    stopBreakdown,
    travelLegs,
    grossActivitiesPkr,
    ageDiscountSavingsPkr,
    offerSavingsPkr,
    netActivitiesAndFoodPkr,
    transportCostPkr,
    projectedNewCostPkr,
    totalProjectedCostPkr,
    remainingBudgetPkr,
    withinBudget,
    overBudgetByPkr,
    warnings,
  };
}

export function formatHourCompact(hour: number): string {
  const whole = Math.floor(hour);
  const mins = Math.round((hour - whole) * 60);
  const period = whole >= 12 ? 'PM' : 'AM';
  const display12 = whole % 12 === 0 ? 12 : whole % 12;
  return `${display12}:${mins.toString().padStart(2, '0')} ${period}`;
}
