import numpy as np
import pandas as pd

class TrafficScenarioGenerator:
    def __init__(self, baseline_df=None):
        """
        Initializes the synthetic traffic scenario generator.
        
        Parameters:
        -----------
        baseline_df : pd.DataFrame, optional
            The real traffic dataset to extract baseline statistical profiles (mean, std) from.
            If None, default placeholder statistics will be used.
        """
        self.baseline_stats = {}
        if baseline_df is not None:
            self._extract_baseline_stats(baseline_df)
        else:
            self._set_default_stats()

    def _extract_baseline_stats(self, df):
        """
        Computes mean and std dev of all relevant columns from the real dataset.
        """
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        for col in numeric_cols:
            if col == 'Frame':
                continue
            self.baseline_stats[col] = {
                'mean': float(df[col].mean()),
                'std': float(df[col].std() if df[col].std() > 0 else 0.5)
            }

    def _set_default_stats(self):
        """
        Sets default statistics representing typical urban traffic if no baseline is provided.
        """
        default_means = {
            'Car_Count': 5.0, 'Truck_Count': 1.0, 'Bike_Count': 0.5, 'Bus_Count': 0.5,
            '2_Wheeler_Count': 2.0, '3_Wheeler_Count': 1.0, '4_Wheeler_Count': 5.5,
            '6_Wheeler_Count': 0.8, 'Other_Vehicles': 0.5,
            'Avg_Speed_kmh': 45.0, 'Time_To_Cross_sec': 5.0, 'Total_Vehicles': 15.0
        }
        for col, mean_val in default_means.items():
            self.baseline_stats[col] = {
                'mean': mean_val,
                'std': max(0.5, mean_val * 0.3)
            }

    def generate_scenario(self, scenario_type, num_samples=500, random_seed=None):
        """
        Generates synthetic traffic scenario data.
        
        Parameters:
        -----------
        scenario_type : str
            The type of scenario: 'peak_congestion', 'rainy_day', 'normal_weekday', 'weekend_freeflow', 'heavy_freight'
        num_samples : int
            Number of frames/samples to generate.
        random_seed : int, optional
            Random state seed.
            
        Returns:
        --------
        pd.DataFrame
            Generated dataset with the same columns as the baseline.
        """
        if random_seed is not None:
            np.random.seed(random_seed)
            
        scenario_type = scenario_type.lower()
        
        # Base multipliers for speed, volume, and composition
        speed_mult = 1.0
        vol_mult = 1.0
        time_to_cross_mult = 1.0
        
        # Vehicle class modifiers (adds or subtracts count parameters)
        vehicle_mods = {col: 1.0 for col in self.baseline_stats if 'Count' in col or 'Wheeler' in col or 'Other' in col}
        
        # Define scenarios
        if scenario_type == 'peak_congestion':
            # High volume, slow speeds, longer crossing times, high car/bus ratio
            speed_mult = 0.4  # Speeds drop to 40% of average
            vol_mult = 2.2    # Volume is 2.2x higher
            time_to_cross_mult = 2.8
            vehicle_mods['Car_Count'] = 2.5
            vehicle_mods['4_Wheeler_Count'] = 2.5
            vehicle_mods['Bus_Count'] = 3.0
            vehicle_mods['2_Wheeler_Count'] = 1.2
            
        elif scenario_type == 'rainy_day':
            # Reduced speeds, slightly lower volume, higher crossing times, lower 2-wheelers
            speed_mult = 0.7  # Speeds drop to 70%
            vol_mult = 0.85   # Fewer vehicles out
            time_to_cross_mult = 1.5
            vehicle_mods['2_Wheeler_Count'] = 0.2  # 2-Wheelers drop significantly
            vehicle_mods['Bike_Count'] = 0.1       # Bikes drop
            vehicle_mods['Car_Count'] = 1.3        # Cars increase slightly (taxis/cabs)
            vehicle_mods['4_Wheeler_Count'] = 1.3
            
        elif scenario_type == 'normal_weekday':
            # Simulates bimodal commute traffic (morning peak, evening peak, mid-day moderate, night low)
            # We will handle normal weekday dynamically frame-by-frame below
            pass
            
        elif scenario_type == 'weekend_freeflow':
            # Lower volume, faster speeds, low crossing times, lots of cars/2-wheelers, few trucks/buses
            speed_mult = 1.2
            vol_mult = 0.6
            time_to_cross_mult = 0.7
            vehicle_mods['Truck_Count'] = 0.2
            vehicle_mods['6_Wheeler_Count'] = 0.2
            vehicle_mods['Bus_Count'] = 0.3
            vehicle_mods['Car_Count'] = 1.1
            vehicle_mods['2_Wheeler_Count'] = 1.4
            
        elif scenario_type == 'heavy_freight':
            # High proportion of heavy vehicles (Trucks, 6-wheelers), moderate speeds, moderate volume
            speed_mult = 0.85
            vol_mult = 1.1
            time_to_cross_mult = 1.3
            vehicle_mods['Truck_Count'] = 4.0
            vehicle_mods['6_Wheeler_Count'] = 4.0
            vehicle_mods['Car_Count'] = 0.6
            vehicle_mods['2_Wheeler_Count'] = 0.4
            
        else:
            raise ValueError(f"Unknown scenario_type: {scenario_type}")

        data = []
        
        for i in range(num_samples):
            frame_data = {'Frame': i}
            
            # If normal weekday, simulate time-of-day variations (bimodal)
            if scenario_type == 'normal_weekday':
                # Map sample index to 24-hour cycle
                # Assume num_samples represents a 24-hour period (e.g. 0 to 24)
                hour = (i / num_samples) * 24.0
                
                # Double peak behavior: morning peak (hour 8-9) and evening peak (hour 17-18)
                morning_peak = np.exp(-((hour - 8.5) / 1.5) ** 2)
                evening_peak = np.exp(-((hour - 17.5) / 1.5) ** 2)
                peak_factor = morning_peak + evening_peak  # Value between 0 and ~1.2
                
                current_speed_mult = 1.1 - 0.6 * peak_factor  # Low peak speed, high night/midday speed
                current_vol_mult = 0.4 + 1.8 * peak_factor    # High peak volume, low night volume
                current_time_mult = 0.8 + 2.0 * peak_factor
                
                current_vehicle_mods = {col: 1.0 for col in vehicle_mods}
                if peak_factor > 0.5:
                    current_vehicle_mods['Car_Count'] = 1.8
                    current_vehicle_mods['Bus_Count'] = 2.0
            else:
                current_speed_mult = speed_mult
                current_vol_mult = vol_mult
                current_time_mult = time_to_cross_mult
                current_vehicle_mods = vehicle_mods
            
            # Generate speeds and crossing times (normal distribution, clipped)
            speed_mean = self.baseline_stats['Avg_Speed_kmh']['mean'] * current_speed_mult
            speed_std = self.baseline_stats['Avg_Speed_kmh']['std'] * 0.8
            speed = np.random.normal(speed_mean, speed_std)
            # Speed shouldn't fall below 5 km/h or go above 120 km/h
            frame_data['Avg_Speed_kmh'] = max(5.0, min(120.0, speed))
            
            time_mean = self.baseline_stats['Time_To_Cross_sec']['mean'] * current_time_mult
            time_std = self.baseline_stats['Time_To_Cross_sec']['std'] * 0.8
            time_cross = np.random.normal(time_mean, time_std)
            frame_data['Time_To_Cross_sec'] = max(0.1, time_cross)
            
            # Generate vehicle counts (Poisson distributions based on baseline adjusted by modifiers)
            vehicle_counts = {}
            total_calc = 0
            
            count_cols = [c for c in self.baseline_stats if c not in ['Avg_Speed_kmh', 'Time_To_Cross_sec', 'Total_Vehicles']]
            for col in count_cols:
                # Base lambda for Poisson distribution
                lambda_val = self.baseline_stats[col]['mean'] * current_vol_mult * current_vehicle_mods.get(col, 1.0)
                # Keep lambda non-negative and non-zero
                lambda_val = max(0.01, lambda_val)
                count = np.random.poisson(lambda_val)
                vehicle_counts[col] = count
                total_calc += count
                
            frame_data.update(vehicle_counts)
            
            # Ensure Total_Vehicles is the sum of calculated vehicle counts
            frame_data['Total_Vehicles'] = total_calc
            
            data.append(frame_data)
            
        generated_df = pd.DataFrame(data)
        
        # Ensure column order matches baseline
        ordered_cols = ['Frame'] + [col for col in self.baseline_stats]
        # Reorder if all columns exist, else keep generated order
        if all(c in generated_df.columns for c in ordered_cols):
            generated_df = generated_df[ordered_cols]
            
        return generated_df
