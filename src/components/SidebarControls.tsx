import { useRef } from 'react';
import { Database, Upload, Download, RefreshCw, LineChart } from 'lucide-react';
import { parseCSV } from '../utils/csvParser';
import type { TrafficFrame } from '../utils/simulator';

interface SidebarControlsProps {
  scenario: string;
  setScenario: (val: string) => void;
  numSamples: number;
  setNumSamples: (val: number) => void;
  clusterK: number;
  setClusterK: (val: number) => void;
  selectedFeatures: string[];
  setSelectedFeatures: (features: string[]) => void;
  onRunClustering: () => void;
  onRunElbow: () => void;
  onExportData: () => void;
  onUploadCSV: (data: TrafficFrame[]) => void;
  isCalculating: boolean;
  hasElbowData: boolean;
}

export const SidebarControls = ({
  scenario,
  setScenario,
  numSamples,
  setNumSamples,
  clusterK,
  setClusterK,
  selectedFeatures,
  setSelectedFeatures,
  onRunClustering,
  onRunElbow,
  onExportData,
  onUploadCSV,
  isCalculating,
  hasElbowData,
}: SidebarControlsProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFeatureToggle = (feature: string) => {
    if (selectedFeatures.includes(feature)) {
      if (selectedFeatures.length > 1) {
        setSelectedFeatures(selectedFeatures.filter((f: string) => f !== feature));
      }
    } else {
      setSelectedFeatures([...selectedFeatures, feature]);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await parseCSV(file);
      onUploadCSV(parsed);
      setScenario('custom_upload');
    } catch (err) {
      alert("Error parsing CSV. Please check formatting matches: Frame, Car_Count, Truck_Count, Bike_Count, Bus_Count, 2_Wheeler_Count, 3_Wheeler_Count, 4_Wheeler_Count, 6_Wheeler_Count, Other_Vehicles, Avg_Speed_kmh, Time_To_Cross_sec, Total_Vehicles");
    }
  };

  return (
    <aside className="glass-panel" style={{ 
      borderRadius: '0', 
      borderRight: '1px solid var(--border-card)', 
      borderTop: 'none',
      borderBottom: 'none',
      borderLeft: 'none',
      padding: '24px', 
      display: 'flex', 
      flexDirection: 'column',
      gap: '24px',
      height: '100vh',
      boxSizing: 'border-box',
      overflowY: 'auto',
      position: 'sticky',
      top: 0
    }}>
      {/* Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Database size={24} style={{ color: 'var(--accent-purple)' }} />
        <div>
          <h2 className="h-outfit" style={{ margin: 0, fontSize: '18px', color: 'var(--text-primary)' }}>Traffic Analysis</h2>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>K-Means Clustering System</span>
        </div>
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.06)', margin: 0 }} />

      {/* Preset Scenarios */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Traffic Scenario
        </label>
        <select 
          value={scenario} 
          onChange={(e) => setScenario(e.target.value)}
        >
          <option value="real_dataset">Real Traffic Dataset (CSV)</option>
          <option value="normal_weekday">Simulated Weekday (Bimodal)</option>
          <option value="peak_congestion">Simulated Peak Congestion</option>
          <option value="rainy_day">Simulated Rainy Day</option>
          <option value="weekend_freeflow">Simulated Weekend (Free-Flow)</option>
          <option value="heavy_freight">Simulated Freight Corridor</option>
          {scenario === 'custom_upload' && <option value="custom_upload">Uploaded Dataset (Custom)</option>}
        </select>
      </div>

      {/* Custom Upload Button */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <input 
          type="file" 
          ref={fileInputRef} 
          accept=".csv" 
          onChange={handleFileUpload} 
          style={{ display: 'none' }} 
        />
        <button 
          className="btn btn-secondary" 
          onClick={() => fileInputRef.current?.click()}
          style={{ fontSize: '13px', padding: '8px 16px' }}
        >
          <Upload size={14} /> Upload Custom CSV
        </button>
      </div>

      {/* Simulation Length slider (hidden if real dataset) */}
      {scenario !== 'real_dataset' && scenario !== 'custom_upload' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
            <span style={{ fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Simulation Length</span>
            <span style={{ color: 'var(--accent-purple)', fontWeight: 'bold' }}>{numSamples} frames</span>
          </div>
          <input 
            type="range" 
            min="100" 
            max="1800" 
            step="50" 
            value={numSamples} 
            onChange={(e) => setNumSamples(parseInt(e.target.value))}
          />
        </div>
      )}

      <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.06)', margin: 0 }} />

      {/* Clustering Features selection */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Clustering Features
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              checked={selectedFeatures.includes('Total_Vehicles')} 
              onChange={() => handleFeatureToggle('Total_Vehicles')}
              style={{ accentColor: 'var(--accent-purple)', width: '16px', height: '16px' }}
            />
            <span>Traffic Volume</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              checked={selectedFeatures.includes('Avg_Speed_kmh')} 
              onChange={() => handleFeatureToggle('Avg_Speed_kmh')}
              style={{ accentColor: 'var(--accent-purple)', width: '16px', height: '16px' }}
            />
            <span>Average Speed</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              checked={selectedFeatures.includes('Time_To_Cross_sec')} 
              onChange={() => handleFeatureToggle('Time_To_Cross_sec')}
              style={{ accentColor: 'var(--accent-purple)', width: '16px', height: '16px' }}
            />
            <span>Crossing Time (Delay)</span>
          </label>
        </div>
      </div>

      {/* Number of Clusters K */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Number of Clusters (K)</span>
          <span style={{ color: 'var(--accent-purple)', fontWeight: 'bold' }}>K = {clusterK}</span>
        </div>
        <input 
          type="range" 
          min="2" 
          max="8" 
          step="1" 
          value={clusterK} 
          onChange={(e) => setClusterK(parseInt(e.target.value))}
        />
      </div>

      {/* Main Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: 'auto' }}>
        <button 
          className="btn" 
          onClick={onRunClustering} 
          disabled={isCalculating}
        >
          <RefreshCw size={16} className={isCalculating ? 'animate-spin' : ''} />
          {isCalculating ? 'Clustering...' : 'Execute Clustering'}
        </button>

        <button 
          className="btn btn-secondary" 
          onClick={onRunElbow}
          disabled={isCalculating}
        >
          <LineChart size={16} />
          {hasElbowData ? 'Re-Evaluate Elbow' : 'Evaluate Elbow Curve'}
        </button>

        <button 
          className="btn btn-secondary" 
          onClick={onExportData}
        >
          <Download size={16} /> Export Labeled CSV
        </button>
      </div>
    </aside>
  );
};
