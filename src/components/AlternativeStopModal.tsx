import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Loader2, MapPin, RefreshCw, X } from 'lucide-react';
import type { ItineraryOption, Place } from '../shared/types.ts';
import { resolvePlacePhoto } from '../utils/editorialMedia.ts';
import { EditorialImage } from './EditorialImage.tsx';

export interface StopAlternativeItem {
  place: Place;
  estimatedGroupCostPkr: number;
  grossGroupCostPkr: number;
  offerLabel?: string;
  offerSavingsPkr: number;
  travelFromPrevMinutes: number;
  travelCostPkr: number;
  costDeltaPkr: number;
  travelDeltaMinutes: number;
  matchReason: string;
}

interface AlternativeStopModalProps {
  isOpen: boolean;
  targetStop: ItineraryOption['stops'][number] | null;
  alternatives: StopAlternativeItem[];
  isLoading: boolean;
  error: string | null;
  onSelectAlternative: (alt: StopAlternativeItem) => void;
  onClose: () => void;
}

export const AlternativeStopModal: React.FC<AlternativeStopModalProps> = ({
  isOpen,
  targetStop,
  alternatives,
  isLoading,
  error,
  onSelectAlternative,
  onClose,
}) => {
  if (!isOpen || !targetStop) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#151F1B]/65 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alt-modal-title"
    >
      <div className="bg-[#FAF6F0] border border-[#DED5C7] w-full max-w-3xl max-h-[88vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#DED5C7] bg-[#FFFDF9] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-[0.12em] text-[#9A6E26]">
              Request Alternative Destination · Local Dataset
            </p>
            <h2
              id="alt-modal-title"
              className="font-display text-2xl font-medium text-[#1E1A16] leading-snug"
            >
              Replace {targetStop.placeName}
            </h2>
            <p className="text-xs text-[#5A5147]">
              Current stop: {targetStop.category} · {targetStop.arrivalTime}–{targetStop.departureTime} · Rs{' '}
              {targetStop.finalCostPkr.toLocaleString()} net
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alternatives dialog"
            className="p-2 text-[#5A5147] hover:text-[#1E1A16] hover:bg-[#F3ECE1] rounded-sm transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {isLoading && (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#5A5147]">
              <Loader2 className="w-6 h-6 animate-spin text-[#164236]" aria-hidden="true" />
              <p className="font-display italic text-sm">
                Searching suitable Peshawar alternatives and calculating fare deltas...
              </p>
            </div>
          )}

          {!isLoading && error && (
            <div
              role="alert"
              className="px-4 py-3.5 bg-[#F6EBE7] border border-[#D9AEA0] text-sm text-[#7D2E18]"
            >
              {error}
            </div>
          )}

          {!isLoading && !error && alternatives.length === 0 && (
            <div className="py-12 text-center bg-[#FFFDF9] border border-[#DED5C7] space-y-2 px-6">
              <RefreshCw className="w-5 h-5 text-[#9A6E26] mx-auto" aria-hidden="true" />
              <p className="font-display text-lg text-[#1E1A16]">
                No alternative venues matched all constraints
              </p>
              <p className="text-xs text-[#5A5147]">
                All eligible nearby places are already in your day plan or closed at this hour.
              </p>
            </div>
          )}

          {!isLoading && !error && alternatives.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-[#5A5147]">
                Select a replacement below to preview the exact budget, travel, and schedule impact before confirming.
              </p>

              <div className="divide-y divide-[#DED5C7] border border-[#DED5C7] bg-[#FFFDF9]">
                {alternatives.map((alt) => {
                  const photo = resolvePlacePhoto({
                    id: alt.place.id,
                    name: alt.place.name,
                    category: alt.place.category,
                  });
                  return (
                    <article
                      key={alt.place.id}
                      className="grid sm:grid-cols-12 gap-4 p-4 sm:p-5 items-center hover:bg-[#FAF6F0]/70 transition-colors"
                    >
                      <div className="sm:col-span-3 aspect-[4/3] bg-[#E8DED0] overflow-hidden shrink-0">
                        <EditorialImage
                          photo={photo}
                          fallbackTitle={alt.place.name}
                          fallbackCategory={alt.place.category}
                        />
                      </div>

                      <div className="sm:col-span-6 space-y-1.5 min-w-0">
                        <p className="text-[11px] font-medium text-[#9A6E26]">
                          {alt.place.category} · {alt.place.zone} ·{' '}
                          {alt.place.rainSafe ? 'Rain-safe' : 'Outdoor'}
                        </p>
                        <h3 className="font-display text-lg font-medium text-[#1E1A16] leading-snug">
                          {alt.place.name}
                        </h3>
                        <p className="text-xs text-[#5A5147] leading-relaxed line-clamp-2">
                          {alt.place.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#7C7164] pt-0.5 font-mono tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {alt.place.durationMinutes} min
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            {alt.travelFromPrevMinutes} min leg
                          </span>
                          {alt.offerLabel && (
                            <span className="font-sans font-medium text-[#164236]">
                              Offer: {alt.offerLabel} (-Rs {alt.offerSavingsPkr.toLocaleString()})
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#5A5147] italic font-display">
                          {alt.matchReason}
                        </p>
                      </div>

                      <div className="sm:col-span-3 flex sm:flex-col items-center sm:items-end justify-between gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EAE2D6]">
                        <div className="sm:text-right font-mono tabular-nums">
                          <p className="text-sm font-semibold text-[#164236]">
                            {alt.estimatedGroupCostPkr === 0
                              ? 'Free entry'
                              : `Rs ${alt.estimatedGroupCostPkr.toLocaleString()}`}
                          </p>
                          <p
                            className={`text-[11px] font-medium ${
                              alt.costDeltaPkr <= 0 ? 'text-[#164236]' : 'text-[#9E4A32]'
                            }`}
                          >
                            {alt.costDeltaPkr === 0
                              ? 'Same total'
                              : `${alt.costDeltaPkr > 0 ? '+' : ''}Rs ${alt.costDeltaPkr.toLocaleString()}`}
                          </p>
                          <p className="text-[10px] text-[#7C7164]">
                            {alt.travelDeltaMinutes === 0
                              ? 'Same travel'
                              : `${alt.travelDeltaMinutes > 0 ? '+' : ''}${alt.travelDeltaMinutes}m travel`}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectAlternative(alt)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <span>Preview swap</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#DED5C7] bg-[#F3ECE1] flex items-center justify-between gap-4 text-[11px] text-[#5A5147]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#164236]" aria-hidden="true" />
            Simulated local dataset · You confirm before applying any swap.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[#1E1A16] hover:text-[#9E4A32] cursor-pointer whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
