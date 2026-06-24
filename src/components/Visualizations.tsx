import { useState } from 'react';
import { 
  ResponsiveContainer, 
  ScatterChart, 
  Scatter, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend,
  BarChart,
  Bar,
  LineChart,
  Line
} from 'recharts';
import type { TrafficFrame } from '../utils/simulator';
import type { ClusterCentroid } from '../utils/kmeans';

interface VisualizationsProps {
  data: TrafficFrame[];
  labels: number[];
  clusterLabels: string[];
  centroids: ClusterCentroid[];
  selectedFeatures: string[];
  elbowData: { [K: number]: number } | null;
  silhouetteData: { [K: number]: number } | null;
  clusterK: number;
}

export const Visualizations = ({
  data,
  labels,
  clusterLabels,
  centroids,
  selectedFeatures,
  elbowData,
  silhouetteData,
  clusterK
}: VisualizationsProps) => {
  const [activeTab, setActiveTab] = useState<'scatter' | 'composition' | 'metrics'>('scatter');

  // Colors for clusters (up to 8)
  const clusterColors = [
    '#8B5CF6', // Purple
    '#10B981', // Emerald
    '#3B82F6', // Blue
    '#F59E0B', // Amber
    '#EC4899', // Pink
    '#06B6D4', // Cyan
    '#F43F5E', // Rose
    '#84CC16'  // Lime
  ];

  const vehicleClassColors: { [key: string]: string } = {
    'Car': '#4F46E5',      // Indigo
    'Truck': '#EF4444',    // Red
    'Bike': '#10B981',     // Emerald
    'Bus': '#F59E0B',      // Amber
    '2 Wheeler': '#EC4899',// Pink
    '3 Wheeler': '#06B6D4',// Cyan
    '4 Wheeler': '#3B82F6',// Blue
    '6 Wheeler': '#D97706',// Orange
    'Other': '#64748B'     // Slate
  };

  // 1. Format Scatter Data
  // Feature mapping: default to Total_Vehicles (x) and Avg_Speed_kmh (y)
  const fX = selectedFeatures[0] || 'Total_Vehicles';
  const fY = selectedFeatures[1] || selectedFeatures[0] || 'Avg_Speed_kmh';

  // Group points by cluster
  const scatterSeries = Array.from({ length: clusterK }, (_, cIdx) => {
    return data
      .map((row: TrafficFrame, idx: number) => ({ ...row, clusterId: labels[idx], originalIndex: idx }))
      .filter((item: any) => item.clusterId === cIdx)
      .map((item: any) => ({
        x: (item as any)[fX],
        y: (item as any)[fY],
        name: `Frame ${item.Frame}`,
        total: item.Total_Vehicles,
        speed: item.Avg_Speed_kmh,
        delay: item.Time_To_Cross_sec
      }));
  });

  // Centroids formatted
  const centroidPoints = centroids.map((c: ClusterCentroid, idx: number) => ({
    x: c[fX],
    y: c[fY],
    name: `Centroid ${idx}: ${clusterLabels[idx] || `Cluster ${idx}`}`
  }));

  // 2. Format Composition Data (Ratios per cluster)
  // Calculate average vehicle count ratios for each cluster
  const compositionData = Array.from({ length: clusterK }, (_, cIdx) => {
    const clusterRows = data.filter((_: TrafficFrame, idx: number) => labels[idx] === cIdx);
    const n = clusterRows.length || 1;

    // Sum ratios
    const sums = {
      Car: 0, Truck: 0, Bike: 0, Bus: 0,
      '2 Wheeler': 0, '3 Wheeler': 0, '4 Wheeler': 0, '6 Wheeler': 0, Other: 0
    };

    clusterRows.forEach((row: TrafficFrame) => {
      const tot = row.Total_Vehicles || 1;
      sums.Car += (row.Car_Count || 0) / tot;
      sums.Truck += (row.Truck_Count || 0) / tot;
      sums.Bike += (row.Bike_Count || 0) / tot;
      sums.Bus += (row.Bus_Count || 0) / tot;
      sums['2 Wheeler'] += (row['2_Wheeler_Count'] || 0) / tot;
      sums['3 Wheeler'] += (row['3_Wheeler_Count'] || 0) / tot;
      sums['4 Wheeler'] += (row['4_Wheeler_Count'] || 0) / tot;
      sums['6 Wheeler'] += (row['6_Wheeler_Count'] || 0) / tot;
      sums.Other += (row.Other_Vehicles || 0) / tot;
    });

    return {
      name: `Cluster ${cIdx}`,
      label: clusterLabels[cIdx] || `Cluster ${cIdx}`,
      Car: Number((sums.Car / n).toFixed(3)),
      Truck: Number((sums.Truck / n).toFixed(3)),
      Bike: Number((sums.Bike / n).toFixed(3)),
      Bus: Number((sums.Bus / n).toFixed(3)),
      '2 Wheeler': Number((sums['2 Wheeler'] / n).toFixed(3)),
      '3 Wheeler': Number((sums['3 Wheeler'] / n).toFixed(3)),
      '4 Wheeler': Number((sums['4 Wheeler'] / n).toFixed(3)),
      '6 Wheeler': Number((sums['6 Wheeler'] / n).toFixed(3)),
      Other: Number((sums.Other / n).toFixed(3)),
    };
  });

  // 3. Format Evaluation Metrics Data (Elbow/Silhouette)
  const elbowChartData = elbowData 
    ? Object.keys(elbowData).map(k => ({
        k: parseInt(k, 10),
        wcss: elbowData[parseInt(k, 10)]
      }))
    : [];

  const silhouetteChartData = silhouetteData
    ? Object.keys(silhouetteData).map(k => ({
        k: parseInt(k, 10),
        score: silhouetteData[parseInt(k, 10)]
      }))
    : [];

  const cleanLabel = (feat: string) => feat.replace(/_/g, ' ');

  return (
    <div className="glass-panel" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column', minHeight: '500px' }}>
      {/* Tabs Menu */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '24px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '12px' }}>
        <button 
          className={`btn ${activeTab === 'scatter' ? '' : 'btn-secondary'}`}
          onClick={() => setActiveTab('scatter')}
          style={{ padding: '8px 16px', fontSize: '13px' }}
        >
          Cluster Scatter Plot
        </button>
        <button 
          className={`btn ${activeTab === 'composition' ? '' : 'btn-secondary'}`}
          onClick={() => setActiveTab('composition')}
          style={{ padding: '8px 16px', fontSize: '13px' }}
        >
          Vehicle Class Composition
        </button>
        <button 
          className={`btn ${activeTab === 'metrics' ? '' : 'btn-secondary'}`}
          onClick={() => setActiveTab('metrics')}
          style={{ padding: '8px 16px', fontSize: '13px' }}
          disabled={!elbowData}
        >
          Evaluation Metrics
        </button>
      </div>

      {/* Tab Contents */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* SCATTER PLOT */}
        {activeTab === 'scatter' && (
          <div style={{ width: '100%', height: '400px', position: 'relative' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '15px', color: 'var(--text-primary)' }}>
              Scatter Plot: {cleanLabel(fX)} vs. {cleanLabel(fY)}
            </h4>
            <ResponsiveContainer width="100%" height="90%">
              <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis 
                  type="number" 
                  dataKey="x" 
                  name={cleanLabel(fX)} 
                  unit={fX === 'Avg_Speed_kmh' ? ' km/h' : ''} 
                  stroke="var(--text-muted)"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                />
                <YAxis 
                  type="number" 
                  dataKey="y" 
                  name={cleanLabel(fY)} 
                  unit={fY === 'Avg_Speed_kmh' ? ' km/h' : ''} 
                  stroke="var(--text-muted)"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                />
                <Tooltip 
                  cursor={{ strokeDasharray: '3 3' }} 
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: 'var(--border-card)', borderRadius: '8px', color: '#FFF' }}
                />
                <Legend 
                  wrapperStyle={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '10px' }}
                />
                
                {/* Individual Cluster Series */}
                {scatterSeries.map((series, idx) => (
                  <Scatter 
                    key={idx} 
                    name={clusterLabels[idx] || `Cluster ${idx}`} 
                    data={series} 
                    fill={clusterColors[idx % clusterColors.length]}
                    shape="circle"
                    line={false}
                  />
                ))}

                {/* Centroids Series */}
                <Scatter 
                  name="Cluster Centroids" 
                  data={centroidPoints} 
                  fill="#FFFFFF" 
                  shape="cross" 
                  legendType="cross"
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* VEHICLE COMPOSITION */}
        {activeTab === 'composition' && (
          <div style={{ width: '100%', height: '400px' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '15px', color: 'var(--text-primary)' }}>
              Vehicle Composition Proportions by Cluster
            </h4>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart
                data={compositionData}
                layout="vertical"
                margin={{ top: 20, right: 30, left: 40, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis 
                  type="number" 
                  domain={[0, 1.0]} 
                  stroke="var(--text-muted)"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                />
                <YAxis 
                  type="category" 
                  dataKey="name" 
                  stroke="var(--text-muted)"
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                />
                <Tooltip 
                  formatter={(value: any) => [`${(Number(value) * 100).toFixed(1)}%`]}
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: 'var(--border-card)', borderRadius: '8px', color: '#FFF' }}
                />
                <Legend 
                  wrapperStyle={{ fontSize: '11px', marginTop: '10px' }}
                />
                {Object.keys(vehicleClassColors).map((vClass) => (
                  <Bar 
                    key={vClass}
                    dataKey={vClass} 
                    stackId="a" 
                    fill={vehicleClassColors[vClass]} 
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* METRICS EVALUATION */}
        {activeTab === 'metrics' && elbowChartData.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', width: '100%', height: '400px' }}>
            {/* Elbow Curve */}
            <div>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: 'var(--text-primary)' }}>
                Elbow Method (WCSS vs. K)
              </h4>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={elbowChartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    dataKey="k" 
                    type="number" 
                    domain={[1, elbowChartData.length]} 
                    tickCount={elbowChartData.length}
                    stroke="var(--text-muted)"
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  />
                  <YAxis 
                    stroke="var(--text-muted)"
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: 'var(--border-card)', borderRadius: '8px' }} />
                  <Line 
                    type="monotone" 
                    dataKey="wcss" 
                    stroke="#8B5CF6" 
                    strokeWidth={2}
                    activeDot={{ r: 8 }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Silhouette Scores */}
            <div>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: 'var(--text-primary)' }}>
                Silhouette Analysis vs. K
              </h4>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={silhouetteChartData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    dataKey="k" 
                    type="number" 
                    domain={[2, silhouetteChartData.length + 1]} 
                    tickCount={silhouetteChartData.length}
                    stroke="var(--text-muted)"
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  />
                  <YAxis 
                    stroke="var(--text-muted)"
                    tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: 'var(--border-card)', borderRadius: '8px' }} />
                  <Line 
                    type="monotone" 
                    dataKey="score" 
                    stroke="#FF7F0E" 
                    strokeWidth={2}
                    activeDot={{ r: 8 }} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
