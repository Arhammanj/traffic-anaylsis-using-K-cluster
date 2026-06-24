import { Activity, Clock, Navigation, Calendar } from 'lucide-react';
import type { TrafficFrame } from '../utils/simulator';

interface MetricCardsProps {
  data: TrafficFrame[];
}

export const MetricCards = ({ data }: MetricCardsProps) => {
  const totalSamples = data.length;

  // Compute averages
  const avgSpeed = totalSamples > 0 
    ? data.reduce((acc, row) => acc + row.Avg_Speed_kmh, 0) / totalSamples 
    : 0;

  const avgVolume = totalSamples > 0 
    ? data.reduce((acc, row) => acc + row.Total_Vehicles, 0) / totalSamples 
    : 0;

  const avgCrossingTime = totalSamples > 0 
    ? data.reduce((acc, row) => acc + row.Time_To_Cross_sec, 0) / totalSamples 
    : 0;

  return (
    <div className="metrics-grid">
      {/* Average Speed Card */}
      <div className="glass-panel glow-emerald p-6 animate-fade-in" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '14px' }}>Average Speed</span>
          <div style={{ 
            background: 'var(--accent-emerald-glow)', 
            padding: '8px', 
            borderRadius: '10px', 
            color: 'var(--accent-emerald)',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Navigation size={18} style={{ transform: 'rotate(45deg)' }} />
          </div>
        </div>
        <h3 className="h-outfit" style={{ margin: '0 0 4px 0', fontSize: '28px', color: 'var(--text-primary)' }}>
          {avgSpeed.toFixed(1)} <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-muted)' }}>km/h</span>
        </h3>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Velocity across all lanes</p>
      </div>

      {/* Average Volume Card */}
      <div className="glass-panel glow-purple p-6 animate-fade-in" style={{ padding: '24px', animationDelay: '0.1s' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '14px' }}>Avg Volume / Frame</span>
          <div style={{ 
            background: 'var(--accent-purple-glow)', 
            padding: '8px', 
            borderRadius: '10px', 
            color: 'var(--accent-purple)',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Activity size={18} />
          </div>
        </div>
        <h3 className="h-outfit" style={{ margin: '0 0 4px 0', fontSize: '28px', color: 'var(--text-primary)' }}>
          {avgVolume.toFixed(1)} <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-muted)' }}>vehicles</span>
        </h3>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Flow density index</p>
      </div>

      {/* Average Crossing Time Card */}
      <div className="glass-panel glow-amber p-6 animate-fade-in" style={{ padding: '24px', animationDelay: '0.2s' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '14px' }}>Avg Crossing Time</span>
          <div style={{ 
            background: 'var(--accent-amber-glow)', 
            padding: '8px', 
            borderRadius: '10px', 
            color: 'var(--accent-amber)',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Clock size={18} />
          </div>
        </div>
        <h3 className="h-outfit" style={{ margin: '0 0 4px 0', fontSize: '28px', color: 'var(--text-primary)' }}>
          {avgCrossingTime.toFixed(1)} <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-muted)' }}>sec</span>
        </h3>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Estimated travel delay</p>
      </div>

      {/* Dataset Size Card */}
      <div className="glass-panel glow-blue p-6 animate-fade-in" style={{ padding: '24px', animationDelay: '0.3s' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 500, fontSize: '14px' }}>Dataset Frames</span>
          <div style={{ 
            background: 'var(--accent-blue-glow)', 
            padding: '8px', 
            borderRadius: '10px', 
            color: 'var(--accent-blue)',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Calendar size={18} />
          </div>
        </div>
        <h3 className="h-outfit" style={{ margin: '0 0 4px 0', fontSize: '28px', color: 'var(--text-primary)' }}>
          {totalSamples.toLocaleString()} <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-muted)' }}>frames</span>
        </h3>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>Temporal data resolution</p>
      </div>
    </div>
  );
};
