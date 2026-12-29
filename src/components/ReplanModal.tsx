import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Umbrella, X } from 'lucide-react';
import type { ItineraryOption, TripRequest } from '../shared/types.ts';

interface ReplanModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeOption: ItineraryOption;
  currentTripRequest: TripRequest;
  preselectedCompletedIds?: string[];
  isLoading: boolean;
  error: string | null;
  onConfirmReplan: (payload: {
    completedStopIds: string[];
    disruptedStopId: string;
    disruptionTime: string;
    disruptionReason: string;
    isRaining: boolean;
    updatedBudgetPkr?: number;
    updatedAvailableHours?: number;
    updatedMobilityNeeds?: TripRequest['mobilityNeeds'];
    updatedPreferencesNote?: string;
  }) => void;
}

export const ReplanModal: React.FC<ReplanModalProps> = ({
  isOpen,
  onClose,
  activeOption,
  currentTripRequest,
  preselectedCompletedIds = [],
  isLoading,
  error,
  onConfirmReplan,
}) => {
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [disruptedStopId, setDisruptedStopId] = useState<string>('');
  const [disruptionTime, setDisruptionTime] = useState<string>('13:30');
  const [isRaining, setIsRaining] = useState<boolean>(true);
  const [reason, setReason] = useState<string>(
    'Sudden midday rain started and the next scheduled venue announced an early closure.'
  );
  const [showAdjustConstraints, setShowAdjustConstraints] = useState(false);
  const [budgetOverride, setBudgetOverride] = useState<number>(currentTripRequest.budgetPkr);
  const [hoursOverride, setHoursOverride] = useState<number>(currentTripRequest.availableHours);
  const [mobilityOverride, setMobilityOverride] = useState<TripRequest['mobilityNeeds']>(
    currentTripRequest.mobilityNeeds
  );
  const [prefNoteOverride, setPrefNoteOverride] = useState<string>('');

  useEffect(() => {
    if (!isOpen || activeOption.stops.length === 0) return;

    const firstStop = activeOption.stops[0];
    const outdoorCandidate =
      activeOption.stops
        .slice(1)
        .find((s) => !preselectedCompletedIds.includes(s.placeId) && (!s.rainSafe || s.indoorOutdoor !== 'indoor')) ??
      activeOption.stops.find((s) => !preselectedCompletedIds.includes(s.placeId)) ??
      activeOption.stops[Math.min(1, activeOption.stops.length - 1)];

    const initialCompleted =
      preselectedCompletedIds.length > 0
        ? preselectedCompletedIds.filter((id) => id !== outdoorCandidate.placeId)
        : firstStop && firstStop.placeId !== outdoorCandidate.placeId
        ? [firstStop.placeId]
        : [];

    setCompletedIds(initialCompleted);
    setDisruptedStopId(outdoorCandidate?.placeId ?? activeOption.stops[0].placeId);
    setDisruptionTime(outdoorCandidate?.arrivalTime || '13:30');
    setIsRaining(true);
    setReason(
      'Sudden midday rain started across Peshawar and the next scheduled venue closed early.'
    );
    setBudgetOverride(currentTripRequest.budgetPkr);
    setHoursOverride(currentTripRequest.availableHours);
    setMobilityOverride(currentTripRequest.mobilityNeeds);
    setPrefNoteOverride('');
    setShowAdjustConstraints(false);
  }, [isOpen, activeOption, preselectedCompletedIds, currentTripRequest]);

  if (!isOpen) return null;

  const toggleCompleted = (placeId: string) => {
    if (placeId === disruptedStopId) return;
    setCompletedIds((prev) =>
      prev.includes(placeId) ? prev.filter((id) => id !== placeId) : [...prev, placeId]
    );
  };

  const handleDisruptedChange = (placeId: string) => {
    setDisruptedStopId(placeId);
    setCompletedIds((prev) => prev.filter((id) => id !== placeId));
    const stop = activeOption.stops.find((s) => s.placeId === placeId);
    if (stop) setDisruptionTime(stop.arrivalTime);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="replan-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#162922]/55 backdrop-blur-[2px]"
    >
      <div className="bg-[#FFFDF9] border border-[#DED5C7] w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#DED5C7] pb-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.12em] text-[#9E4A32]">
              <Umbrella className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Adaptive Replanning</span>
            </p>
            <h2
              id="replan-dialog-title"
              className="font-display text-2xl font-medium text-[#1E1A16]"
            >
              Simulate midday rain &amp; venue closure
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replan dialog"
            className="p-1.5 text-[#5A5147] hover:bg-[#F3ECE1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#5A5147]">Disruption time</span>
              <input
                type="time"
                value={disruptionTime}
                onChange={(e) => setDisruptionTime(e.target.value || '13:30')}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
              />
            </label>

            <label className="flex items-center gap-2.5 p-3 bg-[#FAF6F0] border border-[#DED5C7] cursor-pointer self-end">
              <input
                type="checkbox"
                checked={isRaining}
                onChange={(e) => setIsRaining(e.target.checked)}
                className="accent-[#164236]"
              />
              <span className="text-xs font-medium text-[#1E1A16]">
                Rain started (require indoor backups)
              </span>
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#5A5147] block">
              Mark already completed stops (preserved verbatim)
            </span>
            <div className="space-y-1.5">
              {activeOption.stops.map((s) => {
                const isDisrupted = s.placeId === disruptedStopId;
                const checked = completedIds.includes(s.placeId);
                return (
                  <label
                    key={s.placeId}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 border text-xs ${
                      isDisrupted
                        ? 'bg-[#F6EBE7] border-[#D9AEA0] text-[#7D2E18] cursor-not-allowed'
                        : checked
                        ? 'bg-[#E9F0EC] border-[#BBD0C6] text-[#164236] cursor-pointer'
                        : 'bg-[#FAF6F0] border-[#DED5C7] text-[#1E1A16] cursor-pointer'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isDisrupted}
                        onChange={() => toggleCompleted(s.placeId)}
                        className="accent-[#164236]"
                      />
                      <span className="font-medium">{s.placeName}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] opacity-80">
                      {s.arrivalTime} · {s.indoorOutdoor}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#5A5147]">
              Next venue that closed early
            </span>
            <select
              value={disruptedStopId}
              onChange={(e) => handleDisruptedChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
            >
              {activeOption.stops.map((s) => (
                <option key={s.placeId} value={s.placeId}>
                  {s.placeName} ({s.arrivalTime} · {s.indoorOutdoor})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#5A5147]">
              Disruption description
            </span>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236] resize-none"
            />
          </label>

          {/* Optional Dynamic Constraints Override (Budget, Time, Mobility, Preferences) */}
          <div className="border border-[#DED5C7] bg-[#FAF6F0]">
            <button
              type="button"
              onClick={() => setShowAdjustConstraints((v) => !v)}
              aria-expanded={showAdjustConstraints}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-[#164236] cursor-pointer hover:bg-[#F3ECE1]/60 transition-colors"
            >
              <span>Adjust budget, available time, mobility, or preferences (optional)</span>
              {showAdjustConstraints ? (
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showAdjustConstraints && (
              <div className="px-4 pb-4 pt-2 border-t border-[#DED5C7] space-y-4 text-xs">
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1 block">
                    <span className="text-[#5A5147] font-medium">Updated budget cap (PKR)</span>
                    <input
                      type="number"
                      min={500}
                      max={250000}
                      step={500}
                      value={budgetOverride}
                      onChange={(e) =>
                        setBudgetOverride(Math.max(500, Number(e.target.value) || currentTripRequest.budgetPkr))
                      }
                      className="w-full px-3 py-2 font-mono tabular-nums text-sm bg-[#FFFDF9] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[#5A5147] font-medium">Updated day window (hours)</span>
                    <input
                      type="number"
                      min={3}
                      max={14}
                      step={0.5}
                      value={hoursOverride}
                      onChange={(e) =>
                        setHoursOverride(
                          Math.max(3, Math.min(14, Number(e.target.value) || currentTripRequest.availableHours))
                        )
                      }
                      className="w-full px-3 py-2 font-mono tabular-nums text-sm bg-[#FFFDF9] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2 text-[#1E1A16]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mobilityOverride.lowWalkingRequired}
                      onChange={(e) =>
                        setMobilityOverride((m) => ({ ...m, lowWalkingRequired: e.target.checked }))
                      }
                      className="accent-[#164236]"
                    />
                    <span>Low walking</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mobilityOverride.wheelchairAccessible}
                      onChange={(e) =>
                        setMobilityOverride((m) => ({ ...m, wheelchairAccessible: e.target.checked }))
                      }
                      className="accent-[#164236]"
                    />
                    <span>Wheelchair / step-free</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mobilityOverride.frequentSeating}
                      onChange={(e) =>
                        setMobilityOverride((m) => ({ ...m, frequentSeating: e.target.checked }))
                      }
                      className="accent-[#164236]"
                    />
                    <span>Frequent seating</span>
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span className="text-[#5A5147] font-medium">New preference note</span>
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="e.g., Prefer quieter indoor tea lounge instead of shopping."
                    value={prefNoteOverride}
                    onChange={(e) => setPrefNoteOverride(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FFFDF9] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                  />
                </label>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 bg-[#F6EBE7] border border-[#D9AEA0] text-xs text-[#7D2E18]"
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DED5C7]">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-[#5A5147] hover:text-[#1E1A16] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() =>
              onConfirmReplan({
                completedStopIds: completedIds,
                disruptedStopId,
                disruptionTime,
                disruptionReason: reason,
                isRaining,
                updatedBudgetPkr:
                  budgetOverride !== currentTripRequest.budgetPkr ? budgetOverride : undefined,
                updatedAvailableHours:
                  hoursOverride !== currentTripRequest.availableHours ? hoursOverride : undefined,
                updatedMobilityNeeds: mobilityOverride,
                updatedPreferencesNote: prefNoteOverride.trim() || undefined,
              })
            }
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] disabled:opacity-60 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Preparing proposal...</span>
              </>
            ) : (
              <span>Propose Revised Plan for Review</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
