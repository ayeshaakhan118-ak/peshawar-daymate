import { PESHAWAR_PLACES } from '../data/places.ts';
import {
  DEMO_REFERENCE_DATE,
  estimateTravel,
  evaluateSingleOffer,
  formatHourCompact,
} from '../tools/agentTools.ts';
import { PESHAWAR_OFFERS } from '../data/offers.ts';
import type {
  AppliedOfferRecord,
  BudgetBreakdown,
  ComparisonSummary,
  ConsistencyAudit,
  ConsistencyCheckItem,
  GroupComposition,
  ItineraryOption,
  ItineraryStop,
  Place,
  ReplanChangeSummary,
  ScheduleValidation,
  SpendingDistributionItem,
  TravelEstimate,
  TripRequest,
} from '../../src/shared/types.ts';

export const PRICING_CONVENTION =
  'Net discounted pricing: Total = Activities & Dining (after place age waivers and at most one valid offer per stop) + Estimated Local Transport.';

export function parseTimeToHour(timeStr: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return 10;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return h + m / 60;
}

export function hourToTimeString(hour: number): string {
  const clamped = Math.max(0, Math.min(23.99, hour));
  const totalMinutes = Math.round(clamped * 60);
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function calculateGroupStopPricing(
  place: Place,
  group: GroupComposition,
  visitHour: number
): {
  grossCostPkr: number;
  afterAgeDiscountPkr: number;
  ageDiscountSavingsPkr: number;
  appliedOffer: AppliedOfferRecord | null;
  rejectedOffersAtVenue: Array<{ id: string; title: string; reason: string }>;
  finalCostPkr: number;
} {
  const unit = place.estimatedPricePerPersonPkr;
  const adultCount = Math.max(0, group.adults);
  const childCount = Math.max(0, group.children);
  const seniorCount = Math.max(0, group.seniors);

  const grossCostPkr = Math.round(unit * (adultCount + childCount + seniorCount));
  const adultCost = adultCount * unit;
  const childCost = childCount * unit * (1 - place.childDiscountPercent / 100);
  const seniorCost = seniorCount * unit * (1 - place.seniorDiscountPercent / 100);
  const afterAgeDiscountPkr = Math.round(adultCost + childCost + seniorCost);
  const ageDiscountSavingsPkr = Math.max(0, grossCostPkr - afterAgeDiscountPkr);

  let bestOffer: AppliedOfferRecord | null = null;
  let bestSavings = 0;
  const rejectedOffersAtVenue: Array<{ id: string; title: string; reason: string }> = [];

  for (const offer of PESHAWAR_OFFERS) {
    if (offer.placeId !== place.id) continue;

    const evaluated = evaluateSingleOffer(offer, {
      placeName: place.name,
      groupSize: group.total,
      estimatedSpendPkr: afterAgeDiscountPkr,
      visitHour,
      referenceDate: DEMO_REFERENCE_DATE,
      childSubtotalPkr: childCost,
      childCount,
      seniorSubtotalPkr: seniorCost,
      seniorCount,
    });

    if (!evaluated.eligible) {
      rejectedOffersAtVenue.push({
        id: offer.id,
        title: offer.title,
        reason: evaluated.rejectionReason ?? 'Conditions not met',
      });
      continue;
    }

    const savings = Math.max(0, evaluated.estimatedSavingsPkr ?? 0);
    if (savings > bestSavings) {
      // If replacing a smaller eligible offer, note why it wasn't stacked
      if (bestOffer) {
        rejectedOffersAtVenue.push({
          id: bestOffer.id,
          title: bestOffer.title,
          reason: `Not stacked — ${offer.title} (-Rs ${savings.toLocaleString()}) provides larger savings.`,
        });
      }
      bestSavings = savings;
      bestOffer = {
        id: offer.id,
        title: offer.title,
        shortLabel: offer.shortLabel,
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        minSpendPkr: offer.minSpendPkr,
        minGroupSize: offer.minGroupSize,
        validWindow: `${formatHourCompact(offer.validFromHour)}–${formatHourCompact(offer.validUntilHour)}`,
        expiryDate: offer.expiryDate,
        savingsPkr: savings,
        conditions: offer.conditions,
        eligibleSubtotalCheckedPkr: afterAgeDiscountPkr,
      };
    } else {
      rejectedOffersAtVenue.push({
        id: offer.id,
        title: offer.title,
        reason:
          savings === 0
            ? 'Applicable subtotal or ticket waiver equals Rs 0 after place discounts.'
            : `Not stacked — another eligible offer saves more (one offer max per stop).`,
      });
    }
  }

  return {
    grossCostPkr,
    afterAgeDiscountPkr,
    ageDiscountSavingsPkr,
    appliedOffer: bestOffer,
    rejectedOffersAtVenue,
    finalCostPkr: Math.max(0, afterAgeDiscountPkr - bestSavings),
  };
}

export interface RawStopSelection {
  placeId: string;
  reasonSelected: string;
  durationMinutesOverride?: number;
  status?: ItineraryStop['status'];
}

export function runFinalConsistencyAudit(
  option: Omit<ItineraryOption, 'audit'>,
  tripRequest: TripRequest,
  context?: {
    isReplan?: boolean;
    completedStopIds?: string[];
    disruptedStopId?: string;
    isRaining?: boolean;
  }
): ConsistencyAudit {
  const checks: ConsistencyCheckItem[] = [];
  const placeById = new Map(PESHAWAR_PLACES.map((p) => [p.id, p]));
  const isRaining = Boolean(context?.isRaining ?? tripRequest.isRaining);

  // 1. Budget arithmetic
  const sumGross = option.stops.reduce((acc, s) => acc + s.baseCostPkr, 0);
  const sumAgeDisc = option.stops.reduce((acc, s) => acc + s.childSeniorDiscountPkr, 0);
  const sumOfferDisc = option.stops.reduce((acc, s) => acc + (s.appliedOffer?.savingsPkr ?? 0), 0);
  const sumActivitiesNet = option.stops.reduce((acc, s) => acc + s.finalCostPkr, 0);
  const sumTransport = option.stops.reduce(
    (acc, s) => acc + (s.travelFromPrevious?.estimatedTransportCostPkr ?? 0),
    0
  );
  const expectedNet = sumGross - sumAgeDisc - sumOfferDisc;
  const expectedTotal = sumActivitiesNet + sumTransport;
  const expectedRemaining = tripRequest.budgetPkr - expectedTotal;
  const expectedPerPerson = Math.round(expectedTotal / Math.max(1, tripRequest.group.total));

  const budgetMathOk =
    sumGross === option.budget.grossBeforeSavingsPkr &&
    sumAgeDisc === option.budget.ageDiscountSavingsPkr &&
    sumOfferDisc === option.budget.offerSavingsPkr &&
    option.budget.totalSavingsPkr === sumAgeDisc + sumOfferDisc &&
    option.budget.activitiesCostPkr + option.budget.foodAndTeaCostPkr ===
      option.budget.activitiesAndFoodCostPkr &&
    sumActivitiesNet === expectedNet &&
    sumActivitiesNet === option.budget.activitiesAndFoodCostPkr &&
    sumTransport === option.budget.transportCostPkr &&
    expectedTotal === option.budget.totalSpentPkr &&
    expectedPerPerson === option.budget.perPersonCostPkr &&
    expectedRemaining === option.budget.remainingBudgetPkr;

  checks.push({
    id: 'budget-arithmetic',
    label: 'Budget totals & no double counting',
    status: budgetMathOk ? 'pass' : 'fail',
    detail: budgetMathOk
      ? `Rs ${sumGross.toLocaleString()} gross - Rs ${sumAgeDisc.toLocaleString()} age waivers - Rs ${sumOfferDisc.toLocaleString()} offers = Rs ${sumActivitiesNet.toLocaleString()} + Rs ${sumTransport.toLocaleString()} transport = Rs ${expectedTotal.toLocaleString()}.`
      : 'Mismatch detected between stop line items and summary budget totals.',
  });

  // 2. Completed vs future split
  const splitSum = option.budget.completedSpentPkr + option.budget.futureSpentPkr;
  const splitOk =
    splitSum === option.budget.totalSpentPkr &&
    option.budget.completedActivitiesCostPkr + option.budget.completedTransportCostPkr ===
      option.budget.completedSpentPkr &&
    option.budget.futureActivitiesCostPkr + option.budget.futureTransportCostPkr ===
      option.budget.futureSpentPkr;

  checks.push({
    id: 'completed-future-split',
    label: 'Completed vs. future spend split',
    status: splitOk ? 'pass' : 'fail',
    detail: `Completed Rs ${option.budget.completedSpentPkr.toLocaleString()} + Future Rs ${option.budget.futureSpentPkr.toLocaleString()} = Rs ${splitSum.toLocaleString()}.`,
  });

  // 3. Offer record & eligibility parity
  const offerIssues: string[] = [];
  for (const s of option.stops) {
    if (!s.appliedOffer) continue;
    const rawOffer = PESHAWAR_OFFERS.find((o) => o.id === s.appliedOffer!.id);
    const place = placeById.get(s.placeId);
    if (!rawOffer || rawOffer.placeId !== s.placeId) {
      offerIssues.push(`${s.placeName}: unknown offer ID ${s.appliedOffer.id}`);
      continue;
    }
    if (!place) continue;
    const adultCount = Math.max(0, tripRequest.group.adults);
    const childCount = Math.max(0, tripRequest.group.children);
    const seniorCount = Math.max(0, tripRequest.group.seniors);
    const unit = place.estimatedPricePerPersonPkr;
    const childCost = childCount * unit * (1 - place.childDiscountPercent / 100);
    const seniorCost = seniorCount * unit * (1 - place.seniorDiscountPercent / 100);
    const afterAge = Math.round(adultCount * unit + childCost + seniorCost);

    const recheck = evaluateSingleOffer(rawOffer, {
      placeName: place.name,
      groupSize: tripRequest.group.total,
      estimatedSpendPkr: afterAge,
      visitHour: s.arrivalHour,
      referenceDate: DEMO_REFERENCE_DATE,
      childSubtotalPkr: childCost,
      childCount,
      seniorSubtotalPkr: seniorCost,
      seniorCount,
    });
    if (!recheck.eligible || (recheck.estimatedSavingsPkr ?? 0) !== s.appliedOffer.savingsPkr) {
      offerIssues.push(
        `${s.placeName}: offer ${rawOffer.title} mismatch (${recheck.rejectionReason ?? `expected Rs ${recheck.estimatedSavingsPkr}`})`
      );
    }
  }

  checks.push({
    id: 'offer-eligibility',
    label: 'Offer eligibility & exact discount match',
    status: offerIssues.length === 0 ? 'pass' : 'fail',
    detail:
      offerIssues.length === 0
        ? `All ${option.stops.filter((s) => s.appliedOffer).length} applied offer(s) match dataset records, validity, spend, group size, and time window.`
        : offerIssues.join('; '),
  });

  // 4. Travel estimate parity & zero dangling legs
  const travelIssues: string[] = [];
  for (let i = 0; i < option.stops.length; i++) {
    const stop = option.stops[i];
    if (i === 0) {
      if (stop.travelFromPrevious !== null) {
        travelIssues.push(`First stop ${stop.placeName} should not have a prior travel leg.`);
      }
      continue;
    }
    const prev = option.stops[i - 1];
    const leg = stop.travelFromPrevious;
    if (!leg) {
      travelIssues.push(`Missing travel leg between ${prev.placeName} and ${stop.placeName}.`);
      continue;
    }
    if (leg.fromPlaceId && leg.fromPlaceId !== prev.placeId) {
      travelIssues.push(
        `Stale travel leg: ${stop.placeName} lists origin ${leg.fromPlaceName ?? leg.fromPlaceId} instead of ${prev.placeName}.`
      );
    }
    const bufferSum = leg.baseDurationMinutes + leg.peakBufferMinutes + leg.rainBufferMinutes;
    if (bufferSum !== leg.durationMinutes) {
      travelIssues.push(
        `Travel buffer math mismatch on ${prev.placeName} → ${stop.placeName} (${bufferSum} vs ${leg.durationMinutes}).`
      );
    }
    // Only strictly compare rain flags on future/replanned stops (preserved morning stops may have been dry before midday rain)
    if (stop.status !== 'preserved') {
      const recheckLeg = estimateTravel({
        fromPlaceId: prev.placeId,
        toPlaceId: stop.placeId,
        groupSize: tripRequest.group.total,
        departureHour: leg.departureHour,
        isRaining,
      });
      if ('error' in recheckLeg) {
        travelIssues.push(`Unable to verify leg to ${stop.placeName}.`);
      } else if (
        recheckLeg.durationMinutes !== leg.durationMinutes ||
        recheckLeg.estimatedTransportCostPkr !== leg.estimatedTransportCostPkr
      ) {
        travelIssues.push(
          `Leg ${prev.placeName} → ${stop.placeName} differs from estimateTravel (${leg.durationMinutes}m/Rs${leg.estimatedTransportCostPkr} vs ${recheckLeg.durationMinutes}m/Rs${recheckLeg.estimatedTransportCostPkr}).`
        );
      }
    }
  }

  checks.push({
    id: 'travel-consistency',
    label: 'Travel time & fare consistency',
    status: travelIssues.length === 0 ? 'pass' : 'fail',
    detail:
      travelIssues.length === 0
        ? `All ${Math.max(0, option.stops.length - 1)} travel leg(s) match estimateTravel with exact base, peak, and rain-delay buffers.`
        : travelIssues.join('; '),
  });

  // 5. Schedule order & opening hours
  const scheduleIssues: string[] = [];
  for (let i = 0; i < option.stops.length; i++) {
    const s = option.stops[i];
    if (i > 0 && s.arrivalHour + 0.02 < option.stops[i - 1].departureHour) {
      scheduleIssues.push(`${s.placeName} overlaps with ${option.stops[i - 1].placeName}.`);
    }
  }
  const hasOpeningIssues = option.validation.issues.length > 0;
  checks.push({
    id: 'schedule-hours',
    label: 'Schedule order & budget ceiling',
    status:
      scheduleIssues.length > 0 || !option.budget.withinBudget
        ? 'fail'
        : hasOpeningIssues || option.validation.warnings.length > 0
        ? 'warning'
        : 'pass',
    detail:
      scheduleIssues.length > 0
        ? scheduleIssues.join('; ')
        : !option.budget.withinBudget
        ? `Over budget by Rs ${Math.abs(option.budget.remainingBudgetPkr).toLocaleString()}.`
        : hasOpeningIssues
        ? option.validation.issues.join('; ')
        : option.validation.warnings.length > 0
        ? option.validation.warnings.join('; ')
        : `Sequential ${option.validation.startsAt}–${option.validation.endsAt} timeline within budget and demo opening hours.`,
  });

  // 6. Replan integrity (if applicable)
  if (context?.isReplan) {
    const replanIssues: string[] = [];
    const presentIds = new Set(option.stops.map((s) => s.placeId));
    for (const cid of context.completedStopIds ?? []) {
      if (!presentIds.has(cid)) {
        replanIssues.push(`Completed stop ${cid} was not preserved.`);
      }
    }
    if (context.disruptedStopId && presentIds.has(context.disruptedStopId)) {
      replanIssues.push(`Disrupted/closed stop ${context.disruptedStopId} is still present.`);
    }
    if (isRaining) {
      for (const s of option.stops) {
        if (s.status !== 'preserved' && !s.rainSafe) {
          replanIssues.push(`Exposed outdoor stop ${s.placeName} remained during rain.`);
        }
      }
    }
    checks.push({
      id: 'replan-integrity',
      label: 'Replan preservation & rain safety',
      status: replanIssues.length === 0 ? 'pass' : 'fail',
      detail:
        replanIssues.length === 0
          ? `Preserved ${(context.completedStopIds ?? []).length} completed stop(s), removed closed venue, and confirmed all new afternoon stops are indoor rain-safe.`
          : replanIssues.join('; '),
    });
  }

  const passed = checks.every((c) => c.status !== 'fail');
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;

  return {
    passed,
    checkedAt: new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
    summary: passed
      ? warningCount > 0
        ? `Passed all arithmetic, offer, and travel checks with ${warningCount} scheduling note(s).`
        : 'Passed all budget, offer, travel, and schedule consistency checks.'
      : `${failCount} consistency check(s) require attention before finalizing.`,
    checks,
  };
}

const FOOD_AND_TEA_CATEGORIES = new Set(['Traditional Food', 'Cafe & Tea']);

function applyLargestRemainder(
  items: Array<{ amountPkr: number; exactShare: number; sharePercent: number }>,
  total: number
) {
  if (total <= 0 || items.length === 0) return;
  let remainder = 100 - items.reduce((sum, item) => sum + item.sharePercent, 0);
  const byFraction = [...items].sort(
    (a, b) => (b.exactShare - b.sharePercent) - (a.exactShare - a.sharePercent)
  );
  for (let i = 0; i < byFraction.length && remainder > 0; i++) {
    byFraction[i].sharePercent += 1;
    remainder -= 1;
  }
}

export function computeBudgetBreakdown(
  stops: ItineraryStop[],
  tripRequest: TripRequest
): BudgetBreakdown {
  let grossBeforeSavingsPkr = 0;
  let grossActivitiesCostPkr = 0;
  let grossFoodAndTeaCostPkr = 0;
  let ageDiscountSavingsPkr = 0;
  let offerSavingsPkr = 0;
  let activitiesCostPkr = 0;
  let foodAndTeaCostPkr = 0;
  let transportCostPkr = 0;

  let completedActivitiesCostPkr = 0;
  let completedTransportCostPkr = 0;
  let futureActivitiesCostPkr = 0;
  let futureTransportCostPkr = 0;

  const categoryTotals = new Map<string, number>();

  for (const s of stops) {
    const legCost = s.travelFromPrevious?.estimatedTransportCostPkr ?? 0;
    const isFood = FOOD_AND_TEA_CATEGORIES.has(s.category);

    grossBeforeSavingsPkr += s.baseCostPkr;
    if (isFood) {
      grossFoodAndTeaCostPkr += s.baseCostPkr;
      foodAndTeaCostPkr += s.finalCostPkr;
    } else {
      grossActivitiesCostPkr += s.baseCostPkr;
      activitiesCostPkr += s.finalCostPkr;
    }

    ageDiscountSavingsPkr += s.childSeniorDiscountPkr;
    offerSavingsPkr += s.appliedOffer?.savingsPkr ?? 0;
    transportCostPkr += legCost;

    if (s.status === 'preserved' || s.status === 'completed') {
      completedActivitiesCostPkr += s.finalCostPkr;
      completedTransportCostPkr += legCost;
    } else {
      futureActivitiesCostPkr += s.finalCostPkr;
      futureTransportCostPkr += legCost;
    }

    categoryTotals.set(s.category, (categoryTotals.get(s.category) ?? 0) + s.finalCostPkr);
  }

  if (transportCostPkr > 0) {
    categoryTotals.set('Local Transport', transportCostPkr);
  }

  const totalSavingsPkr = ageDiscountSavingsPkr + offerSavingsPkr;
  const activitiesAndFoodCostPkr = activitiesCostPkr + foodAndTeaCostPkr;
  const totalSpentPkr = activitiesAndFoodCostPkr + transportCostPkr;
  const perPersonCostPkr = Math.round(totalSpentPkr / Math.max(1, tripRequest.group.total));
  const completedSpentPkr = completedActivitiesCostPkr + completedTransportCostPkr;
  const futureSpentPkr = futureActivitiesCostPkr + futureTransportCostPkr;
  const remainingBudgetPkr = tripRequest.budgetPkr - totalSpentPkr;
  const overBudgetByPkr = remainingBudgetPkr < 0 ? Math.abs(remainingBudgetPkr) : 0;
  const denomBudget = Math.max(1, tripRequest.budgetPkr);
  const utilizationPercent = Math.round((totalSpentPkr / denomBudget) * 100);
  const completedSharePercent = Math.min(100, Math.round((completedSpentPkr / denomBudget) * 100));
  const futureSharePercent = Math.min(
    Math.max(0, 100 - completedSharePercent),
    Math.round((futureSpentPkr / denomBudget) * 100)
  );

  // High-level 3-bucket distribution (Activities, Food & Tea, Transport) summing strictly to 100%
  const rawDistribution: Array<{
    id: SpendingDistributionItem['id'];
    label: string;
    amountPkr: number;
    exactShare: number;
    sharePercent: number;
  }> = [
    {
      id: 'activities',
      label: 'Activities & Culture',
      amountPkr: activitiesCostPkr,
      exactShare: totalSpentPkr > 0 ? (activitiesCostPkr / totalSpentPkr) * 100 : 0,
      sharePercent: totalSpentPkr > 0 ? Math.floor((activitiesCostPkr / totalSpentPkr) * 100) : 0,
    },
    {
      id: 'food',
      label: 'Food & Tea',
      amountPkr: foodAndTeaCostPkr,
      exactShare: totalSpentPkr > 0 ? (foodAndTeaCostPkr / totalSpentPkr) * 100 : 0,
      sharePercent: totalSpentPkr > 0 ? Math.floor((foodAndTeaCostPkr / totalSpentPkr) * 100) : 0,
    },
    {
      id: 'transport',
      label: 'Local Transport',
      amountPkr: transportCostPkr,
      exactShare: totalSpentPkr > 0 ? (transportCostPkr / totalSpentPkr) * 100 : 0,
      sharePercent: totalSpentPkr > 0 ? Math.floor((transportCostPkr / totalSpentPkr) * 100) : 0,
    },
  ];
  applyLargestRemainder(rawDistribution, totalSpentPkr);

  const spendingDistribution: SpendingDistributionItem[] = rawDistribution.map(
    ({ id, label, amountPkr, sharePercent }) => ({ id, label, amountPkr, sharePercent })
  );

  const byCategoryRaw = Array.from(categoryTotals.entries())
    .map(([category, amountPkr]) => ({
      category,
      amountPkr,
      exactShare: totalSpentPkr > 0 ? (amountPkr / totalSpentPkr) * 100 : 0,
      sharePercent: totalSpentPkr > 0 ? Math.floor((amountPkr / totalSpentPkr) * 100) : 0,
    }))
    .sort((a, b) => b.amountPkr - a.amountPkr);

  applyLargestRemainder(byCategoryRaw, totalSpentPkr);

  const byCategory = byCategoryRaw.map(({ category, amountPkr, sharePercent }) => ({
    category,
    amountPkr,
    sharePercent,
  }));

  return {
    pricingConvention: PRICING_CONVENTION,
    totalBudgetPkr: tripRequest.budgetPkr,
    grossBeforeSavingsPkr,
    grossActivitiesCostPkr,
    grossFoodAndTeaCostPkr,
    ageDiscountSavingsPkr,
    offerSavingsPkr,
    totalSavingsPkr,
    activitiesCostPkr,
    foodAndTeaCostPkr,
    activitiesAndFoodCostPkr,
    transportCostPkr,
    totalSpentPkr,
    perPersonCostPkr,
    remainingBudgetPkr,
    overBudgetByPkr,
    utilizationPercent,
    completedSharePercent,
    futureSharePercent,
    completedActivitiesCostPkr,
    completedTransportCostPkr,
    completedSpentPkr,
    futureActivitiesCostPkr,
    futureTransportCostPkr,
    futureSpentPkr,
    withinBudget: remainingBudgetPkr >= 0,
    spendingDistribution,
    byCategory,
  };
}

/**
 * Updates stop completion status (actual vs estimated) and deterministically recomputes
 * the full BudgetBreakdown and ConsistencyAudit without moving stops or double counting.
 */
export function updateOptionCompletedStops(
  activeOption: ItineraryOption,
  tripRequest: TripRequest,
  completedStopIds: Set<string>
): ItineraryOption {
  const updatedStops: ItineraryStop[] = activeOption.stops.map((stop) => {
    if (stop.status === 'preserved') return stop;
    const isCompleted = completedStopIds.has(stop.placeId);
    return {
      ...stop,
      status: isCompleted ? 'completed' : stop.status === 'completed' ? 'planned' : stop.status,
    };
  });

  const budget = computeBudgetBreakdown(updatedStops, tripRequest);
  const partial: Omit<ItineraryOption, 'audit'> = {
    id: activeOption.id,
    label: activeOption.label,
    theme: activeOption.theme,
    summary: activeOption.summary,
    reasoning: activeOption.reasoning,
    stops: updatedStops,
    budget,
    validation: activeOption.validation,
    indoorStopCount: activeOption.indoorStopCount,
    outdoorStopCount: activeOption.outdoorStopCount,
    lowWalkingStopCount: activeOption.lowWalkingStopCount,
    interestMatchCount: activeOption.interestMatchCount,
    compromises: activeOption.compromises,
    strengths: activeOption.strengths,
  };

  return {
    ...partial,
    audit: runFinalConsistencyAudit(partial, tripRequest),
  };
}

export function buildValidatedItinerary(params: {
  id: ItineraryOption['id'];
  label: string;
  theme: string;
  summary: string;
  tripRequest: TripRequest;
  selectedStops: RawStopSelection[];
  preservedStops?: ItineraryStop[];
  startFromHour?: number;
  isRaining?: boolean;
  closedEarlyPlaceIds?: string[];
  isReplan?: boolean;
  completedStopIds?: string[];
  disruptedStopId?: string;
  strengths?: string[];
  compromises?: string[];
}): ItineraryOption {
  const {
    id,
    label,
    theme,
    summary,
    tripRequest,
    selectedStops,
    preservedStops = [],
    isRaining = Boolean(tripRequest.isRaining),
    closedEarlyPlaceIds = [],
  } = params;

  const placeById = new Map(PESHAWAR_PLACES.map((p) => [p.id, p]));
  const closedSet = new Set(closedEarlyPlaceIds);
  const stops: ItineraryStop[] = [];
  const usedIds = new Set<string>();

  // 1. Preserve completed stops — NEVER keep stale legs pointing to a removed stop
  let currentHour = parseTimeToHour(tripRequest.startTime);
  let previousStopPlace: Place | null = null;

  for (const prev of preservedStops) {
    const place = placeById.get(prev.placeId);
    let legForPreserved: TravelEstimate | null = null;

    if (previousStopPlace && place) {
      const originMatchesPrevious =
        prev.travelFromPrevious?.fromPlaceId === previousStopPlace.id ||
        prev.travelFromPrevious?.fromPlaceName === previousStopPlace.name;

      if (originMatchesPrevious && prev.travelFromPrevious) {
        legForPreserved = {
          ...prev.travelFromPrevious,
          fromPlaceId: previousStopPlace.id,
          toPlaceId: place.id,
          dataSource: 'mock_travel_matrix',
        };
      } else {
        // Recalculate leg cleanly between the two preserved stops (never point to a removed stop)
        const recomputed = estimateTravel({
          fromPlaceId: previousStopPlace.id,
          toPlaceId: place.id,
          groupSize: tripRequest.group.total,
          departureHour: prev.arrivalHour - 0.35,
          isRaining: Boolean(prev.travelFromPrevious?.rainAdjusted),
        });
        legForPreserved = 'error' in recomputed ? null : recomputed;
      }
    }

    // Backfill afterAgeDiscountPkr cleanly if preserved from older shape
    const afterAge =
      typeof prev.afterAgeDiscountPkr === 'number'
        ? prev.afterAgeDiscountPkr
        : prev.baseCostPkr - prev.childSeniorDiscountPkr;

    stops.push({
      ...prev,
      order: stops.length + 1,
      afterAgeDiscountPkr: afterAge,
      travelFromPrevious: legForPreserved,
      status: 'preserved',
    });
    usedIds.add(prev.placeId);
    currentHour = prev.departureHour;
    if (place) previousStopPlace = place;
  }

  if (typeof params.startFromHour === 'number') {
    currentHour = Math.max(currentHour, params.startFromHour);
  }

  // 2. Build remaining stops with deterministic travel, schedule, and PKR offer calculations
  for (const sel of selectedStops) {
    if (usedIds.has(sel.placeId)) continue;
    const place = placeById.get(sel.placeId);
    if (!place) continue;

    let travelFromPrevious: TravelEstimate | null = null;
    if (previousStopPlace) {
      const est = estimateTravel({
        fromPlaceId: previousStopPlace.id,
        toPlaceId: place.id,
        groupSize: tripRequest.group.total,
        departureHour: currentHour,
        isRaining,
      });
      if (!('error' in est)) {
        travelFromPrevious = est;
        currentHour += est.durationMinutes / 60;
      }
    }

    // Wait up to 45 min if arriving slightly before opening hour
    if (currentHour < place.openingHour && place.openingHour - currentHour <= 0.75) {
      currentHour = place.openingHour;
    }

    const durationMinutes = sel.durationMinutesOverride ?? place.durationMinutes;
    const arrivalHour = currentHour;
    const departureHour = arrivalHour + durationMinutes / 60;

    const pricing = calculateGroupStopPricing(place, tripRequest.group, arrivalHour);

    stops.push({
      order: stops.length + 1,
      placeId: place.id,
      placeName: place.name,
      zone: place.zone,
      neighborhood: place.neighborhood,
      category: place.category,
      indoorOutdoor: place.indoorOutdoor,
      rainSafe: place.rainSafe,
      arrivalTime: hourToTimeString(arrivalHour),
      departureTime: hourToTimeString(departureHour),
      durationMinutes,
      arrivalHour,
      departureHour,
      travelFromPrevious,
      baseCostPkr: pricing.grossCostPkr,
      childSeniorDiscountPkr: pricing.ageDiscountSavingsPkr,
      afterAgeDiscountPkr: pricing.afterAgeDiscountPkr,
      appliedOffer: pricing.appliedOffer,
      rejectedOffersAtVenue: pricing.rejectedOffersAtVenue,
      finalCostPkr: pricing.finalCostPkr,
      accessibilityNotes: place.accessibility.notes,
      lowWalkingRequired: place.accessibility.lowWalkingRequired,
      seatingAvailable: place.accessibility.seatingAvailable,
      reasonSelected: sel.reasonSelected,
      status: sel.status ?? 'planned',
    });

    usedIds.add(place.id);
    previousStopPlace = place;
    currentHour = departureHour;
  }

  // 3. Deterministic budget breakdown with explicit completed vs future split
  const budget = computeBudgetBreakdown(stops, tripRequest);

  // 4. Deterministic schedule validation
  const issues: string[] = [];
  const warnings: string[] = [];
  let totalActivityMinutes = 0;
  let totalTravelMinutes = 0;
  let totalRainBufferMinutes = 0;

  for (const s of stops) {
    totalActivityMinutes += s.durationMinutes;
    totalTravelMinutes += s.travelFromPrevious?.durationMinutes ?? 0;
    totalRainBufferMinutes += s.travelFromPrevious?.rainBufferMinutes ?? 0;

    const place = placeById.get(s.placeId);
    if (!place) continue;

    if (s.status !== 'preserved') {
      if (closedSet.has(s.placeId)) {
        issues.push(`${s.placeName} is flagged as closed early.`);
      }
      if (s.arrivalHour < place.openingHour - 0.05) {
        issues.push(
          `${s.placeName} arrives at ${s.arrivalTime} before demo opening (${formatHourCompact(place.openingHour)}).`
        );
      }
      if (s.departureHour > place.closingHour + 0.1) {
        warnings.push(
          `${s.placeName} extends slightly past demo closing (${formatHourCompact(place.closingHour)}).`
        );
      }
      if (isRaining && !s.rainSafe) {
        warnings.push(`${s.placeName} is not fully rain-safe during wet weather.`);
      }
      if (tripRequest.mobilityNeeds.lowWalkingRequired && !s.lowWalkingRequired) {
        warnings.push(`${s.placeName} involves moderate walking — pace gently for elders.`);
      }
    }
  }

  if (stops.length < 4 && !params.isReplan) {
    warnings.push(`Itinerary has ${stops.length} stops (target is at least 4 stops).`);
  }
  const { totalSpentPkr } = budget;
  if (totalSpentPkr > tripRequest.budgetPkr) {
    issues.push(
      `Estimated total (Rs ${totalSpentPkr.toLocaleString()}) exceeds budget (Rs ${tripRequest.budgetPkr.toLocaleString()}).`
    );
  }

  const startHour = stops[0]?.arrivalHour ?? parseTimeToHour(tripRequest.startTime);
  const endHour = stops[stops.length - 1]?.departureHour ?? startHour;
  const totalDurationMinutes = Math.round((endHour - startHour) * 60);
  const allowedMinutes = Math.round(tripRequest.availableHours * 60);

  if (totalDurationMinutes > allowedMinutes + 25) {
    warnings.push(
      `Schedule runs ${Math.round(totalDurationMinutes - allowedMinutes)} min past requested ${tripRequest.availableHours}h window.`
    );
  }

  const validation: ScheduleValidation = {
    valid: issues.length === 0,
    totalDurationMinutes,
    totalActivityMinutes,
    totalTravelMinutes,
    totalRainBufferMinutes,
    startsAt: stops[0]?.arrivalTime ?? tripRequest.startTime,
    endsAt: stops[stops.length - 1]?.departureTime ?? tripRequest.startTime,
    issues,
    warnings,
  };

  const indoorStopCount = stops.filter((s) => s.indoorOutdoor === 'indoor').length;
  const outdoorStopCount = stops.filter((s) => s.indoorOutdoor === 'outdoor').length;
  const lowWalkingStopCount = stops.filter((s) => s.lowWalkingRequired).length;
  const interestSet = new Set(tripRequest.interests.map((i) => i.toLowerCase()));
  const interestMatchCount =
    interestSet.size === 0
      ? stops.length
      : stops.filter((s) => interestSet.has(s.category.toLowerCase())).length;

  const baseOption: Omit<ItineraryOption, 'audit'> = {
    id,
    label,
    theme,
    summary,
    stops,
    budget,
    validation,
    indoorStopCount,
    outdoorStopCount,
    lowWalkingStopCount,
    interestMatchCount,
    strengths: params.strengths ?? [],
    compromises: params.compromises ?? [],
  };

  const audit = runFinalConsistencyAudit(baseOption, tripRequest, {
    isReplan: params.isReplan,
    completedStopIds: params.completedStopIds,
    disruptedStopId: params.disruptedStopId,
    isRaining,
  });

  return {
    ...baseOption,
    audit,
  };
}

export function compareItineraries(
  optionA: ItineraryOption,
  optionB: ItineraryOption,
  tripRequest: TripRequest
): ComparisonSummary {
  const factorBudget = (opt: ItineraryOption) => {
    if (!opt.budget.withinBudget) return Math.max(0, 10 - Math.round(Math.abs(opt.budget.remainingBudgetPkr) / 250));
    const bufferRatio = Math.min(1, opt.budget.remainingBudgetPkr / Math.max(1, tripRequest.budgetPkr * 0.25));
    return Math.round(20 + bufferRatio * 10);
  };
  const factorAccess = (opt: ItineraryOption) => {
    if (opt.stops.length === 0) return 0;
    const ratio = opt.lowWalkingStopCount / opt.stops.length;
    return tripRequest.mobilityNeeds.lowWalkingRequired
      ? Math.round(ratio * 20)
      : Math.round(12 + ratio * 8);
  };
  const factorInterests = (opt: ItineraryOption) => {
    if (opt.stops.length === 0) return 0;
    return Math.round((opt.interestMatchCount / opt.stops.length) * 15);
  };
  const factorWeather = (opt: ItineraryOption) => {
    if (opt.stops.length === 0) return 0;
    const rainSafeCount = opt.stops.filter((s) => s.rainSafe).length;
    return tripRequest.isRaining
      ? Math.round((rainSafeCount / opt.stops.length) * 15)
      : Math.round(10 + Math.min(5, opt.stops.length));
  };
  const factorTravel = (opt: ItineraryOption) => {
    return Math.max(0, Math.min(10, Math.round(10 - Math.max(0, opt.validation.totalTravelMinutes - 30) / 10)));
  };
  const factorSavings = (opt: ItineraryOption) => {
    return Math.min(10, Math.round((opt.budget.offerSavingsPkr + opt.budget.ageDiscountSavingsPkr) / 250));
  };

  const decisionFactors: ComparisonSummary['decisionFactors'] = [
    {
      factor: 'Budget fit & safety buffer',
      optionAScore: factorBudget(optionA),
      optionBScore: factorBudget(optionB),
      maxScore: 30,
      note: 'Rewards staying inside PKR ceiling with healthy buffer',
    },
    {
      factor: 'Accessibility & low walking',
      optionAScore: factorAccess(optionA),
      optionBScore: factorAccess(optionB),
      maxScore: 20,
      note: 'Weighted higher when low-walking needs are active',
    },
    {
      factor: 'Interest alignment',
      optionAScore: factorInterests(optionA),
      optionBScore: factorInterests(optionB),
      maxScore: 15,
      note: 'Share of stops matching selected interest categories',
    },
    {
      factor: 'Weather suitability',
      optionAScore: factorWeather(optionA),
      optionBScore: factorWeather(optionB),
      maxScore: 15,
      note: tripRequest.isRaining ? 'Prioritizes indoor rain-safe stops' : 'Balances dry-weather variety',
    },
    {
      factor: 'Travel efficiency',
      optionAScore: factorTravel(optionA),
      optionBScore: factorTravel(optionB),
      maxScore: 10,
      note: 'Rewards lower total transit minutes between stops',
    },
    {
      factor: 'Verified discounts & waivers',
      optionAScore: factorSavings(optionA),
      optionBScore: factorSavings(optionB),
      maxScore: 10,
      note: 'Age waivers plus single best valid offer per stop',
    },
  ];

  const scoreA = decisionFactors.reduce((sum, f) => sum + f.optionAScore, 0) + (optionA.audit.passed ? 5 : -10);
  const scoreB = decisionFactors.reduce((sum, f) => sum + f.optionBScore, 0) + (optionB.audit.passed ? 5 : -10);
  const winnerId: 'option-a' | 'option-b' = scoreA >= scoreB ? 'option-a' : 'option-b';
  const winner = winnerId === 'option-a' ? optionA : optionB;
  const runnerUp = winnerId === 'option-a' ? optionB : optionA;

  const setA = new Set(optionA.stops.map((s) => s.placeId));
  const setB = new Set(optionB.stops.map((s) => s.placeId));
  let sharedStopsCount = 0;
  for (const id of setA) {
    if (setB.has(id)) sharedStopsCount += 1;
  }
  const distinctStopsCount = new Set([...setA, ...setB]).size;

  const costDiff = Math.abs(winner.budget.totalSpentPkr - runnerUp.budget.totalSpentPkr);
  const travelDiff = Math.abs(
    winner.validation.totalTravelMinutes - runnerUp.validation.totalTravelMinutes
  );

  const metrics: ComparisonSummary['metrics'] = [
    {
      label: 'Weighted Decision Score',
      optionAValue: `${Math.min(100, scoreA - (optionA.audit.passed ? 5 : -10))} / 100`,
      optionBValue: `${Math.min(100, scoreB - (optionB.audit.passed ? 5 : -10))} / 100`,
      winner: scoreA === scoreB ? 'tie' : scoreA > scoreB ? 'option-a' : 'option-b',
    },
    {
      label: 'Total Estimated Cost',
      optionAValue: `Rs ${optionA.budget.totalSpentPkr.toLocaleString()} (Rs ${optionA.budget.perPersonCostPkr.toLocaleString()}/pp)`,
      optionBValue: `Rs ${optionB.budget.totalSpentPkr.toLocaleString()} (Rs ${optionB.budget.perPersonCostPkr.toLocaleString()}/pp)`,
      winner:
        optionA.budget.totalSpentPkr === optionB.budget.totalSpentPkr
          ? 'tie'
          : optionA.budget.totalSpentPkr < optionB.budget.totalSpentPkr
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Remaining Budget',
      optionAValue: `Rs ${optionA.budget.remainingBudgetPkr.toLocaleString()}`,
      optionBValue: `Rs ${optionB.budget.remainingBudgetPkr.toLocaleString()}`,
      winner:
        optionA.budget.remainingBudgetPkr === optionB.budget.remainingBudgetPkr
          ? 'tie'
          : optionA.budget.remainingBudgetPkr > optionB.budget.remainingBudgetPkr
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Offer Savings (Verified)',
      optionAValue: `Rs ${optionA.budget.offerSavingsPkr.toLocaleString()}`,
      optionBValue: `Rs ${optionB.budget.offerSavingsPkr.toLocaleString()}`,
      winner:
        optionA.budget.offerSavingsPkr === optionB.budget.offerSavingsPkr
          ? 'tie'
          : optionA.budget.offerSavingsPkr > optionB.budget.offerSavingsPkr
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Age Waivers (Child/Senior)',
      optionAValue: `Rs ${optionA.budget.ageDiscountSavingsPkr.toLocaleString()}`,
      optionBValue: `Rs ${optionB.budget.ageDiscountSavingsPkr.toLocaleString()}`,
      winner:
        optionA.budget.ageDiscountSavingsPkr === optionB.budget.ageDiscountSavingsPkr
          ? 'tie'
          : optionA.budget.ageDiscountSavingsPkr > optionB.budget.ageDiscountSavingsPkr
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Total Travel Time',
      optionAValue: `${optionA.validation.totalTravelMinutes} min`,
      optionBValue: `${optionB.validation.totalTravelMinutes} min`,
      winner:
        optionA.validation.totalTravelMinutes === optionB.validation.totalTravelMinutes
          ? 'tie'
          : optionA.validation.totalTravelMinutes < optionB.validation.totalTravelMinutes
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Interest Alignment',
      optionAValue: `${optionA.interestMatchCount} / ${optionA.stops.length} stops`,
      optionBValue: `${optionB.interestMatchCount} / ${optionB.stops.length} stops`,
      winner:
        optionA.interestMatchCount === optionB.interestMatchCount
          ? 'tie'
          : optionA.interestMatchCount > optionB.interestMatchCount
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Low-Walking Stops',
      optionAValue: `${optionA.lowWalkingStopCount} / ${optionA.stops.length}`,
      optionBValue: `${optionB.lowWalkingStopCount} / ${optionB.stops.length}`,
      winner:
        optionA.lowWalkingStopCount === optionB.lowWalkingStopCount
          ? 'tie'
          : optionA.lowWalkingStopCount > optionB.lowWalkingStopCount
          ? 'option-a'
          : 'option-b',
    },
    {
      label: 'Indoor / Rain-Safe',
      optionAValue: `${optionA.indoorStopCount} indoor`,
      optionBValue: `${optionB.indoorStopCount} indoor`,
      winner:
        optionA.indoorStopCount === optionB.indoorStopCount
          ? 'tie'
          : optionA.indoorStopCount > optionB.indoorStopCount
          ? 'option-a'
          : 'option-b',
    },
  ];

  const reasons: string[] = [];
  const rejectedReasons: string[] = [];

  if (winner.budget.withinBudget && !runnerUp.budget.withinBudget) {
    reasons.push(`stays inside your Rs ${tripRequest.budgetPkr.toLocaleString()} ceiling`);
    rejectedReasons.push(`exceeds budget by Rs ${Math.abs(runnerUp.budget.remainingBudgetPkr).toLocaleString()}`);
  } else if (winner.budget.totalSpentPkr < runnerUp.budget.totalSpentPkr) {
    reasons.push(`saves Rs ${costDiff.toLocaleString()} more while preserving a larger buffer`);
    rejectedReasons.push(`costs Rs ${costDiff.toLocaleString()} more`);
  }
  if (winner.validation.totalTravelMinutes < runnerUp.validation.totalTravelMinutes) {
    reasons.push(`cuts ${travelDiff} minutes of transit between stops`);
    rejectedReasons.push(`adds ${travelDiff} extra minutes of transit`);
  }
  if (
    tripRequest.mobilityNeeds.lowWalkingRequired &&
    winner.lowWalkingStopCount > runnerUp.lowWalkingStopCount
  ) {
    reasons.push(
      `provides more low-walking, seated venues (${winner.lowWalkingStopCount} vs ${runnerUp.lowWalkingStopCount})`
    );
    rejectedReasons.push(`includes fewer low-walking venues (${runnerUp.lowWalkingStopCount})`);
  }

  const compromises = [...winner.compromises];
  if (runnerUp.budget.totalSpentPkr > winner.budget.totalSpentPkr) {
    compromises.push(
      `Trades away higher-priced dining/attractions found in ${runnerUp.label} to preserve a Rs ${winner.budget.remainingBudgetPkr.toLocaleString()} buffer.`
    );
  }
  if (compromises.length === 0) {
    compromises.push(
      `Leaves shorter photo stops so travel times and rest breaks stay comfortable for the whole group.`
    );
  }

  return {
    recommendedOptionId: winnerId,
    headline: `${winner.label} offers the strongest overall fit (${distinctStopsCount} distinct stops compared across both plans).`,
    whyRecommended:
      reasons.length > 0
        ? `Compared with ${runnerUp.label}, ${winner.label} ${reasons.join(', ')}.`
        : `${winner.label} aligns more closely with your time window, interests, accessibility needs, and budget buffer.`,
    whyOtherRejected:
      rejectedReasons.length > 0
        ? `${runnerUp.label} was not selected as primary because it ${rejectedReasons.join(' and ')}.`
        : `${runnerUp.label} remains a viable alternative with slightly different pacing and venue variety.`,
    distinctStopsCount,
    sharedStopsCount,
    decisionFactors,
    compromisesMade: compromises.slice(0, 3),
    metrics,
  };
}

export function computeReplanDiff(params: {
  previousOption: ItineraryOption;
  revisedOption: ItineraryOption;
  completedStopIds: string[];
  disruptedStopId: string;
  disruptionTime: string;
  disruptionReason: string;
  isRaining: boolean;
}): ReplanChangeSummary {
  const {
    previousOption,
    revisedOption,
    completedStopIds,
    disruptedStopId,
    disruptionTime,
    disruptionReason,
    isRaining,
  } = params;

  const completedSet = new Set(completedStopIds);
  const prevById = new Map(previousOption.stops.map((s) => [s.placeId, s]));
  const revById = new Map(revisedOption.stops.map((s) => [s.placeId, s]));

  const preservedStops: ReplanChangeSummary['preservedStops'] = [];
  const removedStops: ReplanChangeSummary['removedStops'] = [];
  const addedStops: ReplanChangeSummary['addedStops'] = [];
  const adjustedStops: ReplanChangeSummary['adjustedStops'] = [];

  for (const prev of previousOption.stops) {
    if (completedSet.has(prev.placeId)) {
      preservedStops.push({
        placeId: prev.placeId,
        placeName: prev.placeName,
        note: `Completed before ${disruptionTime}; locked in place.`,
      });
    } else if (!revById.has(prev.placeId)) {
      const isDisrupted = prev.placeId === disruptedStopId;
      removedStops.push({
        placeId: prev.placeId,
        placeName: prev.placeName,
        reason: isDisrupted
          ? 'Closed early due to midday disruption.'
          : !prev.rainSafe && isRaining
          ? 'Outdoor/exposed venue removed because rain started.'
          : 'Replaced to optimize route, indoor comfort, and remaining budget.',
      });
    } else {
      const rev = revById.get(prev.placeId)!;
      if (rev.arrivalTime !== prev.arrivalTime || rev.departureTime !== prev.departureTime) {
        adjustedStops.push({
          placeId: prev.placeId,
          placeName: prev.placeName,
          previousTime: `${prev.arrivalTime}–${prev.departureTime}`,
          newTime: `${rev.arrivalTime}–${rev.departureTime}`,
        });
      }
      preservedStops.push({
        placeId: prev.placeId,
        placeName: prev.placeName,
        note:
          rev.arrivalTime === prev.arrivalTime
            ? 'Remained in afternoon schedule unchanged.'
            : `Kept in plan, shifted to ${rev.arrivalTime} for rain travel buffer.`,
      });
    }
  }

  for (const rev of revisedOption.stops) {
    if (!prevById.has(rev.placeId)) {
      addedStops.push({
        placeId: rev.placeId,
        placeName: rev.placeName,
        replacesPlaceName: removedStops[0]?.placeName,
        reason: rev.reasonSelected,
      });
    }
  }

  const costDeltaPkr = revisedOption.budget.totalSpentPkr - previousOption.budget.totalSpentPkr;
  const travelTimeDeltaMinutes =
    revisedOption.validation.totalTravelMinutes - previousOption.validation.totalTravelMinutes;

  return {
    triggerTitle: `Midday Weather & Closure Alert (${disruptionTime})`,
    triggerDescription: disruptionReason,
    preservedStops,
    removedStops,
    addedStops,
    adjustedStops,
    costDeltaPkr,
    travelTimeDeltaMinutes,
    completedSpentPkr: revisedOption.budget.completedSpentPkr,
    remainingFutureBudgetPkr: Math.max(
      0,
      revisedOption.budget.totalBudgetPkr - revisedOption.budget.completedSpentPkr
    ),
    remainingBudgetBeforePkr: previousOption.budget.remainingBudgetPkr,
    remainingBudgetAfterPkr: revisedOption.budget.remainingBudgetPkr,
    explanation: `Preserved ${preservedStops.length} stop(s) (Rs ${revisedOption.budget.completedSpentPkr.toLocaleString()} completed spend), removed ${removedStops.length} disrupted/exposed stop(s) with no dangling journeys, and added ${addedStops.length} indoor rain-safe venue(s) with wet-road travel delays recalculated.`,
  };
}
