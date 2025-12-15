import numpy as np
import os

def import_mock_data(mock_data_path):
    if not os.path.exists(mock_data_path):
        raise FileNotFoundError(f"File not found: {mock_data_path}")

    try:
        # 1. dtype=float: Try to turn EVERYTHING into a number.
        #    - Numbers ("15") become 15.0
        #    - Text ("Customer_01") fails and becomes 'nan' (Not a Number)
        # 2. filling_values=0: If a value is missing (e.g. "15,,30"), treat it as 0.
        raw_data = np.genfromtxt(mock_data_path, delimiter=',', skip_header=5, dtype=float, filling_values=0)

        # Handle edge case: empty file
        if raw_data.size == 0:
            return None

        # Ensure data is 2D (prevents errors if the file only has 1 row)
        raw_data = np.atleast_2d(raw_data)

        # FLEXIBLE SLICING:
        # [:, 1:] means "All rows, and columns from index 1 to the end"
        # We discard index 0 (the text/names column) here.
        clean_data = raw_data[:, 1:]
        
        return clean_data

    except Exception as e:
        print(f"Error reading data: {e}")
        return None