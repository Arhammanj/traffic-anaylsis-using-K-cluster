import { useState, useEffect } from 'react';
import { SidebarControls } from './components/SidebarControls';
import { MetricCards } from './components/MetricCards';
import { Visualizations } from './components/Visualizations';
import { ClusterTable } from './components/ClusterTable';
import { parseCSV, exportToCSV } from './utils/csvParser';
import { 
  generateScenario, 
  extractBaselineStats, 
  defaultBaselineStats, 
  type BaselineStats, 
  type TrafficFrame 
} from './utils/simulator';
import { 
  runClusteringPipeline, 
  runEvaluationSweep, 
  getClusterLabels, 
  type ClusterCentroid 
} from './utils/kmeans';
import { RefreshCw } from 'lucide-react';

function App() {
  // Datasets
  const [realDataset, setRealDataset] = useState<TrafficFrame[]>([]);
  const [activeDataset, setActiveDataset] = useState<TrafficFrame[]>([]);
  const [baselineStats, setBaselineStats] = useState<BaselineStats>(defaultBaselineStats);
  
  // Dashboard states
  const [scenario, setScenario] = useState<string>('real_dataset');
  const [numSamples, setNumSamples] = useState<number>(500);
  const [clusterK, setClusterK] = useState<number>(3);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(['Total_Vehicles', 'Avg_Speed_kmh']);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Clustering outputs
  const [labels, setLabels] = useState<number[]>([]);
  const [centroids, setCentroids] = useState<ClusterCentroid[]>([]);
  const [clusterLabels, setClusterLabels] = useState<string[]>([]);
  
  // Elbow / Silhouette states
  const [elbowData, setElbowData] = useState<{ [K: number]: number } | null>(null);
  const [silhouetteData, setSilhouetteData] = useState<{ [K: number]: number } | null>(null);

  // 1. Initial Load of Real Dataset
  useEffect(() => {
    async function loadInitialData() {
      try {
        const parsed = await parseCSV('/baseline_traffic.csv');
        const formatted = parsed as TrafficFrame[];
        setRealDataset(formatted);
        setActiveDataset(formatted);
        
        // Compute stats for simulation baseline
        const stats = extractBaselineStats(formatted);
        setBaselineStats(stats);
        
        // Run initial clustering
        runClustering(formatted, clusterK, selectedFeatures, stats);
      } catch (err) {
        console.error("Failed to load baseline CSV, using default simulator baseline.", err);
        // Fallback to synthetic weekday
        setScenario('normal_weekday');
        handleScenarioSwitch('normal_weekday', numSamples, defaultBaselineStats);
      } finally {
        setIsLoading(false);
      }
    }
    loadInitialData();
  }, []);

  // 2. Scenario switches
  useEffect(() => {
    if (isLoading) return;
    handleScenarioSwitch(scenario, numSamples, baselineStats);
  }, [scenario, numSamples]);

  const handleScenarioSwitch = (selectedScenario: string, count: number, stats: BaselineStats) => {
    setIsCalculating(true);
    let dataset: TrafficFrame[] = [];

    if (selectedScenario === 'real_dataset') {
      dataset = realDataset;
    } else if (selectedScenario === 'custom_upload') {
      // Retain activeDataset uploaded by user
      setIsCalculating(false);
      return;
    } else {
      // Simulate
      dataset = generateScenario(selectedScenario, count, stats);
    }

    setActiveDataset(dataset);
    runClustering(dataset, clusterK, selectedFeatures, stats);
  };

  // 3. Main clustering runner
  const runClustering = (
    dataset: TrafficFrame[], 
    k: number, 
    features: string[], 
    stats: BaselineStats
  ) => {
    if (dataset.length === 0) return;
    setIsCalculating(true);

    setTimeout(() => { // Small timeout to allow spinner to show
      try {
        const result = runClusteringPipeline(dataset, features, k);
        setLabels(result.labels);
        setCentroids(result.unscaledCentroids);

        // Generate heuristic labels
        const speedMean = stats['Avg_Speed_kmh']?.mean || 45;
        const volMean = stats['Total_Vehicles']?.mean || 15;
        const dynamicLabels = getClusterLabels(result.unscaledCentroids, speedMean, volMean);
        setClusterLabels(dynamicLabels);
      } catch (err) {
        console.error(err);
      } finally {
        setIsCalculating(false);
      }
    }, 50);
  };

  const handleExecuteClustering = () => {
    runClustering(activeDataset, clusterK, selectedFeatures, baselineStats);
  };

  // 4. Elbow Evaluation runner
  const handleRunElbow = () => {
    if (activeDataset.length === 0) return;
    setIsCalculating(true);
    
    setTimeout(() => {
      try {
        const sweep = runEvaluationSweep(activeDataset, selectedFeatures, 8);
        setElbowData(sweep.elbowData);
        setSilhouetteData(sweep.silhouetteData);
        
        // Pick best K based on silhouette score
        const ks = Object.keys(sweep.silhouetteData).map(Number);
        if (ks.length > 0) {
          const bestK = ks.reduce((a, b) => sweep.silhouetteData[a] > sweep.silhouetteData[b] ? a : b);
          setClusterK(bestK);
          // Run clustering on best K
          runClustering(activeDataset, bestK, selectedFeatures, baselineStats);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsCalculating(false);
      }
    }, 50);
  };

  // 5. Handle custom CSV uploads
  const handleUploadCSV = (uploadedData: TrafficFrame[]) => {
    setActiveDataset(uploadedData);
    const newStats = extractBaselineStats(uploadedData);
    setBaselineStats(newStats);
    runClustering(uploadedData, clusterK, selectedFeatures, newStats);
  };

  // 6. Export labeled CSV
  const handleExportData = () => {
    const exported = activeDataset.map((row, idx) => ({
      ...row,
      Cluster: labels[idx],
      Cluster_Label: clusterLabels[labels[idx]] || `Cluster ${labels[idx]}`
    }));
    exportToCSV(exported, `traffic_clustering_${scenario}_k${clusterK}.csv`);
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: '16px' }}>
        <RefreshCw className="animate-spin" size={40} style={{ color: 'var(--accent-purple)' }} />
        <h3 className="h-outfit" style={{ margin: 0, fontSize: '18px', color: 'var(--text-secondary)' }}>Loading Traffic Datasets...</h3>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Sidebar Controls */}
      <SidebarControls
        scenario={scenario}
        setScenario={setScenario}
        numSamples={numSamples}
        setNumSamples={setNumSamples}
        clusterK={clusterK}
        setClusterK={setClusterK}
        selectedFeatures={selectedFeatures}
        setSelectedFeatures={setSelectedFeatures}
        onRunClustering={handleExecuteClustering}
        onRunElbow={handleRunElbow}
        onExportData={handleExportData}
        onUploadCSV={handleUploadCSV}
        isCalculating={isCalculating}
        hasElbowData={!!elbowData}
      />

      {/* Main Panel Content */}
      <main style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '32px', overflowY: 'auto', boxSizing: 'border-box' }}>
        {/* Header Title */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 className="h-outfit animate-fade-in" style={{ margin: '0 0 4px 0', fontSize: '28px', color: 'var(--text-primary)' }}>
              Interactive Clustering Dashboard
            </h1>
            <p className="animate-fade-in" style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span className="flex h-2 w-2 relative" style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-emerald)', marginRight: '6px' }}></span>
              Source: <strong style={{ color: 'var(--text-primary)', textTransform: 'capitalize' }}>{scenario.replace(/_/g, ' ')}</strong>
            </p>
          </div>
          {isCalculating && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-purple)', fontSize: '14px', fontWeight: 500 }}>
              <RefreshCw size={16} className="animate-spin" />
              Calculating Model...
            </div>
          )}
        </header>

        {/* Indicators Row */}
        <MetricCards data={activeDataset} />

        {/* Visual Charts Section */}
        {activeDataset.length > 0 && labels.length > 0 && (
          <Visualizations
            data={activeDataset}
            labels={labels}
            clusterLabels={clusterLabels}
            centroids={centroids}
            selectedFeatures={selectedFeatures}
            elbowData={elbowData}
            silhouetteData={silhouetteData}
            clusterK={clusterK}
          />
        )}

        {/* Detailed Cluster Profiles Table */}
        {activeDataset.length > 0 && labels.length > 0 && (
          <ClusterTable
            data={activeDataset}
            labels={labels}
            clusterLabels={clusterLabels}
            clusterK={clusterK}
          />
        )}
      </main>
    </div>
  );
}

export default App;
