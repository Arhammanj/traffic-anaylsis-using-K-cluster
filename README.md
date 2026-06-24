# Traffic Analysis Clustering Core System

This is the core analysis engine for the Traffic Analysis Clustering project. It uses K-Means clustering to identify and categorize traffic patterns from vehicle count and speed datasets. It also includes a scenario simulator to model traffic behavior during events such as peak congestion, rainy weather, or freight-heavy traffic.

## Project Structure

```
Traffic analysis using K cluster/
├── archive (8)/                      # Dataset folder
│   ├── vehicle_data_with_speed (2).csv
│   └── scaled_vehicle_data.csv
├── core/                             # Core Python package
│   ├── __init__.py                   # Package initialization
│   ├── preprocessor.py               # Data loading, cleaning, and scaling
│   ├── clustering.py                 # K-Means clustering logic & optimal K search
│   ├── scenario_generator.py         # Synthetic traffic scenario generator
│   └── visualizer.py                 # Matplotlib/Seaborn visualization engine
├── main.py                           # CLI entry point to run analysis & simulation
├── requirements.txt                  # Python dependencies
└── README.md                         # Documentation
```

## Installation

Ensure you have Python 3.8+ installed. Install dependencies using:

```bash
pip install -r requirements.txt
```

## Usage

You can run the engine via the command line through `main.py`.

### 1. Analyze and Cluster Existing Dataset
To cluster the real traffic dataset using automatic detection of optimal $K$:
```bash
python main.py --dataset "archive (8)/vehicle_data_with_speed (2).csv"
```

To specify a fixed number of clusters, say $K=3$:
```bash
python main.py --dataset "archive (8)/vehicle_data_with_speed (2).csv" --k 3
```

### 2. Evaluate Optimal Number of Clusters
To run both Elbow Method and Silhouette analysis and save metrics charts:
```bash
python main.py --dataset "archive (8)/vehicle_data_with_speed (2).csv" --find-k
```

### 3. Generate Traffic Scenarios
To generate a synthetic traffic scenario (e.g. `peak_congestion`) and run clustering on it:
```bash
python main.py --generate-scenario peak_congestion --num-samples 600 --save-generated outputs/simulated_peak.csv
```

Available scenarios:
- `peak_congestion`: Simulates high volume, slow speeds, and high bus/car counts.
- `rainy_day`: Simulates moderate volume, slow speeds, low 2-wheeler count.
- `normal_weekday`: Simulates bimodal commute traffic (morning and evening peaks).
- `weekend_freeflow`: Simulates lower volume, faster speeds, high 2-wheelers.
- `heavy_freight`: Simulates freight/truck-dominant traffic.

## Outputs

All outputs are saved to the `outputs/` directory by default:
- `labeled_traffic_data.csv`: The input dataset appended with `Cluster` and `Cluster_Label` columns.
- `cluster_profiles.csv`: Summary statistics (means, proportions) of each cluster.
- `clustering_metrics.png`: Elbow curve and Silhouette score plots.
- `cluster_scatter.png`: Scatter plot showing clusters on Volume vs. Speed.
- `vehicle_composition.png`: Stacked bar chart showing vehicle class ratios for each cluster.
- `speed_distributions.png`: KDE plot showing speed distribution across clusters.
