// TypeScript implementation of K-Means clustering and evaluation metrics

export interface ClusterCentroid {
  [feature: string]: number;
}

export interface ClusteringResult {
  labels: number[];
  centroids: ClusterCentroid[];
  unscaledCentroids: ClusterCentroid[];
  wcss: number;
}

export interface EvaluationResult {
  elbowData: { [K: number]: number };
  silhouetteData: { [K: number]: number };
}

// Standardize features: Z-score normalization
export function standardizeData(
  data: Record<string, number>[],
  features: string[]
): { scaledData: number[][]; means: number[]; stds: number[] } {
  const n = data.length;
  const d = features.length;

  const means: number[] = new Array(d).fill(0);
  const stds: number[] = new Array(d).fill(0);

  // Compute means
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) {
      means[j] += data[i][features[j]] || 0;
    }
  }
  for (let j = 0; j < d; j++) {
    means[j] /= n;
  }

  // Compute standard deviations
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) {
      const diff = (data[i][features[j]] || 0) - means[j];
      stds[j] += diff * diff;
    }
  }
  for (let j = 0; j < d; j++) {
    stds[j] = Math.sqrt(stds[j] / n);
    if (stds[j] === 0) stds[j] = 1.0; // Avoid division by zero
  }

  // Scale data
  const scaledData: number[][] = [];
  for (let i = 0; i < n; i++) {
    const row: number[] = [];
    for (let j = 0; j < d; j++) {
      row.push(((data[i][features[j]] || 0) - means[j]) / stds[j]);
    }
    scaledData.push(row);
  }

  return { scaledData, means, stds };
}

// Compute Euclidean distance
function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

// K-Means++ initialization
function initCentroids(X: number[][], K: number): number[][] {
  const n = X.length;
  if (n <= K) {
    return X.slice(0, K);
  }

  const centroids: number[][] = [];
  // Pick first centroid randomly
  const firstIdx = Math.floor(Math.random() * n);
  centroids.push([...X[firstIdx]]);

  for (let k = 1; k < K; k++) {
    // For each point, find squared distance to nearest centroid
    const distSq: number[] = [];
    let sumDistSq = 0;

    for (let i = 0; i < n; i++) {
      let minD = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = euclideanDistance(X[i], centroids[c]);
        if (d < minD) {
          minD = d;
        }
      }
      const dSq = minD * minD;
      distSq.push(dSq);
      sumDistSq += dSq;
    }

    // Pick next centroid with probability proportional to D(x)^2
    let r = Math.random() * sumDistSq;
    let accum = 0;
    let nextIdx = 0;
    for (let i = 0; i < n; i++) {
      accum += distSq[i];
      if (accum >= r) {
        nextIdx = i;
        break;
      }
    }
    centroids.push([...X[nextIdx]]);
  }

  return centroids;
}

// K-Means Lloyd's algorithm
export function kmeans(
  X: number[][],
  K: number,
  maxIterations = 100
): { labels: number[]; centroids: number[][]; wcss: number } {
  const n = X.length;
  const d = X[0].length;

  if (n === 0) return { labels: [], centroids: [], wcss: 0 };

  // Set random seed if needed (here we use simple Math.random seeded or standard)
  let centroids = initCentroids(X, K);
  let labels: number[] = new Array(n).fill(-1);
  let changed = true;
  let iter = 0;

  while (changed && iter < maxIterations) {
    changed = false;
    iter++;

    // 1. Assign points to nearest centroid
    const newLabels: number[] = [];
    for (let i = 0; i < n; i++) {
      let minDist = Infinity;
      let closestCluster = 0;
      for (let k = 0; k < K; k++) {
        const dist = euclideanDistance(X[i], centroids[k]);
        if (dist < minDist) {
          minDist = dist;
          closestCluster = k;
        }
      }
      newLabels.push(closestCluster);
      if (closestCluster !== labels[i]) {
        changed = true;
      }
    }
    labels = newLabels;

    // 2. Recompute centroids
    const nextCentroids: number[][] = Array.from({ length: K }, () =>
      new Array(d).fill(0)
    );
    const counts: number[] = new Array(K).fill(0);

    for (let i = 0; i < n; i++) {
      const c = labels[i];
      counts[c]++;
      for (let j = 0; j < d; j++) {
        nextCentroids[c][j] += X[i][j];
      }
    }

    for (let k = 0; k < K; k++) {
      if (counts[k] > 0) {
        for (let j = 0; j < d; j++) {
          nextCentroids[k][j] /= counts[k];
        }
      } else {
        // Handle empty cluster: re-initialize with a random point
        const randIdx = Math.floor(Math.random() * n);
        nextCentroids[k] = [...X[randIdx]];
      }
    }
    centroids = nextCentroids;
  }

  // Calculate WCSS (Inertia)
  let wcss = 0;
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    const dist = euclideanDistance(X[i], centroids[c]);
    wcss += dist * dist;
  }

  return { labels, centroids, wcss };
}

// Compute Silhouette Score
export function calculateSilhouetteScore(X: number[][], labels: number[]): number {
  const n = X.length;
  if (n <= 1) return 0;

  // Count size of each cluster
  const clusterCounts: { [label: number]: number } = {};
  for (let i = 0; i < n; i++) {
    const label = labels[i];
    clusterCounts[label] = (clusterCounts[label] || 0) + 1;
  }

  // Pre-calculate sum of distances between points and clusters
  // To avoid memory overflow, we compute directly per point.
  let totalSilhouette = 0;
  let validPoints = 0;

  for (let i = 0; i < n; i++) {
    const cIdx = labels[i];
    
    // If a cluster has only 1 point, its silhouette score is 0 by definition
    if (clusterCounts[cIdx] <= 1) {
      continue;
    }

    validPoints++;
    const clusterDistSums: { [label: number]: number } = {};
    
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const otherLabel = labels[j];
      const dist = euclideanDistance(X[i], X[j]);
      clusterDistSums[otherLabel] = (clusterDistSums[otherLabel] || 0) + dist;
    }

    // a(i): mean intra-cluster distance
    const a = clusterDistSums[cIdx] / (clusterCounts[cIdx] - 1);

    // b(i): mean nearest-cluster distance
    let b = Infinity;
    for (const otherLabelStr in clusterCounts) {
      const otherLabel = parseInt(otherLabelStr, 10);
      if (otherLabel === cIdx) continue;
      
      const meanDist = (clusterDistSums[otherLabel] || 0) / clusterCounts[otherLabel];
      if (meanDist < b) {
        b = meanDist;
      }
    }

    if (b === Infinity) {
      // Only 1 cluster exists
      return 0;
    }

    const s = (b - a) / Math.max(a, b);
    totalSilhouette += s;
  }

  return validPoints > 0 ? totalSilhouette / validPoints : 0;
}

// Full K-Means pipeline wrapper for original data format
export function runClusteringPipeline(
  data: Record<string, number>[],
  features: string[],
  K: number
): ClusteringResult {
  const { scaledData, means, stds } = standardizeData(data, features);
  const { labels, centroids, wcss } = kmeans(scaledData, K);

  // Map centroids back to unscaled space
  const unscaledCentroids: ClusterCentroid[] = centroids.map((centroidRow) => {
    const unscaled: ClusterCentroid = {};
    for (let j = 0; j < features.length; j++) {
      unscaled[features[j]] = centroidRow[j] * stds[j] + means[j];
    }
    return unscaled;
  });

  const scaledCentroidsObj: ClusterCentroid[] = centroids.map((centroidRow) => {
    const scaledObj: ClusterCentroid = {};
    for (let j = 0; j < features.length; j++) {
      scaledObj[features[j]] = centroidRow[j];
    }
    return scaledObj;
  });

  return {
    labels,
    centroids: scaledCentroidsObj,
    unscaledCentroids,
    wcss,
  };
}

// Run elbow & silhouette sweep (K=2 to 8)
export function runEvaluationSweep(
  data: Record<string, number>[],
  features: string[],
  maxK = 8
): EvaluationResult {
  const { scaledData } = standardizeData(data, features);
  const elbowData: { [K: number]: number } = {};
  const silhouetteData: { [K: number]: number } = {};

  // WCSS starts from K=1
  for (let k = 1; k <= maxK; k++) {
    const { wcss } = kmeans(scaledData, k);
    elbowData[k] = wcss;
  }

  // Silhouette starts from K=2
  for (let k = 2; k <= maxK; k++) {
    const { labels } = kmeans(scaledData, k);
    const score = calculateSilhouetteScore(scaledData, labels);
    silhouetteData[k] = score;
  }

  return { elbowData, silhouetteData };
}

// Heuristically label clusters based on centroids
export function getClusterLabels(
  unscaledCentroids: ClusterCentroid[],
  globalAvgSpeed: number,
  globalAvgTotal: number
): string[] {
  return unscaledCentroids.map((centroid) => {
    const speed = centroid['Avg_Speed_kmh'] || 0;
    const vol = centroid['Total_Vehicles'] || 0;

    if (speed < globalAvgSpeed * 0.85 && vol > globalAvgTotal * 1.15) {
      return "Congested / High Volume (Slow)";
    } else if (speed > globalAvgSpeed * 1.15 && vol < globalAvgTotal * 0.85) {
      return "Free Flow / Low Volume (Fast)";
    } else if (speed > globalAvgSpeed * 1.05 && vol > globalAvgTotal * 1.15) {
      return "High Volume / Fast Flowing (Peak Efficiency)";
    } else if (speed < globalAvgSpeed * 0.85 && vol < globalAvgTotal * 0.85) {
      return "Slow Traffic / Low Volume (Delays)";
    } else {
      return "Moderate Mixed Traffic";
    }
  });
}
