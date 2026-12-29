import type { PeshawarZone, TravelEstimate } from '../../src/shared/types.ts';

/**
 * Mock inter-zone travel time (minutes) and distance (km) matrix for Peshawar.
 * ILLUSTRATIVE DEMO DATA — NOT live traffic, ride-hail pricing, or GPS routing.
 */
interface ZonePair {
  minutes: number;
  km: number;
}

const BASE_TRAVEL_MATRIX: Record<PeshawarZone, Record<PeshawarZone, ZonePair>> = {
  'Old City': {
    'Old City': { minutes: 10, km: 1.5 },
    Saddar: { minutes: 18, km: 4.5 },
    'University Town': { minutes: 28, km: 8.5 },
    Hayatabad: { minutes: 38, km: 13.0 },
    'Ring Road': { minutes: 24, km: 7.5 },
    'G.T. Road': { minutes: 14, km: 3.0 },
  },
  Saddar: {
    'Old City': { minutes: 18, km: 4.5 },
    Saddar: { minutes: 9, km: 1.6 },
    'University Town': { minutes: 16, km: 4.8 },
    Hayatabad: { minutes: 28, km: 10.5 },
    'Ring Road': { minutes: 22, km: 7.2 },
    'G.T. Road': { minutes: 15, km: 3.8 },
  },
  'University Town': {
    'Old City': { minutes: 28, km: 8.5 },
    Saddar: { minutes: 16, km: 4.8 },
    'University Town': { minutes: 9, km: 1.8 },
    Hayatabad: { minutes: 18, km: 6.2 },
    'Ring Road': { minutes: 17, km: 5.4 },
    'G.T. Road': { minutes: 24, km: 7.8 },
  },
  Hayatabad: {
    'Old City': { minutes: 38, km: 13.0 },
    Saddar: { minutes: 28, km: 10.5 },
    'University Town': { minutes: 18, km: 6.2 },
    Hayatabad: { minutes: 10, km: 2.2 },
    'Ring Road': { minutes: 14, km: 4.5 },
    'G.T. Road': { minutes: 34, km: 12.2 },
  },
  'Ring Road': {
    'Old City': { minutes: 24, km: 7.5 },
    Saddar: { minutes: 22, km: 7.2 },
    'University Town': { minutes: 17, km: 5.4 },
    Hayatabad: { minutes: 14, km: 4.5 },
    'Ring Road': { minutes: 10, km: 2.5 },
    'G.T. Road': { minutes: 20, km: 6.0 },
  },
  'G.T. Road': {
    'Old City': { minutes: 14, km: 3.0 },
    Saddar: { minutes: 15, km: 3.8 },
    'University Town': { minutes: 24, km: 7.8 },
    Hayatabad: { minutes: 34, km: 12.2 },
    'Ring Road': { minutes: 20, km: 6.0 },
    'G.T. Road': { minutes: 10, km: 2.0 },
  },
};

export function lookupTravelEstimate(params: {
  fromZone: PeshawarZone;
  toZone: PeshawarZone;
  fromPlaceId?: string;
  toPlaceId?: string;
  groupSize: number;
  departureHour: number;
  isRaining?: boolean;
  fromPlaceName?: string;
  toPlaceName?: string;
}): TravelEstimate {
  const { fromZone, toZone, groupSize, departureHour, isRaining = false } = params;
  const pair = BASE_TRAVEL_MATRIX[fromZone][toZone];
  const roundedDepartureHour = Math.round(departureHour * 100) / 100;

  const isPeak =
    (roundedDepartureHour >= 12.5 && roundedDepartureHour <= 14.5) ||
    (roundedDepartureHour >= 17 && roundedDepartureHour <= 19.5);

  // Integer buffers so base + peak + rain ALWAYS equals durationMinutes exactly
  const baseDurationMinutes = Math.max(8, pair.minutes);
  const peakBufferMinutes = isPeak ? Math.round(baseDurationMinutes * 0.18) : 0;
  const subtotalWithPeak = baseDurationMinutes + peakBufferMinutes;
  const rainBufferMinutes = isRaining ? Math.round(subtotalWithPeak * 0.32) : 0;
  const durationMinutes = baseDurationMinutes + peakBufferMinutes + rainBufferMinutes;

  // Illustrative transport mode & fare scaled for group comfort (never squeezes 5 into 1 rickshaw)
  let recommendedMode: TravelEstimate['recommendedMode'] = 'Rickshaw';
  let farePerKm = 32;
  let baseFare = 110;

  if (pair.km <= 1.8 && !isRaining && groupSize <= 3) {
    recommendedMode = 'Short Walk / Drop-off';
    farePerKm = 25;
    baseFare = 90;
  } else if (groupSize >= 4 || isRaining) {
    recommendedMode = 'AC Family Car / Ride-hail';
    farePerKm = 42;
    baseFare = 160;
  } else if (groupSize === 3) {
    recommendedMode = 'Rickshaw';
    farePerKm = 34;
    baseFare = 120;
  }

  const rawCost = baseFare + pair.km * farePerKm * (isRaining ? 1.15 : 1.0);
  const estimatedTransportCostPkr = Math.round(rawCost / 10) * 10;

  const trafficNotes: string[] = [];
  if (fromZone === toZone) {
    trafficNotes.push(`Intra-zone hop within ${fromZone}`);
  } else {
    trafficNotes.push(`${fromZone} → ${toZone}`);
  }
  trafficNotes.push(`base ${baseDurationMinutes} min`);
  if (peakBufferMinutes > 0) trafficNotes.push(`+${peakBufferMinutes} min rush buffer`);
  if (rainBufferMinutes > 0) trafficNotes.push(`+${rainBufferMinutes} min rain-delay buffer`);

  return {
    fromPlaceId: params.fromPlaceId,
    toPlaceId: params.toPlaceId,
    fromZone,
    toZone,
    fromPlaceName: params.fromPlaceName,
    toPlaceName: params.toPlaceName,
    distanceKm: pair.km,
    durationMinutes,
    baseDurationMinutes,
    peakBufferMinutes,
    rainBufferMinutes,
    departureHour: roundedDepartureHour,
    estimatedTransportCostPkr,
    recommendedMode,
    trafficNote: trafficNotes.join(' · '),
    rainAdjusted: isRaining,
    isIllustrative: true,
    dataSource: 'mock_travel_matrix',
  };
}
