import requests
from typing import List

OSRM_URL = "http://localhost:5000"

def get_distance_matrix(origins: List[dict], destinations: List[dict] = None, tolerance_meters: int = 99999999):
    """
    Fetches matrix from OSRM.
    tolerance_meters: Max distance to search for a road (snapping radius).
    """
    
    # 1. Prepare Coordinates
    origin_coords = [f"{loc['lng']},{loc['lat']}" for loc in origins]
    
    if destinations is None:
        # VRP Case
        all_coords = origin_coords
        sources_str = "" 
        destinations_str = ""
    else:
        # P-Median Case
        dest_coords = [f"{loc['lng']},{loc['lat']}" for loc in destinations]
        all_coords = origin_coords + dest_coords
        
        # Calculate indices
        num_origins = len(origin_coords)
        num_dests = len(dest_coords)
        
        src_indices = ";".join(map(str, range(0, num_origins)))
        dst_indices = ";".join(map(str, range(num_origins, num_origins + num_dests)))
        
        sources_str = f"&sources={src_indices}"
        destinations_str = f"&destinations={dst_indices}"

    # 2. Build "Radiuses" String (The Snapping Tolerance)
    # We must provide one radius value per coordinate.
    # If we have 10 coordinates, we need "1000;1000;1000..." (10 times)
    total_points = len(all_coords)
    radiuses_list = [str(tolerance_meters)] * total_points
    radiuses_str = "&radiuses=" + ";".join(radiuses_list)

    # 3. Build the URL
    coords_string = ";".join(all_coords)
    
    # Add radiuses_str to the URL
    request_url = (
        f"{OSRM_URL}/table/v1/driving/{coords_string}"
        f"?annotations=distance{sources_str}{destinations_str}{radiuses_str}"
    )

    # 4. Call Docker
    try:
        response = requests.get(request_url)
        data = response.json()

        if data['code'] != 'Ok':
            # This happens if a point is further than 'tolerance_meters' from any road
            print(f"OSRM Logic Error: {data['code']} - Check if points are near roads")
            return None

        matrix_floats = data['distances']
        matrix_ints = [[int(dist) for dist in row] for row in matrix_floats]
        return matrix_ints

    except Exception as e:
        print(f"Connection Error: {e}")
        return None
    
def get_route_shape(origin: dict, destination: dict):
    """
    Fetches the detailed road path (GeoJSON) between two points.
    """
    coords = f"{origin['lng']},{origin['lat']};{destination['lng']},{destination['lat']}"
    
    # We use the 'route' service, NOT 'table'
    # overview=full: returns the highest resolution path
    # geometries=geojson: returns standard GeoJSON format (easy for React)
    url = f"{OSRM_URL}/route/v1/driving/{coords}?overview=full&geometries=geojson"
    
    try:
        response = requests.get(url)
        data = response.json()
        
        if data['code'] != 'Ok':
            return None
            
        # The geometry is inside the first route
        return data['routes'][0]['geometry']
        
    except Exception:
        return None