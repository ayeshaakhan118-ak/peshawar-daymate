import React, { useEffect, useState } from 'react';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { WelcomeView } from './components/WelcomeView.tsx';
import { PlanForm } from './components/PlanForm.tsx';
import { ItineraryDashboard } from './components/ItineraryDashboard.tsx';
import { ReplanModal } from './components/ReplanModal.tsx';
import { ExplorePlacesView } from './components/ExplorePlacesView.tsx';
import { OffersView } from './components/OffersView.tsx';
import { AgentLogPanel } from './components/AgentLogPanel.tsx';
import {
  AlternativeStopModal,
  type StopAlternativeItem,
} from './components/AlternativeStopModal.tsx';
import {
  ItineraryConfirmModal,
  type PendingItineraryEdit,
} from './components/ItineraryConfirmModal.tsx';
import { PHOTO_CREDITS } from './utils/editorialMedia.ts';
import type {
  AgentLogEntry,
  EvaluatedOffer,
  ItineraryOption,
  ItineraryStop,
  Place,
  PlanResponse,
  ReplanResponse,
  TripRequest,
} from './shared/types.ts';

/** Mandatory BuildSprint 2026 family test scenario preset */
const FAMILY_FIVE_PRESET: TripRequest = {
  budgetPkr: 8000,
  group: {
    total: 5,
    adults: 2,
    children: 2,
    seniors: 1,
  },
  startTime: '10:00',
  availableHours: 8,
  interests: [
    'Heritage',
    'Museum & Culture',
    'Parks & Nature',
    'Traditional Food',
    'Cafe & Tea',
    'Family & Kids',
  ],
  dietaryPreferences: ['halal', 'kid-friendly', 'mild-spice'],
  mobilityNeeds: {
    lowWalkingRequired: true,
    wheelchairAccessible: false,
    frequentSeating: true,
  },
  notes:
    'Family of 5 including two young children and a grandparent who cannot walk far. Keep pacing gentle with seating breaks and mild kid-friendly food.',
  isRaining: false,
};

function currentTimestampLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

async function safeFetchJson<T>(url: string, init?: RequestInit, fallbackError = 'Request failed.'): Promise<T> {
  const res = await fetch(url, init);
  const contentType = res.headers.get('content-type') ?? '';
  const rawText = await res.text();
  const isJsonContentType = contentType.toLowerCase().includes('application/json');

  let parsed: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      console.error('[API] Received non-JSON response', {
        url,
        status: res.status,
        contentType,
        bodySnippet: rawText.slice(0, 300),
      });
      throw new Error(
        res.ok
          ? `Server returned an unexpected non-JSON response (${res.status}) from ${url}. Please try again.`
          : `Server returned HTTP ${res.status} (${res.statusText || 'error'}) with a non-JSON response from ${url}. Please try again.`
      );
    }
  }

  if (!res.ok) {
    const serverMessage =
      parsed && typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error
        : fallbackError;
    console.error('[API] Request failed', {
      url,
      status: res.status,
      contentType,
      code: parsed?.code,
      error: serverMessage,
    });
    throw new Error(serverMessage);
  }

  if (!parsed || !isJsonContentType) {
    if (!parsed) {
      console.error('[API] Empty response body', { url, status: res.status, contentType });
      throw new Error(`Server returned an empty response (${res.status}) from ${url}.`);
    }
  }

  return parsed as T;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('welcome');
  const [tripRequest, setTripRequest] = useState<TripRequest>(FAMILY_FIVE_PRESET);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [replan, setReplan] = useState<ReplanResponse | null>(null);
  const [pendingReplan, setPendingReplan] = useState<ReplanResponse | null>(null);
  const [pendingReplanOverrides, setPendingReplanOverrides] = useState<{
    isRaining: boolean;
    updatedBudgetPkr?: number;
    updatedAvailableHours?: number;
    updatedMobilityNeeds?: TripRequest['mobilityNeeds'];
    updatedPreferencesNote?: string;
  } | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<'option-a' | 'option-b' | 'revised-plan'>('option-a');
  const [showFormWhenPlanned, setShowFormWhenPlanned] = useState(false);

  // User approval & completed stop tracking state
  const [approvedPlanKey, setApprovedPlanKey] = useState<string | null>(null);
  const [approvedAt, setApprovedAt] = useState<string | null>(null);
  const [completedStopIds, setCompletedStopIds] = useState<string[]>([]);
  const [userActionLogs, setUserActionLogs] = useState<AgentLogEntry[]>([]);

  const [isPlanning, setIsPlanning] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [isReplanModalOpen, setIsReplanModalOpen] = useState(false);
  const [isReplanning, setIsReplanning] = useState(false);
  const [replanError, setReplanError] = useState<string | null>(null);

  // Interactive itinerary edit state (swap / reorder / remove with confirmation)
  const [altTargetStop, setAltTargetStop] = useState<ItineraryStop | null>(null);
  const [altItems, setAltItems] = useState<StopAlternativeItem[]>([]);
  const [altLoading, setAltLoading] = useState(false);
  const [altError, setAltError] = useState<string | null>(null);
  const [pendingEdit, setPendingEdit] = useState<
    (PendingItineraryEdit & { targetOptionId: 'option-a' | 'option-b' | 'revised-plan'; logEntry: AgentLogEntry }) | null
  >(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [isUpdatingBudget, setIsUpdatingBudget] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [shortlistPlaceIds, setShortlistPlaceIds] = useState<string[]>([]);

  const [places, setPlaces] = useState<Place[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [validOffers, setValidOffers] = useState<EvaluatedOffer[]>([]);
  const [rejectedOffers, setRejectedOffers] = useState<EvaluatedOffer[]>([]);
  const [offersRefDate, setOffersRefDate] = useState('2026-12-26');
  const [offersTotalCount, setOffersTotalCount] = useState(18);
  const [offersLoading, setOffersLoading] = useState(false);
  const [offersError, setOffersError] = useState<string | null>(null);

  const fetchPlaces = async () => {
    setPlacesLoading(true);
    setPlacesError(null);
    try {
      const data = await safeFetchJson<{ allPlaces?: Place[] }>(
        '/api/places',
        undefined,
        'Unable to load simulated demo places dataset.'
      );
      if (Array.isArray(data.allPlaces)) {
        setPlaces(data.allPlaces);
      }
    } catch (err) {
      console.error('[Places] Failed to fetch places:', err);
      setPlacesError(
        err instanceof Error ? err.message : 'Unable to load simulated demo places dataset.'
      );
    } finally {
      setPlacesLoading(false);
    }
  };

  useEffect(() => {
    void fetchPlaces();
    void fetchOffers(5, 1500, false);
  }, []);

  const appendUserLog = (entry: Omit<AgentLogEntry, 'id' | 'step' | 'timestamp'>) => {
    setUserActionLogs((prev) => [
      {
        ...entry,
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        step: prev.length + 1,
        timestamp: currentTimestampLabel(),
      },
      ...prev,
    ]);
  };

  const fetchOffers = async (groupSize: number, spend: number, raining: boolean) => {
    setOffersLoading(true);
    setOffersError(null);
    try {
      const data = await safeFetchJson<{
        validOffers?: EvaluatedOffer[];
        rejectedOffers?: EvaluatedOffer[];
        referenceDate?: string;
        totalDatasetCount?: number;
      }>(
        `/api/offers?groupSize=${encodeURIComponent(groupSize)}&estimatedSpendPkr=${encodeURIComponent(spend)}&isRaining=${raining}`,
        undefined,
        'Could not load simulated offers.'
      );
      setValidOffers(Array.isArray(data.validOffers) ? data.validOffers : []);
      setRejectedOffers(Array.isArray(data.rejectedOffers) ? data.rejectedOffers : []);
      if (data.referenceDate) setOffersRefDate(data.referenceDate);
      if (typeof data.totalDatasetCount === 'number') setOffersTotalCount(data.totalDatasetCount);
    } catch (err) {
      console.error('[Offers] Failed to fetch offers:', err);
      setOffersError(
        err instanceof Error ? err.message : 'Could not load simulated offers.'
      );
    } finally {
      setOffersLoading(false);
    }
  };

  const handleGeneratePlan = async (overrideRequest?: TripRequest) => {
    const reqPayload = overrideRequest ?? tripRequest;
    setIsPlanning(true);
    setPlanError(null);
    setReplan(null);
    setPendingReplan(null);
    setPendingReplanOverrides(null);
    setApprovedPlanKey(null);
    setApprovedAt(null);
    setCompletedStopIds([]);
    setUserActionLogs([]);

    try {
      const data = await safeFetchJson<PlanResponse>(
        '/api/plan',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqPayload),
        },
        'Could not generate day plan.'
      );
      setPlan(data);
      setSelectedOptionId(data.comparison?.recommendedOptionId ?? 'option-a');
      setShowFormWhenPlanned(false);
      setActiveView('planner');
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : 'Unexpected planning error.');
      setActiveView('planner');
      setShowFormWhenPlanned(true);
    } finally {
      setIsPlanning(false);
    }
  };

  const handleProposeReplan = async (payload: {
    completedStopIds: string[];
    disruptedStopId: string;
    disruptionTime: string;
    disruptionReason: string;
    isRaining: boolean;
    updatedBudgetPkr?: number;
    updatedAvailableHours?: number;
    updatedMobilityNeeds?: TripRequest['mobilityNeeds'];
    updatedPreferencesNote?: string;
  }) => {
    if (!plan) return;
    const baseOption =
      selectedOptionId === 'revised-plan' && replan
        ? replan.revisedOption
        : selectedOptionId === 'option-b'
        ? plan.optionB
        : plan.optionA;

    setIsReplanning(true);
    setReplanError(null);

    try {
      const data = await safeFetchJson<ReplanResponse>(
        '/api/replan',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripRequest: plan.tripRequest,
            activeOption: baseOption,
            ...payload,
          }),
        },
        'Could not prepare replan proposal.'
      );
      // Require explicit user approval before applying the revised itinerary
      setPendingReplan(data);
      setPendingReplanOverrides({
        isRaining: payload.isRaining,
        updatedBudgetPkr: payload.updatedBudgetPkr,
        updatedAvailableHours: payload.updatedAvailableHours,
        updatedMobilityNeeds: payload.updatedMobilityNeeds,
        updatedPreferencesNote: payload.updatedPreferencesNote,
      });
      setCompletedStopIds(payload.completedStopIds);
      setIsReplanModalOpen(false);
      setActiveView('planner');
      setShowFormWhenPlanned(false);
    } catch (err) {
      setReplanError(err instanceof Error ? err.message : 'Unexpected replan error.');
    } finally {
      setIsReplanning(false);
    }
  };

  const handleApprovePendingReplan = () => {
    if (!pendingReplan) return;
    const approved = pendingReplan;
    const overrides = pendingReplanOverrides;
    setReplan(approved);
    setPendingReplan(null);
    setPendingReplanOverrides(null);
    setSelectedOptionId('revised-plan');
    const ts = currentTimestampLabel();
    setApprovedPlanKey('revised-plan');
    setApprovedAt(ts);

    setPlan((prev) => {
      if (!prev) return prev;
      const mergedNotes = overrides?.updatedPreferencesNote
        ? [prev.tripRequest.notes, `Replan preference: ${overrides.updatedPreferencesNote}`]
            .filter(Boolean)
            .join(' ')
        : prev.tripRequest.notes;
      return {
        ...prev,
        tripRequest: {
          ...prev.tripRequest,
          isRaining: overrides?.isRaining ?? prev.tripRequest.isRaining,
          budgetPkr:
            overrides?.updatedBudgetPkr ?? approved.revisedOption.budget.totalBudgetPkr,
          availableHours:
            overrides?.updatedAvailableHours ?? prev.tripRequest.availableHours,
          mobilityNeeds:
            overrides?.updatedMobilityNeeds ?? prev.tripRequest.mobilityNeeds,
          notes: mergedNotes,
        },
      };
    });

    appendUserLog({
      kind: 'decision',
      category: 'decisions',
      status: 'success',
      dataSource: 'user_approval',
      title: overrides?.isRaining
        ? 'User approved revised rain-safe afternoon plan'
        : 'User approved revised afternoon plan',
      summary: `Applied ${approved.changes.addedStops.length} replacement stop(s), preserved ${approved.changes.preservedStops.length} completed stop(s), and updated remaining budget to Rs ${approved.changes.remainingBudgetAfterPkr.toLocaleString()}.`,
      reasoning: 'Explicit user confirmation received before modifying the active itinerary.',
    });
  };

  const handleRejectPendingReplan = () => {
    if (!pendingReplan) return;
    setPendingReplan(null);
    setPendingReplanOverrides(null);
    appendUserLog({
      kind: 'decision',
      category: 'decisions',
      status: 'warning',
      dataSource: 'user_approval',
      title: 'User declined proposed midday replan',
      summary: 'Kept the previous active itinerary unchanged with no schedule or budget modifications applied.',
      reasoning: 'User chose to retain the current plan after reviewing the proposal.',
    });
  };

  const handleApproveActivePlan = () => {
    if (!plan) return;
    const label =
      selectedOptionId === 'revised-plan' && replan
        ? replan.revisedOption.label
        : selectedOptionId === 'option-b'
        ? plan.optionB.label
        : plan.optionA.label;

    const ts = currentTimestampLabel();
    setApprovedPlanKey(selectedOptionId);
    setApprovedAt(ts);

    appendUserLog({
      kind: 'decision',
      category: 'decisions',
      status: 'success',
      dataSource: 'user_approval',
      title: `User approved plan: ${label}`,
      summary: 'Plan locked locally for your day in Peshawar. No external bookings or payments were performed.',
    });
  };

  const getOptionById = (
    optionId: 'option-a' | 'option-b' | 'revised-plan'
  ): ItineraryOption | null => {
    if (!plan) return null;
    if (optionId === 'revised-plan' && replan) return replan.revisedOption;
    if (optionId === 'option-b') return plan.optionB;
    return plan.optionA;
  };

  const getCurrentActiveOption = (): ItineraryOption | null =>
    getOptionById(selectedOptionId);

  const applyUpdatedOption = (
    optionId: 'option-a' | 'option-b' | 'revised-plan',
    updatedOption: ItineraryOption
  ) => {
    if (optionId === 'revised-plan') {
      setReplan((prev) => (prev ? { ...prev, revisedOption: updatedOption } : prev));
    } else if (optionId === 'option-b') {
      setPlan((prev) => (prev ? { ...prev, optionB: updatedOption } : prev));
    } else {
      setPlan((prev) => (prev ? { ...prev, optionA: updatedOption } : prev));
    }
  };

  const syncCompletedBudgetForOption = async (
    optionId: 'option-a' | 'option-b' | 'revised-plan',
    targetOption: ItineraryOption,
    nextCompletedIds: string[],
    rollbackIds?: string[]
  ) => {
    if (!plan) return;
    setIsUpdatingBudget(true);
    setEditError(null);
    try {
      const data = await safeFetchJson<{ updatedOption: ItineraryOption }>(
        '/api/itinerary/completed',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripRequest: plan.tripRequest,
            activeOption: targetOption,
            completedStopIds: nextCompletedIds,
          }),
        },
        'Could not update budget totals for completed stops.'
      );
      applyUpdatedOption(optionId, data.updatedOption);
    } catch (err) {
      if (rollbackIds) setCompletedStopIds(rollbackIds);
      setEditError(
        err instanceof Error
          ? err.message
          : 'Unable to sync budget totals with the server.'
      );
    } finally {
      setIsUpdatingBudget(false);
    }
  };

  const handleToggleStopCompleted = (placeId: string) => {
    const targetOption = getCurrentActiveOption();
    const prevIds = completedStopIds;
    const nextIds = prevIds.includes(placeId)
      ? prevIds.filter((id) => id !== placeId)
      : [...prevIds, placeId];

    setCompletedStopIds(nextIds);
    if (targetOption) {
      void syncCompletedBudgetForOption(
        selectedOptionId,
        targetOption,
        nextIds,
        prevIds
      );
    }
  };

  const handleSelectOption = (nextId: 'option-a' | 'option-b' | 'revised-plan') => {
    setSelectedOptionId(nextId);
    const nextOption = getOptionById(nextId);
    if (!nextOption) return;
    const needsSync = nextOption.stops.some((stop) => {
      if (stop.status === 'preserved') return false;
      const shouldBeDone = completedStopIds.includes(stop.placeId);
      const isMarkedDone = stop.status === 'completed';
      return shouldBeDone !== isMarkedDone;
    });
    if (needsSync) {
      void syncCompletedBudgetForOption(nextId, nextOption, completedStopIds);
    }
  };

  const previewRecalculatedEdit = async (params: {
    kind: 'add' | 'remove' | 'reorder' | 'replace';
    title: string;
    description: string;
    orderedStopIds: string[];
    customReasons?: Record<string, string>;
  }) => {
    const activeOpt = getCurrentActiveOption();
    if (!plan || !activeOpt) return;

    setIsRecalculating(true);
    setEditError(null);
    try {
      const data = await safeFetchJson<{
        updatedOption: ItineraryOption;
        agentLogEntry: AgentLogEntry;
      }>(
        '/api/itinerary/recalculate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripRequest: plan.tripRequest,
            baseOption: activeOpt,
            orderedStopIds: params.orderedStopIds,
            completedStopIds,
            actionLabel: params.title,
            customReasons: params.customReasons,
          }),
        },
        'Could not recalculate updated itinerary.'
      );

      setPendingEdit({
        kind: params.kind,
        title: params.title,
        description: params.description,
        previousOption: activeOpt,
        previewOption: data.updatedOption,
        targetOptionId: selectedOptionId,
        logEntry: data.agentLogEntry,
      });
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Unable to preview itinerary update.'
      );
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleRequestAlternative = async (stop: ItineraryStop) => {
    const activeOpt = getCurrentActiveOption();
    if (!plan || !activeOpt) return;
    setAltTargetStop(stop);
    setAltItems([]);
    setAltError(null);
    setAltLoading(true);
    try {
      const data = await safeFetchJson<{ alternatives: StopAlternativeItem[] }>(
        '/api/itinerary/alternatives',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tripRequest: plan.tripRequest,
            activeOption: activeOpt,
            targetStopId: stop.placeId,
            completedStopIds,
          }),
        },
        'Could not load alternative destinations.'
      );
      setAltItems(Array.isArray(data.alternatives) ? data.alternatives : []);
    } catch (err) {
      setAltError(
        err instanceof Error ? err.message : 'Unable to fetch alternative destinations.'
      );
    } finally {
      setAltLoading(false);
    }
  };

  const handleSelectAlternative = async (alt: StopAlternativeItem) => {
    const activeOpt = getCurrentActiveOption();
    if (!activeOpt || !altTargetStop) return;
    const nextIds = activeOpt.stops.map((s) =>
      s.placeId === altTargetStop.placeId ? alt.place.id : s.placeId
    );
    const replacingName = altTargetStop.placeName;
    setAltTargetStop(null);

    await previewRecalculatedEdit({
      kind: 'replace',
      title: `Swap ${replacingName} → ${alt.place.name}`,
      description: `Replaces ${replacingName} with ${alt.place.name} (${alt.place.category}, ${alt.place.zone}) and recalculates travel times, eligible offers, and your remaining budget.`,
      orderedStopIds: nextIds,
      customReasons: {
        [alt.place.id]: `User swapped in place of ${replacingName}: ${alt.matchReason}.`,
      },
    });
  };

  const handleRequestReorder = async (stopId: string, direction: 'up' | 'down') => {
    const activeOpt = getCurrentActiveOption();
    if (!activeOpt) return;

    const isDone = (s: ItineraryStop) =>
      s.status === 'preserved' || completedStopIds.includes(s.placeId);
    const lockedIds = activeOpt.stops.filter(isDone).map((s) => s.placeId);
    const upcomingStops = activeOpt.stops.filter((s) => !isDone(s));
    const idx = upcomingStops.findIndex((s) => s.placeId === stopId);
    if (idx < 0) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= upcomingStops.length) return;

    const movedStop = upcomingStops[idx];
    const swappedWith = upcomingStops[targetIdx];
    const reordered = [...upcomingStops];
    [reordered[idx], reordered[targetIdx]] = [reordered[targetIdx], reordered[idx]];

    await previewRecalculatedEdit({
      kind: 'reorder',
      title: `Move ${movedStop.placeName} ${direction === 'up' ? 'earlier' : 'later'}`,
      description: `Swaps the order of ${movedStop.placeName} and ${swappedWith.placeName}, then recalculates leg fares, arrival times, and opening-hour checks.`,
      orderedStopIds: [...lockedIds, ...reordered.map((s) => s.placeId)],
    });
  };

  const handleRequestRemove = async (stop: ItineraryStop) => {
    const activeOpt = getCurrentActiveOption();
    if (!activeOpt || activeOpt.stops.length <= 1) return;
    const nextIds = activeOpt.stops
      .filter((s) => s.placeId !== stop.placeId)
      .map((s) => s.placeId);

    await previewRecalculatedEdit({
      kind: 'remove',
      title: `Remove ${stop.placeName}`,
      description: `Removes ${stop.placeName} from your upcoming schedule and connects the surrounding stops directly with refreshed travel fares and times.`,
      orderedStopIds: nextIds,
    });
  };

  const handleAddPlaceToDay = async (place: Place) => {
    const activeOpt = getCurrentActiveOption();
    if (!plan || !activeOpt) {
      setShortlistPlaceIds((prev) =>
        prev.includes(place.id) ? prev.filter((id) => id !== place.id) : [...prev, place.id]
      );
      return;
    }

    // Already in active itinerary: take user directly to their day timeline
    if (activeOpt.stops.some((s) => s.placeId === place.id)) {
      setActiveView('planner');
      setShowFormWhenPlanned(false);
      return;
    }

    const nextIds = [...activeOpt.stops.map((s) => s.placeId), place.id];
    await previewRecalculatedEdit({
      kind: 'add',
      title: `Add ${place.name} to your day`,
      description: `Appends ${place.name} (${place.category}, ${place.zone}) to your upcoming itinerary and recalculates travel times, eligible offers, and your remaining budget.`,
      orderedStopIds: nextIds,
      customReasons: {
        [place.id]: `Added from Explore Peshawar (${place.category}, ${place.neighborhood}).`,
      },
    });
  };

  const handleBuildPlanFromShortlist = () => {
    const chosen = shortlistPlaceIds
      .map((id) => places.find((p) => p.id === id))
      .filter((p): p is Place => Boolean(p));
    if (chosen.length === 0) return;

    const mergedInterests = Array.from(
      new Set([...tripRequest.interests, ...chosen.map((p) => p.category)])
    );
    const shortlistNote = `Preferred stops from Explore Peshawar: ${chosen
      .map((p) => p.name)
      .join(', ')}.`;
    const baseNotes = (tripRequest.notes ?? '').trim();
    const updatedNotes = baseNotes.includes('Preferred stops from Explore Peshawar:')
      ? baseNotes.replace(/Preferred stops from Explore Peshawar:[^.]*\.?/, shortlistNote)
      : [baseNotes, shortlistNote].filter(Boolean).join(' ');

    const nextReq: TripRequest = {
      ...tripRequest,
      interests: mergedInterests,
      notes: updatedNotes,
    };
    setTripRequest(nextReq);
    setPlanError(null);
    setActiveView('planner');
    setShowFormWhenPlanned(true);
  };

  const handleConfirmPendingEdit = () => {
    if (!pendingEdit || !plan) return;
    const { targetOptionId, previewOption, logEntry, title, kind } = pendingEdit;

    if (targetOptionId === 'revised-plan' && replan) {
      setReplan({ ...replan, revisedOption: previewOption });
    } else if (targetOptionId === 'option-b') {
      setPlan({ ...plan, optionB: previewOption });
    } else {
      setPlan({ ...plan, optionA: previewOption });
    }

    // Clear approval lock when the itinerary changes materially
    if (approvedPlanKey === targetOptionId) {
      setApprovedPlanKey(null);
      setApprovedAt(null);
    }

    appendUserLog({
      ...logEntry,
      title: `Confirmed edit · ${title}`,
    });
    setPendingEdit(null);

    if (kind === 'add') {
      setActiveView('planner');
      setShowFormWhenPlanned(false);
    }
  };

  const activeOptionForModal = getCurrentActiveOption();

  const combinedLogEntries = [
    ...userActionLogs,
    ...(pendingReplan ? pendingReplan.agentLog : []),
    ...(replan ? replan.agentLog : []),
    ...(plan?.agentLog ?? []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F0] text-[#1E1A16]">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view === 'planner' && !plan) {
            setShowFormWhenPlanned(true);
          }
        }}
        hasPlan={Boolean(plan)}
        onOpenReplan={() => {
          if (plan) {
            setReplanError(null);
            setIsReplanModalOpen(true);
          }
        }}
      />

      <main className="flex-1">
        {activeView === 'welcome' && (
          <WelcomeView
            placesCount={places.length || 30}
            offersCount={offersTotalCount || 18}
            onStartPlanning={() => {
              setActiveView('planner');
              setShowFormWhenPlanned(true);
            }}
            onStartFamilyPreset={() => {
              setTripRequest(FAMILY_FIVE_PRESET);
              setActiveView('planner');
              setShowFormWhenPlanned(true);
              void handleGeneratePlan(FAMILY_FIVE_PRESET);
            }}
            onExplorePlaces={() => setActiveView('explore')}
          />
        )}

        {activeView === 'planner' && (
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
            {(!plan || showFormWhenPlanned) && (
              <PlanForm
                value={tripRequest}
                onChange={setTripRequest}
                onSubmit={() => void handleGeneratePlan()}
                onLoadFamilyPreset={() => {
                  setTripRequest(FAMILY_FIVE_PRESET);
                  setPlanError(null);
                }}
                isLoading={isPlanning}
                error={planError}
              />
            )}

            {plan && !showFormWhenPlanned && (
              <ItineraryDashboard
                plan={plan}
                places={places}
                replan={replan}
                pendingReplan={pendingReplan}
                selectedOptionId={selectedOptionId}
                approvedPlanKey={approvedPlanKey}
                approvedAt={approvedAt}
                completedStopIds={completedStopIds}
                extraLogEntries={userActionLogs}
                isEditingBusy={isRecalculating}
                isBudgetUpdating={isUpdatingBudget}
                editError={editError}
                onDismissEditError={() => setEditError(null)}
                onSelectOption={handleSelectOption}
                onToggleStopCompleted={handleToggleStopCompleted}
                onRequestAlternative={(stop) => void handleRequestAlternative(stop)}
                onRequestReorder={(stopId, dir) => void handleRequestReorder(stopId, dir)}
                onRequestRemove={(stop) => void handleRequestRemove(stop)}
                onApproveActivePlan={handleApproveActivePlan}
                onApproveReplan={handleApprovePendingReplan}
                onRejectReplan={handleRejectPendingReplan}
                onOpenReplan={() => {
                  setReplanError(null);
                  setIsReplanModalOpen(true);
                }}
                onEditPreferences={() => setShowFormWhenPlanned(true)}
              />
            )}
          </div>
        )}

        {activeView === 'explore' && (
          <>
            {editError && (
              <div
                role="alert"
                className="max-w-7xl mx-auto px-5 sm:px-8 pt-6"
              >
                <div className="px-4 py-3 bg-[#F6EBE7] border border-[#D9AEA0] text-sm text-[#7D2E18] flex items-center justify-between gap-4">
                  <span>{editError}</span>
                  <button
                    type="button"
                    onClick={() => setEditError(null)}
                    className="text-xs font-medium underline cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
            <ExplorePlacesView
              places={places}
              isLoading={placesLoading}
              error={placesError}
              hasActivePlan={Boolean(plan)}
              activePlanPlaceIds={activeOptionForModal?.stops.map((s) => s.placeId) ?? []}
              shortlistPlaceIds={shortlistPlaceIds}
              isAddingBusy={isRecalculating}
              groupSize={plan?.tripRequest.group.total ?? tripRequest.group.total}
              isRaining={Boolean(plan?.tripRequest.isRaining ?? tripRequest.isRaining)}
              onAddToDay={(place) => void handleAddPlaceToDay(place)}
              onBuildPlanFromShortlist={handleBuildPlanFromShortlist}
              onClearShortlist={() => setShortlistPlaceIds([])}
              onOpenItinerary={() => {
                setActiveView('planner');
                setShowFormWhenPlanned(false);
              }}
              onRetry={() => void fetchPlaces()}
            />
          </>
        )}

        {activeView === 'offers' && (
          <OffersView
            validOffers={validOffers}
            rejectedOffers={rejectedOffers}
            referenceDate={offersRefDate}
            isLoading={offersLoading}
            error={offersError}
            onRecheck={(group, spend, raining) => void fetchOffers(group, spend, raining)}
          />
        )}

        {activeView === 'log' && (
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
            <div className="space-y-2 border-b border-[#DED5C7] pb-6">
              <p className="text-xs font-medium tracking-[0.14em] text-[#9A6E26]">
                Transparency &amp; Traceability
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#1E1A16] tracking-tight">
                Agent activity chronicle
              </h1>
              <p className="text-[15px] text-[#5A5147] max-w-2xl leading-relaxed">
                Follow every <span className="font-mono text-xs text-[#1E1A16]">searchPlaces</span>,{' '}
                <span className="font-mono text-xs text-[#1E1A16]">getAvailableOffers</span>,{' '}
                <span className="font-mono text-xs text-[#1E1A16]">estimateTravel</span>,{' '}
                <span className="font-mono text-xs text-[#1E1A16]">validateBudget</span>,
                validation check, decision, and user approval recorded during planning.
              </p>
            </div>
            <AgentLogPanel entries={combinedLogEntries} />
          </div>
        )}
      </main>

      <footer className="bg-[#164236] text-[#DCE6E1] border-t border-[#0F3229]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-lg font-medium text-[#FAF6F0]">
                Peshawar DayMate
              </p>
              <p className="text-xs text-[#BBD0C6]">
                Local Experience Planning Agent
              </p>
            </div>
            <p className="text-xs text-[#DCE6E1]/90 max-w-md sm:text-right leading-relaxed">
              All PKR prices, offers, opening hours, and travel times are simulated local
              demo data — never live bookings.
            </p>
          </div>

          <details className="border-t border-[#FAF6F0]/15 pt-4 text-xs">
            <summary className="cursor-pointer text-[#E6CFA0] hover:text-[#FAF6F0] font-medium select-none">
              Photography credits &amp; Wikimedia Commons licenses ({PHOTO_CREDITS.length} verified photos)
            </summary>
            <ul className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-[11px] text-[#DCE6E1]/85 leading-relaxed">
              {PHOTO_CREDITS.map((credit) => (
                <li key={credit.id}>
                  <a
                    href={credit.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[#E6CFA0]/40 hover:text-[#FAF6F0]"
                  >
                    {credit.subject}
                  </a>{' '}
                  — {credit.photographer} (
                  {credit.licenseUrl ? (
                    <a
                      href={credit.licenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#E6CFA0]/40 hover:text-[#FAF6F0]"
                    >
                      {credit.license}
                    </a>
                  ) : (
                    credit.license
                  )}
                  )
                </li>
              ))}
            </ul>
          </details>
        </div>
      </footer>

      {plan && activeOptionForModal && (
        <ReplanModal
          isOpen={isReplanModalOpen}
          onClose={() => setIsReplanModalOpen(false)}
          activeOption={activeOptionForModal}
          currentTripRequest={plan.tripRequest}
          preselectedCompletedIds={completedStopIds}
          isLoading={isReplanning}
          error={replanError}
          onConfirmReplan={(payload) => void handleProposeReplan(payload)}
        />
      )}

      <AlternativeStopModal
        isOpen={Boolean(altTargetStop)}
        targetStop={altTargetStop}
        alternatives={altItems}
        isLoading={altLoading}
        error={altError}
        onSelectAlternative={(alt) => void handleSelectAlternative(alt)}
        onClose={() => setAltTargetStop(null)}
      />

      <ItineraryConfirmModal
        pendingEdit={pendingEdit}
        isApplying={isRecalculating}
        onConfirm={handleConfirmPendingEdit}
        onCancel={() => setPendingEdit(null)}
      />
    </div>
  );
}
