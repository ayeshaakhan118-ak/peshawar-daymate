import React from 'react';
import { RefreshCw } from 'lucide-react';

export type AppView = 'welcome' | 'planner' | 'explore' | 'offers' | 'log';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  hasPlan: boolean;
  onOpenReplan: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'welcome', label: 'Journal' },
  { id: 'planner', label: 'Plan a Day' },
  { id: 'explore', label: 'Explore' },
  { id: 'offers', label: 'Offers' },
  { id: 'log', label: 'Activity' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  hasPlan,
  onOpenReplan,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#FAF6F0]/95 backdrop-blur-md border-b border-[#DED5C7]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line editorial wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('welcome')}
          className="font-display text-xl sm:text-[22px] font-semibold tracking-tight text-[#164236] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164236] rounded-sm"
        >
          Peshawar DayMate
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[#5A5147]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164236] ${
                  isActive
                    ? 'text-[#164236] border-[#9A6E26] font-semibold'
                    : 'border-transparent hover:text-[#1E1A16] hover:border-[#C7BBA9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          {hasPlan ? (
            <button
              type="button"
              onClick={onOpenReplan}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-medium text-[#FAF6F0] bg-[#9E4A32] hover:bg-[#843C28] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#9E4A32]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replan Midday</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="px-4 py-2 text-xs sm:text-[13px] font-medium text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#164236]"
            >
              Plan Your Day
            </button>
          )}
        </div>
      </div>

      {/* Compact single-line mobile nav row */}
      <div className="md:hidden border-t border-[#E6DDD0] overflow-x-auto">
        <div className="flex items-center gap-5 px-5 py-2 text-xs font-medium text-[#5A5147] min-w-max">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer border-b ${
                  isActive
                    ? 'text-[#164236] border-[#9A6E26] font-semibold'
                    : 'border-transparent hover:text-[#1E1A16]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
