import type { TrafficFrame } from '../utils/simulator';

interface ClusterTableProps {
  data: TrafficFrame[];
  labels: number[];
  clusterLabels: string[];
  clusterK: number;
}

export const ClusterTable: React.FC<ClusterTableProps> = ({
  data,
  labels,
  clusterLabels,
  clusterK
}) => {
  // Compute profile statistics
  const profiles = Array.from({ length: clusterK }, (_, cIdx) => {
    const clusterRows = data.filter((_, idx) => labels[idx] === cIdx);
    const count = clusterRows.length;
    const percentage = data.length > 0 ? (count / data.length) * 100 : 0;

    const avgSpeed = count > 0 
      ? clusterRows.reduce((acc, r) => acc + r.Avg_Speed_kmh, 0) / count 
      : 0;

    const avgVolume = count > 0 
      ? clusterRows.reduce((acc, r) => acc + r.Total_Vehicles, 0) / count 
      : 0;

    const avgCrossing = count > 0 
      ? clusterRows.reduce((acc, r) => acc + r.Time_To_Cross_sec, 0) / count 
      : 0;

    // Find dominant vehicle type
    const vehicleSums = {
      Car: 0, Truck: 0, Bike: 0, Bus: 0,
      '2W': 0, '3W': 0, '4W': 0, '6W': 0, Other: 0
    };

    clusterRows.forEach(row => {
      const tot = row.Total_Vehicles || 1;
      vehicleSums.Car += (row.Car_Count || 0) / tot;
      vehicleSums.Truck += (row.Truck_Count || 0) / tot;
      vehicleSums.Bike += (row.Bike_Count || 0) / tot;
      vehicleSums.Bus += (row.Bus_Count || 0) / tot;
      vehicleSums['2W'] += (row['2_Wheeler_Count'] || 0) / tot;
      vehicleSums['3W'] += (row['3_Wheeler_Count'] || 0) / tot;
      vehicleSums['4W'] += (row['4_Wheeler_Count'] || 0) / tot;
      vehicleSums['6W'] += (row['6_Wheeler_Count'] || 0) / tot;
      vehicleSums.Other += (row.Other_Vehicles || 0) / tot;
    });

    let maxVal = -1;
    let dominantType = 'None';
    Object.keys(vehicleSums).forEach((type) => {
      const avgRatio = (vehicleSums[type as keyof typeof vehicleSums] || 0) / (count || 1);
      if (avgRatio > maxVal && avgRatio > 0.1) { // Dominant if > 10%
        maxVal = avgRatio;
        dominantType = type;
      }
    });

    const formattedDominant = maxVal > 0 
      ? `${dominantType} (${(maxVal * 100).toFixed(0)}%)` 
      : 'Mixed';

    return {
      id: cIdx,
      label: clusterLabels[cIdx] || `Cluster ${cIdx}`,
      count,
      percentage,
      avgSpeed,
      avgVolume,
      avgCrossing,
      dominant: formattedDominant
    };
  });

  return (
    <div className="glass-panel" style={{ padding: '24px', overflowX: 'auto', marginTop: '24px' }}>
      <h3 className="h-outfit" style={{ margin: '0 0 16px 0', fontSize: '16px', color: 'var(--text-primary)' }}>
        Clustering Summary Profiles
      </h3>
      
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Traffic Pattern Classification</th>
            <th>Sample Count</th>
            <th>Avg Speed</th>
            <th>Avg Volume</th>
            <th>Crossing Time</th>
            <th>Dominant Class</th>
          </tr>
        </thead>
        <tbody>
          {profiles.map((profile) => (
            <tr key={profile.id}>
              <td style={{ fontWeight: 'bold', color: 'var(--accent-purple)' }}>{profile.id}</td>
              <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{profile.label}</td>
              <td>
                {profile.count} <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>({profile.percentage.toFixed(1)}%)</span>
              </td>
              <td style={{ color: 'var(--accent-emerald)', fontWeight: 500 }}>
                {profile.avgSpeed.toFixed(1)} km/h
              </td>
              <td style={{ color: 'var(--accent-purple)', fontWeight: 500 }}>
                {profile.avgVolume.toFixed(1)} veh
              </td>
              <td style={{ color: 'var(--accent-amber)' }}>
                {profile.avgCrossing.toFixed(1)} sec
              </td>
              <td style={{ color: 'var(--text-secondary)' }}>
                {profile.dominant}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
