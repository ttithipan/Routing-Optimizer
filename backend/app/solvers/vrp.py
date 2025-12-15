# app/solvers/vrp.py
from ortools.constraint_solver import routing_enums_pb2
from ortools.constraint_solver import pywrapcp
import numpy as np
import time

def solve_vrp(distance_matrix, demands, vehicle_capacities, num_vehicles, depot_index=0):
    """
    Solves CVRP (Capacitated Vehicle Routing Problem).
    
    :param distance_matrix: Numpy array of distances (meters).
    :param demands: List of integers (load required at each location). Depot usually has 0 demand.
    :param vehicle_capacities: List of integers (capacity of each vehicle).
    :param num_vehicles: Integer.
    :param depot_index: Index of the depot in the matrix (usually 0).
    """

    # 1. Create the Routing Index Manager
    # This maps the solver's internal indices to your matrix indices.
    time_start = time.time()
    manager = pywrapcp.RoutingIndexManager(
        len(distance_matrix), 
        num_vehicles, 
        depot_index
    )

    # 2. Create Routing Model
    routing = pywrapcp.RoutingModel(manager)

    # 3. Create and Register Transit Callback (Distance)
    def distance_callback(from_index, to_index):
        # Convert from routing variable Index to matrix NodeIndex
        from_node = manager.IndexToNode(from_index)
        to_node = manager.IndexToNode(to_index)
        return distance_matrix[from_node][to_node]

    transit_callback_index = routing.RegisterTransitCallback(distance_callback)

    # 4. Define Cost of Each Arc
    routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

    # 5. Add Capacity Constraint
    def demand_callback(from_index):
        # Returns the demand of the node
        from_node = manager.IndexToNode(from_index)
        return demands[from_node]

    demand_callback_index = routing.RegisterUnaryTransitCallback(demand_callback)
    
    routing.AddDimensionWithVehicleCapacity(
        demand_callback_index,
        0,  # null capacity slack
        vehicle_capacities,  # vehicle maximum capacities
        True,  # start cumul to zero
        "Capacity"
    )

    # 6. Set Search Parameters (Heuristics)
    search_parameters = pywrapcp.DefaultRoutingSearchParameters()
    # PATH_CHEAPEST_ARC is a good "first solution" strategy for VRP
    search_parameters.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )
    # GUIDED_LOCAL_SEARCH helps escape local minima to find better routes
    search_parameters.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    search_parameters.time_limit.seconds = 5  # Stop after 5 seconds

    # 7. Solve
    result = routing.SolveWithParameters(search_parameters)

    # 8. Extract Solution
    if result:
        routes = []
        total_distance = 0
        
        for vehicle_id in range(num_vehicles):
            index = routing.Start(vehicle_id)
            route = []
            route_distance = 0
            route_load = 0
            
            while not routing.IsEnd(index):
                node_index = manager.IndexToNode(index)
                route_load += demands[node_index]
                route.append(node_index)
                
                previous_index = index
                index = result.Value(routing.NextVar(index))
                route_distance += routing.GetArcCostForVehicle(previous_index, index, vehicle_id)

            # Add the last node (Depot) to complete the loop
            node_index = manager.IndexToNode(index)
            route.append(node_index)
            
            # Only record if vehicle actually moved
            if len(route) > 2: # >2 means Start -> Node -> End
                routes.append({
                    "vehicle_id": vehicle_id,
                    "route": route, # List of matrix indices [0, 5, 2, 0]
                    "distance_meters": route_distance,
                    "load": route_load
                })
                total_distance += route_distance
        end_time = time.time()
        computation_time = end_time - time_start
        return {
            "status": "optimal",
            "total_distance": total_distance,
            "routes": routes,
            "computation_time": computation_time
        }
    else:
        return {"status": "failed", "message": "No solution found"}