import os
import argparse
import pandas as pd
import numpy as np
from core import TrafficPreprocessor, TrafficClusterer, TrafficScenarioGenerator, TrafficVisualizer

def run_pipeline(dataset_path, n_clusters=None, find_k=False, output_dir='outputs', features=None):
    """
    Executes the main clustering pipeline on a dataset.
    """
    print(f"\n[+] Starting Traffic Clustering Pipeline")
    print(f"    - Dataset: {dataset_path}")
    print(f"    - Output Directory: {output_dir}")
    
    os.makedirs(output_dir, exist_ok=True)
    
    # 1. Initialize modules
    preprocessor = TrafficPreprocessor(scaling_method='standard')
    clusterer = TrafficClusterer(random_state=42)
    visualizer = TrafficVisualizer(output_dir=output_dir)
    
    # 2. Load data
    try:
        raw_df = preprocessor.load_data(dataset_path)
    except Exception as e:
        print(f"[-] Error: Could not load dataset from {dataset_path}. Reason: {e}")
        return None
        
    print(f"[+] Data loaded successfully. Shape: {raw_df.shape}")
    
    # 3. Compute Ratios (composition features)
    df_with_ratios = preprocessor.compute_ratios(raw_df)
    
    # Define clustering features
    if features is None:
        features = ['Total_Vehicles', 'Avg_Speed_kmh']
    print(f"[+] Clustering features: {features}")
    
    # 4. Scale features
    try:
        X_scaled = preprocessor.fit_transform(df_with_ratios, features)
    except Exception as e:
        print(f"[-] Preprocessing error: {e}")
        return None
        
    # 5. Optional: Find optimal K (Elbow/Silhouette)
    if find_k or n_clusters is None:
        print("[+] Calculating optimal number of clusters (K) using WCSS and Silhouette Score...")
        metrics = clusterer.find_optimal_k(X_scaled, max_k=8)
        
        # Save metrics plot
        metrics_plot_path = visualizer.plot_elbow_silhouette(metrics['elbow_data'], metrics['silhouette_data'])
        print(f"[+] Clustering metrics plot saved to: {metrics_plot_path}")
        
        # Print recommendation
        best_k = max(metrics['silhouette_data'], key=metrics['silhouette_data'].get)
        print(f"[*] Suggested K (highest Silhouette Score): {best_k}")
        
        if n_clusters is None:
            n_clusters = best_k
            print(f"[+] Auto-selected K={n_clusters} for clustering.")
            
    # 6. Run Clustering
    print(f"[+] Running K-Means clustering with K={n_clusters}...")
    labels = clusterer.train_kmeans(X_scaled, n_clusters)
    
    # Add labels to dataframe
    df_with_ratios['Cluster'] = labels
    
    # 7. Generate profiles and descriptions
    profiles, cluster_labels = clusterer.get_cluster_profiles(df_with_ratios, labels, features)
    
    print("\n" + "="*80)
    print("TRAFFIC CLUSTER PROFILES")
    print("="*80)
    for cluster_id, description in cluster_labels.items():
        sub_df = df_with_ratios[df_with_ratios['Cluster'] == cluster_id]
        print(f"\nCluster {cluster_id}: {description}")
        print(f"  - Count: {len(sub_df)} samples ({len(sub_df)/len(df_with_ratios)*100:.1f}%)")
        print(f"  - Average Speed: {sub_df['Avg_Speed_kmh'].mean():.2f} km/h")
        print(f"  - Average Volume: {sub_df['Total_Vehicles'].mean():.2f} vehicles/frame")
        if 'Time_To_Cross_sec' in sub_df.columns:
            print(f"  - Average Crossing Time: {sub_df['Time_To_Cross_sec'].mean():.2f} seconds")
            
        # Top 3 vehicle ratios
        ratio_cols = [c for c in sub_df.columns if '_Ratio' in c]
        if ratio_cols:
            means = sub_df[ratio_cols].mean().sort_values(ascending=False)
            top_v = [f"{col.replace('_Ratio','')}: {means[col]*100:.1f}%" for col in means.index[:3] if means[col] > 0.01]
            print(f"  - Primary Vehicles: {', '.join(top_v)}")
            
    print("="*80)
    
    # Save profiles to CSV
    profiles_path = os.path.join(output_dir, 'cluster_profiles.csv')
    profiles.to_csv(profiles_path)
    print(f"[+] Cluster profiles saved to: {profiles_path}")
    
    # Save labeled dataset
    labeled_df_path = os.path.join(output_dir, 'labeled_traffic_data.csv')
    df_with_ratios['Cluster_Label'] = df_with_ratios['Cluster'].map(cluster_labels)
    df_with_ratios.to_csv(labeled_df_path, index=False)
    print(f"[+] Labeled traffic data saved to: {labeled_df_path}")
    
    # 8. Generate visualizations
    scatter_path = visualizer.plot_cluster_scatter(df_with_ratios, labels, cluster_labels, features[0], features[1])
    print(f"[+] Cluster scatter plot saved to: {scatter_path}")
    
    comp_path = visualizer.plot_vehicle_composition(profiles, cluster_labels)
    if comp_path:
        print(f"[+] Vehicle composition plot saved to: {comp_path}")
        
    speed_dist_path = visualizer.plot_speed_distributions(df_with_ratios, labels, cluster_labels)
    print(f"[+] Speed distribution plot saved to: {speed_dist_path}")
    
    print(f"[+] Traffic Clustering Pipeline Completed Successfully!")
    return df_with_ratios

def main():
    parser = argparse.ArgumentParser(description="Traffic Analysis Clustering Dashboard (K-Means) - Core Engine")
    
    # Input/Output paths
    parser.add_argument('--dataset', type=str, default='archive (8)/vehicle_data_with_speed (2).csv',
                        help='Path to the traffic dataset CSV file')
    parser.add_argument('--output-dir', type=str, default='outputs',
                        help='Directory to save output files and plots')
    
    # Clustering options
    parser.add_argument('--k', type=int, default=None,
                        help='Number of clusters for K-Means (if omitted, best K is suggested/used)')
    parser.add_argument('--find-k', action='store_true',
                        help='Evaluate and plot Elbow and Silhouette scores for K=1..8')
    
    # Scenario simulation options
    parser.add_argument('--generate-scenario', type=str, default=None,
                        choices=['peak_congestion', 'rainy_day', 'normal_weekday', 'weekend_freeflow', 'heavy_freight'],
                        help='Generate a synthetic traffic scenario and run clustering on it')
    parser.add_argument('--num-samples', type=int, default=500,
                        help='Number of frames/samples to generate for synthetic scenarios')
    parser.add_argument('--save-generated', type=str, default=None,
                        help='Path (CSV) to save the generated synthetic dataset')
    
    args = parser.parse_args()
    
    # Handle scenario generation if requested
    if args.generate_scenario:
        print(f"\n[+] Scenario Generation Request: '{args.generate_scenario}'")
        
        # Load baseline statistics from the real dataset if available
        baseline_df = None
        if os.path.exists(args.dataset):
            print(f"[+] Loading baseline statistics from real dataset: {args.dataset}")
            try:
                temp_preprocessor = TrafficPreprocessor()
                baseline_df = temp_preprocessor.load_data(args.dataset)
            except Exception as e:
                print(f"[-] Warning: Failed to load baseline dataset: {e}. Using default stats.")
        else:
            print(f"[-] Warning: Baseline dataset not found at {args.dataset}. Using default stats.")
            
        generator = TrafficScenarioGenerator(baseline_df=baseline_df)
        generated_df = generator.generate_scenario(args.generate_scenario, num_samples=args.num_samples, random_seed=42)
        
        print(f"[+] Generated {len(generated_df)} samples for scenario '{args.generate_scenario}'.")
        
        # Save simulated data if requested
        if args.save_generated:
            os.makedirs(os.path.dirname(os.path.abspath(args.save_generated)), exist_ok=True)
            generated_df.to_csv(args.save_generated, index=False)
            print(f"[+] Generated dataset saved to: {args.save_generated}")
            
        # Write to a temp file and cluster it
        temp_sim_path = os.path.join(args.output_dir, f'simulated_{args.generate_scenario}.csv')
        os.makedirs(args.output_dir, exist_ok=True)
        generated_df.to_csv(temp_sim_path, index=False)
        
        # Run pipeline on the generated dataset
        run_pipeline(temp_sim_path, n_clusters=args.k, find_k=args.find_k, output_dir=args.output_dir)
        
    else:
        # Run clustering pipeline on the input dataset
        run_pipeline(args.dataset, n_clusters=args.k, find_k=args.find_k, output_dir=args.output_dir)

if __name__ == '__main__':
    main()
