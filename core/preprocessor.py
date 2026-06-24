import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler, MinMaxScaler

class TrafficPreprocessor:
    def __init__(self, scaling_method='standard'):
        """
        Initializes the traffic data preprocessor.
        
        Parameters:
        -----------
        scaling_method : str
            The method used to scale clustering features ('standard' or 'minmax').
        """
        self.scaling_method = scaling_method.lower()
        if self.scaling_method == 'standard':
            self.scaler = StandardScaler()
        elif self.scaling_method == 'minmax':
            self.scaler = MinMaxScaler()
        else:
            raise ValueError("scaling_method must be either 'standard' or 'minmax'")
        
        self.feature_columns = []
        self.is_fitted = False

    def load_data(self, filepath):
        """
        Loads the traffic dataset.
        """
        try:
            df = pd.read_csv(filepath)
            # Remove any trailing/leading spaces in column names
            df.columns = [col.strip() for col in df.columns]
            return df
        except Exception as e:
            raise IOError(f"Error loading file {filepath}: {e}")

    def compute_ratios(self, df):
        """
        Computes traffic composition ratios (e.g., proportion of cars, trucks, etc.)
        relative to the Total_Vehicles count.
        """
        df_processed = df.copy()
        
        # Identify vehicle count columns
        vehicle_cols = [
            'Car_Count', 'Truck_Count', 'Bike_Count', 'Bus_Count', 
            '2_Wheeler_Count', '3_Wheeler_Count', '4_Wheeler_Count', 
            '6_Wheeler_Count', 'Other_Vehicles'
        ]
        
        # Check which columns exist in the DataFrame
        existing_vehicle_cols = [col for col in vehicle_cols if col in df_processed.columns]
        
        # Ensure Total_Vehicles is correctly calculated or exists
        if 'Total_Vehicles' not in df_processed.columns:
            if existing_vehicle_cols:
                df_processed['Total_Vehicles'] = df_processed[existing_vehicle_cols].sum(axis=1)
            else:
                raise ValueError("Cannot find total vehicle count or individual vehicle counts in dataset.")
        
        # Compute ratios (avoiding division by zero)
        total_vehicles = df_processed['Total_Vehicles'].replace(0, np.nan)
        
        for col in existing_vehicle_cols:
            ratio_name = col.replace('_Count', '_Ratio').replace('_Vehicles', '_Ratio')
            df_processed[ratio_name] = df_processed[col] / total_vehicles
            # Fill NaNs (where total vehicles was 0) with 0.0
            df_processed[ratio_name] = df_processed[ratio_name].fillna(0.0)
            
        return df_processed

    def fit_transform(self, df, feature_columns):
        """
        Selects specified features and scales them for clustering.
        
        Parameters:
        -----------
        df : pd.DataFrame
            The preprocessed DataFrame (with ratios computed).
        feature_columns : list
            List of column names to be used as clustering features.
        
        Returns:
        --------
        np.ndarray
            The scaled feature matrix.
        """
        self.feature_columns = feature_columns
        # Ensure all feature columns exist
        missing_cols = [col for col in feature_columns if col not in df.columns]
        if missing_cols:
            raise KeyError(f"Feature columns {missing_cols} not found in the DataFrame.")
            
        X = df[feature_columns].values
        X_scaled = self.scaler.fit_transform(X)
        self.is_fitted = True
        return X_scaled

    def transform(self, df):
        """
        Transforms new data using the fitted scaler.
        """
        if not self.is_fitted:
            raise RuntimeError("Preprocessor has not been fitted yet. Call fit_transform first.")
            
        X = df[self.feature_columns].values
        return self.scaler.transform(X)

    def inverse_transform(self, X_scaled):
        """
        Converts scaled features back to original scale.
        """
        if not self.is_fitted:
            raise RuntimeError("Preprocessor has not been fitted yet.")
        return self.scaler.inverse_transform(X_scaled)
