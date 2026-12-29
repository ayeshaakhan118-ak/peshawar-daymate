import React, { useState } from 'react';
import type { EvaluatedOffer } from '../shared/types.ts';

interface OffersViewProps {
  validOffers: EvaluatedOffer[];
  rejectedOffers: EvaluatedOffer[];
  referenceDate: string;
  isLoading: boolean;
  error?: string | null;
  onRecheck: (groupSize: number, estimatedSpend: number, isRaining: boolean) => void;
}

export const OffersView: React.FC<OffersViewProps> = ({
  validOffers,
  rejectedOffers,
  referenceDate,
  isLoading,
  error,
  onRecheck,
}) => {
  const [groupSize, setGroupSize] = useState(5);
  const [estimatedSpend, setEstimatedSpend] = useState(1500);
  const [isRaining, setIsRaining] = useState(false);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
      <div className="space-y-2 border-b border-[#DED5C7] pb-6">
        <p className="text-xs font-medium tracking-[0.14em] text-[#9A6E26]">
          Simulated Demo Data · Checked Against {referenceDate} (Not Live)
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#1E1A16] tracking-tight">
          Sample offers &amp; eligibility ledger
        </h1>
        <p className="text-[15px] text-[#5A5147] max-w-2xl leading-relaxed">
          Test the live <span className="font-mono text-xs text-[#1E1A16]">getAvailableOffers</span>{' '}
          validator with different party sizes and spend levels. Expired and unmet offers
          remain visible so you can verify rejection rules.
        </p>
      </div>

      {/* Live Validator Bar */}
      <div className="bg-[#FFFDF9] border border-[#DED5C7] p-6 flex flex-col sm:flex-row sm:items-end gap-5">
        <label className="space-y-1.5 block">
          <span className="text-xs font-medium text-[#5A5147]">Party size</span>
          <input
            type="number"
            min={1}
            max={15}
            value={groupSize}
            onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value) || 1))}
            className="w-28 px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-medium text-[#5A5147]">
            Estimated spend per venue (PKR)
          </span>
          <input
            type="number"
            min={0}
            step={100}
            value={estimatedSpend}
            onChange={(e) => setEstimatedSpend(Math.max(0, Number(e.target.value) || 0))}
            className="w-48 px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
          />
        </label>

        <label className="flex items-center gap-2 pb-2.5 text-xs text-[#1E1A16] cursor-pointer">
          <input
            type="checkbox"
            checked={isRaining}
            onChange={(e) => setIsRaining(e.target.checked)}
            className="accent-[#164236]"
          />
          <span>Prioritize rainy-day bonuses</span>
        </label>

        <button
          type="button"
          onClick={() => onRecheck(groupSize, estimatedSpend, isRaining)}
          disabled={isLoading}
          className="px-5 py-2.5 text-sm font-medium text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] disabled:opacity-60 rounded-sm transition-colors cursor-pointer sm:ml-auto whitespace-nowrap shrink-0"
        >
          {isLoading ? 'Checking...' : 'Validate Offers'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3.5 bg-[#F6EBE7] border border-[#D9AEA0] text-sm text-[#7D2E18] flex flex-wrap items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onRecheck(groupSize, estimatedSpend, isRaining)}
            className="px-3.5 py-1.5 text-xs font-semibold text-[#7D2E18] bg-[#FFFDF9] hover:bg-[#FAF6F0] border border-[#D9AEA0] rounded-sm cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Valid Offers */}
      <section className="space-y-5">
        <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
          Eligible offers ({validOffers.length})
        </h2>
        {!isLoading && validOffers.length === 0 ? (
          <div className="bg-[#FFFDF9] border border-[#DED5C7] p-8 text-center text-sm text-[#5A5147]">
            No sample offers qualify for {groupSize} guest(s) at Rs{' '}
            {estimatedSpend.toLocaleString()} per venue. Try adjusting the party size or spend
            threshold above.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {validOffers.map((offer) => (
              <article
                key={offer.id}
                className="bg-[#FFFDF9] border border-[#DED5C7] p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-wide text-[#164236]">
                    Eligible · {offer.shortLabel}
                    {offer.rainyDayBonus ? ' · Rainy-day bonus' : ''}
                  </p>
                  <h3 className="font-display text-lg font-medium text-[#1E1A16] leading-snug">
                    {offer.title}
                  </h3>
                  <p className="text-xs font-medium text-[#9A6E26]">{offer.placeName}</p>
                  <p className="text-xs text-[#5A5147] leading-relaxed">{offer.conditions}</p>
                </div>
                <p className="text-[11px] font-mono tabular-nums text-[#5A5147] pt-3 border-t border-[#EAE2D6]">
                  Min Rs {offer.minSpendPkr.toLocaleString()} · Group {offer.minGroupSize}+ ·
                  Exp {offer.expiryDate}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Rejected Offers */}
      <section className="space-y-5">
        <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
          Rejected / ineligible offers ({rejectedOffers.length})
        </h2>
        {!isLoading && rejectedOffers.length === 0 ? (
          <div className="bg-[#FFFDF9] border border-[#DED5C7] p-8 text-center text-sm text-[#5A5147]">
            Every sample offer passed validation for the selected inputs.
          </div>
        ) : (
          <div className="bg-[#FFFDF9] border border-[#DED5C7] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F3ECE1] text-left text-xs font-medium text-[#5A5147] border-b border-[#DED5C7]">
                    <th className="px-6 py-3.5">Offer</th>
                    <th className="px-6 py-3.5">Venue</th>
                    <th className="px-6 py-3.5">Expiry</th>
                    <th className="px-6 py-3.5">Rejection reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D6] text-xs">
                  {rejectedOffers.map((offer) => (
                    <tr key={offer.id}>
                      <td className="px-6 py-3.5 font-medium text-[#1E1A16]">{offer.title}</td>
                      <td className="px-6 py-3.5 text-[#5A5147]">{offer.placeName}</td>
                      <td className="px-6 py-3.5 font-mono tabular-nums text-[#5A5147]">
                        {offer.expiryDate}
                      </td>
                      <td className="px-6 py-3.5 text-[#9E4A32]">{offer.rejectionReason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
