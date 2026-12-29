import crypto from 'node:crypto';
import { getGeminiClient, getProviderConfig } from './modelProvider.ts';
import {
  estimateTravel,
  getAvailableOffers,
  getPlaceById,
  searchPlaces,
  validateBudget,
  type EstimateTravelArgs,
  type GetAvailableOffersArgs,
  type SearchPlacesArgs,
  type ValidateBudgetArgs,
} from '../tools/agentTools.ts';
import {
  buildValidatedItinerary,
  compareItineraries,
  computeReplanDiff,
  parseTimeToHour,
} from '../planner/deterministicEngine.ts';
import type {
  AgentLogCategory,
  AgentLogEntry,
  ItineraryOption,
  PlanResponse,
  ReplanRequest,
  ReplanResponse,
  TripRequest,
} from '../../src/shared/types.ts';

const DEMO_NOTICE =
  'Simulated demo data only: all PKR prices, offers, opening hours, and travel times are illustrative mock figures — not live external APIs or real bookings.';

const AGENT_TOOLS = [
  {
    type: 'function' as const,
    name: 'searchPlaces',
    description:
      'Search the local Peshawar mock dataset of 30 attractions, food venues, cafes, parks, and craft halls. Supports filtering by interests, max price per person in PKR, indoorOnly/rainSafeOnly, lowWalkingRequired, wheelchairAccessible, seatingAvailable, kidFriendly, dietaryPreferences, openAtHour, preferredZone, and excludePlaceIds. Returns mock records or an emptyNotice if none match.',
    parameters: {
      type: 'object',
      properties: {
        interests: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Categories such as Heritage, Museum & Culture, Parks & Nature, Traditional Food, Cafe & Tea, Family & Kids, Bazaars & Crafts.',
        },
        maxPricePerPersonPkr: {
          type: 'number',
          description: 'Maximum estimated cost per person in PKR.',
        },
        indoorOnly: {
          type: 'boolean',
          description: 'Set true to retrieve strictly fully indoor venues (essential for heavy rain).',
        },
        rainSafeOnly: {
          type: 'boolean',
          description: 'Set true to retrieve venues sheltered from rain (indoor or covered mixed).',
        },
        lowWalkingRequired: {
          type: 'boolean',
          description: 'Set true for grandparents or visitors who cannot walk far.',
        },
        wheelchairAccessible: {
          type: 'boolean',
          description: 'Set true if step-free wheelchair access is required.',
        },
        seatingAvailable: {
          type: 'boolean',
          description: 'Set true if resting benches/chairs are needed.',
        },
        kidFriendly: {
          type: 'boolean',
          description: 'Set true for families with young children.',
        },
        dietaryPreferences: {
          type: 'array',
          items: { type: 'string' },
          description: 'Options like halal, vegetarian, vegan, kid-friendly, mild-spice.',
        },
        openAtHour: {
          type: 'number',
          description: '24-hour decimal time (e.g. 10.5 for 10:30 AM, 14 for 2:00 PM).',
        },
        preferredZone: {
          type: 'string',
          description: 'Zone: Old City, Saddar, University Town, Hayatabad, Ring Road, or G.T. Road.',
        },
        excludePlaceIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Place IDs to exclude (e.g., already visited or closed early).',
        },
        query: {
          type: 'string',
          description: 'Optional keyword search (e.g. kahwa, museum, pottery, pulao).',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'getAvailableOffers',
    description:
      'Retrieve and validate illustrative PKR offers against expiry date, minimum spend, group size, and time-of-day window. Returns both validOffers and rejectedOffers with exact rejection reasons.',
    parameters: {
      type: 'object',
      properties: {
        placeIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of place IDs to check offers for.',
        },
        estimatedSpendPkr: {
          type: 'number',
          description: 'Estimated group spend at a venue in PKR to test minimum spend conditions.',
        },
        groupSize: {
          type: 'number',
          description: 'Total number of people in the group.',
        },
        visitHour: {
          type: 'number',
          description: 'Planned 24-hour decimal visit time (e.g. 13.5).',
        },
        isRaining: {
          type: 'boolean',
          description: 'Set true to prioritize rainy-day indoor bonus offers.',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'estimateTravel',
    description:
      'Calculate illustrative mock travel time in minutes (with separate base, rush, and rain-delay buffers), distance in km, recommended transport mode, and PKR fare estimate between two Peshawar venues or zones.',
    parameters: {
      type: 'object',
      properties: {
        fromPlaceId: { type: 'string', description: 'Origin place ID from searchPlaces.' },
        toPlaceId: { type: 'string', description: 'Destination place ID from searchPlaces.' },
        fromZone: { type: 'string', description: 'Origin zone if place ID is unavailable.' },
        toZone: { type: 'string', description: 'Destination zone if place ID is unavailable.' },
        groupSize: { type: 'number', description: 'Total group size for transport sizing.' },
        departureHour: { type: 'number', description: 'Departure 24-hour decimal time.' },
        isRaining: { type: 'boolean', description: 'Whether rain-delay buffer applies.' },
      },
      required: ['groupSize'],
    },
  },
  {
    type: 'function' as const,
    name: 'validateBudget',
    description:
      'Deterministically validate an ordered list of candidate placeIds against the PKR budget, computing exact age waivers, single-best eligible offer savings (never double-counted), transport fares (including rain delay buffer), remaining budget, and opening-hour warnings.',
    parameters: {
      type: 'object',
      properties: {
        budgetPkr: { type: 'number', description: 'Total PKR budget cap.' },
        placeIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Ordered list of exact placeIds to price and validate.',
        },
        adults: { type: 'number', description: 'Number of adults in group.' },
        children: { type: 'number', description: 'Number of young children in group.' },
        seniors: { type: 'number', description: 'Number of seniors/grandparents in group.' },
        startHour: { type: 'number', description: 'Start time as 24-hour decimal (e.g. 10 or 13.5).' },
        isRaining: { type: 'boolean', description: 'Whether rain-adjusted transport fares and delays apply.' },
        alreadySpentPkr: {
          type: 'number',
          description: 'Already completed spending in PKR (used during replanning).',
        },
        originPlaceId: {
          type: 'string',
          description: 'Optional last completed placeId when pricing remaining afternoon stops during replanning.',
        },
      },
      required: ['budgetPkr', 'placeIds'],
    },
  },
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function categoryForTool(name: string): AgentLogCategory {
  if (name === 'searchPlaces') return 'places';
  if (name === 'getAvailableOffers') return 'offers';
  if (name === 'estimateTravel') return 'travel';
  return 'checks';
}

function executeToolCall(
  name: string,
  args: Record<string, unknown>
): {
  output: unknown;
  summary: string;
  status: AgentLogEntry['status'];
  outputPreview: Record<string, unknown>;
} {
  if (name === 'searchPlaces') {
    const res = searchPlaces(args as SearchPlacesArgs);
    return {
      output: res,
      status: res.totalMatches > 0 ? 'success' : 'warning',
      summary:
        res.totalMatches > 0
          ? `Retrieved ${res.totalMatches} matching Peshawar place(s) from local mock dataset (not live data).`
          : 'Zero places matched all filters — agent instructed not to invent venues.',
      outputPreview: {
        dataSource: 'mock_local_dataset',
        totalMatches: res.totalMatches,
        sampleNames: res.places.slice(0, 6).map((p) => p.name),
      },
    };
  }
  if (name === 'getAvailableOffers') {
    const res = getAvailableOffers(args as GetAvailableOffersArgs);
    return {
      output: res,
      status: res.validCount > 0 ? 'success' : 'warning',
      summary: `Validated mock offers (${res.referenceDate}): ${res.validCount} eligible, ${res.rejectedCount} rejected.`,
      outputPreview: {
        dataSource: 'mock_local_dataset',
        validCount: res.validCount,
        rejectedCount: res.rejectedCount,
        validOffers: res.validOffers.slice(0, 5).map((o) => `${o.placeName}: ${o.shortLabel}`),
        rejectedReasons: res.rejectedOffers
          .slice(0, 4)
          .map((o) => `${o.placeName}: ${o.rejectionReason}`),
      },
    };
  }
  if (name === 'estimateTravel') {
    const res = estimateTravel(args as EstimateTravelArgs);
    if ('error' in res) {
      return {
        output: res,
        status: 'failed',
        summary: `Travel lookup failed: ${res.error}`,
        outputPreview: { error: res.error },
      };
    }
    return {
      output: res,
      status: 'success',
      summary: `${res.fromPlaceName ?? res.fromZone} → ${res.toPlaceName ?? res.toZone}: ${res.durationMinutes} min (base ${res.baseDurationMinutes}m + peak ${res.peakBufferMinutes}m + rain ${res.rainBufferMinutes}m), Rs ${res.estimatedTransportCostPkr} (${res.recommendedMode}).`,
      outputPreview: {
        dataSource: 'mock_travel_matrix',
        route: `${res.fromPlaceName ?? res.fromZone} → ${res.toPlaceName ?? res.toZone}`,
        departureHour: res.departureHour,
        baseDurationMinutes: res.baseDurationMinutes,
        peakBufferMinutes: res.peakBufferMinutes,
        rainBufferMinutes: res.rainBufferMinutes,
        durationMinutes: res.durationMinutes,
        estimatedTransportCostPkr: res.estimatedTransportCostPkr,
        recommendedMode: res.recommendedMode,
        rainAdjusted: res.rainAdjusted,
      },
    };
  }

  if (name === 'validateBudget') {
    const res = validateBudget(args as unknown as ValidateBudgetArgs);
    return {
      output: res,
      status: res.withinBudget ? (res.warnings.length > 0 ? 'warning' : 'success') : 'warning',
      summary: res.withinBudget
        ? `Budget PASSED: Rs ${res.totalProjectedCostPkr.toLocaleString()} / Rs ${res.budgetPkr.toLocaleString()} (activities Rs ${res.netActivitiesAndFoodPkr.toLocaleString()} + transport Rs ${res.transportCostPkr.toLocaleString()}${res.alreadySpentPkr > 0 ? ` + completed Rs ${res.alreadySpentPkr.toLocaleString()}` : ''}; saves Rs ${res.offerSavingsPkr.toLocaleString()} via offers). Remaining: Rs ${res.remainingBudgetPkr.toLocaleString()}.`
        : `Budget EXCEEDED by Rs ${res.overBudgetByPkr.toLocaleString()}: Rs ${res.totalProjectedCostPkr.toLocaleString()} projected vs Rs ${res.budgetPkr.toLocaleString()} cap.`,
      outputPreview: {
        dataSource: 'deterministic_engine',
        withinBudget: res.withinBudget,
        totalProjectedCostPkr: res.totalProjectedCostPkr,
        netActivitiesAndFoodPkr: res.netActivitiesAndFoodPkr,
        transportCostPkr: res.transportCostPkr,
        ageDiscountSavingsPkr: res.ageDiscountSavingsPkr,
        offerSavingsPkr: res.offerSavingsPkr,
        remainingBudgetPkr: res.remainingBudgetPkr,
        warnings: res.warnings,
      },
    };
  }

  return {
    output: { error: `Unknown tool: ${name}` },
    status: 'failed',
    summary: `Tool call failed — unknown tool requested: ${name}`,
    outputPreview: { error: `Unknown tool: ${name}` },
  };
}

function logFinalItineraryReconciliation(
  option: ItineraryOption,
  agentLog: AgentLogEntry[]
): void {
  // 1. Exact travel legs used in final displayed itinerary
  const legs = option.stops
    .slice(1)
    .filter((s) => Boolean(s.travelFromPrevious))
    .map((s) => {
      const leg = s.travelFromPrevious!;
      return {
        route: `${leg.fromPlaceName ?? leg.fromZone} → ${leg.toPlaceName ?? leg.toZone}`,
        mode: leg.recommendedMode,
        baseMin: leg.baseDurationMinutes,
        peakBufferMin: leg.peakBufferMinutes,
        rainBufferMin: leg.rainBufferMinutes,
        totalMin: leg.durationMinutes,
        costPkr: leg.estimatedTransportCostPkr,
        status: s.status === 'preserved' ? 'completed_preserved' : 'final_scheduled',
      };
    });

  agentLog.push({
    id: crypto.randomUUID(),
    step: agentLog.length + 1,
    timestamp: nowTimeLabel(),
    kind: 'validation',
    category: 'travel',
    status: 'success',
    dataSource: 'deterministic_engine',
    toolName: 'estimateTravel',
    title: `Synchronized final travel legs for ${option.label}`,
    summary: `Confirmed ${legs.length} final leg(s) totaling ${option.validation.totalTravelMinutes} min (incl. ${option.validation.totalRainBufferMinutes} min rain buffer) and Rs ${option.budget.transportCostPkr.toLocaleString()} transport.`,
    outputPreview: {
      totalTravelMinutes: option.validation.totalTravelMinutes,
      totalRainBufferMinutes: option.validation.totalRainBufferMinutes,
      totalTransportCostPkr: option.budget.transportCostPkr,
      legs,
    },
  });

  // 2. Exact applied & rejected offers per final stop
  const applied = option.stops
    .filter((s) => s.appliedOffer)
    .map((s) => ({
      venue: s.placeName,
      offer: s.appliedOffer!.title,
      shortLabel: s.appliedOffer!.shortLabel,
      savingsPkr: s.appliedOffer!.savingsPkr,
      subtotalCheckedPkr: s.appliedOffer!.eligibleSubtotalCheckedPkr,
      expiryDate: s.appliedOffer!.expiryDate,
    }));

  const rejected = option.stops.flatMap((s) =>
    (s.rejectedOffersAtVenue ?? []).map((r) => ({
      venue: s.placeName,
      offer: r.title,
      reason: r.reason,
    }))
  );

  agentLog.push({
    id: crypto.randomUUID(),
    step: agentLog.length + 1,
    timestamp: nowTimeLabel(),
    kind: 'validation',
    category: 'offers',
    status: 'success',
    dataSource: 'deterministic_engine',
    toolName: 'getAvailableOffers',
    title: `Verified final offers for ${option.label}`,
    summary: `Applied ${applied.length} verified offer(s) saving Rs ${option.budget.offerSavingsPkr.toLocaleString()} (max one per stop, never double-counted); ${rejected.length} venue offer(s) skipped or rejected.`,
    outputPreview: {
      totalOfferSavingsPkr: option.budget.offerSavingsPkr,
      totalAgeWaiverSavingsPkr: option.budget.ageDiscountSavingsPkr,
      appliedOffers: applied,
      rejectedOrUnstacked: rejected,
    },
  });

  // 3. Full final consistency audit
  agentLog.push({
    id: crypto.randomUUID(),
    step: agentLog.length + 1,
    timestamp: nowTimeLabel(),
    kind: 'validation',
    category: 'checks',
    status: option.audit.passed
      ? option.audit.checks.some((c) => c.status === 'warning')
        ? 'warning'
        : 'success'
      : 'failed',
    dataSource: 'deterministic_engine',
    toolName: 'deterministicEngine',
    title: `Final consistency audit — ${option.label}: ${option.audit.passed ? 'Passed' : 'Attention required'}`,
    summary: option.audit.summary,
    outputPreview: {
      pricingConvention: option.budget.pricingConvention,
      completedSpentPkr: option.budget.completedSpentPkr,
      futureSpentPkr: option.budget.futureSpentPkr,
      totalSpentPkr: option.budget.totalSpentPkr,
      remainingBudgetPkr: option.budget.remainingBudgetPkr,
      checks: option.audit.checks.map((c) => `${c.status.toUpperCase()}: ${c.label} — ${c.detail}`),
    },
  });
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('The AI agent did not return valid JSON itinerary data.');
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
}

interface ParsedStop {
  placeId: string;
  reasonSelected: string;
  durationMinutesOverride?: number;
}

interface ParsedOption {
  label: string;
  theme: string;
  summary: string;
  stops: ParsedStop[];
  strengths: string[];
  compromises: string[];
}

function normalizeParsedStops(raw: unknown): ParsedStop[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      placeId: typeof item.placeId === 'string' ? item.placeId.trim() : '',
      reasonSelected:
        typeof item.reasonSelected === 'string' && item.reasonSelected.trim()
          ? item.reasonSelected.trim()
          : 'Selected by agent to match preferences and schedule.',
      durationMinutesOverride:
        typeof item.durationMinutes === 'number' && item.durationMinutes >= 25 && item.durationMinutes <= 180
          ? Math.round(item.durationMinutes)
          : undefined,
    }))
    .filter((s) => s.placeId.length > 0);
}

function normalizeParsedOption(raw: unknown, fallbackLabel: string): ParsedOption {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : fallbackLabel,
    theme: typeof obj.theme === 'string' && obj.theme.trim() ? obj.theme.trim() : 'Balanced Local Day',
    summary: typeof obj.summary === 'string' && obj.summary.trim() ? obj.summary.trim() : '',
    stops: normalizeParsedStops(obj.stops),
    strengths: Array.isArray(obj.strengths)
      ? obj.strengths.filter((x): x is string => typeof x === 'string').slice(0, 4)
      : [],
    compromises: Array.isArray(obj.compromises)
      ? obj.compromises.filter((x): x is string => typeof x === 'string').slice(0, 4)
      : [],
  };
}

function isRetryableStatus(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('overloaded');
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      if (attempt < maxRetries && isRetryableStatus(err)) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      throw err;
    }
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runAgentToolLoop(params: {
  systemInstruction: string;
  userPrompt: string;
  agentLog: AgentLogEntry[];
  maxTurns?: number;
}): Promise<string> {
  const { systemInstruction, userPrompt, agentLog, maxTurns = 4 } = params;
  const ai = getGeminiClient();
  const config = getProviderConfig();

  const history: unknown[] = [
    { type: 'user_input', content: [{ type: 'text', text: userPrompt }] },
  ];

  let finalText = '';
  const startedAt = Date.now();
  const TOTAL_DEADLINE_MS = 45_000;

  for (let turn = 0; turn < maxTurns; turn++) {
    const elapsed = Date.now() - startedAt;
    const remainingMs = TOTAL_DEADLINE_MS - elapsed;
    if (remainingMs <= 1500) {
      throw new Error(
        `AI planning request exceeded ${Math.round(TOTAL_DEADLINE_MS / 1000)}s deadline on turn ${turn + 1}. Please retry.`
      );
    }

    const turnTimeoutMs = Math.min(20_000, remainingMs);
    const turnStart = Date.now();

    let interaction;
    try {
      interaction = await callWithRetry(() =>
        withTimeout(
          ai.interactions.create({
            model: config.model,
            input: history as never,
            system_instruction: systemInstruction,
            tools: AGENT_TOOLS,
            generation_config: { thinking_level: 'minimal' },
            store: false,
          }),
          turnTimeoutMs,
          `Gemini turn ${turn + 1} (${config.model})`
        )
      );
      console.log(
        `[Peshawar DayMate Agent] Turn ${turn + 1} completed in ${Date.now() - turnStart}ms (model: ${config.model})`
      );
    } catch (err) {
      console.error(
        `[Peshawar DayMate Agent] Turn ${turn + 1} FAILED after ${Date.now() - turnStart}ms (model: ${config.model}):`,
        err
      );
      agentLog.push({
        id: crypto.randomUUID(),
        step: agentLog.length + 1,
        timestamp: nowTimeLabel(),
        kind: 'error',
        category: 'checks',
        status: 'failed',
        dataSource: 'gemini_agent',
        title: `Model turn ${turn + 1} failed`,
        summary: err instanceof Error ? err.message : 'Unexpected model error.',
      });
      throw err;
    }

    const steps = (interaction.steps ?? []) as Array<Record<string, unknown>>;
    history.push(...steps);

    const functionCalls = steps.filter((s) => s.type === 'function_call') as Array<{
      type: 'function_call';
      id: string;
      name: string;
      arguments?: Record<string, unknown>;
    }>;

    if (functionCalls.length === 0) {
      finalText = interaction.output_text ?? '';
      break;
    }

    const resultSteps: Array<{
      type: 'function_result';
      call_id: string;
      name: string;
      result: string;
    }> = [];

    for (const call of functionCalls) {
      const safeArgs = call.arguments && typeof call.arguments === 'object' ? call.arguments : {};
      const cat = categoryForTool(call.name);

      agentLog.push({
        id: crypto.randomUUID(),
        step: agentLog.length + 1,
        timestamp: nowTimeLabel(),
        kind: 'tool_call',
        category: cat,
        status: 'success',
        dataSource: 'gemini_agent',
        toolName: call.name as AgentLogEntry['toolName'],
        title: `Called ${call.name}`,
        summary: `Agent requested ${call.name} against local illustrative demo data.`,
        inputPreview: safeArgs,
      });

      const execution = executeToolCall(call.name, safeArgs);

      agentLog.push({
        id: crypto.randomUUID(),
        step: agentLog.length + 1,
        timestamp: nowTimeLabel(),
        kind: 'tool_result',
        category: cat,
        status: execution.status,
        dataSource: 'mock_local_data',
        toolName: call.name as AgentLogEntry['toolName'],
        title: `${call.name} returned ${execution.status === 'failed' ? 'error' : 'mock data'}`,
        summary: execution.summary,
        outputPreview: execution.outputPreview,
      });

      resultSteps.push({
        type: 'function_result',
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(execution.output),
      });
    }

    history.push(...resultSteps);
  }

  return finalText;
}

export async function generateInitialDayPlan(tripRequest: TripRequest): Promise<PlanResponse> {
  const agentLog: AgentLogEntry[] = [];
  const config = getProviderConfig();

  const systemInstruction = `You are Peshawar DayMate, a careful, budget-conscious AI day-planning agent for Peshawar, Pakistan.
Efficiency rule: call ALL initial tools in parallel on Turn 1 (e.g. searchPlaces, getAvailableOffers, and if needed a second searchPlaces call) so the plan completes quickly.
You MUST use the declared function tools BEFORE returning your JSON:
1. Turn 1 (parallel): call searchPlaces to inspect real place IDs, prices, opening hours, indoor/outdoor status, and accessibility, AND call getAvailableOffers to check eligible vs rejected offers.
2. Turn 2 (parallel): call estimateTravel for key legs between candidate stops AND call validateBudget once for your candidate optionA stop list and once for your candidate optionB stop list to confirm BOTH stay within the PKR budget before finalizing.
3. If validateBudget reports overBudgetByPkr > 0, adjust stops to lower-cost options before outputting JSON.

Rules:
- NEVER invent place IDs, prices, offers, or travel times. Only use exact placeId values returned by searchPlaces.
- Create TWO meaningfully distinct itinerary alternatives (optionA and optionB), each with 4 to 5 stops in logical geographic order to limit travel fatigue.
- Keep BOTH options comfortably within the user's PKR budget including estimated transport! Factor in child/senior discounts and valid offers.
- Make optionA and optionB genuinely different trade-offs (for example, Option A prioritizes low walking, indoor/heritage comfort and highest savings; Option B offers a lively park/outdoor stop for kids + classic traditional dining). If it is NOT raining, including an outdoor family park/viewpoint in Option B makes midday rain replanning clear and helpful.
- Respect accessibility needs (especially lowWalkingRequired & seatingAvailable for grandparents), dietary preferences, and opening hours.
- When you have gathered tool results, respond ONLY with a valid JSON object matching this shape (no extra prose outside JSON):
{
  "agentReasoning": "Brief 2-3 sentence explanation of how you weighed budget, interests, group size, mobility needs, and weather across the two alternatives.",
  "optionA": {
    "label": "Short descriptive title",
    "theme": "2-4 word theme",
    "summary": "1-2 clear sentences",
    "stops": [
      { "placeId": "exact-id-from-tool", "reasonSelected": "Concise reason tied to user needs", "durationMinutes": 60 }
    ],
    "strengths": ["...", "..."],
    "compromises": ["...", "..."]
  },
  "optionB": {
    "label": "Short descriptive title",
    "theme": "2-4 word theme",
    "summary": "1-2 clear sentences",
    "stops": [
      { "placeId": "exact-id-from-tool", "reasonSelected": "Concise reason tied to user needs", "durationMinutes": 60 }
    ],
    "strengths": ["...", "..."],
    "compromises": ["...", "..."]
  }
}`;

  const userPrompt = `Plan a day in Peshawar for this group:
- Budget: Rs ${tripRequest.budgetPkr.toLocaleString()} PKR total (including food, activities, AND local transport)
- Group size: ${tripRequest.group.total} people (${tripRequest.group.adults} adults, ${tripRequest.group.children} young children, ${tripRequest.group.seniors} senior/grandparent)
- Start time: ${tripRequest.startTime}
- Available window: ${tripRequest.availableHours} hours
- Interests: ${tripRequest.interests.join(', ') || 'Family-friendly mix'}
- Food & dietary preferences: ${tripRequest.dietaryPreferences.join(', ') || 'Halal'}
- Accessibility needs: lowWalkingRequired=${tripRequest.mobilityNeeds.lowWalkingRequired}, wheelchairAccessible=${tripRequest.mobilityNeeds.wheelchairAccessible}, frequentSeating=${tripRequest.mobilityNeeds.frequentSeating}
- Current weather: ${tripRequest.isRaining ? 'Raining (must use rain-safe indoor places)' : 'Clear / dry morning'}
${tripRequest.notes ? `- Extra notes: ${tripRequest.notes}` : ''}

Call searchPlaces, getAvailableOffers, and estimateTravel first, then output the JSON for optionA and optionB (at least 4 distinct stops each, exact placeIds only).`;

  const rawText = await runAgentToolLoop({
    systemInstruction,
    userPrompt,
    agentLog,
    maxTurns: 5,
  });

  const parsed = extractJsonObject(rawText);
  const parsedA = normalizeParsedOption(parsed.optionA, 'Option A — Balanced Comfort');
  const parsedB = normalizeParsedOption(parsed.optionB, 'Option B — Explorer & Park Mix');

  if (parsedA.stops.length < 3 || parsedB.stops.length < 3) {
    throw new Error('The agent could not assemble two valid multi-stop itineraries from the available dataset.');
  }

  // Filter out unknown placeIds deterministically and log any dropped hallucinations
  const filterValidStops = (label: string, list: ParsedStop[]) =>
    list.filter((s) => {
      const exists = Boolean(getPlaceById(s.placeId));
      if (!exists) {
        agentLog.push({
          id: crypto.randomUUID(),
          step: agentLog.length + 1,
          timestamp: nowTimeLabel(),
          kind: 'validation',
          category: 'checks',
          status: 'warning',
          dataSource: 'deterministic_engine',
          toolName: 'deterministicEngine',
          title: `Rejected unknown venue ID in ${label}`,
          summary: `Dropped "${s.placeId}" because it does not exist in the local Peshawar mock dataset.`,
        });
      }
      return exists;
    });

  const validStopsA = filterValidStops(parsedA.label, parsedA.stops);
  const validStopsB = filterValidStops(parsedB.label, parsedB.stops);

  const optionA = buildValidatedItinerary({
    id: 'option-a',
    label: parsedA.label,
    theme: parsedA.theme,
    summary: parsedA.summary || 'Balanced day plan minimizing travel and walking fatigue.',
    tripRequest,
    selectedStops: validStopsA,
    isRaining: Boolean(tripRequest.isRaining),
    strengths: parsedA.strengths,
    compromises: parsedA.compromises,
  });

  const optionB = buildValidatedItinerary({
    id: 'option-b',
    label: parsedB.label,
    theme: parsedB.theme,
    summary: parsedB.summary || 'Alternative route pairing cultural sights with variety.',
    tripRequest,
    selectedStops: validStopsB,
    isRaining: Boolean(tripRequest.isRaining),
    strengths: parsedB.strengths,
    compromises: parsedB.compromises,
  });

  if (optionA.stops.length < 4 || optionB.stops.length < 4) {
    agentLog.push({
      id: crypto.randomUUID(),
      step: agentLog.length + 1,
      timestamp: nowTimeLabel(),
      kind: 'validation',
      category: 'checks',
      status: 'warning',
      dataSource: 'deterministic_engine',
      toolName: 'deterministicEngine',
      title: 'Stop count below 4-stop target',
      summary: `Option A returned ${optionA.stops.length} valid stop(s) and Option B returned ${optionB.stops.length} valid stop(s) after filtering unknown IDs.`,
    });
  }

  // Synchronize exact final travel, offers & consistency audit into the Agent Activity Log
  logFinalItineraryReconciliation(optionA, agentLog);
  logFinalItineraryReconciliation(optionB, agentLog);

  const comparison = compareItineraries(optionA, optionB, tripRequest);

  const agentReasoning =
    typeof parsed.agentReasoning === 'string' && parsed.agentReasoning.trim()
      ? parsed.agentReasoning.trim()
      : comparison.whyRecommended;

  agentLog.push({
    id: crypto.randomUUID(),
    step: agentLog.length + 1,
    timestamp: nowTimeLabel(),
    kind: 'decision',
    category: 'decisions',
    status: 'success',
    dataSource: 'deterministic_engine',
    toolName: 'deterministicEngine',
    title: `Selected ${comparison.recommendedOptionId === 'option-a' ? optionA.label : optionB.label}`,
    summary: `${comparison.whyRecommended} ${comparison.whyOtherRejected}`,
    reasoning: agentReasoning,
    outputPreview: {
      recommendedOption: comparison.recommendedOptionId === 'option-a' ? optionA.label : optionB.label,
      distinctStopsCompared: comparison.distinctStopsCount,
      sharedStopsCount: comparison.sharedStopsCount,
      decisionFactors: comparison.decisionFactors,
      whyOtherNotPrimary: comparison.whyOtherRejected,
      compromisesMade: comparison.compromisesMade,
    },
  });

  return {
    requestId: crypto.randomUUID(),
    generatedAt: new Date().toISOString(),
    providerUsed: config.provider,
    demoNotice: DEMO_NOTICE,
    agentReasoning,
    tripRequest,
    optionA,
    optionB,
    comparison,
    agentLog,
  };
}

export async function replanItinerary(req: ReplanRequest): Promise<ReplanResponse> {
  const agentLog: AgentLogEntry[] = [];
  const config = getProviderConfig();

  const completedSet = new Set(req.completedStopIds);
  const rawPreservedStops = req.activeOption.stops.filter(
    (s) => completedSet.has(s.placeId) && s.placeId !== req.disruptedStopId
  );

  // Compute true completed spend strictly across preserved stops with zero dangling legs to removed venues
  const preservedOnlySnapshot = buildValidatedItinerary({
    id: 'revised-plan',
    label: 'Preserved Snapshot',
    theme: 'Completed stops only',
    summary: 'Exact completed spend before midday replan.',
    tripRequest: req.tripRequest,
    selectedStops: [],
    preservedStops: rawPreservedStops,
    isRaining: false,
  });

  const spentSoFarPkr = preservedOnlySnapshot.budget.completedSpentPkr;
  const completedActivitiesPkr = preservedOnlySnapshot.budget.completedActivitiesCostPkr;
  const completedTransportPkr = preservedOnlySnapshot.budget.completedTransportCostPkr;
  const remainingBudgetPkr = req.tripRequest.budgetPkr - spentSoFarPkr;

  const disruptionHour = parseTimeToHour(req.disruptionTime);
  const startHour = parseTimeToHour(req.tripRequest.startTime);
  const endWindowHour = startHour + req.tripRequest.availableHours;
  const remainingHours = Math.max(1.5, endWindowHour - disruptionHour);
  const excludePlaceIds = Array.from(
    new Set([...req.completedStopIds, req.disruptedStopId])
  );

  agentLog.push({
    id: crypto.randomUUID(),
    step: agentLog.length + 1,
    timestamp: nowTimeLabel(),
    kind: 'replan',
    category: 'decisions',
    status: 'warning',
    dataSource: 'deterministic_engine',
    toolName: 'deterministicEngine',
    title: `Midday disruption triggered at ${req.disruptionTime}`,
    summary: `Preserved ${rawPreservedStops.length} completed stop(s). Completed spend: Rs ${spentSoFarPkr.toLocaleString()} (activities Rs ${completedActivitiesPkr.toLocaleString()} + transport Rs ${completedTransportPkr.toLocaleString()}). Remaining budget: Rs ${remainingBudgetPkr.toLocaleString()} over ~${remainingHours.toFixed(1)}h.`,
    outputPreview: {
      preservedPlaces: rawPreservedStops.map((s) => s.placeName),
      disruptedPlaceId: req.disruptedStopId,
      completedActivitiesPkr,
      completedTransportPkr,
      completedSpentPkr: spentSoFarPkr,
      effectiveBudgetPkr: req.tripRequest.budgetPkr,
      effectiveAvailableHours: req.tripRequest.availableHours,
      remainingBudgetPkr,
      mobilityNeeds: req.tripRequest.mobilityNeeds,
      updatedPreferencesNote: req.updatedPreferencesNote,
      isRaining: req.isRaining,
    },
  });

  const systemInstruction = `You are Peshawar DayMate executing an adaptive MIDDAY REPLAN.
Efficiency rule: call ALL needed tools in parallel on Turn 1 (searchPlaces, getAvailableOffers, and estimateTravel) so the revised plan finishes quickly.
A weather/closure disruption occurred. You MUST:
1. Preserve all completed stops (they are already locked by the server — do NOT repeat their placeIds in your new afternoon list).
2. Call searchPlaces with indoorOnly=${req.isRaining ? 'true' : 'false'}, rainSafeOnly=${req.isRaining ? 'true' : 'false'}, openAtHour=${disruptionHour.toFixed(1)}, excludePlaceIds=${JSON.stringify(excludePlaceIds)}, and accessibility filters matching the group.
3. Call getAvailableOffers with isRaining=${req.isRaining ? 'true' : 'false'} to check rainy-day indoor offers.
4. Call estimateTravel with isRaining=${req.isRaining ? 'true' : 'false'} to account for wet-road travel delays and car fares.
5. Call validateBudget with budgetPkr=${req.tripRequest.budgetPkr}, alreadySpentPkr=${spentSoFarPkr}, originPlaceId=${JSON.stringify(rawPreservedStops[rawPreservedStops.length - 1]?.placeId ?? undefined)}, isRaining=${req.isRaining ? 'true' : 'false'}, and your candidate afternoon placeIds to verify the revised total stays within budget.
6. Select 2 to 3 NEW indoor, rain-safe, accessible afternoon stops that fit the remaining budget (Rs ${Math.max(0, remainingBudgetPkr).toLocaleString()}) and remaining time (~${remainingHours.toFixed(1)} hours). Include a warm indoor meal or tea break if dining hasn't been completed yet.
7. NEVER include closed/disrupted venues or outdoor exposed venues when raining.
8. NEVER invent placeIds or offer details. Respond ONLY with valid JSON:
{
  "agentReasoning": "Brief explanation of why these replacements were chosen for the weather/closure while preserving completed stops and budget.",
  "label": "Revised Rain-Safe Afternoon Plan",
  "theme": "Indoor Heritage & Family Comfort",
  "summary": "Clear 1-2 sentence explanation of how the afternoon adapted to rain and closure.",
  "stops": [
    { "placeId": "exact-indoor-id", "reasonSelected": "Why this indoor replacement fits weather, budget, and elders/kids", "durationMinutes": 60 }
  ],
  "strengths": ["...", "..."],
  "compromises": ["...", "..."]
}`;

  const lastCompleted = preservedOnlySnapshot.stops[preservedOnlySnapshot.stops.length - 1];
  const disruptedStop = req.activeOption.stops.find((s) => s.placeId === req.disruptedStopId);
  const userPrompt = `Midday Replan Request:
- Disruption time: ${req.disruptionTime}
- Weather: ${req.isRaining ? 'Heavy rain started — ALL remaining stops MUST be indoor and rain-safe.' : 'Weather change'}
- Disruption reason: ${req.disruptionReason}
- Disrupted/closed venue to DROP: ${disruptedStop?.placeName ?? req.disruptedStopId} (id: ${req.disruptedStopId})
- Completed stops (LOCKED & PRESERVED): ${preservedOnlySnapshot.stops.map((s) => `${s.placeName} (${s.arrivalTime}–${s.departureTime})`).join(', ') || 'None'}
- Current location / last completed stop: ${lastCompleted ? `${lastCompleted.placeName} (${lastCompleted.zone})` : 'Starting point'}
- Remaining budget for future stops + transport: Rs ${remainingBudgetPkr.toLocaleString()} PKR (completed spend already Rs ${spentSoFarPkr.toLocaleString()})
- Remaining time window: ~${remainingHours.toFixed(1)} hours (until roughly ${Math.floor(endWindowHour)}:00)
- Group: ${req.tripRequest.group.total} (${req.tripRequest.group.adults} adults, ${req.tripRequest.group.children} children, ${req.tripRequest.group.seniors} senior)
- Accessibility: lowWalkingRequired=${req.tripRequest.mobilityNeeds.lowWalkingRequired}, wheelchairAccessible=${req.tripRequest.mobilityNeeds.wheelchairAccessible}
- Dietary preferences: ${req.tripRequest.dietaryPreferences.join(', ') || 'Halal'}
- Original unvisited stops that are NOT disrupted (you may keep them if indoor & rain-safe, or replace if exposed): ${req.activeOption.stops
    .filter((s) => !completedSet.has(s.placeId) && s.placeId !== req.disruptedStopId)
    .map((s) => `${s.placeName} (id: ${s.placeId}, indoorOutdoor: ${s.indoorOutdoor}, rainSafe: ${s.rainSafe})`)
    .join('; ') || 'None'}

Use searchPlaces, getAvailableOffers, and estimateTravel, then return ONLY the JSON for the revised remaining afternoon stops.`;

  const rawText = await runAgentToolLoop({
    systemInstruction,
    userPrompt,
    agentLog,
    maxTurns: 5,
  });

  const parsed = extractJsonObject(rawText);
  const parsedRevised = normalizeParsedOption(parsed, 'Revised Rain-Safe Afternoon Plan');

  // Strict deterministic guard: never keep disrupted, completed, unknown, or rain-exposed future stops
  const safeNewStops = parsedRevised.stops
    .filter((s) => {
      if (completedSet.has(s.placeId) || s.placeId === req.disruptedStopId) {
        return false;
      }
      const place = getPlaceById(s.placeId);
      if (!place) {
        agentLog.push({
          id: crypto.randomUUID(),
          step: agentLog.length + 1,
          timestamp: nowTimeLabel(),
          kind: 'validation',
          category: 'checks',
          status: 'warning',
          dataSource: 'deterministic_engine',
          toolName: 'deterministicEngine',
          title: 'Rejected unknown replacement stop',
          summary: `Dropped "${s.placeId}" because it is not present in the local Peshawar mock dataset.`,
        });
        return false;
      }
      if (req.isRaining && (!place.rainSafe || place.indoorOutdoor === 'outdoor')) {
        agentLog.push({
          id: crypto.randomUUID(),
          step: agentLog.length + 1,
          timestamp: nowTimeLabel(),
          kind: 'decision',
          category: 'decisions',
          status: 'warning',
          dataSource: 'deterministic_engine',
          toolName: 'deterministicEngine',
          title: `Rejected rain-exposed candidate: ${place.name}`,
          summary: `${place.name} is ${place.indoorOutdoor} (rainSafe=${place.rainSafe}) and was excluded from the rainy afternoon plan.`,
        });
        return false;
      }
      if (req.tripRequest.mobilityNeeds.wheelchairAccessible && !place.accessibility.wheelchairAccessible) {
        agentLog.push({
          id: crypto.randomUUID(),
          step: agentLog.length + 1,
          timestamp: nowTimeLabel(),
          kind: 'decision',
          category: 'decisions',
          status: 'warning',
          dataSource: 'deterministic_engine',
          toolName: 'deterministicEngine',
          title: `Rejected non-accessible candidate: ${place.name}`,
          summary: `${place.name} is not wheelchair-accessible in the dataset and was excluded to honor updated mobility requirements.`,
        });
        return false;
      }
      return true;
    })
    .map((s) => ({
      ...s,
      status: 'added_replan' as const,
    }));

  const revisedOption = buildValidatedItinerary({
    id: 'revised-plan',
    label: parsedRevised.label,
    theme: parsedRevised.theme,
    summary:
      parsedRevised.summary ||
      'Preserved completed morning stops and shifted the afternoon to rain-safe, low-walking indoor venues.',
    tripRequest: { ...req.tripRequest, isRaining: req.isRaining },
    selectedStops: safeNewStops,
    preservedStops: preservedOnlySnapshot.stops,
    startFromHour: disruptionHour,
    isRaining: req.isRaining,
    closedEarlyPlaceIds: [req.disruptedStopId],
    isReplan: true,
    completedStopIds: rawPreservedStops.map((s) => s.placeId),
    disruptedStopId: req.disruptedStopId,
    strengths: parsedRevised.strengths,
    compromises: parsedRevised.compromises,
  });

  const changes = computeReplanDiff({
    previousOption: req.activeOption,
    revisedOption,
    completedStopIds: rawPreservedStops.map((s) => s.placeId),
    disruptedStopId: req.disruptedStopId,
    disruptionTime: req.disruptionTime,
    disruptionReason: req.disruptionReason,
    isRaining: req.isRaining,
  });

  logFinalItineraryReconciliation(revisedOption, agentLog);

  const replanReasoning =
    typeof parsed.agentReasoning === 'string' && parsed.agentReasoning.trim()
      ? parsed.agentReasoning.trim()
      : changes.explanation;

  agentLog.push({
    id: crypto.randomUUID(),
    step: agentLog.length + 1,
    timestamp: nowTimeLabel(),
    kind: 'decision',
    category: 'decisions',
    status: revisedOption.audit.passed ? 'success' : 'warning',
    dataSource: 'deterministic_engine',
    toolName: 'deterministicEngine',
    title: 'Proposed replan awaiting user approval',
    summary: changes.explanation,
    reasoning: replanReasoning,
    outputPreview: {
      requiresUserApproval: true,
      preserved: changes.preservedStops.map((s) => s.placeName),
      removed: changes.removedStops.map((s) => `${s.placeName} (${s.reason})`),
      added: changes.addedStops.map((s) => s.placeName),
      completedSpentPkr: changes.completedSpentPkr,
      futureSpentPkr: revisedOption.budget.futureSpentPkr,
      remainingBudgetAfterPkr: changes.remainingBudgetAfterPkr,
    },
  });

  return {
    requestId: crypto.randomUUID(),
    replannedAt: new Date().toISOString(),
    providerUsed: config.provider,
    demoNotice: DEMO_NOTICE,
    requiresUserApproval: true,
    agentReasoning: replanReasoning,
    previousOption: req.activeOption,
    revisedOption,
    changes,
    audit: revisedOption.audit,
    agentLog,
  };
}
