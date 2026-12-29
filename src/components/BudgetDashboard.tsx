import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Tag,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import type {
  BudgetBreakdown,
  ItineraryOption,
  PlanResponse,
  ReplanResponse,
} from '../shared/types.ts';

interface BudgetDashboardProps {
  plan: PlanResponse;
  activeOption: ItineraryOption;
  replan: ReplanResponse | null;
  selectedOptionId: 'option-a' | 'option-b' | 'revised-plan';
  isUpdating?: boolean;
  onSelectOption: (id: 'option-a' | 'option-b' | 'revised-plan') => void;
  onOpenReplan: () => void;
  onJumpToTimeline?: () => void;
}

type DashboardTab = 'overview' | 'stops' | 'compare';

const BUCKET_COLORS: Record<'activities' | 'food' | 'transport', string> = {
  activities: '#164236', // deep forest green
  food: '#9A6E26', // antique gold
  transport: '#9E4A32', // muted terracotta
};

function formatPkr(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = `Rs ${abs.toLocaleString()}`;
  return amount < 0 ? `-${formatted}` : formatted;
}

function buildDonutSegments(budget: BudgetBreakdown) {
  const items = budget.spendingDistribution.filter((d) => d.amountPkr > 0);
  const total = budget.totalSpentPkr;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let offsetAccumulator = 0;
  return items.map((item) => {
    const exactLength = total > 0 ? (item.amountPkr / total) * circumference : 0;
    const segment = {
      ...item,
      color: BUCKET_COLORS[item.id],
      strokeDasharray: `${Math.max(0, exactLength)} ${circumference}`,
      strokeDashoffset: -offsetAccumulator,
    };
    offsetAccumulator += exactLength;
    return segment;
  });
}

export const BudgetDashboard: React.FC<BudgetDashboardProps> = ({
  plan,
  activeOption,
  replan,
  selectedOptionId,
  isUpdating = false,
  onSelectOption,
  onOpenReplan,
  onJumpToTimeline,
}) => {
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [hoveredBucket, setHoveredBucket] = useState<'activities' | 'food' | 'transport' | null>(
    null
  );

  const budget = activeOption.budget;
  const isOver = !budget.withinBudget;
  const donutSegments = buildDonutSegments(budget);
  const activeBucket = hoveredBucket
    ? budget.spendingDistribution.find((d) => d.id === hoveredBucket) ?? null
    : null;

  const totalGroups = plan.tripRequest.group.total;

  // Bar widths come directly from backend-computed shares
  const completedBarPct = budget.completedSharePercent;
  const upcomingBarPct = budget.futureSharePercent;

  // Gross-to-net bar proportions based strictly on backend values
  const grossMax = Math.max(1, budget.grossBeforeSavingsPkr + budget.transportCostPkr);
  const ageWaiverWidth = (budget.ageDiscountSavingsPkr / grossMax) * 100;
  const offerWidth = (budget.offerSavingsPkr / grossMax) * 100;
  const netActFoodWidth = (budget.activitiesAndFoodCostPkr / grossMax) * 100;
  const transportWidth = (budget.transportCostPkr / grossMax) * 100;

  const compareColumns: Array<{
    id: 'option-a' | 'option-b' | 'revised-plan';
    label: string;
    budget: BudgetBreakdown;
  }> = [
    { id: 'option-a', label: `Option A · ${plan.optionA.label}`, budget: plan.optionA.budget },
    { id: 'option-b', label: `Option B · ${plan.optionB.label}`, budget: plan.optionB.budget },
    ...(replan
      ? [
          {
            id: 'revised-plan' as const,
            label: `Revised · ${replan.revisedOption.label}`,
            budget: replan.revisedOption.budget,
          },
        ]
      : []),
  ];

  return (
    <section
      aria-label="Interactive Budget Dashboard"
      className="bg-[#FFFDF9] border border-[#DED5C7] overflow-hidden"
    >
      {/* Top Bar: Title + Tabs + Status */}
      <div className="px-5 sm:px-7 py-5 border-b border-[#DED5C7] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <p className="text-[11px] font-medium tracking-[0.14em] text-[#9A6E26]">
              Budget Dashboard · Illustrative PKR
            </p>
            <span className="text-[#C9B99F]" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] text-[#7C7164]">
              {activeOption.label} ({totalGroups} {totalGroups === 1 ? 'guest' : 'guests'})
            </span>
            {isUpdating && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#164236]">
                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                Syncing totals...
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-[26px] font-medium text-[#1E1A16] leading-tight">
            Where your day&rsquo;s budget goes
          </h2>
        </div>

        {/* Interactive Tab Control */}
        <div
          role="tablist"
          aria-label="Budget dashboard views"
          className="inline-flex items-center p-1 bg-[#F3ECE1] border border-[#DED5C7] self-start lg:self-auto shrink-0"
        >
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'stops', label: 'By Stop' },
              { id: 'compare', label: 'Compare' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[34px] ${
                  active
                    ? 'bg-[#FFFDF9] text-[#164236] border border-[#D4CBB9]'
                    : 'text-[#5A5147] border border-transparent hover:text-[#1E1A16]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Prominent Budget Exceeded Warning Banner */}
      {isOver && (
        <div
          role="alert"
          className="px-5 sm:px-7 py-4 bg-[#F6EBE7] border-b border-[#D9AEA0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#9E4A32] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5 text-xs sm:text-[13px]">
              <p className="font-semibold text-[#7D2E18]">
                Budget exceeded by {formatPkr(budget.overBudgetByPkr)} ({budget.utilizationPercent}%
                of cap)
              </p>
              <p className="text-[#7D2E18]/90">
                Swap a higher-cost upcoming venue, remove an optional stop, or ask the agent to
                replan within {formatPkr(budget.totalBudgetPkr)}.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onJumpToTimeline && (
              <button
                type="button"
                onClick={onJumpToTimeline}
                className="px-3.5 py-2 text-xs font-medium text-[#7D2E18] bg-[#FFFDF9] hover:bg-[#FAF6F0] border border-[#D9AEA0] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Review stops
              </button>
            )}
            <button
              type="button"
              onClick={onOpenReplan}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF6F0] bg-[#9E4A32] hover:bg-[#843C28] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replan</span>
            </button>
          </div>
        </div>
      )}

      {/* 6 Required Headline Metrics — strictly bound to backend BudgetBreakdown */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-x divide-y lg:divide-y-0 divide-[#EAE2D6] border-b border-[#DED5C7] bg-[#FAF6F0]/55">
        <div className="p-4 sm:p-5 space-y-1 min-w-0">
          <p className="text-[11px] text-[#7C7164] truncate">Total available</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#1E1A16] truncate">
            {formatPkr(budget.totalBudgetPkr)}
          </p>
          <p className="text-[10px] text-[#7C7164]">Trip cap</p>
        </div>

        <div className="p-4 sm:p-5 space-y-1 min-w-0">
          <p className="text-[11px] text-[#7C7164] truncate">Est. total spending</p>
          <p
            className={`font-mono tabular-nums text-lg sm:text-xl font-semibold truncate ${
              isOver ? 'text-[#9E4A32]' : 'text-[#1E1A16]'
            }`}
          >
            {formatPkr(budget.totalSpentPkr)}
          </p>
          <p className="font-mono tabular-nums text-[10px] text-[#7C7164] truncate">
            {budget.utilizationPercent}% · {formatPkr(budget.perPersonCostPkr)}/guest
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1 min-w-0">
          <p className="text-[11px] text-[#164236] font-medium truncate">Completed (actual)</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#164236] truncate">
            {formatPkr(budget.completedSpentPkr)}
          </p>
          <p className="font-mono tabular-nums text-[10px] text-[#7C7164] truncate">
            Stops {formatPkr(budget.completedActivitiesCostPkr)} · Rides{' '}
            {formatPkr(budget.completedTransportCostPkr)}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1 min-w-0">
          <p className="text-[11px] text-[#9A6E26] font-medium truncate">Upcoming (estimated)</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#1E1A16] truncate">
            {formatPkr(budget.futureSpentPkr)}
          </p>
          <p className="font-mono tabular-nums text-[10px] text-[#7C7164] truncate">
            Stops {formatPkr(budget.futureActivitiesCostPkr)} · Rides{' '}
            {formatPkr(budget.futureTransportCostPkr)}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1 min-w-0">
          <p
            className={`text-[11px] font-medium truncate ${
              isOver ? 'text-[#9E4A32]' : 'text-[#164236]'
            }`}
          >
            {isOver ? 'Over budget' : 'Remaining budget'}
          </p>
          <p
            className={`font-mono tabular-nums text-lg sm:text-xl font-semibold truncate ${
              isOver ? 'text-[#9E4A32]' : 'text-[#164236]'
            }`}
          >
            {isOver ? formatPkr(budget.overBudgetByPkr) : formatPkr(budget.remainingBudgetPkr)}
          </p>
          <p className="inline-flex items-center gap-1 text-[10px] text-[#7C7164]">
            {isOver ? (
              <>
                <AlertTriangle className="w-3 h-3 text-[#9E4A32] shrink-0" aria-hidden="true" />
                <span>Exceeds limit</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3 h-3 text-[#164236] shrink-0" aria-hidden="true" />
                <span>Within budget</span>
              </>
            )}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1 min-w-0">
          <p className="text-[11px] text-[#164236] font-medium truncate">Total savings</p>
          <p className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#164236] truncate">
            {formatPkr(budget.totalSavingsPkr)}
          </p>
          <p className="font-mono tabular-nums text-[10px] text-[#7C7164] truncate">
            Waivers {formatPkr(budget.ageDiscountSavingsPkr)} · Offers{' '}
            {formatPkr(budget.offerSavingsPkr)}
          </p>
        </div>
      </div>

      {/* Tab Body */}
      {tab === 'overview' && (
        <div className="p-5 sm:p-7 space-y-7">
          {/* Segmented Actual vs Estimated Progress Bar */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1E1A16]">
                <Wallet className="w-3.5 h-3.5 text-[#164236]" aria-hidden="true" />
                <span>Budget utilization: actual completed vs. estimated upcoming</span>
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isOver ? 'text-[#9E4A32]' : 'text-[#164236]'
                }`}
              >
                {budget.utilizationPercent}% used
                {isOver ? ` (+${formatPkr(budget.overBudgetByPkr)} over)` : ''}
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={Math.min(100, budget.utilizationPercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Budget utilization separating actual completed and estimated upcoming expenses"
              className="h-3 w-full bg-[#EBE3D5] overflow-hidden flex"
            >
              {completedBarPct > 0 && (
                <div
                  className="h-full bg-[#164236] transition-all duration-300"
                  style={{ width: `${completedBarPct}%` }}
                  title={`Completed (actual): ${formatPkr(budget.completedSpentPkr)}`}
                />
              )}
              {upcomingBarPct > 0 && (
                <div
                  className={`h-full transition-all duration-300 ${
                    isOver ? 'bg-[#9E4A32]' : 'bg-[#9A6E26]'
                  }`}
                  style={{ width: `${upcomingBarPct}%` }}
                  title={`Upcoming (estimated): ${formatPkr(budget.futureSpentPkr)}`}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-[11px] text-[#5A5147]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#164236] inline-block" aria-hidden="true" />
                  <span>
                    Actual completed:{' '}
                    <strong className="font-mono tabular-nums text-[#1E1A16]">
                      {formatPkr(budget.completedSpentPkr)}
                    </strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 inline-block ${
                      isOver ? 'bg-[#9E4A32]' : 'bg-[#9A6E26]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    Estimated upcoming:{' '}
                    <strong className="font-mono tabular-nums text-[#1E1A16]">
                      {formatPkr(budget.futureSpentPkr)}
                    </strong>
                  </span>
                </span>
                {!isOver && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#EBE3D5] inline-block" aria-hidden="true" />
                    <span>
                      Remaining:{' '}
                      <strong className="font-mono tabular-nums text-[#164236]">
                        {formatPkr(budget.remainingBudgetPkr)}
                      </strong>
                    </span>
                  </span>
                )}
              </div>
              <span className="text-[#7C7164]">
                Mark stops done in the timeline to shift funds into actual.
              </span>
            </div>
          </div>

          {/* Interactive Spending Breakdown Grid: Donut + Gross-to-Net Waterfall */}
          <div className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-[#EAE2D6] items-start">
            {/* Left 6 cols: Interactive SVG Donut Chart (Activities · Food & Tea · Transport) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-medium text-[#1E1A16]">
                  Net spending breakdown
                </h3>
                <span className="text-[11px] text-[#7C7164]">Hover or tap a segment</span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-44 h-44 shrink-0">
                  <svg
                    viewBox="0 0 150 150"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label="Spending distribution donut chart across activities, food and tea, and transport"
                  >
                    <circle
                      cx="75"
                      cy="75"
                      r="58"
                      fill="none"
                      stroke="#EFE9DF"
                      strokeWidth="18"
                    />
                    {donutSegments.map((seg) => {
                      const isActive = hoveredBucket === seg.id;
                      const isDimmed = hoveredBucket !== null && !isActive;
                      return (
                        <circle
                          key={seg.id}
                          cx="75"
                          cy="75"
                          r="58"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={isActive ? 22 : 18}
                          strokeDasharray={seg.strokeDasharray}
                          strokeDashoffset={seg.strokeDashoffset}
                          className="transition-all duration-200 cursor-pointer outline-none"
                          style={{ opacity: isDimmed ? 0.35 : 1 }}
                          tabIndex={0}
                          aria-label={`${seg.label}: ${formatPkr(seg.amountPkr)} (${seg.sharePercent}%)`}
                          onMouseEnter={() => setHoveredBucket(seg.id)}
                          onMouseLeave={() => setHoveredBucket(null)}
                          onFocus={() => setHoveredBucket(seg.id)}
                          onBlur={() => setHoveredBucket(null)}
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                    <span className="text-[10px] tracking-wide text-[#7C7164] truncate max-w-full">
                      {activeBucket ? activeBucket.label : 'Est. net total'}
                    </span>
                    <span className="font-mono tabular-nums text-base font-semibold text-[#1E1A16] mt-0.5">
                      {activeBucket
                        ? formatPkr(activeBucket.amountPkr)
                        : formatPkr(budget.totalSpentPkr)}
                    </span>
                    <span className="font-mono tabular-nums text-[10px] text-[#7C7164]">
                      {activeBucket
                        ? `${activeBucket.sharePercent}% of spend`
                        : `${budget.utilizationPercent}% of cap`}
                    </span>
                  </div>
                </div>

                {/* Interactive Legend Buttons */}
                <div className="flex-1 w-full space-y-2">
                  {budget.spendingDistribution.map((bucket) => {
                    const active = hoveredBucket === bucket.id;
                    return (
                      <button
                        key={bucket.id}
                        type="button"
                        onMouseEnter={() => setHoveredBucket(bucket.id)}
                        onMouseLeave={() => setHoveredBucket(null)}
                        onClick={() =>
                          setHoveredBucket((cur) => (cur === bucket.id ? null : bucket.id))
                        }
                        className={`w-full text-left px-3 py-2.5 border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          active
                            ? 'bg-[#F3ECE1] border-[#C9A86A]'
                            : 'bg-[#FAF6F0]/60 border-[#EAE2D6] hover:bg-[#F3ECE1]/60'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 shrink-0"
                            style={{ backgroundColor: BUCKET_COLORS[bucket.id] }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-[#1E1A16] truncate">
                            {bucket.label}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-xs text-right shrink-0">
                          <span className="font-semibold text-[#1E1A16]">
                            {formatPkr(bucket.amountPkr)}
                          </span>
                          <span className="text-[#7C7164] ml-2">{bucket.sharePercent}%</span>
                        </span>
                      </button>
                    );
                  })}

                  {/* Discounts summary row directly tied to backend totalSavingsPkr */}
                  <div className="px-3 py-2.5 bg-[#E9F0EC] border border-[#C6D6CE] flex items-center justify-between gap-3 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#164236]">
                      <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Discounts &amp; waivers saved</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#164236]">
                      -{formatPkr(budget.totalSavingsPkr)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 6 cols: Gross-to-Net Discounts Waterfall (Zero double-counting transparency!) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-lg font-medium text-[#1E1A16]">
                  Discounts &amp; net reconciliation
                </h3>
                <span className="text-[11px] text-[#7C7164]">One best offer max / stop</span>
              </div>

              {/* Clean Stacked Visual Strip */}
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5A5147]">Gross list price + transport</span>
                    <span className="font-mono tabular-nums font-medium text-[#1E1A16]">
                      {formatPkr(budget.grossBeforeSavingsPkr + budget.transportCostPkr)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#EFE9DF] flex overflow-hidden">
                    <div
                      className="h-full bg-[#B9AF9F]"
                      style={{
                        width: `${((budget.grossBeforeSavingsPkr) / grossMax) * 100}%`,
                      }}
                      title="Gross activities & food"
                    />
                    <div
                      className="h-full bg-[#9E4A32]"
                      style={{ width: `${transportWidth}%` }}
                      title="Local transport"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#164236]">
                      After age waivers ({formatPkr(budget.ageDiscountSavingsPkr)}) &amp; offers (
                      {formatPkr(budget.offerSavingsPkr)})
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#164236]">
                      -{formatPkr(budget.totalSavingsPkr)} saved
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#EFE9DF] flex overflow-hidden">
                    <div
                      className="h-full bg-[#164236]"
                      style={{ width: `${netActFoodWidth}%` }}
                      title="Net activities & food"
                    />
                    <div
                      className="h-full bg-[#9E4A32]"
                      style={{ width: `${transportWidth}%` }}
                      title="Local transport"
                    />
                    <div
                      className="h-full bg-[#C6D6CE]"
                      style={{ width: `${ageWaiverWidth + offerWidth}%` }}
                      title="Savings (not paid)"
                    />
                  </div>
                </div>
              </div>

              {/* Exact Ledger Reconciliation Rows */}
              <dl className="divide-y divide-[#EAE2D6] border-t border-b border-[#EAE2D6] text-xs">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#5A5147]">Gross activities &amp; culture</dt>
                  <dd className="font-mono tabular-nums text-[#1E1A16]">
                    {formatPkr(budget.grossActivitiesCostPkr)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#5A5147]">Gross food &amp; tea</dt>
                  <dd className="font-mono tabular-nums text-[#1E1A16]">
                    {formatPkr(budget.grossFoodAndTeaCostPkr)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2 text-[#164236]">
                  <dt>Less: child &amp; senior age waivers</dt>
                  <dd className="font-mono tabular-nums">
                    -{formatPkr(budget.ageDiscountSavingsPkr)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2 text-[#164236]">
                  <dt className="inline-flex items-center gap-1">
                    <Tag className="w-3 h-3" aria-hidden="true" />
                    <span>Less: validated sample offers</span>
                  </dt>
                  <dd className="font-mono tabular-nums">-{formatPkr(budget.offerSavingsPkr)}</dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-[#5A5147]">Plus: estimated local transport</dt>
                  <dd className="font-mono tabular-nums text-[#1E1A16]">
                    +{formatPkr(budget.transportCostPkr)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-2 font-semibold text-sm">
                  <dt className="text-[#1E1A16]">Final estimated total</dt>
                  <dd className="font-mono tabular-nums text-[#164236]">
                    {formatPkr(budget.totalSpentPkr)}
                  </dd>
                </div>
              </dl>

              <p className="text-[11px] text-[#7C7164] leading-relaxed">
                {budget.pricingConvention}
              </p>
            </div>
          </div>

          {/* Granular Category Bars directly from backend budget.byCategory */}
          <div className="pt-6 border-t border-[#EAE2D6] space-y-3">
            <h3 className="text-xs font-medium tracking-[0.1em] text-[#5A5147]">
              Breakdown by venue category &amp; transport
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
              {budget.byCategory.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-[#1E1A16] truncate">{item.category}</span>
                    <span className="font-mono tabular-nums text-[#5A5147] shrink-0">
                      {formatPkr(item.amountPkr)}{' '}
                      <span className="text-[#7C7164]">({item.sharePercent}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFE9DF] overflow-hidden">
                    <div
                      className={`h-full ${
                        item.category === 'Local Transport'
                          ? 'bg-[#9E4A32]'
                          : item.category === 'Traditional Food' || item.category === 'Cafe & Tea'
                          ? 'bg-[#9A6E26]'
                          : 'bg-[#164236]'
                      }`}
                      style={{ width: `${item.sharePercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'stops' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-[#F3ECE1] text-left text-[11px] font-medium text-[#5A5147] border-b border-[#DED5C7]">
                <th className="px-5 py-3">Destination</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Gross</th>
                <th className="px-4 py-3 text-right">Waivers</th>
                <th className="px-4 py-3 text-right">Offer</th>
                <th className="px-4 py-3 text-right">Net Stop</th>
                <th className="px-5 py-3 text-right">Ride In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE2D6]">
              {activeOption.stops.map((stop) => {
                const isActual = stop.status === 'preserved' || stop.status === 'completed';
                const rideCost = stop.travelFromPrevious?.estimatedTransportCostPkr ?? 0;
                return (
                  <tr key={stop.placeId} className="hover:bg-[#FAF6F0]/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#1E1A16]">{stop.placeName}</p>
                      <p className="text-[11px] text-[#7C7164]">
                        {stop.category}
                        {stop.appliedOffer ? ` · ${stop.appliedOffer.shortLabel}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          isActual ? 'text-[#164236]' : 'text-[#9A6E26]'
                        }`}
                      >
                        {isActual ? 'Actual' : 'Estimated'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#5A5147]">
                      {formatPkr(stop.baseCostPkr)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#164236]">
                      {stop.childSeniorDiscountPkr > 0
                        ? `-${formatPkr(stop.childSeniorDiscountPkr)}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#164236]">
                      {stop.appliedOffer
                        ? `-${formatPkr(stop.appliedOffer.savingsPkr)}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-[#1E1A16]">
                      {formatPkr(stop.finalCostPkr)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums text-[#5A5147]">
                      {rideCost > 0 ? formatPkr(rideCost) : 'Start'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-[#FAF6F0] border-t border-[#DED5C7] font-semibold text-[#1E1A16]">
                <td className="px-5 py-3.5" colSpan={2}>
                  Server-verified totals (no double counting)
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                  {formatPkr(budget.grossBeforeSavingsPkr)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#164236]">
                  -{formatPkr(budget.ageDiscountSavingsPkr)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#164236]">
                  -{formatPkr(budget.offerSavingsPkr)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                  {formatPkr(budget.activitiesAndFoodCostPkr)}
                </td>
                <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                  {formatPkr(budget.transportCostPkr)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {tab === 'compare' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-[#F3ECE1] text-left text-[11px] font-medium text-[#5A5147] border-b border-[#DED5C7]">
                <th className="px-5 py-3.5">Metric</th>
                {compareColumns.map((col) => (
                  <th key={col.id} className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectOption(col.id)}
                      className={`cursor-pointer hover:text-[#164236] transition-colors ${
                        selectedOptionId === col.id ? 'text-[#164236] font-semibold underline' : ''
                      }`}
                    >
                      {col.label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE2D6]">
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Available budget</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#1E1A16]">
                    {formatPkr(c.budget.totalBudgetPkr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Estimated total spending</td>
                {compareColumns.map((c) => (
                  <td
                    key={c.id}
                    className={`px-5 py-3 text-right font-mono tabular-nums font-semibold ${
                      c.budget.withinBudget ? 'text-[#1E1A16]' : 'text-[#9E4A32]'
                    }`}
                  >
                    {formatPkr(c.budget.totalSpentPkr)} ({c.budget.utilizationPercent}%)
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Completed (actual)</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#164236]">
                    {formatPkr(c.budget.completedSpentPkr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Upcoming (estimated)</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#9A6E26]">
                    {formatPkr(c.budget.futureSpentPkr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Activities &amp; culture (net)</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#1E1A16]">
                    {formatPkr(c.budget.activitiesCostPkr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Food &amp; tea (net)</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#1E1A16]">
                    {formatPkr(c.budget.foodAndTeaCostPkr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#5A5147]">Local transport</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#1E1A16]">
                    {formatPkr(c.budget.transportCostPkr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-[#164236]">Total savings (waivers + offers)</td>
                {compareColumns.map((c) => (
                  <td key={c.id} className="px-5 py-3 text-right font-mono tabular-nums text-[#164236]">
                    -{formatPkr(c.budget.totalSavingsPkr)}
                  </td>
                ))}
              </tr>
              <tr className="bg-[#FAF6F0] font-semibold">
                <td className="px-5 py-3.5 text-[#1E1A16]">Remaining budget</td>
                {compareColumns.map((c) => (
                  <td
                    key={c.id}
                    className={`px-5 py-3.5 text-right font-mono tabular-nums ${
                      c.budget.withinBudget ? 'text-[#164236]' : 'text-[#9E4A32]'
                    }`}
                  >
                    {c.budget.withinBudget
                      ? formatPkr(c.budget.remainingBudgetPkr)
                      : `Over by ${formatPkr(c.budget.overBudgetByPkr)}`}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
