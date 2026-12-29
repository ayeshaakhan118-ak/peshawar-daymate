import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Loader2,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trash2,
  Umbrella,
  XCircle,
} from 'lucide-react';
import type {
  AgentLogEntry,
  ItineraryOption,
  ItineraryStop,
  Place,
  PlanResponse,
  ReplanResponse,
  TravelEstimate,
} from '../shared/types.ts';
import { AgentLogPanel } from './AgentLogPanel.tsx';
import { BudgetDashboard } from './BudgetDashboard.tsx';
import { resolvePlacePhoto } from '../utils/editorialMedia.ts';
import { EditorialImage } from './EditorialImage.tsx';

interface ItineraryDashboardProps {
  plan: PlanResponse;
  places: Place[];
  replan: ReplanResponse | null;
  pendingReplan: ReplanResponse | null;
  selectedOptionId: 'option-a' | 'option-b' | 'revised-plan';
  approvedPlanKey: string | null;
  approvedAt: string | null;
  completedStopIds: string[];
  extraLogEntries: AgentLogEntry[];
  isEditingBusy: boolean;
  isBudgetUpdating?: boolean;
  editError: string | null;
  onDismissEditError: () => void;
  onSelectOption: (id: 'option-a' | 'option-b' | 'revised-plan') => void;
  onToggleStopCompleted: (placeId: string) => void;
  onRequestAlternative: (stop: ItineraryStop) => void;
  onRequestReorder: (stopId: string, direction: 'up' | 'down') => void;
  onRequestRemove: (stop: ItineraryStop) => void;
  onApproveActivePlan: () => void;
  onApproveReplan: () => void;
  onRejectReplan: () => void;
  onOpenReplan: () => void;
  onEditPreferences: () => void;
}

function format12Hour(hhmm: string): string {
  const parts = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!parts) return hhmm;
  const h = Number(parts[1]);
  const m = parts[2];
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${h} hr` : `${h} hr ${rem} min`;
}

function TravelModeIcon({ mode }: { mode: TravelEstimate['recommendedMode'] }) {
  if (mode === 'Short Walk / Drop-off') {
    return <Footprints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  if (mode === 'Rickshaw' || mode === 'Two Rickshaws') {
    return <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  return <Car className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
}

export const ItineraryDashboard: React.FC<ItineraryDashboardProps> = ({
  plan,
  places,
  replan,
  pendingReplan,
  selectedOptionId,
  approvedPlanKey,
  approvedAt,
  completedStopIds,
  extraLogEntries,
  isEditingBusy,
  isBudgetUpdating = false,
  editError,
  onDismissEditError,
  onSelectOption,
  onToggleStopCompleted,
  onRequestAlternative,
  onRequestReorder,
  onRequestRemove,
  onApproveActivePlan,
  onApproveReplan,
  onRejectReplan,
  onOpenReplan,
  onEditPreferences,
}) => {
  const [expandedStopIds, setExpandedStopIds] = useState<string[]>([]);

  const placeById = useMemo(() => {
    const map = new Map<string, Place>();
    for (const p of places) map.set(p.id, p);
    return map;
  }, [places]);

  const activeOption: ItineraryOption =
    selectedOptionId === 'revised-plan' && replan
      ? replan.revisedOption
      : selectedOptionId === 'option-b'
      ? plan.optionB
      : plan.optionA;

  const isStopDone = (stop: ItineraryStop) =>
    stop.status === 'preserved' ||
    stop.status === 'completed' ||
    completedStopIds.includes(stop.placeId);

  // Progress computation derived directly from activeOption stops + user toggles
  const totalStops = activeOption.stops.length;
  const completedCount = activeOption.stops.filter(isStopDone).length;
  const progressPercent = totalStops > 0 ? Math.round((completedCount / totalStops) * 100) : 0;
  const currentStopIndex = activeOption.stops.findIndex((s) => !isStopDone(s));
  const currentStop = currentStopIndex >= 0 ? activeOption.stops[currentStopIndex] : null;
  const allComplete = totalStops > 0 && currentStopIndex === -1;

  // Schedule duration progress only (all monetary totals come exclusively from activeOption.budget)
  const scheduleProgress = useMemo(() => {
    let completedMins = 0;
    let remainingMins = 0;

    for (const stop of activeOption.stops) {
      const done =
        stop.status === 'preserved' ||
        stop.status === 'completed' ||
        completedStopIds.includes(stop.placeId);
      const legMins = stop.travelFromPrevious?.durationMinutes ?? 0;
      if (done) {
        completedMins += stop.durationMinutes + legMins;
      } else {
        remainingMins += stop.durationMinutes + legMins;
      }
    }

    return { completedMins, remainingMins };
  }, [activeOption.stops, completedStopIds]);

  const budget = activeOption.budget;
  const hasCompletedSpend = budget.completedSpentPkr > 0 || Boolean(replan);
  const isCurrentOptionApproved = approvedPlanKey === selectedOptionId;

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleExpanded = (placeId: string) => {
    setExpandedStopIds((prev) =>
      prev.includes(placeId) ? prev.filter((id) => id !== placeId) : [...prev, placeId]
    );
  };

  // Determine reorderability among upcoming stops only (never reorder preserved/completed stops)
  const upcomingIds = activeOption.stops.filter((s) => !isStopDone(s)).map((s) => s.placeId);

  const combinedLog = [
    ...extraLogEntries,
    ...(pendingReplan ? pendingReplan.agentLog : []),
    ...(replan ? replan.agentLog : []),
    ...plan.agentLog,
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Editorial Dossier Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#DED5C7] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-[0.14em] text-[#9A6E26]">
            {plan.tripRequest.group.total} guests ({plan.tripRequest.group.adults}A ·{' '}
            {plan.tripRequest.group.children}C · {plan.tripRequest.group.seniors}S) · Budget cap Rs{' '}
            {plan.tripRequest.budgetPkr.toLocaleString()}
            {plan.tripRequest.isRaining ? ' · Rainy day mode' : ''}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#1E1A16] tracking-tight text-balance">
            {selectedOptionId === 'revised-plan' && replan
              ? 'Your revised rain-safe journey'
              : 'Your day across Peshawar'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onEditPreferences}
            className="px-4 py-2 text-xs sm:text-[13px] font-medium text-[#1E1A16] bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#D4CBB9] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
          >
            Edit Preferences
          </button>
          <button
            type="button"
            onClick={onApproveActivePlan}
            disabled={isCurrentOptionApproved}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-[13px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              isCurrentOptionApproved
                ? 'bg-[#E9F0EC] text-[#164236] border border-[#BBD0C6] cursor-default'
                : 'bg-[#164236] hover:bg-[#0F3229] text-[#FAF6F0] cursor-pointer'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {isCurrentOptionApproved
                ? `Approved${approvedAt ? ` · ${approvedAt}` : ''}`
                : 'Approve Plan'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenReplan}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-medium text-[#FAF6F0] bg-[#9E4A32] hover:bg-[#843C28] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#9E4A32]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>{replan ? 'Simulate Disruption' : 'Simulate Rain & Replan'}</span>
          </button>
        </div>
      </div>

      {/* Inline error feedback for manual edit actions */}
      {editError && (
        <div
          role="alert"
          className="px-4 py-3 bg-[#F6EBE7] border border-[#D9AEA0] text-sm text-[#7D2E18] flex items-center justify-between gap-4"
        >
          <span>{editError}</span>
          <button
            type="button"
            onClick={onDismissEditError}
            className="text-xs font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Pending Replan Approval Banner */}
      {pendingReplan && (
        <section
          role="region"
          aria-label="Replan proposal awaiting approval"
          className="bg-[#F6EFE2] border border-[#C9A86A] p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#7D571B]">
                <Umbrella className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Confirmation required · Proposed midday adaptation</span>
              </p>
              <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
                Review revised afternoon plan before applying
              </h2>
              <p className="text-sm text-[#5A5147] max-w-3xl leading-relaxed">
                {pendingReplan.changes.explanation}
              </p>
              {pendingReplan.agentReasoning && (
                <p className="text-xs text-[#5A5147] max-w-3xl italic font-display pt-1">
                  &ldquo;{pendingReplan.agentReasoning}&rdquo;
                </p>
              )}
            </div>
            <div className="text-left sm:text-right font-mono tabular-nums text-xs text-[#5A5147] shrink-0 space-y-1">
              <p>
                Validation:{' '}
                <span
                  className={
                    pendingReplan.audit.passed
                      ? 'text-[#164236] font-semibold'
                      : 'text-[#9E4A32] font-semibold'
                  }
                >
                  {pendingReplan.audit.passed ? 'Passed' : 'Needs review'}
                </span>
              </p>
              <p>
                Cost delta:{' '}
                <span className="text-[#1E1A16] font-semibold">
                  {pendingReplan.changes.costDeltaPkr >= 0 ? '+' : ''}Rs{' '}
                  {pendingReplan.changes.costDeltaPkr.toLocaleString()}
                </span>
              </p>
              <p>
                Remaining:{' '}
                <span
                  className={
                    pendingReplan.changes.remainingBudgetAfterPkr >= 0
                      ? 'text-[#164236] font-semibold'
                      : 'text-[#9E4A32] font-semibold'
                  }
                >
                  Rs {pendingReplan.changes.remainingBudgetAfterPkr.toLocaleString()}
                </span>
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6 pt-4 border-t border-[#DFCEAF] text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-[#164236]">
                Will preserve ({pendingReplan.changes.preservedStops.length})
              </p>
              {pendingReplan.changes.preservedStops.map((s) => (
                <p key={s.placeId} className="text-[#1E1A16]">
                  {s.placeName}
                </p>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#9E4A32]">
                Will remove ({pendingReplan.changes.removedStops.length})
              </p>
              {pendingReplan.changes.removedStops.map((s) => (
                <p key={s.placeId} className="text-[#1E1A16]">
                  <span className="line-through decoration-[#9E4A32]/60">{s.placeName}</span>
                </p>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#7D571B]">
                Will add indoor ({pendingReplan.changes.addedStops.length})
              </p>
              {pendingReplan.changes.addedStops.map((s) => (
                <p key={s.placeId} className="text-[#1E1A16]">
                  {s.placeName}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#DFCEAF]">
            <button
              type="button"
              onClick={onRejectReplan}
              className="px-4 py-2 text-xs sm:text-[13px] font-medium text-[#5A5147] bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#D4CBB9] rounded-sm transition-colors cursor-pointer"
            >
              Keep Current Plan
            </button>
            <button
              type="button"
              onClick={onApproveReplan}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-[13px] font-semibold text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] rounded-sm transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Approve &amp; Apply Revised Plan</span>
            </button>
          </div>
        </section>
      )}

      {/* Applied Replan Summary */}
      {replan && (
        <section className="bg-[#F6EFE2] border border-[#DFCEAF] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7D571B]">
                <Umbrella className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{replan.changes.triggerTitle}</span>
              </p>
              <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
                What changed, what remained, and why
              </h2>
              <p className="text-sm text-[#5A5147] max-w-3xl leading-relaxed">
                {replan.changes.explanation}
              </p>
            </div>
            <div className="text-left sm:text-right font-mono tabular-nums text-xs text-[#5A5147] shrink-0 space-y-1">
              <p>
                Completed:{' '}
                <span className="text-[#1E1A16] font-semibold">
                  Rs {replan.changes.completedSpentPkr.toLocaleString()}
                </span>
              </p>
              <p>
                Cost delta:{' '}
                <span
                  className={
                    replan.changes.costDeltaPkr <= 0
                      ? 'text-[#164236] font-semibold'
                      : 'text-[#9E4A32] font-semibold'
                  }
                >
                  {replan.changes.costDeltaPkr >= 0 ? '+' : ''}Rs{' '}
                  {replan.changes.costDeltaPkr.toLocaleString()}
                </span>
              </p>
              <p>
                Travel delta:{' '}
                <span className="text-[#1E1A16] font-semibold">
                  {replan.changes.travelTimeDeltaMinutes >= 0 ? '+' : ''}
                  {replan.changes.travelTimeDeltaMinutes} min
                </span>
              </p>
              <p>
                Remaining:{' '}
                <span
                  className={
                    replan.changes.remainingBudgetAfterPkr >= 0
                      ? 'text-[#164236] font-semibold'
                      : 'text-[#9E4A32] font-semibold'
                  }
                >
                  Rs {replan.changes.remainingBudgetAfterPkr.toLocaleString()}
                </span>
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6 pt-4 border-t border-[#DFCEAF] text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-[#164236]">
                Preserved ({replan.changes.preservedStops.length})
              </p>
              {replan.changes.preservedStops.map((s) => (
                <div key={s.placeId}>
                  <span className="font-medium text-[#1E1A16]">{s.placeName}</span>
                  <p className="text-[#5A5147]">{s.note}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#9E4A32]">
                Dropped / Replaced ({replan.changes.removedStops.length})
              </p>
              {replan.changes.removedStops.map((s) => (
                <div key={s.placeId}>
                  <span className="font-medium text-[#1E1A16] line-through decoration-[#9E4A32]/60">
                    {s.placeName}
                  </span>
                  <p className="text-[#5A5147]">{s.reason}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#7D571B]">
                Added Indoor Backups ({replan.changes.addedStops.length})
              </p>
              {replan.changes.addedStops.map((s) => (
                <div key={s.placeId}>
                  <span className="font-medium text-[#1E1A16]">{s.placeName}</span>
                  <p className="text-[#5A5147]">{s.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Editorial Route Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DED5C7] pb-3">
        <div className="flex items-center gap-6 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => onSelectOption('option-a')}
            className={`pb-3 -mb-[13px] text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedOptionId === 'option-a'
                ? 'border-[#164236] text-[#164236]'
                : 'border-transparent text-[#5A5147] hover:text-[#1E1A16]'
            }`}
          >
            Option A · {plan.optionA.label}
            {plan.comparison.recommendedOptionId === 'option-a' ? ' (Recommended)' : ''}
          </button>
          <button
            type="button"
            onClick={() => onSelectOption('option-b')}
            className={`pb-3 -mb-[13px] text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedOptionId === 'option-b'
                ? 'border-[#164236] text-[#164236]'
                : 'border-transparent text-[#5A5147] hover:text-[#1E1A16]'
            }`}
          >
            Option B · {plan.optionB.label}
            {plan.comparison.recommendedOptionId === 'option-b' ? ' (Recommended)' : ''}
          </button>
          {replan && (
            <button
              type="button"
              onClick={() => onSelectOption('revised-plan')}
              className={`pb-3 -mb-[13px] text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedOptionId === 'revised-plan'
                  ? 'border-[#9E4A32] text-[#9E4A32]'
                  : 'border-transparent text-[#9E4A32] hover:opacity-80'
              }`}
            >
              Revised Rain-Safe Plan
            </button>
          )}
        </div>

        <p className="text-xs font-mono tabular-nums text-[#7C7164]">
          {format12Hour(activeOption.validation.startsAt)} –{' '}
          {format12Hour(activeOption.validation.endsAt)} · {totalStops} stops
        </p>
      </div>

      {/* Interactive Budget Dashboard (single source of truth: activeOption.budget) */}
      <div id="budget-dashboard" className="scroll-mt-24">
        <BudgetDashboard
          plan={plan}
          activeOption={activeOption}
          replan={replan}
          selectedOptionId={selectedOptionId}
          isUpdating={isBudgetUpdating || isEditingBusy}
          onSelectOption={onSelectOption}
          onOpenReplan={onOpenReplan}
          onJumpToTimeline={() => scrollToSection('itinerary-timeline')}
        />
      </div>

      {/* Day Progress Bar (paired directly above the vertical journey timeline) */}
      <section
        aria-label="Day completion progress"
        className="bg-[#FFFDF9] border border-[#DED5C7] p-5 sm:p-6 space-y-3"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-medium tracking-[0.12em] text-[#9A6E26]">
              Journey Progress
            </p>
            <p className="font-display text-lg sm:text-xl font-medium text-[#1E1A16] truncate">
              {allComplete
                ? 'Day complete — every stop visited'
                : currentStop
                ? `Up next: ${currentStop.placeName}`
                : 'Ready to begin'}
            </p>
          </div>
          <span className="font-mono tabular-nums text-sm font-semibold text-[#164236] shrink-0">
            {completedCount}/{totalStops} stops ({progressPercent}%)
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Itinerary completion progress"
          className="h-2 w-full bg-[#EBE3D5] overflow-hidden"
        >
          <div
            className="h-full bg-[#164236] transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${progressPercent / 100})` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A5147]">
          <span>
            {allComplete
              ? 'All scheduled visits checked off.'
              : currentStop
              ? `Arrive ${format12Hour(currentStop.arrivalTime)} · ${formatDuration(currentStop.durationMinutes)}`
              : ''}
          </span>
          <span className="font-mono tabular-nums text-[#7C7164]">
            {formatDuration(scheduleProgress.completedMins)} done ·{' '}
            {formatDuration(scheduleProgress.remainingMins)} left
          </span>
        </div>
      </section>

      {/* Main 2-Column Editorial Workspace */}
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left 8 cols: Vertical Connected Journey Timeline */}
        <div id="itinerary-timeline" className="lg:col-span-8 space-y-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-[0.14em] text-[#9A6E26]">
                {activeOption.theme}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1E1A16]">
                {activeOption.label}
              </h2>
              <p className="text-sm text-[#5A5147] leading-relaxed max-w-2xl">
                {activeOption.summary}
              </p>
            </div>
            {isEditingBusy && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#164236] shrink-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Recalculating...
              </span>
            )}
          </div>

          {(activeOption.validation.issues.length > 0 ||
            activeOption.validation.warnings.length > 0) && (
            <div className="bg-[#F6EFE2]/70 border border-[#DFCEAF] px-4 py-3 space-y-1.5">
              {activeOption.validation.issues.map((issue, idx) => (
                <p key={idx} className="flex items-start gap-2 text-xs text-[#9E4A32]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{issue}</span>
                </p>
              ))}
              {activeOption.validation.warnings.map((warn, idx) => (
                <p key={idx} className="flex items-start gap-2 text-xs text-[#7D571B]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{warn}</span>
                </p>
              ))}
            </div>
          )}

          {/* Vertical Journey Timeline */}
          <ol className="relative space-y-0" aria-label="Day itinerary timeline">
            {activeOption.stops.map((stop, idx) => {
              const done = isStopDone(stop);
              const isCurrent = idx === currentStopIndex;
              const isLast = idx === activeOption.stops.length - 1;
              const nextStop = !isLast ? activeOption.stops[idx + 1] : null;
              const nextLeg = nextStop?.travelFromPrevious ?? null;
              const isExpanded = expandedStopIds.includes(stop.placeId);
              const isLockedPreserved = stop.status === 'preserved';

              const venueRecord = placeById.get(stop.placeId);
              const shortDescription = venueRecord?.description ?? stop.reasonSelected;
              const stopPhoto = resolvePlacePhoto({
                id: stop.placeId,
                name: stop.placeName,
                category: stop.category,
              });

              const perPersonEstimate =
                stop.finalCostPkr === 0
                  ? 0
                  : Math.round(stop.finalCostPkr / Math.max(1, plan.tripRequest.group.total));

              const upcomingPos = upcomingIds.indexOf(stop.placeId);
              const canMoveUp = !done && upcomingPos > 0;
              const canMoveDown = !done && upcomingPos >= 0 && upcomingPos < upcomingIds.length - 1;
              const canRemove = !done && activeOption.stops.length > 1;

              const stateLabel = done
                ? isLockedPreserved
                  ? 'Completed (preserved)'
                  : 'Completed'
                : isCurrent
                ? 'Up next'
                : 'Upcoming';

              const connectorCompleted = done;

              return (
                <li
                  key={`${stop.placeId}-${stop.order}`}
                  className="relative pl-10 sm:pl-14"
                >
                  {/* Continuous Vertical Spine connecting to next stop */}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-[13px] sm:left-[17px] top-9 bottom-0 w-px ${
                        connectorCompleted ? 'bg-[#164236]' : 'bg-[#D7CCB8]'
                      }`}
                    />
                  )}

                  {/* Timeline Waypoint Node */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-5 w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-mono tabular-nums text-xs sm:text-[13px] font-semibold transition-colors ${
                      done
                        ? 'bg-[#164236] text-[#FAF6F0]'
                        : isCurrent
                        ? 'bg-[#FFFDF9] text-[#7D571B] border-2 border-[#9A6E26] ring-4 ring-[#F6EFE2]'
                        : 'bg-[#FAF6F0] text-[#5A5147] border border-[#C9B99F]'
                    }`}
                  >
                    {done ? (
                      <Check className="w-4 h-4" strokeWidth={2.5} />
                    ) : (
                      stop.order
                    )}
                  </span>

                  {/* Stop Card */}
                  <article
                    className={`border transition-colors overflow-hidden editorial-photo ${
                      done
                        ? 'bg-[#F5EFE5] border-[#DDD3C3]'
                        : isCurrent
                        ? 'bg-[#FFFDF9] border-[#C9A86A]'
                        : 'bg-[#FFFDF9] border-[#DED5C7]'
                    }`}
                  >
                    <div className="grid sm:grid-cols-12">
                      {/* Authentic Destination Photograph */}
                      <div
                        className={`sm:col-span-4 aspect-[16/10] sm:aspect-auto sm:min-h-[215px] bg-[#E8DED0] overflow-hidden relative ${
                          done ? 'opacity-80' : ''
                        }`}
                      >
                        <EditorialImage
                          photo={stopPhoto}
                          fallbackTitle={stop.placeName}
                          fallbackCategory={stop.category}
                          showCreditBadge
                        />
                      </div>

                      {/* Stop Editorial Body */}
                      <div className="sm:col-span-8 p-4 sm:p-6 flex flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                          {/* Top Metadata Row: Arrival · Duration · State */}
                          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span className="font-mono tabular-nums font-semibold text-[#1E1A16]">
                                  {format12Hour(stop.arrivalTime)}
                                </span>
                                <span className="text-[#B8AC99]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#5A5147]">
                                  <Clock className="w-3 h-3" aria-hidden="true" />
                                  {formatDuration(stop.durationMinutes)}
                                </span>
                                <span className="text-[#B8AC99]" aria-hidden="true">
                                  ·
                                </span>
                                <span
                                  className={`font-medium ${
                                    done
                                      ? 'text-[#164236]'
                                      : isCurrent
                                      ? 'text-[#9A6E26]'
                                      : 'text-[#7C7164]'
                                  }`}
                                >
                                  {stateLabel}
                                </span>
                                {stop.status === 'added_replan' && !done && (
                                  <>
                                    <span className="text-[#B8AC99]" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="font-medium text-[#9E4A32]">
                                      Replaced stop
                                    </span>
                                  </>
                                )}
                              </div>

                              <h3
                                className={`font-display text-xl sm:text-[22px] font-medium leading-snug ${
                                  done ? 'text-[#4A433B]' : 'text-[#1E1A16]'
                                }`}
                              >
                                {stop.placeName}
                              </h3>

                              <p className="text-xs text-[#7C7164]">
                                {stop.category} · {stop.neighborhood}, {stop.zone} ·{' '}
                                {stop.rainSafe ? 'Rain-safe' : 'Outdoor'}
                              </p>
                            </div>

                            {/* Individual & Group Cost */}
                            <div className="sm:text-right font-mono tabular-nums shrink-0">
                              <p
                                className={`text-base font-semibold ${
                                  done ? 'text-[#5A5147]' : 'text-[#164236]'
                                }`}
                              >
                                {stop.finalCostPkr === 0
                                  ? 'Free entry'
                                  : `Rs ${stop.finalCostPkr.toLocaleString()}`}
                              </p>
                              <p className="text-[11px] text-[#7C7164]">
                                {perPersonEstimate === 0
                                  ? 'No ticket fee'
                                  : `~Rs ${perPersonEstimate.toLocaleString()} / person`}
                              </p>
                            </div>
                          </div>

                          {/* Concise Destination Description */}
                          <p className="text-sm text-[#5A5147] leading-relaxed line-clamp-2">
                            {shortDescription}
                          </p>

                          {/* Available / Applied Offer Line (unboxed, clean) */}
                          {stop.appliedOffer && (
                            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#164236]">
                              <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {stop.appliedOffer.shortLabel} · saves Rs{' '}
                                {stop.appliedOffer.savingsPkr.toLocaleString()} (exp{' '}
                                {stop.appliedOffer.expiryDate})
                              </span>
                            </p>
                          )}
                        </div>

                        {/* Action Bar: Mark Done · Swap · Reorder · Remove · Details */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE2D6]">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isLockedPreserved}
                              onClick={() => onToggleStopCompleted(stop.placeId)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                                done
                                  ? 'bg-[#E9F0EC] text-[#164236] border-[#BBD0C6]'
                                  : 'bg-[#FAF6F0] text-[#1E1A16] border-[#D4CBB9] hover:border-[#164236] hover:text-[#164236]'
                              } ${isLockedPreserved ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {isLockedPreserved
                                  ? 'Preserved'
                                  : done
                                  ? 'Completed'
                                  : 'Mark done'}
                              </span>
                            </button>

                            {!done && (
                              <>
                                <button
                                  type="button"
                                  disabled={isEditingBusy}
                                  onClick={() => onRequestAlternative(stop)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#5A5147] hover:text-[#164236] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 min-h-[36px]"
                                  title="Request an alternative destination"
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Swap</span>
                                </button>

                                <div className="inline-flex items-center" role="group" aria-label={`Reorder ${stop.placeName}`}>
                                  <button
                                    type="button"
                                    disabled={!canMoveUp || isEditingBusy}
                                    onClick={() => onRequestReorder(stop.placeId, 'up')}
                                    aria-label={`Move ${stop.placeName} earlier`}
                                    title="Move earlier"
                                    className="p-1.5 text-[#5A5147] hover:text-[#164236] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default min-w-[32px] min-h-[36px] flex items-center justify-center"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canMoveDown || isEditingBusy}
                                    onClick={() => onRequestReorder(stop.placeId, 'down')}
                                    aria-label={`Move ${stop.placeName} later`}
                                    title="Move later"
                                    className="p-1.5 text-[#5A5147] hover:text-[#164236] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default min-w-[32px] min-h-[36px] flex items-center justify-center"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>

                                {canRemove && (
                                  <button
                                    type="button"
                                    disabled={isEditingBusy}
                                    onClick={() => onRequestRemove(stop)}
                                    aria-label={`Remove ${stop.placeName}`}
                                    title="Remove stop"
                                    className="p-1.5 text-[#7C7164] hover:text-[#9E4A32] hover:bg-[#F6EBE7] rounded-sm transition-colors cursor-pointer disabled:opacity-40 min-w-[32px] min-h-[36px] flex items-center justify-center"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleExpanded(stop.placeId)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#7C7164] hover:text-[#1E1A16] cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
                          >
                            <span>{isExpanded ? 'Less' : 'Details'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {/* Progressive Disclosure Panel (keeps timeline airy & scannable) */}
                        {isExpanded && (
                          <div className="pt-3 border-t border-[#EAE2D6] space-y-2.5 text-xs text-[#5A5147]">
                            <p>
                              <span className="font-medium text-[#1E1A16]">Why selected:</span>{' '}
                              {stop.reasonSelected}
                            </p>
                            <p>
                              <span className="font-medium text-[#1E1A16]">Accessibility:</span>{' '}
                              {stop.accessibilityNotes}
                            </p>
                            <p className="font-mono tabular-nums">
                              <span className="font-sans font-medium text-[#1E1A16]">
                                Cost breakdown:
                              </span>{' '}
                              Gross Rs {stop.baseCostPkr.toLocaleString()}
                              {stop.childSeniorDiscountPkr > 0
                                ? ` · Age waivers -Rs ${stop.childSeniorDiscountPkr.toLocaleString()}`
                                : ''}
                              {stop.appliedOffer
                                ? ` · Offer -Rs ${stop.appliedOffer.savingsPkr.toLocaleString()}`
                                : ''}{' '}
                              = Net Rs {stop.finalCostPkr.toLocaleString()}
                            </p>
                            {stop.rejectedOffersAtVenue && stop.rejectedOffersAtVenue.length > 0 && (
                              <div className="space-y-1">
                                <p className="font-medium text-[#7C7164]">
                                  Offers not applied here:
                                </p>
                                {stop.rejectedOffersAtVenue.slice(0, 2).map((rej) => (
                                  <p key={rej.id} className="text-[11px] text-[#7C7164] pl-2">
                                    · {rej.title}: {rej.reason}
                                  </p>
                                ))}
                              </div>
                            )}
                            <p className="text-[11px] text-[#7C7164]">
                              Scheduled exit: {format12Hour(stop.departureTime)}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>

                  {/* Travel Transition Connector TO the Next Destination */}
                  {nextStop && nextLeg && (
                    <div className="py-3.5 sm:py-4 pl-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5A5147]">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          connectorCompleted ? 'text-[#164236]' : 'text-[#1E1A16]'
                        }`}
                      >
                        <TravelModeIcon mode={nextLeg.recommendedMode} />
                        <span>{nextLeg.recommendedMode}</span>
                      </span>
                      <span className="text-[#C4B8A5]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums font-medium text-[#164236]">
                        {nextLeg.durationMinutes} min to next
                      </span>
                      <span className="text-[#C4B8A5]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#7C7164]">
                        {nextLeg.distanceKm.toFixed(1)} km
                      </span>
                      <span className="text-[#C4B8A5]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#1E1A16]">
                        Rs {nextLeg.estimatedTransportCostPkr.toLocaleString()}
                      </span>
                      {nextLeg.rainBufferMinutes > 0 && (
                        <>
                          <span className="text-[#C4B8A5]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#9E4A32] font-medium">
                            Includes +{nextLeg.rainBufferMinutes}m rain delay
                          </span>
                        </>
                      )}
                      {nextLeg.peakBufferMinutes > 0 && (
                        <>
                          <span className="text-[#C4B8A5]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#7D571B]">
                            +{nextLeg.peakBufferMinutes}m peak traffic
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Breathing space after final stop */}
                  {isLast && <div className="h-2" />}
                </li>
              );
            })}
          </ol>

          {/* Final Consistency Audit Summary */}
          {activeOption.audit && (
            <section className="bg-[#F3ECE1] border border-[#DED5C7] p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  {activeOption.audit.passed ? (
                    <ShieldCheck className="w-4 h-4 text-[#164236]" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#9E4A32]" aria-hidden="true" />
                  )}
                  <h3 className="text-sm font-semibold text-[#1E1A16]">
                    Itinerary consistency audit:{' '}
                    <span
                      className={
                        activeOption.audit.passed ? 'text-[#164236]' : 'text-[#9E4A32]'
                      }
                    >
                      {activeOption.audit.passed ? 'Verified consistent' : 'Issues detected'}
                    </span>
                  </h3>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[#7C7164]">
                  Checked {activeOption.audit.checkedAt}
                </span>
              </div>
              <p className="text-xs text-[#5A5147]">{activeOption.audit.summary}</p>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 pt-3 border-t border-[#DED5C7] text-xs">
                {activeOption.audit.checks.map((chk) => (
                  <div key={chk.id} className="flex items-start gap-1.5">
                    {chk.status === 'pass' ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-[#164236] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : chk.status === 'warning' ? (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-[#9A6E26] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="w-3.5 h-3.5 text-[#9E4A32] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-[#5A5147] leading-snug">
                      <span className="font-medium text-[#1E1A16]">{chk.label}:</span>{' '}
                      {chk.detail}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right 4 cols: Sticky Editorial Quick Budget Summary & Pace Snapshot */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-[#FFFDF9] border border-[#DED5C7] p-6 space-y-4">
            <div className="flex items-baseline justify-between border-b border-[#EAE2D6] pb-3">
              <h3 className="font-display text-xl font-medium text-[#1E1A16]">
                Budget Snapshot
              </h3>
              <span className="text-[11px] font-medium text-[#9A6E26]">Illustrative PKR</span>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between font-mono tabular-nums">
                <span
                  className={`text-2xl sm:text-3xl font-semibold ${
                    budget.withinBudget ? 'text-[#164236]' : 'text-[#9E4A32]'
                  }`}
                >
                  Rs {budget.totalSpentPkr.toLocaleString()}
                </span>
                <span className="text-xs text-[#7C7164]">
                  of Rs {budget.totalBudgetPkr.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] font-mono tabular-nums text-[#7C7164]">
                {budget.utilizationPercent}% used · ~Rs {budget.perPersonCostPkr.toLocaleString()} /
                guest
              </p>

              <div className="h-2 w-full bg-[#EAE2D6] overflow-hidden flex mt-2">
                {budget.completedSharePercent > 0 && (
                  <div
                    className="h-full bg-[#164236] transition-all duration-300"
                    style={{ width: `${budget.completedSharePercent}%` }}
                    title={`Completed (actual): Rs ${budget.completedSpentPkr.toLocaleString()}`}
                  />
                )}
                {budget.futureSharePercent > 0 && (
                  <div
                    className={`h-full transition-all duration-300 ${
                      budget.withinBudget
                        ? hasCompletedSpend
                          ? 'bg-[#9A6E26]'
                          : 'bg-[#164236]'
                        : 'bg-[#9E4A32]'
                    }`}
                    style={{ width: `${budget.futureSharePercent}%` }}
                    title={`Upcoming (estimated): Rs ${budget.futureSpentPkr.toLocaleString()}`}
                  />
                )}
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <span
                  className={
                    budget.withinBudget
                      ? 'text-[#164236] font-medium inline-flex items-center gap-1'
                      : 'text-[#9E4A32] font-medium inline-flex items-center gap-1'
                  }
                >
                  {budget.withinBudget ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {budget.withinBudget ? 'Within budget' : 'Budget exceeded'}
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    budget.withinBudget ? 'text-[#5A5147]' : 'text-[#9E4A32] font-semibold'
                  }`}
                >
                  {budget.withinBudget
                    ? `Rs ${budget.remainingBudgetPkr.toLocaleString()} left`
                    : `Over by Rs ${budget.overBudgetByPkr.toLocaleString()}`}
                </span>
              </div>
            </div>

            <dl className="pt-4 border-t border-[#EAE2D6] space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#164236]">Completed (actual)</dt>
                <dd className="font-mono tabular-nums font-medium text-[#164236]">
                  Rs {budget.completedSpentPkr.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5A5147]">Upcoming (estimated)</dt>
                <dd className="font-mono tabular-nums font-medium text-[#1E1A16]">
                  Rs {budget.futureSpentPkr.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#164236]">Total savings applied</dt>
                <dd className="font-mono tabular-nums font-medium text-[#164236]">
                  -Rs {budget.totalSavingsPkr.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DED5C7] font-semibold text-sm">
                <dt className="text-[#1E1A16]">Activities, food &amp; rides</dt>
                <dd className="font-mono tabular-nums text-[#164236]">
                  Rs {budget.totalSpentPkr.toLocaleString()}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => scrollToSection('budget-dashboard')}
              className="w-full py-2 text-xs font-medium text-[#164236] bg-[#FAF6F0] hover:bg-[#F3ECE1] border border-[#D4CBB9] rounded-sm transition-colors cursor-pointer"
            >
              Open full budget breakdown
            </button>
          </div>

          <div className="bg-[#F3ECE1] border border-[#DED5C7] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-medium text-[#1E1A16]">
                Day Pace Snapshot
              </h3>
              <Clock className="w-4 h-4 text-[#164236]" aria-hidden="true" />
            </div>
            <dl className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[#7C7164]">Activity time</dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#1E1A16] mt-0.5">
                  {activeOption.validation.totalActivityMinutes} min
                </dd>
              </div>
              <div>
                <dt className="text-[#7C7164]">Transit time</dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#1E1A16] mt-0.5">
                  {activeOption.validation.totalTravelMinutes} min
                  {activeOption.validation.totalRainBufferMinutes > 0
                    ? ` (+${activeOption.validation.totalRainBufferMinutes}m rain)`
                    : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#7C7164]">Low-walking stops</dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#1E1A16] mt-0.5">
                  {activeOption.lowWalkingStopCount} / {activeOption.stops.length}
                </dd>
              </div>
              <div>
                <dt className="text-[#7C7164]">Rain-safe stops</dt>
                <dd className="font-mono tabular-nums text-sm font-semibold text-[#1E1A16] mt-0.5">
                  {activeOption.stops.filter((s) => s.rainSafe).length} /{' '}
                  {activeOption.stops.length}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {/* Editorial Side-by-Side Comparison */}
      <section className="bg-[#FFFDF9] border border-[#DED5C7] overflow-hidden">
        <div className="px-6 sm:px-8 py-6 border-b border-[#DED5C7] space-y-3">
          <p className="text-xs font-medium tracking-[0.14em] text-[#164236]">
            Editorial Recommendation · {plan.comparison.headline}
          </p>
          <p className="font-display text-lg sm:text-xl text-[#1E1A16] leading-snug max-w-4xl">
            {plan.comparison.whyRecommended}
          </p>
          {plan.comparison.whyOtherRejected && (
            <p className="text-sm text-[#5A5147] leading-relaxed max-w-4xl">
              {plan.comparison.whyOtherRejected}
            </p>
          )}
          {plan.agentReasoning && (
            <p className="text-xs text-[#5A5147] leading-relaxed max-w-4xl italic font-display pt-1">
              &ldquo;{plan.agentReasoning}&rdquo;
            </p>
          )}
          {plan.comparison.compromisesMade.length > 0 && (
            <ul className="pt-2 space-y-1 text-xs text-[#5A5147]">
              {plan.comparison.compromisesMade.map((c, i) => (
                <li key={i}>— {c}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F3ECE1] text-left text-xs font-medium text-[#5A5147] border-b border-[#DED5C7]">
                <th className="px-6 py-3.5">Metric</th>
                <th className="px-6 py-3.5">{plan.optionA.label}</th>
                <th className="px-6 py-3.5">{plan.optionB.label}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE2D6]">
              {plan.comparison.metrics.map((row) => (
                <tr key={row.label}>
                  <td className="px-6 py-3.5 text-[#5A5147]">{row.label}</td>
                  <td
                    className={`px-6 py-3.5 font-mono tabular-nums ${
                      row.winner === 'option-a'
                        ? 'text-[#164236] font-semibold'
                        : 'text-[#1E1A16]'
                    }`}
                  >
                    {row.optionAValue}
                    {row.winner === 'option-a' ? ' · Best' : ''}
                  </td>
                  <td
                    className={`px-6 py-3.5 font-mono tabular-nums ${
                      row.winner === 'option-b'
                        ? 'text-[#164236] font-semibold'
                        : 'text-[#1E1A16]'
                    }`}
                  >
                    {row.optionBValue}
                    {row.winner === 'option-b' ? ' · Best' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {plan.comparison.decisionFactors && plan.comparison.decisionFactors.length > 0 && (
          <div className="px-6 sm:px-8 py-5 border-t border-[#DED5C7] bg-[#FAF6F0] grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {plan.comparison.decisionFactors.map((f) => (
              <div key={f.factor} className="space-y-0.5">
                <div className="flex justify-between gap-2 font-mono tabular-nums text-[#1E1A16]">
                  <span className="font-sans font-medium truncate">{f.factor}</span>
                  <span className="shrink-0 text-[#5A5147]">
                    A:{f.optionAScore} / B:{f.optionBScore}
                  </span>
                </div>
                <p className="text-[11px] text-[#7C7164]">{f.note}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Embedded Agent Activity Log */}
      <AgentLogPanel
        entries={combinedLog}
        title={replan ? 'Combined Agent Activity Chronicle' : 'Agent Activity Chronicle'}
        compact
      />

      <p className="text-xs text-[#7C7164] text-center">{plan.demoNotice}</p>
    </div>
  );
};
