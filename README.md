# Web-Optimizer: Logistic Optimization Platform
Demo P-median:
![P-Median Demo](assets/demo-p-median.png)
Demo VRP:
![VRP Demo](assets/demo-vrp.png)
A full-stack web application for solving logistic optimization problems (P-Median, VRP) using real-world road network data.

**Key Features:**
* **Real-World Routing:** Uses a self-hosted OSRM engine for accurate drive times and distances.
* **Solvers:**
    * **P-Median:** Optimal facility location selection.
    * **VRP:** Vehicle Routing Problem (Capacitated).
* **Interactive Visualization:** React-based map with directional routes, facility coloring, and "snap-to-road" feedback.

---

## 🏗️ Architecture

* **Backend:** Python (FastAPI, NumPy, Google OR-Tools)
* **Frontend:** React (Vite, Leaflet, Axios)
* **Routing Engine:** OSRM (Open Source Routing Machine) running via Docker.

---

## 🚀 Prerequisites

1.  **Docker Desktop** (for the routing engine).
2.  **Python 3.10+** (for the API).
3.  **Node.js 18+** (for the Frontend).

---

## 🛠️ Installation Guide

### Phase 1: The Routing Engine (OSRM)
*This is the most critical step. You must "build" the map graph before running the server.*

1.  **Download Map Data:**
    * Go to [Geofabrik](https://download.geofabrik.de/asia/thailand.html) (or your desired region).
    * Download the `.osm.pbf` file (e.g., `thailand-latest.osm.pbf`).
    * Place it inside the `backend/osrm/osrm_data/` folder.

2.  **Navigate to the OSRM folder:**
    ```powershell
    cd backend/osrm
    ```

3.  **Process the Map (Run these commands in order):**
    ```powershell
    # 1. Extract (Reads the raw map)
    docker run -t -v "${PWD}/osrm_data:/data" osrm/osrm-backend osrm-extract -p /opt/car.lua /data/thailand-latest.osm.pbf

    # 2. Partition (Splits into chunks)
    docker run -t -v "${PWD}/osrm_data:/data" osrm/osrm-backend osrm-partition /data/thailand-latest.osrm

    # 3. Customize (Calculates weights/speeds)
    docker run -t -v "${PWD}/osrm_data:/data" osrm/osrm-backend osrm-customize /data/thailand-latest.osrm
    ```

4.  **Start the Server:**
    ```powershell
    docker run -d -p 5000:5000 -v "${PWD}/osrm_data:/data" --name osrm-server osrm/osrm-backend osrm-routed --algorithm mld /data/thailand-latest.osrm
    ```
    * *Verify:* Open `http://localhost:5000` in your browser.

---

### Phase 2: The Backend (FastAPI)

1.  Navigate to the backend folder:
    ```bash
    cd backend
    ```

2.  Create and activate the Virtual Environment:
    ```bash
    python -m venv venv
    
    # Windows
    .\venv\Scripts\Activate.ps1
    # Mac/Linux
    source venv/bin/activate
    ```

3.  Install Dependencies:
    ```bash
    pip install fastapi uvicorn pandas numpy ortools requests python-multipart
    ```

4.  Run the API:
    ```bash
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
    ```
    * *Swagger UI:* `http://localhost:8000/docs`

---

### Phase 3: The Frontend (React + Vite)

1.  Navigate to the frontend folder:
    ```bash
    cd frontend
    ```

2.  Install Libraries:
    ```bash
    npm install
    ```
    *(Note: This installs React, Leaflet, Axios, and leaflet-polylinedecorator)*

3.  Run the Development Server:
    ```bash
    npm run dev
    ```
    * *Access App:* `http://localhost:5173`

---

## 🧪 Usage

1.  Ensure all 3 terminals are running (Docker, Backend, Frontend).
2.  Open the Frontend URL (`http://localhost:5173`).
3.  Click **"Run Optimization"** (uses default test data) or modify `App.jsx` to inject custom coordinates.
4.  View the map:
    * **Green House:** Warehouse/Depot.
    * **Blue Pin:** Customer.
    * **Arrows:** Direction of travel.
    * **Colors:** Different routes are color-coded.

---

## 📂 Project Structure

```text
Web-Optimizer/
├── backend/               # FastAPI Server
│   ├── app/
│   │   ├── main.py        # API Endpoints
│   │   ├── services/      # Matrix & Geocoding Logic
│   │   └── solvers/       # OR-Tools Algorithms (P-Median, VRP)
│   ├── osrm/
│   │   └── osrm_data/     # Map Files (.osm.pbf and generated graphs)
│   └── venv/
├── frontend/              # React App
│   ├── src/
│   │   ├── OptimizationMap.jsx  # Leaflet Visualization
│   │   └── App.jsx        # Main UI
└── README.md
```

## 🔗 References & Credits

This project relies on these excellent open-source libraries:

* **Routing Engine:** [OSRM Backend](https://github.com/Project-OSRM/osrm-backend) - High-performance routing engine for shortest paths in road networks.
* **Optimization Solver:** [Google OR-Tools](https://github.com/google/or-tools) - Software suite for combinatorial optimization (VRP, TSP, etc.).