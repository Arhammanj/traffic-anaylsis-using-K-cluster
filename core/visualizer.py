import os
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
import pandas as pd

class TrafficVisualizer:
    def __init__(self, output_dir='outputs'):
        """
        Initializes the visualizer and ensures the output directory exists.
        """
        self.output_dir = output_dir
        os.makedirs(self.output_dir, exist_ok=True)
        # Apply standard professional style
        sns.set_theme(style="whitegrid", palette="muted")
        plt.rcParams['figure.figsize'] = (10, 6)
        plt.rcParams['font.size'] = 11
        plt.rcParams['savefig.bbox'] = 'tight'

    def plot_elbow_silhouette(self, elbow_data, silhouette_data, filename='clustering_metrics.png'):
        """
        Plots the Elbow curve (WCSS) and Silhouette scores side-by-side.
        """
        fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(15, 6))

        # Elbow Plot
        ks_elbow = list(elbow_data.keys())
        wcss_vals = list(elbow_data.values())
        ax1.plot(ks_elbow, wcss_vals, 'o-', linewidth=2, markersize=8, color='#1f77b4')
        ax1.set_title('Elbow Method (WCSS vs. K)', fontsize=14, fontweight='bold', pad=15)
        ax1.set_xlabel('Number of Clusters (K)', fontsize=12)
        ax1.set_ylabel('Within-Cluster Sum of Squares (WCSS)', fontsize=12)
        ax1.set_xticks(ks_elbow)
        ax1.grid(True, linestyle='--', alpha=0.7)

        # Silhouette Plot
        ks_sil = list(silhouette_data.keys())
        sil_vals = list(silhouette_data.values())
        ax2.plot(ks_sil, sil_vals, 's-', linewidth=2, markersize=8, color='#ff7f0e')
        ax2.set_title('Silhouette Analysis vs. K', fontsize=14, fontweight='bold', pad=15)
        ax2.set_xlabel('Number of Clusters (K)', fontsize=12)
        ax2.set_ylabel('Silhouette Score', fontsize=12)
        ax2.set_xticks(ks_sil)
        ax2.grid(True, linestyle='--', alpha=0.7)
        
        # Highlight best silhouette score if K > 1
        if sil_vals:
            best_idx = np.argmax(sil_vals)
            best_k = ks_sil[best_idx]
            best_score = sil_vals[best_idx]
            ax2.annotate(f'Optimal K={best_k}\nScore={best_score:.3f}', 
                         xy=(best_k, best_score), 
                         xytext=(best_k + 0.5, best_score - 0.05),
                         arrowprops=dict(facecolor='black', shrink=0.05, width=1, headwidth=6))

        plt.tight_layout()
        save_path = os.path.join(self.output_dir, filename)
        plt.savefig(save_path, dpi=300)
        plt.close()
        return save_path

    def plot_cluster_scatter(self, df, labels, cluster_labels, feature_x='Total_Vehicles', feature_y='Avg_Speed_kmh', filename='cluster_scatter.png'):
        """
        Plots a scatter plot of two features (usually Total Vehicles vs. Avg Speed) colored by cluster.
        """
        df_plot = df.copy()
        df_plot['Cluster'] = labels
        # Map labels to human-readable names
        df_plot['Cluster_Label'] = df_plot['Cluster'].map(cluster_labels)

        plt.figure(figsize=(11, 7))
        
        # Custom elegant color palette
        unique_labels = sorted(df_plot['Cluster_Label'].unique())
        palette = sns.color_palette("husl", len(unique_labels))

        # Scatter plot
        sns.scatterplot(
            data=df_plot,
            x=feature_x,
            y=feature_y,
            hue='Cluster_Label',
            palette=palette,
            alpha=0.7,
            edgecolor='w',
            s=60
        )
        
        # Calculate and plot centroids on original scale
        for cluster_id, label_name in cluster_labels.items():
            cluster_subset = df_plot[df_plot['Cluster'] == cluster_id]
            centroid_x = cluster_subset[feature_x].mean()
            centroid_y = cluster_subset[feature_y].mean()
            
            plt.scatter(
                centroid_x, centroid_y, 
                color='black', marker='X', s=250, edgecolor='white', linewidth=2,
                label='Centroid' if cluster_id == 0 else "" # Show centroid in legend once
            )
            
            # Label the centroids
            plt.annotate(
                f"Cluster {cluster_id}",
                xy=(centroid_x, centroid_y),
                xytext=(5, 5),
                textcoords='offset points',
                fontweight='bold',
                bbox=dict(boxstyle='round,pad=0.3', fc='white', alpha=0.8, ec='gray', lw=0.5)
            )

        plt.title(f'Traffic Clusters ({feature_x} vs. {feature_y})', fontsize=15, fontweight='bold', pad=15)
        plt.xlabel(feature_x.replace('_', ' '), fontsize=12)
        plt.ylabel(feature_y.replace('_', ' ') + ' (km/h)' if 'Speed' in feature_y else feature_y.replace('_', ' '), fontsize=12)
        plt.legend(title='Traffic Patterns', bbox_to_anchor=(1.05, 1), loc='upper left')
        
        save_path = os.path.join(self.output_dir, filename)
        plt.savefig(save_path, dpi=300)
        plt.close()
        return save_path

    def plot_vehicle_composition(self, profiles_df, cluster_labels, filename='vehicle_composition.png'):
        """
        Plots a grouped bar chart showing the composition ratios of vehicle types per cluster.
        """
        ratio_cols = [c for c in profiles_df.columns if '_Ratio' in c]
        if not ratio_cols:
            return None
            
        # Re-format columns names for cleaner labels
        clean_names = {col: col.replace('_Ratio', '').replace('_', ' ') for col in ratio_cols}
        
        # Extract subset of profile data
        composition_df = profiles_df[ratio_cols].copy()
        composition_df.rename(columns=clean_names, inplace=True)
        composition_df.index = composition_df.index.map(cluster_labels)
        
        # Plot stacked bar chart
        ax = composition_df.plot(kind='barh', stacked=True, figsize=(12, 7), colormap='tab20')
        
        plt.title('Vehicle Class Composition by Traffic Cluster', fontsize=15, fontweight='bold', pad=15)
        plt.xlabel('Composition Proportion (0.0 - 1.0)', fontsize=12)
        plt.ylabel('Traffic Cluster Pattern', fontsize=12)
        plt.legend(title='Vehicle Type', bbox_to_anchor=(1.05, 1), loc='upper left')
        plt.xlim(0, 1.0)
        
        # Annotate percentages
        for p in ax.patches:
            width = p.get_width()
            if width > 0.05: # Only label if significant portion (> 5%)
                x = p.get_x() + width / 2
                y = p.get_y() + p.get_height() / 2
                ax.text(x, y, f'{width*100:.0f}%', ha='center', va='center', color='white', fontweight='bold', fontsize=9)
                
        plt.tight_layout()
        save_path = os.path.join(self.output_dir, filename)
        plt.savefig(save_path, dpi=300)
        plt.close()
        return save_path

    def plot_speed_distributions(self, df, labels, cluster_labels, filename='speed_distributions.png'):
        """
        Plots the distribution (KDE) of average speed for each cluster.
        """
        df_plot = df.copy()
        df_plot['Cluster'] = labels
        df_plot['Cluster_Label'] = df_plot['Cluster'].map(cluster_labels)

        plt.figure(figsize=(10, 6))
        
        unique_labels = sorted(df_plot['Cluster_Label'].unique())
        palette = sns.color_palette("husl", len(unique_labels))

        # Check if we have multiple samples to run KDE
        for i, label_name in enumerate(unique_labels):
            subset = df_plot[df_plot['Cluster_Label'] == label_name]
            if len(subset) > 1:
                sns.kdeplot(
                    data=subset,
                    x='Avg_Speed_kmh',
                    fill=True,
                    alpha=0.3,
                    label=label_name,
                    color=palette[i],
                    linewidth=2
                )
            else:
                # Fallback if too few samples
                plt.hist(subset['Avg_Speed_kmh'], alpha=0.5, label=label_name, color=palette[i])

        plt.title('Vehicle Speed Distributions by Cluster', fontsize=15, fontweight='bold', pad=15)
        plt.xlabel('Average Speed (km/h)', fontsize=12)
        plt.ylabel('Density', fontsize=12)
        plt.legend(title='Traffic Patterns')
        
        save_path = os.path.join(self.output_dir, filename)
        plt.savefig(save_path, dpi=300)
        plt.close()
        return save_path
