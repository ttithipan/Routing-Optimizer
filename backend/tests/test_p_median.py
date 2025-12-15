from .mock_data_importer import import_mock_data
from app.solvers.p_median import solve_p_median
import numpy as np
import argparse

def test_p_median_solver(path='tests/mock_data/mock_p_median.csv'):
    cost_matrix = import_mock_data(path)
    p = 2  # Number of facilities to open

    # Solve the p-median problem
    result = solve_p_median(cost_matrix, p)

    # Check if the result is not None
    assert result is not None, "Solver returned None"
    assert result.get("status") == "optimal", f"Solver status: {result.get('status')}"

    print("Optimal Cost:", result['total_cost'])
    print("Facility Locations:", result['open_facilities'])
    print("Customer Assignments:", result['assignments']) #Print customer: facility pairs.

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Test p-median solver with mock data.")
    parser.add_argument('--path', type=str, default='tests/mock_data/mock_p_median.csv',
                        help='Path to the mock data CSV file.')
    args = parser.parse_args()
    if args.path:
        test_p_median_solver(args.path)
    else:
        test_p_median_solver()
