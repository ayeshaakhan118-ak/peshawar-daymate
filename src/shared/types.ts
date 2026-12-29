/**
 * Shared types for Peshawar DayMate (used by both Express backend and React frontend).
 * All prices, offers, opening hours, and travel times are illustrative demo data.
 */

export type PeshawarZone =
  | 'Old City'
  | 'Saddar'
  | 'University Town'
  | 'Hayatabad'
  | 'Ring Road'
  | 'G.T. Road';

export type PlaceCategory =
  | 'Heritage'
  | 'Museum & Culture'
  | 'Parks & Nature'
  | 'Traditional Food'
  | 'Cafe & Tea'
  | 'Family & Kids'
  | 'Bazaars & Crafts';

export type IndoorOutdoor = 'indoor' | 'outdoor' | 'mixed';

export type DietaryOption =
  | 'halal'
  | 'vegetarian'
  | 'vegan'
  | 'kid-friendly'
  | 'mild-spice';

export interface AccessibilityInfo {
  wheelchairAccessible: boolean;
  lowWalkingRequired: boolean;
  seatingAvailable: boolean;
  elevatorOrRamp: boolean;
  notes: string;
}

export interface Place {
  id: string;
  name: string;
  zone: PeshawarZone;
  neighborhood: string;
  category: PlaceCategory;
  indoorOutdoor: IndoorOutdoor;
  rainSafe: boolean;
  description: string;
  highlights: string[];
  estimatedPricePerPersonPkr: number;
  childDiscountPercent: number;
  seniorDiscountPercent: number;
  openingHour: number; // 24h decimal, e.g., 9 = 09:00, 13.5 = 13:30
  closingHour: number;
  durationMinutes: number;
  familyFriendly: boolean;
  kidFriendly: boolean;
  dietaryOptions: DietaryOption[];
  accessibility: AccessibilityInfo;
  tags: string[];
  imageHint?: 'museum' | 'kahwa' | 'cuisine' | 'heritage';
  isIllustrative: true;
}

export type OfferDiscountType = 'percent' | 'flat_pkr' | 'kids_free' | 'senior_free';

export interface Offer {
  id: string;
  placeId: string;
  title: string;
  shortLabel: string;
  discountType: OfferDiscountType;
  discountValue: number; // percent (e.g., 15) or PKR amount (e.g., 400); 100 for free waivers
  minSpendPkr: number;
  minGroupSize: number;
  validFromHour: number;
  validUntilHour: number;
  expiryDate: string; // YYYY-MM-DD
  conditions: string;
  rainyDayBonus?: boolean;
  isIllustrative: true;
}

export interface EvaluatedOffer extends Offer {
  placeName: string;
  eligible: boolean;
  rejectionReason?: string;
  estimatedSavingsPkr?: number;
  isMockData?: true;
}

export interface TravelEstimate {
  fromPlaceId?: string;
  toPlaceId?: string;
  fromZone: PeshawarZone;
  toZone: PeshawarZone;
  fromPlaceName?: string;
  toPlaceName?: string;
  distanceKm: number;
  durationMinutes: number;
  baseDurationMinutes: number;
  peakBufferMinutes: number;
  rainBufferMinutes: number;
  departureHour: number;
  estimatedTransportCostPkr: number;
  recommendedMode: 'Rickshaw' | 'Two Rickshaws' | 'AC Family Car / Ride-hail' | 'Short Walk / Drop-off';
  trafficNote: string;
  rainAdjusted: boolean;
  isIllustrative: true;
  dataSource: 'mock_travel_matrix';
}

export interface GroupComposition {
  total: number;
  adults: number;
  children: number;
  seniors: number;
}

export interface TripRequest {
  budgetPkr: number;
  group: GroupComposition;
  startTime: string; // HH:MM
  availableHours: number;
  interests: PlaceCategory[];
  dietaryPreferences: DietaryOption[];
  mobilityNeeds: {
    lowWalkingRequired: boolean;
    wheelchairAccessible: boolean;
    frequentSeating: boolean;
  };
  notes?: string;
  isRaining?: boolean;
}

export interface AppliedOfferRecord {
  id: string;
  title: string;
  shortLabel: string;
  discountType: OfferDiscountType;
  discountValue: number;
  minSpendPkr: number;
  minGroupSize: number;
  validWindow: string;
  expiryDate: string;
  savingsPkr: number;
  conditions: string;
  eligibleSubtotalCheckedPkr: number;
}

export interface ItineraryStop {
  order: number;
  placeId: string;
  placeName: string;
  zone: PeshawarZone;
  neighborhood: string;
  category: PlaceCategory;
  indoorOutdoor: IndoorOutdoor;
  rainSafe: boolean;
  arrivalTime: string; // HH:MM
  departureTime: string; // HH:MM
  durationMinutes: number;
  arrivalHour: number;
  departureHour: number;
  travelFromPrevious: TravelEstimate | null;
  baseCostPkr: number;
  childSeniorDiscountPkr: number;
  afterAgeDiscountPkr: number;
  appliedOffer: AppliedOfferRecord | null;
  rejectedOffersAtVenue?: Array<{
    id: string;
    title: string;
    reason: string;
  }>;
  finalCostPkr: number;
  accessibilityNotes: string;
  lowWalkingRequired: boolean;
  seatingAvailable: boolean;
  reasonSelected: string;
  status: 'planned' | 'completed' | 'preserved' | 'added_replan' | 'adjusted_time';
}

export interface SpendingDistributionItem {
  id: 'activities' | 'food' | 'transport';
  label: string;
  amountPkr: number;
  sharePercent: number;
}

export interface BudgetBreakdown {
  pricingConvention: string;
  totalBudgetPkr: number;
  grossBeforeSavingsPkr: number;
  grossActivitiesCostPkr: number;
  grossFoodAndTeaCostPkr: number;
  ageDiscountSavingsPkr: number;
  offerSavingsPkr: number;
  totalSavingsPkr: number;
  activitiesCostPkr: number; // net non-food stops after age waivers & single best offer
  foodAndTeaCostPkr: number; // net Traditional Food & Cafe & Tea stops after waivers & single best offer
  activitiesAndFoodCostPkr: number; // activitiesCostPkr + foodAndTeaCostPkr
  transportCostPkr: number;
  totalSpentPkr: number; // activitiesAndFoodCostPkr + transportCostPkr
  perPersonCostPkr: number;
  remainingBudgetPkr: number;
  overBudgetByPkr: number;
  utilizationPercent: number;
  completedSharePercent: number;
  futureSharePercent: number;
  // Clear split between completed vs future expenses
  completedActivitiesCostPkr: number;
  completedTransportCostPkr: number;
  completedSpentPkr: number;
  futureActivitiesCostPkr: number;
  futureTransportCostPkr: number;
  futureSpentPkr: number;
  withinBudget: boolean;
  spendingDistribution: SpendingDistributionItem[];
  byCategory: Array<{
    category: string;
    amountPkr: number;
    sharePercent: number;
  }>;
}

export interface ScheduleValidation {
  valid: boolean;
  totalDurationMinutes: number;
  totalActivityMinutes: number;
  totalTravelMinutes: number;
  totalRainBufferMinutes: number;
  startsAt: string;
  endsAt: string;
  issues: string[];
  warnings: string[];
}

export interface ConsistencyCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'fail' | 'warning';
  detail: string;
}

export interface ConsistencyAudit {
  passed: boolean;
  checkedAt: string;
  summary: string;
  checks: ConsistencyCheckItem[];
}

export interface ItineraryOption {
  id: 'option-a' | 'option-b' | 'revised-plan';
  label: string;
  theme: string;
  summary: string;
  reasoning?: string;
  stops: ItineraryStop[];
  budget: BudgetBreakdown;
  validation: ScheduleValidation;
  audit: ConsistencyAudit;
  indoorStopCount: number;
  outdoorStopCount: number;
  lowWalkingStopCount: number;
  interestMatchCount: number;
  compromises: string[];
  strengths: string[];
}

export interface DecisionFactorScore {
  factor: string;
  optionAScore: number;
  optionBScore: number;
  maxScore: number;
  note: string;
}

export interface ComparisonSummary {
  recommendedOptionId: 'option-a' | 'option-b';
  headline: string;
  whyRecommended: string;
  whyOtherRejected: string;
  distinctStopsCount: number;
  sharedStopsCount: number;
  decisionFactors: DecisionFactorScore[];
  compromisesMade: string[];
  metrics: Array<{
    label: string;
    optionAValue: string;
    optionBValue: string;
    winner: 'option-a' | 'option-b' | 'tie';
  }>;
}

export type AgentLogCategory = 'places' | 'offers' | 'travel' | 'checks' | 'decisions';

export interface AgentLogEntry {
  id: string;
  step: number;
  timestamp: string;
  kind: 'tool_call' | 'tool_result' | 'validation' | 'decision' | 'replan' | 'error';
  category: AgentLogCategory;
  status: 'success' | 'warning' | 'failed';
  dataSource: 'mock_local_data' | 'deterministic_engine' | 'gemini_agent' | 'user_approval';
  toolName?: 'searchPlaces' | 'getAvailableOffers' | 'estimateTravel' | 'validateBudget' | 'deterministicEngine';
  title: string;
  summary: string;
  reasoning?: string;
  inputPreview?: Record<string, unknown>;
  outputPreview?: Record<string, unknown>;
}

export interface PlanResponse {
  requestId: string;
  generatedAt: string;
  providerUsed: 'gemini-helium' | 'vertex-ai';
  demoNotice: string;
  agentReasoning?: string;
  tripRequest: TripRequest;
  optionA: ItineraryOption;
  optionB: ItineraryOption;
  comparison: ComparisonSummary;
  agentLog: AgentLogEntry[];
}

export interface ReplanRequest {
  tripRequest: TripRequest;
  activeOption: ItineraryOption;
  completedStopIds: string[];
  disruptedStopId: string;
  disruptionTime: string; // HH:MM
  disruptionReason: string;
  isRaining: boolean;
  updatedBudgetPkr?: number;
  updatedAvailableHours?: number;
  updatedMobilityNeeds?: TripRequest['mobilityNeeds'];
  updatedPreferencesNote?: string;
}

export interface ReplanChangeSummary {
  triggerTitle: string;
  triggerDescription: string;
  preservedStops: Array<{
    placeId: string;
    placeName: string;
    note: string;
  }>;
  removedStops: Array<{
    placeId: string;
    placeName: string;
    reason: string;
  }>;
  addedStops: Array<{
    placeId: string;
    placeName: string;
    replacesPlaceName?: string;
    reason: string;
  }>;
  adjustedStops: Array<{
    placeId: string;
    placeName: string;
    previousTime: string;
    newTime: string;
  }>;
  costDeltaPkr: number;
  travelTimeDeltaMinutes: number;
  completedSpentPkr: number;
  remainingFutureBudgetPkr: number;
  remainingBudgetAfterPkr: number;
  remainingBudgetBeforePkr: number;
  explanation: string;
}

export interface ReplanResponse {
  requestId: string;
  replannedAt: string;
  providerUsed: 'gemini-helium' | 'vertex-ai';
  demoNotice: string;
  requiresUserApproval: true;
  agentReasoning?: string;
  previousOption: ItineraryOption;
  revisedOption: ItineraryOption;
  changes: ReplanChangeSummary;
  audit: ConsistencyAudit;
  agentLog: AgentLogEntry[];
}
