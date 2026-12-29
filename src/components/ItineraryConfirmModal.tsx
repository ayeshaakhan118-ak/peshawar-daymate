import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { ItineraryOption } from '../shared/types.ts';

export interface PendingItineraryEdit {
  kind: 'add' | 'remove' | 'reorder' | 'replace';
  title: string;
  description: string;
  previousOption: ItineraryOption;
  previewOption: ItineraryOption;
}

interface ItineraryConfirmModalProps {
  pendingEdit: PendingItineraryEdit | null;
  isApplying?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ItineraryConfirmModal: React.FC<ItineraryConfirmModalProps> = ({
  pendingEdit,
  isApplying = false,
  onConfirm,
  onCancel,
}) => {
  if (!pendingEdit) return null;

  const { previousOption, previewOption } = pendingEdit;
  const costDelta = previewOption.budget.totalSpentPkr - previousOption.budget.totalSpentPkr;
  const savingsPrev =
    previousOption.budget.ageDiscountSavingsPkr + previousOption.budget.offerSavingsPkr;
  const savingsNext =
    previewOption.budget.ageDiscountSavingsPkr + previewOption.budget.offerSavingsPkr;
  const savingsDelta = savingsNext - savingsPrev;
  const travelDelta =
    previewOption.validation.totalTravelMinutes - previousOption.validation.totalTravelMinutes;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#151F1B]/65 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-edit-title"
    >
      <div className="bg-[#FAF6F0] border border-[#DED5C7] w-full max-w-xl shadow-xl">
        <div className="px-6 py-5 border-b border-[#DED5C7] bg-[#FFFDF9] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-[0.12em] text-[#9E4A32]">
              {pendingEdit.kind === 'add' ? 'Add Destination to Your Day' : 'Confirm Itinerary Change'}
            </p>
            <h2
              id="confirm-edit-title"
              className="font-display text-2xl font-medium text-[#1E1A16] leading-snug"
            >
              {pendingEdit.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel change"
            className="p-2 text-[#5A5147] hover:text-[#1E1A16] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-[#5A5147] leading-relaxed">{pendingEdit.description}</p>

          {/* Before / After Impact Table */}
          <dl className="grid grid-cols-2 gap-px bg-[#DED5C7] border border-[#DED5C7] text-xs">
            <div className="bg-[#FFFDF9] p-4 space-y-1">
              <dt className="text-[#7C7164]">Updated total</dt>
              <dd className="font-mono tabular-nums text-lg font-semibold text-[#1E1A16]">
                Rs {previewOption.budget.totalSpentPkr.toLocaleString()}
              </dd>
              <dd
                className={`font-mono tabular-nums text-[11px] font-medium ${
                  costDelta <= 0 ? 'text-[#164236]' : 'text-[#9E4A32]'
                }`}
              >
                {costDelta === 0
                  ? 'No cost change'
                  : `${costDelta > 0 ? '+' : ''}Rs ${costDelta.toLocaleString()} vs current`}
              </dd>
            </div>

            <div className="bg-[#FFFDF9] p-4 space-y-1">
              <dt className="text-[#7C7164]">Remaining budget</dt>
              <dd
                className={`font-mono tabular-nums text-lg font-semibold ${
                  previewOption.budget.remainingBudgetPkr >= 0
                    ? 'text-[#164236]'
                    : 'text-[#9E4A32]'
                }`}
              >
                {previewOption.budget.remainingBudgetPkr >= 0
                  ? `Rs ${previewOption.budget.remainingBudgetPkr.toLocaleString()}`
                  : `-Rs ${Math.abs(previewOption.budget.remainingBudgetPkr).toLocaleString()}`}
              </dd>
              <dd className="font-mono tabular-nums text-[11px] text-[#7C7164]">
                Savings: Rs {savingsNext.toLocaleString()}
                {savingsDelta !== 0
                  ? ` (${savingsDelta > 0 ? '+' : ''}${savingsDelta.toLocaleString()})`
                  : ''}
              </dd>
            </div>

            <div className="bg-[#FFFDF9] p-4 space-y-1">
              <dt className="text-[#7C7164]">Travel time</dt>
              <dd className="font-mono tabular-nums text-base font-semibold text-[#1E1A16]">
                {previewOption.validation.totalTravelMinutes} min
              </dd>
              <dd className="font-mono tabular-nums text-[11px] text-[#7C7164]">
                {travelDelta === 0
                  ? 'Same total transit'
                  : `${travelDelta > 0 ? '+' : ''}${travelDelta} min vs current`}
              </dd>
            </div>

            <div className="bg-[#FFFDF9] p-4 space-y-1">
              <dt className="text-[#7C7164]">Schedule window</dt>
              <dd className="font-mono tabular-nums text-base font-semibold text-[#1E1A16]">
                {previewOption.validation.startsAt}–{previewOption.validation.endsAt}
              </dd>
              <dd className="font-mono tabular-nums text-[11px] text-[#7C7164]">
                {previewOption.stops.length} stops total
              </dd>
            </div>
          </dl>

          {(!previewOption.budget.withinBudget || previewOption.validation.issues.length > 0) && (
            <div className="px-4 py-3 bg-[#F6EBE7] border border-[#D9AEA0] space-y-1 text-xs text-[#7D2E18]">
              <p className="inline-flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Heads up before confirming</span>
              </p>
              {!previewOption.budget.withinBudget && (
                <p>
                  This change puts the plan over your cap by Rs{' '}
                  {Math.abs(previewOption.budget.remainingBudgetPkr).toLocaleString()}.
                </p>
              )}
              {previewOption.validation.issues.map((iss, idx) => (
                <p key={idx}>{iss}</p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={isApplying}
              className="px-4 py-2.5 text-xs sm:text-[13px] font-medium text-[#5A5147] bg-[#FFFDF9] hover:bg-[#F3ECE1] border border-[#D4CBB9] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isApplying}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-[13px] font-semibold text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] disabled:opacity-60 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isApplying ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Apply Updated Itinerary</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
