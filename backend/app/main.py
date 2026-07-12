from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import numpy as np
from dotenv import load_dotenv

load_dotenv()  # Load .env file from current directory


# Import your modules
from app.solvers.p_median import solve_p_median
from app.solvers.p_median import parallel_p_sweep
from app.solvers.vrp import solve_vrp
from app.services.get_matrix import get_distance_matrix, get_route_shape

app = FastAPI()

origins = [
    "http://localhost:5173",      # Vite's default port
    "http://127.0.0.1:5173",      # Alternative localhost
    "http://localhost:3000",      # Common React port
    "http://127.0.0.1:3000",      # Alternative React localhost
    "http://localhost:8000",      # FastAPI default port
    "http://127.0.0.1:8000",      # Alternative FastAPI localhost
    "https://routing.shoveitin.me",
    "http://routing.shoveitin.me",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,        # List of allowed frontends
    allow_credentials=True,
    allow_methods=["*"],          # Allow all methods (POST, GET, PUT, etc.)
    allow_headers=["*"],          # Allow all headers
)

# 1. Define the Input Format
class Location(BaseModel):
    id: str
    lng: float  # Longitude
    lat: float  # Latitude
    demand: int = 0  # Default demand is 0

class OptimizationRequest(BaseModel):
    customers: List[Location]
    facilities: List[Location]
    p: int

class SweepRequest(BaseModel):
    customers: List[Location]
    facilities: List[Location]
    sweepStart: int
    sweepEnd: int

# p-median endpoint
@app.post("/optimize/p-median/gps")
async def optimize(data: OptimizationRequest):
    """
    1. Receives Lat/Lon coordinates.
    2. Asks OSRM for the drive-time matrix.
    3. Solves P-Median.
    4. Returns the result.
    """
    
    # Step A: Get the Matrix from Docker
    print(f"Fetching matrix for {len(data.customers)} customers and {len(data.facilities)} facilities...")
    
    # Convert Pydantic models to simple dicts for our helper function
    cust_dicts = [c.dict() for c in data.customers]
    fac_dicts = [f.dict() for f in data.facilities]
    
    matrix = get_distance_matrix(origins=cust_dicts, destinations=fac_dicts)
    
    if matrix is None:
        raise HTTPException(status_code=500, detail="Could not connect to Routing Service. Is ORS_API_KEY set?")

    # Step B: Convert to NumPy for the Solver
    # OSRM returns a list of lists, which fits perfectly into NumPy
    cost_matrix = np.array(matrix)

    # Step C: Run the Solver
    result = solve_p_median(cost_matrix, data.p)
    
    if not result or result['status'] != 'optimal':
        return {"status": "failed", "message": "Solver could not find solution"}

    # Step D: Format Output WITH SHAPES
    open_sites = [data.facilities[i].id for i in result['open_facilities']]
    assignments = []
    
    for cust_idx, fac_idx in result['assignments'].items():
        customer = data.customers[cust_idx]
        facility = data.facilities[fac_idx]
        
        # Fetch the visual path for this assignment
        # (Note: Doing this in a loop is slow for 1000s of points, 
        # but fine for small demos. For production, fetch continuously.)
        route_geometry = get_route_shape(
            origin={"lng": customer.lng, "lat": customer.lat},
            destination={"lng": facility.lng, "lat": facility.lat}
        )
        
        assignments.append({
            "customer_id": customer.id,
            "assigned_facility_id": facility.id,
            "drive_distance_meters": matrix[cust_idx][fac_idx],
            "route_geometry": route_geometry
        })

    return {
        "status": "optimal",
        "total_distance": result['total_distance'],
        "open_facilities": open_sites,
        "assignments": assignments,
        "computation_time": result['computation_time']
    }

#p-median sweep endpoint
@app.post("/optimize/p-median/gps-sweep")
async def optimize_sweep(data: SweepRequest):
    """
    1. Generates a list of P values from start to end.
    2. Fetches the OSRM matrix (once).
    3. Runs the P-Median solver for all P values in parallel.
    4. Returns a list of results: [{p: 1, cost: 1000}, {p: 2, cost: 800}...]
    """
    # Validation
    if data.sweepStart < 1:
        raise HTTPException(status_code=400, detail="Sweep start must be >= 1")
    if data.sweepEnd > len(data.facilities):
        raise HTTPException(status_code=400, detail="Sweep end cannot exceed number of facilities")
    if data.sweepStart > data.sweepEnd:
        raise HTTPException(status_code=400, detail="Start value cannot be greater than End value")

    # Step A: Get the Matrix
    print(f"Fetching matrix for Sweep ({data.sweepStart}-{data.sweepEnd})...")
    cust_dicts = [c.dict() for c in data.customers]
    fac_dicts = [f.dict() for f in data.facilities]
    
    matrix = get_distance_matrix(origins=cust_dicts, destinations=fac_dicts)
    
    if matrix is None:
        raise HTTPException(status_code=500, detail="Could not connect to Routing Service. Is ORS_API_KEY set?")

    cost_matrix = np.array(matrix)

    # Step B: Prepare P values
    # Python's range is exclusive at the end, so we add +1
    p_values = list(range(data.sweepStart, data.sweepEnd + 1))

    # Step C: Run Parallel Sweep
    # Assuming parallel_p_sweep returns a list of results like: [(p, cost), (p, cost)...]
    # or a dictionary. I will adapt the output format below.
    try:
        results = parallel_p_sweep(cost_matrix, p_values)
    except Exception as e:
        print(f"Solver Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

    # Step D: Format Output
    # We return a clean list for the frontend chart
    formatted_results = []
    time_taken = results.pop('computation_time', None) 
    
    for p in results:
        formatted_results.append({
            "p": p,  # The key (1, 2, 3...) acts as 'p'
            "total_distance": results[p]['total_distance'], 
            "status": results[p]['status']
        })

    return {
        "status": "success",
        "sweep_data": formatted_results,
        "computation_time_seconds": time_taken
    }

# vrp endpoint
class VRPRequest(BaseModel):
    facility: Location
    customers: List[Location]
    n_vehicles: int
    vehicle_capacity: int

@app.post("/optimize/vrp/gps")
async def optimize_vrp(data: VRPRequest):
    """
    1. Combines Depot + Customers into one list (Nodes).
    2. Fetches OSRM Matrix for all nodes.
    3. Solves CVRP.
    4. Returns Routes with shapes.
    """

    # Step A: Prepare Nodes (Depot is always Index 0)
    all_locations = [data.facility] + data.customers
    
    all_demands = [0] + [c.demand for c in data.customers]
    # -------------------

    print(f"Fetching VRP matrix for {len(all_locations)} locations...")

    # Step B: Get Matrix
    # Ensure your Location model fields match what get_distance_matrix expects.
    # Based on your payload, you have lat/lng. 
    # If your internal logic uses x/y, make sure to map them.
    loc_dicts = [{"lat": l.lat, "lng": l.lng} for l in all_locations]
    
    matrix = get_distance_matrix(origins=loc_dicts, destinations=loc_dicts)


    if matrix is None:
        raise HTTPException(status_code=500, detail="Could not connect to Routing Service. Is ORS_API_KEY set?")

    # Step C: Solve
    capacities = [data.vehicle_capacity] * data.n_vehicles
    
    result = solve_vrp(
        distance_matrix=matrix,
        demands=all_demands,
        vehicle_capacities=capacities,
        num_vehicles=data.n_vehicles,
        depot_index=0
    )

    if result['status'] != 'optimal':
         return result

    # Step D: Format Output with Shapes
    formatted_routes = []
    
    for route_info in result['routes']:
        full_route_coords = []
        indices = route_info['route']
        
        # Loop through indices to build geometry
        for i in range(len(indices) - 1):
            from_idx = indices[i]
            to_idx = indices[i+1]
            
            origin = all_locations[from_idx]
            dest = all_locations[to_idx]
            
            # Helper to fetch shape (ensure keys match your payload/OSRM function)
            shape = get_route_shape(
                origin={"lat": origin.lat, "lng": origin.lng},
                destination={"lat": dest.lat, "lng": dest.lng}
            )
            
            if shape and 'coordinates' in shape:
                full_route_coords.extend(shape['coordinates'])

        formatted_routes.append({
            "vehicle_id": route_info['vehicle_id'],
            "distance_meters": route_info['distance_meters'],
            "load": route_info['load'],
            "stops": [all_locations[i].id for i in indices],
            "route_geometry": {
                "type": "LineString",
                "coordinates": full_route_coords
            }
        })

    return {
        "status": "optimal",
        "total_distance": result['total_distance'],
        "vehicles_used": len(formatted_routes),
        "routes": formatted_routes,
        "computation_time": result['computation_time']
    }