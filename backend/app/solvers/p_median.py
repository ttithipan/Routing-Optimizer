import numpy as np
from ortools.linear_solver import pywraplp
import concurrent.futures
import time

def solve_p_median(cost_matrix: np.ndarray, p: int):
    start_time = time.time()
    solver = pywraplp.Solver.CreateSolver('SCIP')
    if not solver:
        return None

    num_customers, num_facilities = cost_matrix.shape

    # Variables
    y = [solver.BoolVar(f'y_{j}') for j in range(num_facilities)]
    x = [[solver.BoolVar(f'x_{i}_{j}') for j in range(num_facilities)] 
         for i in range(num_customers)]

    # Constraints
    solver.Add(solver.Sum(y) == p) # Open p facilities

    for i in range(num_customers):
        solver.Add(solver.Sum(x[i]) == 1) # Assign every customer

    for i in range(num_customers):
        for j in range(num_facilities):
            solver.Add(x[i][j] <= y[j]) # Link constraint

    # Objective
    objective_terms = []
    for i in range(num_customers):
        for j in range(num_facilities):
            objective_terms.append(cost_matrix[i, j] * x[i][j])
            
    solver.Minimize(solver.Sum(objective_terms))
    # Solve under a time limit of 5 seconds
    solver.set_time_limit(5000)
    status = solver.Solve()

    if status == pywraplp.Solver.OPTIMAL:
        selected_facilities = [j for j in range(num_facilities) if y[j].solution_value() > 0.5]
        assignments = {}
        for i in range(num_customers):
            for j in range(num_facilities):
                if x[i][j].solution_value() > 0.5:
                    assignments[i] = j
                    break
        end_time = time.time()
        computation_time = end_time - start_time
        return {
            "status": "optimal",
            "total_distance": solver.Objective().Value(),
            "open_facilities": selected_facilities,
            "assignments": assignments,
            "computation_time": computation_time
        }
    else:
        return {"status": "infeasible"}

def parallel_p_sweep(cost_matrix: np.ndarray, p_values: list):
    results = {}
    start_time = time.time()
    
    with concurrent.futures.ThreadPoolExecutor() as executor:
        future_to_p = {executor.submit(solve_p_median, cost_matrix, p): p for p in p_values}
        
        for future in concurrent.futures.as_completed(future_to_p):
            p = future_to_p[future]
            try:
                result = future.result()
                results[p] = result
            except Exception as exc:
                results[p] = {"status": "error", "message": str(exc)}
    
    end_time = time.time()
    results['computation_time'] = end_time - start_time
    return results