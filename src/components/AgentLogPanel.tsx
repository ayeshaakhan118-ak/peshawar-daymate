import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  GitBranch,
  Search,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { AgentLogCategory, AgentLogEntry } from '../shared/types.ts';

interface AgentLogPanelProps {
  entries: AgentLogEntry[];
  title?: string;
  compact?: boolean;
}

function getKindMeta(entry: AgentLogEntry): {
  label: string;
  dotColor: string;
  textColor: string;
  icon: React.FC<{ className?: string }>;
} {
  if (entry.toolName === 'searchPlaces' && entry.kind === 'tool_call') {
    return {
      label: 'Search',
      dotColor: 'bg-[#164236]',
      textColor: 'text-[#164236]',
      icon: Search,
    };
  }
  switch (entry.kind) {
    case 'tool_call':
      return {
        label: 'Tool call',
        dotColor: 'bg-[#164236]',
        textColor: 'text-[#164236]',
        icon: Wrench,
      };
    case 'tool_result':
      return {
        label: 'Retrieved data',
        dotColor: 'bg-[#7C7164]',
        textColor: 'text-[#5A5147]',
        icon: Database,
      };
    case 'validation':
      return {
        label: 'Validation',
        dotColor: 'bg-[#164236]',
        textColor: 'text-[#164236]',
        icon: ShieldCheck,
      };
    case 'decision':
    case 'replan':
      return {
        label: entry.kind === 'replan' ? 'Replan' : 'Decision',
        dotColor: 'bg-[#9A6E26]',
        textColor: 'text-[#7D571B]',
        icon: GitBranch,
      };
    case 'error':
      return {
        label: 'Failure',
        dotColor: 'bg-[#9E4A32]',
        textColor: 'text-[#9E4A32]',
        icon: XCircle,
      };
  }
}

const SOURCE_LABELS: Record<AgentLogEntry['dataSource'], string> = {
  mock_local_data: 'Simulated local data',
  deterministic_engine: 'Deterministic check',
  gemini_agent: 'Agent request',
  user_approval: 'User approval',
};

const STATUS_META: Record<
  AgentLogEntry['status'],
  { label: string; color: string; icon: React.FC<{ className?: string }> }
> = {
  success: { label: 'Success', color: 'text-[#164236]', icon: CheckCircle2 },
  warning: { label: 'Note', color: 'text-[#9A6E26]', icon: AlertTriangle },
  failed: { label: 'Failed', color: 'text-[#9E4A32]', icon: XCircle },
};

const FILTER_TABS: Array<{ id: 'all' | AgentLogCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'places', label: 'Places' },
  { id: 'offers', label: 'Offers' },
  { id: 'travel', label: 'Travel' },
  { id: 'checks', label: 'Checks' },
  { id: 'decisions', label: 'Decisions' },
];

export const AgentLogPanel: React.FC<AgentLogPanelProps> = ({
  entries,
  title = 'Agent Activity Chronicle',
  compact = false,
}) => {
  const [filterCategory, setFilterCategory] = useState<'all' | AgentLogCategory>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visibleEntries = entries.filter((entry) => {
    if (filterCategory === 'all') return true;
    return entry.category === filterCategory;
  });

  if (entries.length === 0) {
    return (
      <div className="bg-[#FFFDF9] border border-[#DED5C7] p-10 text-center space-y-2">
        <p className="font-display text-xl font-medium text-[#1E1A16]">
          No agent activity recorded yet
        </p>
        <p className="text-sm text-[#5A5147] max-w-md mx-auto">
          Compose a day plan to follow every searchPlaces, getAvailableOffers,
          estimateTravel, and validateBudget step on the chronicle timeline.
        </p>
      </div>
    );
  }

  const failedCount = entries.filter((e) => e.status === 'failed').length;
  const mockCount = entries.filter((e) => e.dataSource === 'mock_local_data').length;

  return (
    <section className="bg-[#FFFDF9] border border-[#DED5C7] overflow-hidden">
      <div className="px-6 py-5 border-b border-[#DED5C7] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-medium text-[#1E1A16]">{title}</h3>
          <p className="text-xs text-[#7C7164] mt-1 tabular-nums">
            {entries.length} steps · {mockCount} simulated local dataset lookup(s)
            {failedCount > 0 ? ` · ${failedCount} failed` : ''}
          </p>
        </div>

        <div className="flex items-center gap-4 border-b border-[#EAE2D6] overflow-x-auto max-w-full">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterCategory(tab.id)}
              className={`pb-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterCategory === tab.id
                  ? 'border-[#164236] text-[#164236]'
                  : 'border-transparent text-[#5A5147] hover:text-[#1E1A16]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleEntries.length === 0 ? (
        <div className="px-6 py-10 text-center text-xs text-[#7C7164]">
          No entries recorded in this category yet.
        </div>
      ) : (
        <div className={`px-6 py-5 ${compact ? 'max-h-[480px] overflow-y-auto' : ''}`}>
          <ol className="relative space-y-0">
            {visibleEntries.map((entry, idx) => {
              const meta = getKindMeta(entry);
              const statusMeta = STATUS_META[entry.status] ?? STATUS_META.success;
              const Icon = meta.icon;
              const StatusIcon = statusMeta.icon;
              const hasPayload = Boolean(entry.inputPreview || entry.outputPreview);
              const isOpen = expandedId === entry.id;
              const sourceLabel = SOURCE_LABELS[entry.dataSource] ?? 'Local';
              const isLast = idx === visibleEntries.length - 1;

              return (
                <li key={entry.id} className="relative pl-8 pb-6 last:pb-1">
                  {/* Editorial Vertical Timeline Connector */}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[9px] top-5 bottom-0 w-px bg-[#DED5C7]"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`absolute left-1 top-1.5 w-[11px] h-[11px] rounded-full border-2 border-[#FFFDF9] ${meta.dotColor}`}
                  />

                  <div className="flex items-start justify-between gap-4 border-b border-[#EFE9DF] pb-4 last:border-b-0">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#7C7164]">
                        <span className="font-mono tabular-nums text-[#5A5147]">
                          {String(entry.step).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${meta.textColor}`}>
                          <Icon className="w-3 h-3" aria-hidden="true" />
                          {meta.label}
                        </span>
                        {entry.toolName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[#1E1A16]">{entry.toolName}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{sourceLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`inline-flex items-center gap-1 font-medium ${statusMeta.color}`}>
                          <StatusIcon className="w-3 h-3" aria-hidden="true" />
                          {statusMeta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{entry.timestamp}</span>
                      </div>

                      <p className="font-display text-[15px] font-medium text-[#1E1A16]">
                        {entry.title}
                      </p>
                      <p className="text-xs sm:text-[13px] text-[#5A5147] leading-relaxed">
                        {entry.summary}
                      </p>
                      {entry.reasoning && (
                        <p className="text-xs text-[#5A5147] leading-relaxed bg-[#FAF6F0] border border-[#EAE2D6] px-3.5 py-2.5 mt-1 italic font-display">
                          &ldquo;{entry.reasoning}&rdquo;
                        </p>
                      )}
                    </div>

                    {hasPayload && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : entry.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#164236] hover:text-[#9E4A32] whitespace-nowrap shrink-0 mt-1 cursor-pointer"
                      >
                        {isOpen ? (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Inspect</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {isOpen && hasPayload && (
                    <div className="mt-3 grid sm:grid-cols-2 gap-3 text-xs">
                      {entry.inputPreview && (
                        <div className="bg-[#F3ECE1] border border-[#DED5C7] p-3.5 overflow-x-auto">
                          <p className="font-medium text-[#5A5147] mb-1.5">Arguments sent</p>
                          <pre className="font-mono text-[11px] text-[#1E1A16] whitespace-pre-wrap break-words">
                            {JSON.stringify(entry.inputPreview, null, 2)}
                          </pre>
                        </div>
                      )}
                      {entry.outputPreview && (
                        <div className="bg-[#F3ECE1] border border-[#DED5C7] p-3.5 overflow-x-auto">
                          <p className="font-medium text-[#5A5147] mb-1.5">Data returned</p>
                          <pre className="font-mono text-[11px] text-[#1E1A16] whitespace-pre-wrap break-words">
                            {JSON.stringify(entry.outputPreview, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
};
