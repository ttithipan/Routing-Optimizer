import os
import requests
from typing import List

# OpenRouteService API - get free key at https://openrouteservice.org/
ORS_API_KEY = os.environ.get("ORS_API_KEY", "")
ORS_BASE_URL = "https://api.openrouteservice.org"

def get_distance_matrix(origins: List[dict], destinations: List[dict] = None, tolerance_meters: int = 99999999):
    """
    Fetches drive-time distance matrix from OpenRouteService.
    """
    if not ORS_API_KEY:
        print("ERROR: ORS_API_KEY environment variable not set!")
        return None

    # Prepare coordinates in [[lng, lat], ...] format
    origin_coords = [[loc['lng'], loc['lat']] for loc in origins]

    if destinations is None:
        # VRP Case: square matrix of all origins
        locations = origin_coords
        sources = list(range(len(origin_coords)))
        destinations_idx = sources
    else:
        # P-Median Case: origins → destinations
        dest_coords = [[loc['lng'], loc['lat']] for loc in destinations]
        locations = origin_coords + dest_coords
        sources = list(range(len(origin_coords)))
        destinations_idx = list(range(len(origin_coords), len(origin_coords) + len(dest_coords)))

    url = f"{ORS_BASE_URL}/v2/matrix/driving-car"
    
    headers = {
        "Authorization": ORS_API_KEY,
        "Content-Type": "application/json"
    }

    body = {
        "locations": locations,
        "sources": sources,
        "destinations": destinations_idx,
        "metrics": ["distance"],
        "units": "m"
    }

    try:
        response = requests.post(url, json=body, headers=headers, timeout=60)
        data = response.json()

        if "error" in data:
            print(f"ORS Error: {data['error']}")
            return None

        matrix_floats = data.get('distances', [])
        if not matrix_floats:
            print("ORS returned empty matrix")
            return None

        matrix_ints = [[int(dist) if dist is not None else 999999999 for dist in row] for row in matrix_floats]
        return matrix_ints

    except Exception as e:
        print(f"ORS Connection Error: {e}")
        return None


def get_route_shape(origin: dict, destination: dict):
    """
    Fetches the detailed road path (GeoJSON) between two points from ORS.
    """
    if not ORS_API_KEY:
        print("ERROR: ORS_API_KEY environment variable not set!")
        return None

    url = f"{ORS_BASE_URL}/v2/directions/driving-car/geojson"

    headers = {
        "Authorization": ORS_API_KEY,
        "Content-Type": "application/json"
    }

    body = {
        "coordinates": [
            [origin['lng'], origin['lat']],
            [destination['lng'], destination['lat']]
        ]
    }

    try:
        response = requests.post(url, json=body, headers=headers, timeout=30)
        data = response.json()

        if "error" in data:
            print(f"ORS Route Error: {data['error']}")
            return None

        features = data.get('features', [])
        if not features:
            return None

        return features[0]['geometry']

    except Exception as e:
        print(f"ORS Route Error: {e}")
        return None
