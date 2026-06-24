// TypeScript implementation of traffic data scenario simulator

export interface TrafficFrame {
  Frame: number;
  Car_Count: number;
  Truck_Count: number;
  Bike_Count: number;
  Bus_Count: number;
  '2_Wheeler_Count': number;
  '3_Wheeler_Count': number;
  '4_Wheeler_Count': number;
  '6_Wheeler_Count': number;
  Other_Vehicles: number;
  Avg_Speed_kmh: number;
  Time_To_Cross_sec: number;
  Total_Vehicles: number;
  [key: string]: number; // Allow dynamic indexing
}

export interface BaselineStats {
  [column: string]: {
    mean: number;
    std: number;
  };
}

// Default baseline stats representing typical traffic if real CSV isn't parsed yet
export const defaultBaselineStats: BaselineStats = {
  Car_Count: { mean: 5.0, std: 1.5 },
  Truck_Count: { mean: 1.0, std: 0.5 },
  Bike_Count: { mean: 0.5, std: 0.2 },
  Bus_Count: { mean: 0.5, std: 0.2 },
  '2_Wheeler_Count': { mean: 2.0, std: 0.8 },
  '3_Wheeler_Count': { mean: 1.0, std: 0.4 },
  '4_Wheeler_Count': { mean: 5.5, std: 1.8 },
  '6_Wheeler_Count': { mean: 0.8, std: 0.3 },
  Other_Vehicles: { mean: 0.5, std: 0.2 },
  Avg_Speed_kmh: { mean: 45.0, std: 8.0 },
  Time_To_Cross_sec: { mean: 5.0, std: 1.5 },
  Total_Vehicles: { mean: 15.0, std: 4.5 },
};

// Box-Muller transform for normal distribution
export function randomNormal(mean = 0, std = 1): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return num * std + mean;
}

// Knuth's Poisson sampler
export function randomPoisson(lambda: number): number {
  if (lambda <= 0) return 0;
  // Safeguard against large lambda values to prevent performance issues
  if (lambda > 30) {
    // Normal approximation to Poisson
    const val = randomNormal(lambda, Math.sqrt(lambda));
    return Math.max(0, Math.round(val));
  }
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1.0;
  do {
    k++;
    p *= Math.random();
  } while (p > L);
  return k - 1;
}

// Extract baseline stats from a loaded dataset
export function extractBaselineStats(data: Record<string, number>[]): BaselineStats {
  const stats: BaselineStats = {};
  if (data.length === 0) return defaultBaselineStats;

  const columns = Object.keys(data[0]).filter((col) => col !== 'Frame');

  columns.forEach((col) => {
    const vals = data.map((row) => row[col] || 0);
    const mean = vals.reduce((acc, v) => acc + v, 0) / vals.length;
    const sqDiffSum = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0);
    const std = Math.sqrt(sqDiffSum / vals.length) || 0.5;
    stats[col] = { mean, std };
  });

  return stats;
}

// Generate scenario data
export function generateScenario(
  scenarioType: string,
  numSamples: number,
  baseline: BaselineStats = defaultBaselineStats
): TrafficFrame[] {
  const data: TrafficFrame[] = [];
  const type = scenarioType.toLowerCase();

  // Multipliers
  let speedMult = 1.0;
  let volMult = 1.0;
  let timeMult = 1.0;

  // Vehicle class modifiers
  const vehicleMods: { [col: string]: number } = {};
  Object.keys(baseline).forEach((col) => {
    if (col.includes('Count') || col.includes('Wheeler') || col.includes('Other')) {
      vehicleMods[col] = 1.0;
    }
  });

  if (type === 'peak_congestion') {
    speedMult = 0.4;
    volMult = 2.2;
    timeMult = 2.8;
    vehicleMods['Car_Count'] = 2.5;
    vehicleMods['4_Wheeler_Count'] = 2.5;
    vehicleMods['Bus_Count'] = 3.0;
    vehicleMods['2_Wheeler_Count'] = 1.2;
  } else if (type === 'rainy_day') {
    speedMult = 0.7;
    volMult = 0.85;
    timeMult = 1.5;
    vehicleMods['2_Wheeler_Count'] = 0.2;
    vehicleMods['Bike_Count'] = 0.1;
    vehicleMods['Car_Count'] = 1.3;
    vehicleMods['4_Wheeler_Count'] = 1.3;
  } else if (type === 'weekend_freeflow') {
    speedMult = 1.25;
    volMult = 0.6;
    timeMult = 0.7;
    vehicleMods['Truck_Count'] = 0.2;
    vehicleMods['6_Wheeler_Count'] = 0.2;
    vehicleMods['Bus_Count'] = 0.3;
    vehicleMods['Car_Count'] = 1.1;
    vehicleMods['2_Wheeler_Count'] = 1.4;
  } else if (type === 'heavy_freight') {
    speedMult = 0.85;
    volMult = 1.15;
    timeMult = 1.3;
    vehicleMods['Truck_Count'] = 4.0;
    vehicleMods['6_Wheeler_Count'] = 4.0;
    vehicleMods['Car_Count'] = 0.6;
    vehicleMods['2_Wheeler_Count'] = 0.4;
  }

  for (let i = 0; i < numSamples; i++) {
    let currentSpeedMult = speedMult;
    let currentVolMult = volMult;
    let currentTimeMult = timeMult;
    const currentMods = { ...vehicleMods };

    // Bimodal commute peaks for normal_weekday
    if (type === 'normal_weekday') {
      const hour = (i / numSamples) * 24.0;
      const morningPeak = Math.exp(-(((hour - 8.5) / 1.5) ** 2));
      const eveningPeak = Math.exp(-(((hour - 17.5) / 1.5) ** 2));
      const peakFactor = morningPeak + eveningPeak;

      currentSpeedMult = 1.1 - 0.6 * peakFactor;
      currentVolMult = 0.4 + 1.8 * peakFactor;
      currentTimeMult = 0.8 + 2.0 * peakFactor;

      if (peakFactor > 0.5) {
        currentMods['Car_Count'] = 1.8;
        currentMods['Bus_Count'] = 2.0;
      }
    }

    // Speed (Normal, clamped)
    const speedMean = (baseline['Avg_Speed_kmh']?.mean || 45) * currentSpeedMult;
    const speedStd = (baseline['Avg_Speed_kmh']?.std || 8) * 0.8;
    const speed = randomNormal(speedMean, speedStd);
    const finalSpeed = Math.max(5.0, Math.min(120.0, speed));

    // Time to Cross (Normal, clamped)
    const timeMean = (baseline['Time_To_Cross_sec']?.mean || 5) * currentTimeMult;
    const timeStd = (baseline['Time_To_Cross_sec']?.std || 1.5) * 0.8;
    const timeCross = randomNormal(timeMean, timeStd);
    const finalTime = Math.max(0.1, timeCross);

    // Vehicle counts
    let totalCalc = 0;
    const counts: { [col: string]: number } = {};

    Object.keys(baseline).forEach((col) => {
      if (
        col !== 'Avg_Speed_kmh' &&
        col !== 'Time_To_Cross_sec' &&
        col !== 'Total_Vehicles' &&
        col !== 'Frame'
      ) {
        const baseLambda = baseline[col]?.mean || 0.5;
        const lambda = baseLambda * currentVolMult * (currentMods[col] || 1.0);
        const count = randomPoisson(Math.max(0.01, lambda));
        counts[col] = count;
        totalCalc += count;
      }
    });

    data.push({
      Frame: i,
      Car_Count: counts['Car_Count'] || 0,
      Truck_Count: counts['Truck_Count'] || 0,
      Bike_Count: counts['Bike_Count'] || 0,
      Bus_Count: counts['Bus_Count'] || 0,
      '2_Wheeler_Count': counts['2_Wheeler_Count'] || 0,
      '3_Wheeler_Count': counts['3_Wheeler_Count'] || 0,
      '4_Wheeler_Count': counts['4_Wheeler_Count'] || 0,
      '6_Wheeler_Count': counts['6_Wheeler_Count'] || 0,
      Other_Vehicles: counts['Other_Vehicles'] || 0,
      Avg_Speed_kmh: Number(finalSpeed.toFixed(2)),
      Time_To_Cross_sec: Number(finalTime.toFixed(2)),
      Total_Vehicles: totalCalc,
    });
  }

  return data;
}
