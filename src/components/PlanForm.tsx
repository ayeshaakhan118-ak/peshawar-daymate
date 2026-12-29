import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Umbrella, Sun } from 'lucide-react';
import type { DietaryOption, PlaceCategory, TripRequest } from '../shared/types.ts';
import { REAL_PHOTOS } from '../utils/editorialMedia.ts';
import { EditorialImage } from './EditorialImage.tsx';

interface PlanFormProps {
  value: TripRequest;
  onChange: (next: TripRequest) => void;
  onSubmit: () => void;
  onLoadFamilyPreset: () => void;
  isLoading: boolean;
  error: string | null;
}

const ALL_INTERESTS: PlaceCategory[] = [
  'Heritage',
  'Museum & Culture',
  'Parks & Nature',
  'Traditional Food',
  'Cafe & Tea',
  'Family & Kids',
  'Bazaars & Crafts',
];

const ALL_DIETARY: Array<{ id: DietaryOption; label: string }> = [
  { id: 'halal', label: 'Halal' },
  { id: 'vegetarian', label: 'Vegetarian options' },
  { id: 'vegan', label: 'Vegan friendly' },
  { id: 'kid-friendly', label: 'Kid-friendly menu' },
  { id: 'mild-spice', label: 'Mild spice' },
];

const STEPS: Array<{ id: 1 | 2 | 3; number: string; label: string; caption: string }> = [
  { id: 1, number: '01', label: 'Party & Budget', caption: 'Guests, rupees & window' },
  { id: 2, number: '02', label: 'Interests & Table', caption: 'Places & food notes' },
  { id: 3, number: '03', label: 'Comfort & Weather', caption: 'Mobility, rain & submit' },
];

export const PlanForm: React.FC<PlanFormProps> = ({
  value,
  onChange,
  onSubmit,
  onLoadFamilyPreset,
  isLoading,
  error,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const toggleInterest = (cat: PlaceCategory) => {
    const exists = value.interests.includes(cat);
    const next = exists
      ? value.interests.filter((c) => c !== cat)
      : [...value.interests, cat];
    onChange({ ...value, interests: next });
  };

  const toggleDietary = (diet: DietaryOption) => {
    const exists = value.dietaryPreferences.includes(diet);
    const next = exists
      ? value.dietaryPreferences.filter((d) => d !== diet)
      : [...value.dietaryPreferences, diet];
    onChange({ ...value, dietaryPreferences: next });
  };

  const updateGroup = (field: 'adults' | 'children' | 'seniors', raw: number) => {
    const clamped = Math.max(0, Math.min(12, Number.isFinite(raw) ? raw : 0));
    const nextGroup = { ...value.group, [field]: clamped };
    nextGroup.total = Math.max(1, nextGroup.adults + nextGroup.children + nextGroup.seniors);
    onChange({ ...value, group: nextGroup });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 3) {
      setStep((s) => (s === 1 ? 2 : 3));
      return;
    }
    onSubmit();
  };

  const stepPhoto =
    step === 1
      ? REAL_PHOTOS.sethiHouse
      : step === 2
      ? REAL_PHOTOS.chapliKebab
      : REAL_PHOTOS.sethiInterior;

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DED5C7] pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium tracking-[0.14em] text-[#9A6E26]">
            Itinerary Composer · Simulated Local Data
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#1E1A16] tracking-tight">
            Compose your day in Peshawar
          </h1>
          <p className="text-sm text-[#5A5147] leading-relaxed">
            Tell us who is traveling, what matters at the table, and how gentle the pace
            should be. Our agent calls four local tools to propose two compared plans.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadFamilyPreset}
          disabled={isLoading}
          className="px-4 py-2 text-xs font-medium text-[#164236] bg-[#E9F0EC] hover:bg-[#DCE7E1] border border-[#C6D6CE] rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          Load Family of 5 · Rs 8,000 Preset
        </button>
      </div>

      {/* Horizontal Chapter Stepper */}
      <nav aria-label="Planning steps" className="grid sm:grid-cols-3 gap-px bg-[#DED5C7] border border-[#DED5C7]">
        {STEPS.map((s) => {
          const isActive = step === s.id;
          const isDone = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`text-left px-5 py-4 transition-colors cursor-pointer flex items-center gap-3.5 ${
                isActive
                  ? 'bg-[#FFFDF9] text-[#1E1A16]'
                  : 'bg-[#F3ECE1] text-[#5A5147] hover:bg-[#FAF6F0]'
              }`}
            >
              <span
                className={`font-display text-xl tabular-nums shrink-0 ${
                  isActive
                    ? 'text-[#164236] font-semibold'
                    : isDone
                    ? 'text-[#9A6E26]'
                    : 'text-[#7C7164]'
                }`}
              >
                {isDone ? <Check className="w-5 h-5" aria-hidden="true" /> : s.number}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-medium truncate ${isActive ? 'text-[#164236]' : ''}`}>
                  {s.label}
                </span>
                <span className="block text-[11px] text-[#7C7164] truncate">{s.caption}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Main Split: Form Canvas + Editorial Summary Rail */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-[#FFFDF9] border border-[#DED5C7] p-6 sm:p-8 lg:p-10 space-y-8"
        >
          {step === 1 && (
            <div className="space-y-8">
              <div className="space-y-1 border-b border-[#EAE2D6] pb-4">
                <p className="text-xs font-medium text-[#9A6E26]">Chapter 01</p>
                <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
                  Your party, budget &amp; hours
                </h2>
              </div>

              <div className="grid sm:grid-cols-2 gap-6">
                <label className="space-y-2 block">
                  <span className="text-xs font-medium text-[#5A5147]">
                    Total day budget (PKR, incl. transport)
                  </span>
                  <input
                    type="number"
                    min={1000}
                    max={200000}
                    step={500}
                    value={value.budgetPkr}
                    onChange={(e) =>
                      onChange({ ...value, budgetPkr: Math.max(500, Number(e.target.value) || 0) })
                    }
                    className="w-full px-4 py-3 text-base font-mono tabular-nums text-[#1E1A16] bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                  />
                  <span className="block text-[11px] text-[#7C7164]">
                    Includes entry fees, meals, tea pauses, and group fares.
                  </span>
                </label>

                <label className="space-y-2 block">
                  <span className="text-xs font-medium text-[#5A5147]">Starting time</span>
                  <input
                    type="time"
                    value={value.startTime}
                    onChange={(e) => onChange({ ...value, startTime: e.target.value || '10:00' })}
                    className="w-full px-4 py-3 text-base font-mono tabular-nums text-[#1E1A16] bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                  />
                  <span className="block text-[11px] text-[#7C7164]">
                    Opening hours are validated against each simulated venue.
                  </span>
                </label>
              </div>

              <label className="space-y-2 block">
                <span className="flex items-center justify-between text-xs font-medium text-[#5A5147]">
                  <span>Available window</span>
                  <span className="font-mono tabular-nums text-[#164236] font-semibold">
                    {value.availableHours} hours
                  </span>
                </span>
                <input
                  type="range"
                  min={4}
                  max={12}
                  step={0.5}
                  value={value.availableHours}
                  onChange={(e) =>
                    onChange({ ...value, availableHours: Number(e.target.value) })
                  }
                  className="w-full accent-[#164236] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#7C7164] font-mono tabular-nums">
                  <span>4h brisk</span>
                  <span>8h full day</span>
                  <span>12h unhurried</span>
                </div>
              </label>

              <div className="space-y-3 pt-2 border-t border-[#EAE2D6]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5A5147]">Group composition</span>
                  <span className="font-mono tabular-nums text-xs text-[#164236] font-medium">
                    Total: {value.group.total} {value.group.total === 1 ? 'guest' : 'guests'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <label className="space-y-1.5 block">
                    <span className="text-xs text-[#7C7164]">Adults</span>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={value.group.adults}
                      onChange={(e) => updateGroup('adults', Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1E1A16] bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs text-[#7C7164]">Young children</span>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={value.group.children}
                      onChange={(e) => updateGroup('children', Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1E1A16] bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <span className="text-xs text-[#7C7164]">Seniors / elders</span>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={value.group.seniors}
                      onChange={(e) => updateGroup('seniors', Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1E1A16] bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236]"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8">
              <div className="space-y-1 border-b border-[#EAE2D6] pb-4">
                <p className="text-xs font-medium text-[#9A6E26]">Chapter 02</p>
                <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
                  Interests &amp; table preferences
                </h2>
              </div>

              <div className="space-y-3">
                <span className="text-xs font-medium text-[#5A5147] block">
                  What draws your group today?
                </span>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {ALL_INTERESTS.map((cat) => {
                    const active = value.interests.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleInterest(cat)}
                        className={`px-4 py-3 text-left text-sm font-medium border transition-colors cursor-pointer flex items-center justify-between ${
                          active
                            ? 'bg-[#164236] text-[#FAF6F0] border-[#164236]'
                            : 'bg-[#FAF6F0] text-[#1E1A16] border-[#DED5C7] hover:border-[#9A6E26]'
                        }`}
                      >
                        <span>{cat}</span>
                        {active && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#EAE2D6]">
                <span className="text-xs font-medium text-[#5A5147] block">
                  Food &amp; dietary notes
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {ALL_DIETARY.map((d) => {
                    const active = value.dietaryPreferences.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleDietary(d.id)}
                        className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#F6EFE2] text-[#7D571B] border-[#C9A86A]'
                            : 'bg-[#FAF6F0] text-[#5A5147] border-[#DED5C7] hover:border-[#9A6E26] hover:text-[#1E1A16]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="space-y-2 block pt-4 border-t border-[#EAE2D6]">
                <span className="text-xs font-medium text-[#5A5147]">
                  Personal notes for the planner (optional)
                </span>
                <textarea
                  rows={3}
                  maxLength={350}
                  placeholder="Example: Prefer gentle pacing for our grandparent, include a warm afternoon kahwa stop, and keep lunch mild for young kids."
                  value={value.notes ?? ''}
                  onChange={(e) => onChange({ ...value, notes: e.target.value })}
                  className="w-full px-4 py-3 text-sm text-[#1E1A16] bg-[#FAF6F0] border border-[#D4CBB9] rounded-sm focus:outline-none focus:ring-2 focus:ring-[#164236] resize-none"
                />
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8">
              <div className="space-y-1 border-b border-[#EAE2D6] pb-4">
                <p className="text-xs font-medium text-[#9A6E26]">Chapter 03</p>
                <h2 className="font-display text-2xl font-medium text-[#1E1A16]">
                  Mobility, comfort &amp; sky
                </h2>
              </div>

              <div className="space-y-3">
                <span className="text-xs font-medium text-[#5A5147] block">
                  Accessibility &amp; pacing
                </span>
                <div className="divide-y divide-[#EAE2D6] border border-[#DED5C7] bg-[#FAF6F0]">
                  <label className="flex items-start gap-3 p-4 cursor-pointer hover:bg-[#F3ECE1]/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={value.mobilityNeeds.lowWalkingRequired}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          mobilityNeeds: {
                            ...value.mobilityNeeds,
                            lowWalkingRequired: e.target.checked,
                          },
                        })
                      }
                      className="mt-1 accent-[#164236]"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-medium text-[#1E1A16]">
                        Low walking distance
                      </span>
                      <span className="block text-xs text-[#5A5147]">
                        Prioritizes compact venues ideal for grandparents and young children.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-3 p-4 cursor-pointer hover:bg-[#F3ECE1]/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={value.mobilityNeeds.wheelchairAccessible}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          mobilityNeeds: {
                            ...value.mobilityNeeds,
                            wheelchairAccessible: e.target.checked,
                          },
                        })
                      }
                      className="mt-1 accent-[#164236]"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-medium text-[#1E1A16]">
                        Step-free / wheelchair &amp; stroller friendly
                      </span>
                      <span className="block text-xs text-[#5A5147]">
                        Filters strictly to level paths, ramps, or ground-floor halls.
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-3 p-4 cursor-pointer hover:bg-[#F3ECE1]/60 transition-colors">
                    <input
                      type="checkbox"
                      checked={value.mobilityNeeds.frequentSeating}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          mobilityNeeds: {
                            ...value.mobilityNeeds,
                            frequentSeating: e.target.checked,
                          },
                        })
                      }
                      className="mt-1 accent-[#164236]"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-sm font-medium text-[#1E1A16]">
                        Resting benches &amp; indoor seating
                      </span>
                      <span className="block text-xs text-[#5A5147]">
                        Ensures comfortable pause points across every scheduled stop.
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#EAE2D6]">
                <span className="text-xs font-medium text-[#5A5147] block">
                  Simulated weather condition
                </span>
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onChange({ ...value, isRaining: false })}
                    className={`p-4 text-left border transition-colors cursor-pointer flex items-start gap-3 ${
                      !value.isRaining
                        ? 'bg-[#164236] text-[#FAF6F0] border-[#164236]'
                        : 'bg-[#FAF6F0] text-[#1E1A16] border-[#DED5C7] hover:border-[#9A6E26]'
                    }`}
                  >
                    <Sun className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <span className="block text-sm font-medium">Clear / dry morning</span>
                      <span
                        className={`block text-xs mt-0.5 ${
                          !value.isRaining ? 'text-[#DCE6E1]' : 'text-[#5A5147]'
                        }`}
                      >
                        Allows open-air gardens alongside indoor heritage.
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onChange({ ...value, isRaining: true })}
                    className={`p-4 text-left border transition-colors cursor-pointer flex items-start gap-3 ${
                      value.isRaining
                        ? 'bg-[#9E4A32] text-[#FAF6F0] border-[#9E4A32]'
                        : 'bg-[#FAF6F0] text-[#1E1A16] border-[#DED5C7] hover:border-[#9E4A32]'
                    }`}
                  >
                    <Umbrella className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <span className="block text-sm font-medium">Rainy day mode</span>
                      <span
                        className={`block text-xs mt-0.5 ${
                          value.isRaining ? 'text-[#F5E1DA]' : 'text-[#5A5147]'
                        }`}
                      >
                        Selects strictly rain-safe indoor halls and adds wet-road buffer.
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-4 py-3.5 bg-[#F6EBE7] border border-[#D9AEA0] text-sm text-[#7D2E18] flex flex-wrap items-center justify-between gap-3"
            >
              <span>{error}</span>
              <button
                type="button"
                disabled={isLoading}
                onClick={onSubmit}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#7D2E18] bg-[#FFFDF9] hover:bg-[#FAF6F0] border border-[#D9AEA0] rounded-sm cursor-pointer disabled:opacity-50 shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Step Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#DED5C7]">
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              disabled={step === 1 || isLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#5A5147] hover:text-[#1E1A16] disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            {step < 3 ? (
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] rounded-sm transition-colors cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center gap-2.5 px-7 py-3 text-sm font-semibold text-[#FAF6F0] bg-[#164236] hover:bg-[#0F3229] disabled:opacity-60 rounded-sm transition-colors cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Composing two day plans...</span>
                  </>
                ) : (
                  <>
                    <span>Generate Two Day Plans</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* Right Editorial Margin Summary */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-[#FFFDF9] border border-[#DED5C7] overflow-hidden">
            <div className="aspect-[4/3] bg-[#E8DED0] overflow-hidden">
              <EditorialImage
                photo={stepPhoto}
                fallbackTitle={stepPhoto.subject}
                fallbackCategory="Peshawar"
                showCreditBadge
              />
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs font-medium tracking-[0.12em] text-[#9A6E26]">
                Your Brief at a Glance
              </p>
              <dl className="divide-y divide-[#EAE2D6] text-xs">
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#7C7164]">Budget cap</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#1E1A16]">
                    Rs {value.budgetPkr.toLocaleString()}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#7C7164]">Party</dt>
                  <dd className="font-mono tabular-nums text-[#1E1A16]">
                    {value.group.adults}A · {value.group.children}C · {value.group.seniors}S
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#7C7164]">Window</dt>
                  <dd className="font-mono tabular-nums text-[#1E1A16]">
                    {value.startTime} · {value.availableHours}h
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#7C7164]">Weather</dt>
                  <dd className="text-[#164236] font-medium">
                    {value.isRaining ? 'Rain-safe only' : 'Clear / dry'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-2">
                  <dt className="text-[#7C7164]">Interests</dt>
                  <dd className="text-[#1E1A16] text-right max-w-[170px] truncate">
                    {value.interests.length > 0 ? value.interests.join(', ') : 'Balanced mix'}
                  </dd>
                </div>
              </dl>
              <p className="text-[11px] text-[#7C7164] leading-relaxed pt-1">
                Simulated demo data only. You review and approve every itinerary or replan
                before anything changes.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
