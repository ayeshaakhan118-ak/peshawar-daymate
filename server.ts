import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PESHAWAR_PLACES } from './server/data/places.ts';
import { PESHAWAR_OFFERS } from './server/data/offers.ts';
import { lookupTravelEstimate } from './server/data/travelTimes.ts';
import { estimateTravel, getAvailableOffers, getPlaceById, searchPlaces, validateBudget } from './server/tools/agentTools.ts';
import {
  buildValidatedItinerary,
  calculateGroupStopPricing,
  parseTimeToHour,
  updateOptionCompletedStops,
} from './server/planner/deterministicEngine.ts';
import { generateInitialDayPlan, replanItinerary } from './server/ai/planningAgent.ts';
import { getProviderConfig } from './server/ai/modelProvider.ts';
import type {
  AgentLogEntry,
  DietaryOption,
  ItineraryOption,
  ItineraryStop,
  PlaceCategory,
  ReplanRequest,
  TripRequest,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_CATEGORIES = new Set<PlaceCategory>([
  'Heritage',
  'Museum & Culture',
  'Parks & Nature',
  'Traditional Food',
  'Cafe & Tea',
  'Family & Kids',
  'Bazaars & Crafts',
]);

const VALID_DIETARY = new Set<DietaryOption>([
  'halal',
  'vegetarian',
  'vegan',
  'kid-friendly',
  'mild-spice',
]);

function sanitizeTripRequest(body: unknown): TripRequest {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const groupRaw = (b.group && typeof b.group === 'object' ? b.group : {}) as Record<string, unknown>;
  const mobilityRaw = (
    b.mobilityNeeds && typeof b.mobilityNeeds === 'object' ? b.mobilityNeeds : {}
  ) as Record<string, unknown>;

  const adults = Math.max(0, Math.min(20, Math.round(Number(groupRaw.adults ?? 2))));
  const children = Math.max(0, Math.min(15, Math.round(Number(groupRaw.children ?? 0))));
  const seniors = Math.max(0, Math.min(15, Math.round(Number(groupRaw.seniors ?? 0))));
  const total = Math.max(1, adults + children + seniors);

  const budgetPkr = Math.max(500, Math.min(250000, Math.round(Number(b.budgetPkr ?? 8000))));
  const availableHours = Math.max(3, Math.min(14, Number(b.availableHours ?? 8)));
  const rawTime = typeof b.startTime === 'string' ? b.startTime.trim() : '10:00';
  const startTime = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : '10:00';

  const interests = Array.isArray(b.interests)
    ? (b.interests.filter((x): x is PlaceCategory => typeof x === 'string' && VALID_CATEGORIES.has(x as PlaceCategory)))
    : [];

  const dietaryPreferences: DietaryOption[] = Array.isArray(b.dietaryPreferences)
    ? b.dietaryPreferences.filter(
        (x): x is DietaryOption => typeof x === 'string' && VALID_DIETARY.has(x as DietaryOption)
      )
    : ['halal'];

  const notes = typeof b.notes === 'string' ? b.notes.trim().slice(0, 400) : undefined;

  return {
    budgetPkr,
    group: {
      total,
      adults,
      children,
      seniors,
    },
    startTime,
    availableHours,
    interests,
    dietaryPreferences,
    mobilityNeeds: {
      lowWalkingRequired: Boolean(mobilityRaw.lowWalkingRequired),
      wheelchairAccessible: Boolean(mobilityRaw.wheelchairAccessible),
      frequentSeating: Boolean(mobilityRaw.frequentSeating),
    },
    notes,
    isRaining: Boolean(b.isRaining),
  };
}

function extractErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const record = err as Record<string, unknown>;
  if (typeof record.status === 'number' && record.status >= 400 && record.status < 600) {
    return record.status;
  }
  if (typeof record.statusCode === 'number' && record.statusCode >= 400 && record.statusCode < 600) {
    return record.statusCode;
  }
  return undefined;
}

function formatErrorResponse(
  route: string,
  err: unknown
): { status: number; error: string; code?: string } {
  const message = err instanceof Error ? err.message : String(err ?? 'Unexpected server error.');
  const rawStatus = extractErrorStatus(err);
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : undefined;

  // Always log actual backend error for debugging
  console.error(`[Peshawar DayMate API Error] ${route}`, {
    status: rawStatus,
    code,
    name: err instanceof Error ? err.name : typeof err,
    message,
    stack: err instanceof Error ? err.stack : undefined,
  });

  if (message.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      error:
        'Gemini API key is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets and retry.',
    };
  }
  if (
    rawStatus === 401 ||
    rawStatus === 403 ||
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED')
  ) {
    return {
      status: rawStatus ?? 403,
      code: code ?? 'AUTH_ERROR',
      error: `Authentication failed with the Gemini API: ${message}`,
    };
  }
  if (rawStatus === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: code ?? 'RATE_LIMITED',
      error: `Gemini API quota or rate limit exceeded: ${message}`,
    };
  }
  if (rawStatus === 504 || message.toLowerCase().includes('timed out') || message.includes('deadline')) {
    return {
      status: 504,
      code: 'UPSTREAM_TIMEOUT',
      error: `The AI planning request timed out before finishing: ${message}`,
    };
  }

  return {
    status: rawStatus ?? 500,
    code,
    error: message,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const provider = getProviderConfig();
    const vertexAiConfigured =
      provider.provider === 'vertex-ai' && Boolean(process.env.GOOGLE_CLOUD_PROJECT);
    const geminiKeyConfigured = Boolean(process.env.GEMINI_API_KEY);
    res.json({
      status: 'ok',
      provider: provider.provider,
      model: provider.model,
      aiConfigured: provider.provider === 'vertex-ai' ? vertexAiConfigured : geminiKeyConfigured,
      geminiKeyConfigured,
      vertexAiConfigured,
      placesCount: PESHAWAR_PLACES.length,
      offersCount: PESHAWAR_OFFERS.length,
      tools: ['searchPlaces', 'getAvailableOffers', 'estimateTravel', 'validateBudget'],
      demoDataNotice: 'All datasets are illustrative demo figures.',
    });
  });

  app.get('/api/places', (req: Request, res: Response) => {
    const indoorOnly = req.query.indoorOnly === 'true';
    const rainSafeOnly = req.query.rainSafeOnly === 'true';
    const lowWalkingRequired = req.query.lowWalkingRequired === 'true';
    const query = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : undefined;
    const category =
      typeof req.query.category === 'string' && VALID_CATEGORIES.has(req.query.category as PlaceCategory)
        ? [req.query.category as PlaceCategory]
        : undefined;

    const result = searchPlaces({
      indoorOnly: indoorOnly || undefined,
      rainSafeOnly: rainSafeOnly || undefined,
      lowWalkingRequired: lowWalkingRequired || undefined,
      interests: category,
      query,
    });

    res.json({
      ...result,
      allPlaces: PESHAWAR_PLACES,
      isIllustrative: true,
    });
  });

  app.get('/api/places/:id/nearby', (req: Request, res: Response) => {
    const placeId = String(req.params.id ?? '');
    const origin = PESHAWAR_PLACES.find((p) => p.id === placeId);
    if (!origin) {
      res.status(404).json({
        error: `Place with id "${placeId}" was not found.`,
        code: 'PLACE_NOT_FOUND',
        status: 404,
      });
      return;
    }

    const groupSizeParam = Number(req.query.groupSize ?? 2);
    const groupSize = Number.isFinite(groupSizeParam) && groupSizeParam > 0 ? Math.min(12, Math.round(groupSizeParam)) : 2;
    const isRaining = req.query.isRaining === 'true';
    const limitParam = Number(req.query.limit ?? 4);
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(8, Math.round(limitParam)) : 4;

    const candidates = PESHAWAR_PLACES.filter((p) => p.id !== origin.id)
      .map((place) => {
        const travel = lookupTravelEstimate({
          fromZone: origin.zone,
          toZone: place.zone,
          fromPlaceId: origin.id,
          toPlaceId: place.id,
          fromPlaceName: origin.name,
          toPlaceName: place.name,
          groupSize,
          departureHour: 12,
          isRaining,
        });
        const sameZone = place.zone === origin.zone;
        const differentCategory = place.category !== origin.category;
        return {
          place,
          travel,
          sameZone,
          differentCategory,
        };
      })
      .sort((a, b) => {
        if (a.sameZone !== b.sameZone) return a.sameZone ? -1 : 1;
        if (a.travel.distanceKm !== b.travel.distanceKm) {
          return a.travel.distanceKm - b.travel.distanceKm;
        }
        if (a.differentCategory !== b.differentCategory) return a.differentCategory ? -1 : 1;
        return a.place.name.localeCompare(b.place.name);
      })
      .slice(0, limit)
      .map(({ place, travel }) => ({
        place,
        distanceKm: travel.distanceKm,
        durationMinutes: travel.durationMinutes,
        estimatedTransportCostPkr: travel.estimatedTransportCostPkr,
        recommendedMode: travel.recommendedMode,
        sameZone: place.zone === origin.zone,
        isIllustrative: true as const,
      }));

    res.json({
      originId: origin.id,
      originZone: origin.zone,
      nearby: candidates,
      dataSource: 'mock_travel_matrix',
      isIllustrative: true,
    });
  });

  app.get('/api/offers', (req: Request, res: Response) => {
    const groupSize = req.query.groupSize ? Number(req.query.groupSize) : undefined;
    const estimatedSpendPkr = req.query.estimatedSpendPkr
      ? Number(req.query.estimatedSpendPkr)
      : undefined;
    const isRaining = req.query.isRaining === 'true';

    const result = getAvailableOffers({
      groupSize: Number.isFinite(groupSize) ? groupSize : undefined,
      estimatedSpendPkr: Number.isFinite(estimatedSpendPkr) ? estimatedSpendPkr : undefined,
      isRaining,
    });

    res.json({
      ...result,
      totalDatasetCount: PESHAWAR_OFFERS.length,
      isIllustrative: true,
    });
  });

  app.post('/api/travel', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const estimate = estimateTravel({
      fromPlaceId: typeof body.fromPlaceId === 'string' ? body.fromPlaceId : undefined,
      toPlaceId: typeof body.toPlaceId === 'string' ? body.toPlaceId : undefined,
      groupSize: Number(body.groupSize ?? 2),
      departureHour: Number(body.departureHour ?? 12),
      isRaining: Boolean(body.isRaining),
    });
    if ('error' in estimate) {
      res.status(400).json(estimate);
      return;
    }
    res.json(estimate);
  });

  app.post('/api/budget/validate', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const budgetPkr = Number(body.budgetPkr);
    const placeIds = Array.isArray(body.placeIds)
      ? body.placeIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    if (!Number.isFinite(budgetPkr) || budgetPkr <= 0 || placeIds.length === 0) {
      res.status(400).json({
        error: 'Provide a positive budgetPkr and at least one placeId to validate.',
        code: 'INVALID_BUDGET_PAYLOAD',
        status: 400,
      });
      return;
    }

    const result = validateBudget({
      budgetPkr,
      placeIds,
      adults: Number.isFinite(Number(body.adults)) ? Number(body.adults) : undefined,
      children: Number.isFinite(Number(body.children)) ? Number(body.children) : undefined,
      seniors: Number.isFinite(Number(body.seniors)) ? Number(body.seniors) : undefined,
      groupSize: Number.isFinite(Number(body.groupSize)) ? Number(body.groupSize) : undefined,
      startHour: Number.isFinite(Number(body.startHour)) ? Number(body.startHour) : undefined,
      isRaining: Boolean(body.isRaining),
      alreadySpentPkr: Number.isFinite(Number(body.alreadySpentPkr)) ? Number(body.alreadySpentPkr) : undefined,
      originPlaceId: typeof body.originPlaceId === 'string' ? body.originPlaceId : undefined,
    });
    res.json(result);
  });

  app.post('/api/plan', async (req: Request, res: Response) => {
    try {
      const tripRequest = sanitizeTripRequest(req.body);
      const plan = await generateInitialDayPlan(tripRequest);
      res.status(200).json(plan);
    } catch (err) {
      const formatted = formatErrorResponse('POST /api/plan', err);
      if (!res.headersSent) {
        res.status(formatted.status).json({
          error: formatted.error,
          code: formatted.code,
          status: formatted.status,
        });
      }
    }
  });

  app.post('/api/replan', async (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<ReplanRequest>;
      if (!body.activeOption || !Array.isArray(body.activeOption.stops) || !body.disruptedStopId) {
        res.status(400).json({
          error: 'Invalid replan payload. Active itinerary and disrupted stop are required.',
          code: 'INVALID_REPLAN_PAYLOAD',
          status: 400,
        });
        return;
      }

      const baseTrip = sanitizeTripRequest(body.tripRequest);
      const updatedBudgetPkr =
        typeof body.updatedBudgetPkr === 'number' && Number.isFinite(body.updatedBudgetPkr)
          ? Math.max(500, Math.min(250000, Math.round(body.updatedBudgetPkr)))
          : undefined;
      const updatedAvailableHours =
        typeof body.updatedAvailableHours === 'number' && Number.isFinite(body.updatedAvailableHours)
          ? Math.max(3, Math.min(14, body.updatedAvailableHours))
          : undefined;
      const updatedMobilityNeeds =
        body.updatedMobilityNeeds && typeof body.updatedMobilityNeeds === 'object'
          ? {
              lowWalkingRequired: Boolean(body.updatedMobilityNeeds.lowWalkingRequired),
              wheelchairAccessible: Boolean(body.updatedMobilityNeeds.wheelchairAccessible),
              frequentSeating: Boolean(body.updatedMobilityNeeds.frequentSeating),
            }
          : undefined;
      const updatedPreferencesNote =
        typeof body.updatedPreferencesNote === 'string' && body.updatedPreferencesNote.trim()
          ? body.updatedPreferencesNote.trim().slice(0, 300)
          : undefined;

      const sanitized: ReplanRequest = {
        tripRequest: {
          ...baseTrip,
          budgetPkr: updatedBudgetPkr ?? baseTrip.budgetPkr,
          availableHours: updatedAvailableHours ?? baseTrip.availableHours,
          mobilityNeeds: updatedMobilityNeeds ?? baseTrip.mobilityNeeds,
          notes: updatedPreferencesNote
            ? [baseTrip.notes, `Updated preference: ${updatedPreferencesNote}`]
                .filter(Boolean)
                .join(' ')
                .slice(0, 400)
            : baseTrip.notes,
        },
        activeOption: body.activeOption,
        completedStopIds: Array.isArray(body.completedStopIds)
          ? body.completedStopIds.filter((id): id is string => typeof id === 'string')
          : [],
        disruptedStopId: String(body.disruptedStopId),
        disruptionTime:
          typeof body.disruptionTime === 'string' && /^\d{2}:\d{2}$/.test(body.disruptionTime)
            ? body.disruptionTime
            : '13:30',
        disruptionReason:
          typeof body.disruptionReason === 'string' && body.disruptionReason.trim()
            ? body.disruptionReason.trim().slice(0, 300)
            : 'Unexpected midday rain started and the next scheduled venue closed early.',
        isRaining: body.isRaining !== false,
        updatedBudgetPkr,
        updatedAvailableHours,
        updatedMobilityNeeds,
        updatedPreferencesNote,
      };

      const replanResult = await replanItinerary(sanitized);
      res.status(200).json(replanResult);
    } catch (err) {
      const formatted = formatErrorResponse('POST /api/replan', err);
      if (!res.headersSent) {
        res.status(formatted.status).json({
          error: formatted.error,
          code: formatted.code,
          status: formatted.status,
        });
      }
    }
  });

  app.post('/api/itinerary/alternatives', (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        tripRequest?: unknown;
        activeOption?: ItineraryOption;
        targetStopId?: string;
        completedStopIds?: string[];
      };

      if (!body.activeOption || !Array.isArray(body.activeOption.stops) || !body.targetStopId) {
        res.status(400).json({
          error: 'Active itinerary and target stop ID are required.',
          code: 'INVALID_ALTERNATIVES_PAYLOAD',
          status: 400,
        });
        return;
      }

      const tripRequest = sanitizeTripRequest(body.tripRequest);
      const stops = body.activeOption.stops;
      const targetIndex = stops.findIndex((s) => s.placeId === body.targetStopId);
      if (targetIndex < 0) {
        res.status(404).json({
          error: 'Target stop not found in active itinerary.',
          code: 'STOP_NOT_FOUND',
          status: 404,
        });
        return;
      }

      const targetStop = stops[targetIndex];
      const prevStop = targetIndex > 0 ? stops[targetIndex - 1] : null;
      const existingIds = stops.map((s) => s.placeId);
      const isRaining = Boolean(tripRequest.isRaining);

      // First try same category with constraints; relax category if few matches
      const strictSameCat = searchPlaces({
        interests: [targetStop.category],
        rainSafeOnly: isRaining ? true : undefined,
        lowWalkingRequired: tripRequest.mobilityNeeds.lowWalkingRequired ? true : undefined,
        wheelchairAccessible: tripRequest.mobilityNeeds.wheelchairAccessible ? true : undefined,
        openAtHour: targetStop.arrivalHour,
        excludePlaceIds: existingIds,
      });

      const broader = searchPlaces({
        rainSafeOnly: isRaining ? true : undefined,
        lowWalkingRequired: tripRequest.mobilityNeeds.lowWalkingRequired ? true : undefined,
        wheelchairAccessible: tripRequest.mobilityNeeds.wheelchairAccessible ? true : undefined,
        openAtHour: targetStop.arrivalHour,
        excludePlaceIds: existingIds,
      });

      const candidateIdSet = new Set<string>();
      const orderedIds: string[] = [];
      for (const p of [...strictSameCat.places, ...broader.places]) {
        if (!candidateIdSet.has(p.id)) {
          candidateIdSet.add(p.id);
          orderedIds.push(p.id);
        }
      }

      const alternatives = orderedIds
        .slice(0, 8)
        .map((placeId) => {
          const place = getPlaceById(placeId);
          if (!place) return null;

          const travelFromPrev = prevStop
            ? estimateTravel({
                fromPlaceId: prevStop.placeId,
                toPlaceId: place.id,
                groupSize: tripRequest.group.total,
                departureHour: prevStop.departureHour,
                isRaining,
              })
            : null;
          const travelMins =
            travelFromPrev && !('error' in travelFromPrev) ? travelFromPrev.durationMinutes : 0;
          const travelCost =
            travelFromPrev && !('error' in travelFromPrev)
              ? travelFromPrev.estimatedTransportCostPkr
              : 0;
          const prevTravelMins = targetStop.travelFromPrevious?.durationMinutes ?? 0;

          const visitHour = prevStop
            ? prevStop.departureHour + travelMins / 60
            : parseTimeToHour(tripRequest.startTime);
          const pricing = calculateGroupStopPricing(place, tripRequest.group, visitHour);

          const prevNetCost = targetStop.finalCostPkr;
          const prevLegCost = targetStop.travelFromPrevious?.estimatedTransportCostPkr ?? 0;
          const costDeltaPkr = pricing.finalCostPkr + travelCost - (prevNetCost + prevLegCost);
          const travelDeltaMinutes = travelMins - prevTravelMins;

          const reasons: string[] = [];
          if (place.category === targetStop.category) reasons.push(`Same category (${place.category})`);
          if (place.zone === targetStop.zone) reasons.push(`same zone (${place.zone})`);
          if (isRaining && place.rainSafe) reasons.push('rain-safe indoor alternative');
          if (place.accessibility.lowWalkingRequired) reasons.push('low walking');
          if (pricing.appliedOffer) reasons.push(`offer available (${pricing.appliedOffer.shortLabel})`);
          if (reasons.length === 0) reasons.push(`Open during this slot in ${place.zone}`);

          return {
            place,
            estimatedGroupCostPkr: pricing.finalCostPkr,
            grossGroupCostPkr: pricing.grossCostPkr,
            offerLabel: pricing.appliedOffer?.shortLabel,
            offerSavingsPkr: pricing.appliedOffer?.savingsPkr ?? 0,
            travelFromPrevMinutes: travelMins,
            travelCostPkr: travelCost,
            costDeltaPkr,
            travelDeltaMinutes,
            matchReason: reasons.join(' · '),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .slice(0, 6);

      res.status(200).json({
        targetStopId: targetStop.placeId,
        alternatives,
        dataSource: 'mock_local_dataset',
        isIllustrative: true,
      });
    } catch (err) {
      const formatted = formatErrorResponse('POST /api/itinerary/alternatives', err);
      if (!res.headersSent) {
        res.status(formatted.status).json({
          error: formatted.error,
          code: formatted.code,
          status: formatted.status,
        });
      }
    }
  });

  app.post('/api/itinerary/recalculate', (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        tripRequest?: unknown;
        baseOption?: ItineraryOption;
        orderedStopIds?: string[];
        completedStopIds?: string[];
        actionLabel?: string;
        customReasons?: Record<string, string>;
      };

      if (!body.baseOption || !Array.isArray(body.orderedStopIds) || body.orderedStopIds.length === 0) {
        res.status(400).json({
          error: 'A base itinerary and at least one remaining stop are required.',
          code: 'INVALID_RECALCULATE_PAYLOAD',
          status: 400,
        });
        return;
      }

      const tripRequest = sanitizeTripRequest(body.tripRequest);
      const baseOption = body.baseOption;
      const completedSet = new Set(
        Array.isArray(body.completedStopIds)
          ? body.completedStopIds.filter((id): id is string => typeof id === 'string')
          : []
      );

      // Keep completed/preserved stops in order at the front without altering their recorded costs
      const preservedStops: ItineraryStop[] = [];
      const preservedIdSet = new Set<string>();
      for (const stop of baseOption.stops) {
        if (stop.status === 'preserved' || completedSet.has(stop.placeId)) {
          preservedStops.push({ ...stop, status: 'preserved' });
          preservedIdSet.add(stop.placeId);
        }
      }

      const baseStopMap = new Map(baseOption.stops.map((s) => [s.placeId, s]));
      const customReasons = body.customReasons ?? {};

      const selectedStops = body.orderedStopIds
        .filter((id): id is string => typeof id === 'string' && !preservedIdSet.has(id))
        .map((placeId) => {
          const existing = baseStopMap.get(placeId);
          return {
            placeId,
            reasonSelected:
              customReasons[placeId] ??
              existing?.reasonSelected ??
              'Selected by user as a replacement stop matching current preferences.',
            status: (existing ? existing.status : 'added_replan') as ItineraryStop['status'],
          };
        });

      const updatedOption = buildValidatedItinerary({
        id: baseOption.id,
        label: baseOption.label,
        theme: baseOption.theme,
        summary: baseOption.summary,
        tripRequest,
        preservedStops,
        selectedStops,
        isRaining: Boolean(tripRequest.isRaining),
        strengths: baseOption.strengths,
        compromises: baseOption.compromises,
      });

      const agentLogEntry: AgentLogEntry = {
        id: `edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        step: 1,
        timestamp: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }),
        kind: 'validation',
        category: 'checks',
        status: updatedOption.audit.passed ? 'success' : 'warning',
        dataSource: 'deterministic_engine',
        toolName: 'validateBudget',
        title: body.actionLabel ? `Recalculated: ${body.actionLabel}` : 'Recalculated itinerary after user edit',
        summary: `Recomputed ${updatedOption.stops.length} stops via estimateTravel & offer validation: Rs ${updatedOption.budget.totalSpentPkr.toLocaleString()} total, Rs ${updatedOption.budget.remainingBudgetPkr.toLocaleString()} remaining.`,
        reasoning: updatedOption.audit.summary,
        outputPreview: {
          stopsCount: updatedOption.stops.length,
          totalSpentPkr: updatedOption.budget.totalSpentPkr,
          transportCostPkr: updatedOption.budget.transportCostPkr,
          offerSavingsPkr: updatedOption.budget.offerSavingsPkr,
          totalTravelMinutes: updatedOption.validation.totalTravelMinutes,
          auditPassed: updatedOption.audit.passed,
        },
      };

      res.status(200).json({
        updatedOption,
        agentLogEntry,
      });
    } catch (err) {
      const formatted = formatErrorResponse('POST /api/itinerary/recalculate', err);
      if (!res.headersSent) {
        res.status(formatted.status).json({
          error: formatted.error,
          code: formatted.code,
          status: formatted.status,
        });
      }
    }
  });

  app.post('/api/itinerary/completed', (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        tripRequest?: unknown;
        activeOption?: ItineraryOption;
        completedStopIds?: string[];
      };

      if (!body.activeOption || !Array.isArray(body.activeOption.stops)) {
        res.status(400).json({
          error: 'Active itinerary is required to update completed expenses.',
          code: 'INVALID_COMPLETED_PAYLOAD',
          status: 400,
        });
        return;
      }

      const tripRequest = sanitizeTripRequest(body.tripRequest);
      const completedSet = new Set(
        Array.isArray(body.completedStopIds)
          ? body.completedStopIds.filter((id): id is string => typeof id === 'string')
          : []
      );

      const updatedOption = updateOptionCompletedStops(body.activeOption, tripRequest, completedSet);
      res.status(200).json({ updatedOption });
    } catch (err) {
      const formatted = formatErrorResponse('POST /api/itinerary/completed', err);
      if (!res.headersSent) {
        res.status(formatted.status).json({
          error: formatted.error,
          code: formatted.code,
          status: formatted.status,
        });
      }
    }
  });

  // Return JSON 404 for any unmatched /api/* route instead of falling through to SPA HTML
  app.all('/api/*', (req: Request, res: Response) => {
    console.warn(`[Peshawar DayMate API] Unmatched API route: ${req.method} ${req.originalUrl}`);
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
      code: 'API_NOT_FOUND',
      status: 404,
    });
  });

  // Always return JSON for Express/body-parser errors on /api/*
  app.use('/api', (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const formatted = formatErrorResponse(`${req.method} ${req.originalUrl}`, err);
    if (!res.headersSent) {
      res.status(formatted.status).json({
        error: formatted.error,
        code: formatted.code,
        status: formatted.status,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.basename(__dirname) === 'dist' ? __dirname : path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Peshawar DayMate running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Peshawar DayMate server:', err);
  process.exit(1);
});
