from .mock_data_importer import import_mock_data
from app.solvers.vrp import solve_vrp
import numpy as np
import argparse

def test_vrp_solver(path='tests/mock_data/mock_vrp.csv'):
    distance_matrix = import_mock_data(path)
    num_vehicles = 3  # Number of vehicles
    depot = 0        # Starting point for all vehicles
    max_distance_per_vehicle = 1000  # Maximum distance a vehicle can travel

    # Solve the VRP
    result = solve_vrp(distance_matrix, num_vehicles, max_distance_per_vehicle, depot)

    # Check if the result is not None
    assert result is not None, "Solver returned None"
    assert "routes" in result, "No routes found in the result"

    print("Total Distance:", result['total_distance'])
    print("Routes:", result['routes'])  # Print the routes for each vehicle

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Test VRP solver with mock data.")
    parser.add_argument('--path', type=str, default='tests/mock_data/mock_vrp.csv',
                        help='Path to the mock data CSV file.')
    args = parser.parse_args()
    if args.path:
        test_vrp_solver(args.path)
    else:
        test_vrp_solver()
