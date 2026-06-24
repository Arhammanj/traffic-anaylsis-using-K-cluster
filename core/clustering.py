import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

class TrafficClusterer:
    def __init__(self, random_state=42):
        """
        Initializes the traffic clustering engine.
        """
        self.random_state = random_state
        self.kmeans_models = {}
        self.optimal_k = None

    def find_optimal_k(self, X_scaled, max_k=10):
        """
        Calculates WCSS (inertia) and silhouette scores for K ranging from 1 to max_k
        to help determine the optimal number of clusters.
        
        Returns:
        --------
        dict: containing:
            'elbow_data': dict of K -> WCSS
            'silhouette_data': dict of K -> silhouette_score
        """
        wcss = {}
        silhouette_scores = {}
        
        # Calculate WCSS for Elbow Method (starts at K=1)
        for k in range(1, max_k + 1):
            kmeans = KMeans(n_clusters=k, random_state=self.random_state, n_init=10)
            kmeans.fit(X_scaled)
            wcss[k] = float(kmeans.inertia_)
            self.kmeans_models[k] = kmeans
            
        # Calculate Silhouette Scores (starts at K=2 since Silhouette is undefined for K=1)
        for k in range(2, max_k + 1):
            labels = self.kmeans_models[k].labels_
            score = silhouette_score(X_scaled, labels)
            silhouette_scores[k] = float(score)
            
        return {
            'elbow_data': wcss,
            'silhouette_data': silhouette_scores
        }

    def train_kmeans(self, X_scaled, n_clusters):
        """
        Trains K-Means clustering on the scaled data.
        
        Parameters:
        -----------
        X_scaled : np.ndarray
            Scaled feature matrix.
        n_clusters : int
            Number of clusters.
            
        Returns:
        --------
        np.ndarray: cluster labels.
        """
        if n_clusters in self.kmeans_models:
            kmeans = self.kmeans_models[n_clusters]
        else:
            kmeans = KMeans(n_clusters=n_clusters, random_state=self.random_state, n_init=10)
            kmeans.fit(X_scaled)
            self.kmeans_models[n_clusters] = kmeans
            
        return kmeans.labels_

    def get_cluster_profiles(self, df, labels, feature_columns):
        """
        Calculates cluster centroids and characteristics on the original unscaled data.
        
        Parameters:
        -----------
        df : pd.DataFrame
            Original DataFrame containing vehicle counts and speeds.
        labels : np.ndarray
            Cluster labels from K-Means fit.
        feature_columns : list
            The features that were used for clustering.
            
        Returns:
        --------
        pd.DataFrame: Cluster profiles summarizing average metrics per cluster.
        dict: Description labels for each cluster.
        """
        df_labeled = df.copy()
        df_labeled['Cluster'] = labels
        
        # Select numeric columns for profiling
        numeric_cols = df_labeled.select_dtypes(include=[np.number]).columns.tolist()
        if 'Frame' in numeric_cols:
            numeric_cols.remove('Frame')
            
        # Calculate cluster means
        profiles = df_labeled.groupby('Cluster')[numeric_cols].mean()
        
        # Add sample count and percentage for each cluster
        counts = df_labeled['Cluster'].value_counts().sort_index()
        profiles.insert(0, 'Sample_Count', counts)
        profiles.insert(1, 'Sample_Percentage', (counts / len(df_labeled)) * 100)
        
        # Generate automatic profiles
        cluster_labels = self._generate_auto_labels(profiles)
        
        return profiles, cluster_labels

    def _generate_auto_labels(self, profiles_df):
        """
        Heuristically labels clusters based on their average speeds and total vehicles.
        """
        labels_dict = {}
        
        # Ensure we have required columns for heuristic
        has_speed = 'Avg_Speed_kmh' in profiles_df.columns
        has_total = 'Total_Vehicles' in profiles_df.columns
        
        if not (has_speed and has_total):
            # Fallback label if features don't exist
            for idx in profiles_df.index:
                labels_dict[int(idx)] = f"Cluster {idx}"
            return labels_dict
            
        # Extract speed and total vehicle means
        speed_mean = profiles_df['Avg_Speed_kmh']
        total_mean = profiles_df['Total_Vehicles']
        
        # Calculate global thresholds
        global_avg_speed = speed_mean.mean()
        global_avg_total = total_mean.mean()
        
        for idx in profiles_df.index:
            speed = speed_mean.loc[idx]
            vol = total_mean.loc[idx]
            
            # Label based on quadrants
            if speed < global_avg_speed * 0.85 and vol > global_avg_total * 1.15:
                label = "Congested / High Volume (Slow Speed)"
            elif speed > global_avg_speed * 1.15 and vol < global_avg_total * 0.85:
                label = "Free Flow / Low Volume (High Speed)"
            elif speed > global_avg_speed * 1.05 and vol > global_avg_total * 1.15:
                label = "High Volume / Fast Flowing (Peak Efficiency)"
            elif speed < global_avg_speed * 0.85 and vol < global_avg_total * 0.85:
                label = "Slow Traffic / Low Volume (Possible Road Work/Accident)"
            else:
                # Moderate/mixed cases
                label = "Moderate Mixed Traffic"
                
            # Check for vehicle class dominance if ratio columns exist
            ratio_cols = [c for c in profiles_df.columns if '_Ratio' in c]
            if ratio_cols:
                # Find the vehicle class that has a higher ratio in this cluster compared to others
                max_ratio_col = None
                max_ratio_diff = 0
                for col in ratio_cols:
                    cluster_val = profiles_df.loc[idx, col]
                    other_val_mean = profiles_df.loc[profiles_df.index != idx, col].mean()
                    diff = cluster_val - other_val_mean
                    if diff > max_ratio_diff and cluster_val > 0.15: # Significant diff and ratio
                        max_ratio_diff = diff
                        max_ratio_col = col
                
                if max_ratio_col:
                    vehicle_type = max_ratio_col.replace('_Ratio', '')
                    label += f" - {vehicle_type} Dominant"
                    
            labels_dict[int(idx)] = label
            
        return labels_dict
