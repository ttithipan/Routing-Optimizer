import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-polylinedecorator';
import styles from './PMedian.module.css';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';

// --- Reusing Icons from P-Median ---
const depotIcon = new L.Icon({
  iconUrl: '/marker-facility.png', 
  iconSize: [35, 35],             
  iconAnchor: [17, 35],            
  popupAnchor: [0, -35]           
});

const customerIcon = new L.Icon({
  iconUrl: '/marker-customer.png', 
  iconSize: [35, 35],              
  iconAnchor: [17, 35],            
  popupAnchor: [0, -35]
});

// Helper component to handle map clicks
const MapEvents = ({ onMapClick }) => {
  useMap().on('click', (e) => {
    onMapClick(e.latlng);
  });
  return null;
};

// --- Route with Arrows (like P-Median) ---
const RouteWithArrow = ({ positions, color, children }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !positions) return;

    const arrowPattern = {
      offset: '5%',
      repeat: '100px',
      symbol: L.Symbol.arrowHead({
        pixelSize: 12,
        polygon: false,
        pathOptions: { 
          stroke: true, 
          color: color, 
          weight: 3 
        }
      })
    };

    const decorator = L.polylineDecorator(positions, {
      patterns: [arrowPattern]
    }).addTo(map);

    return () => {
      map.removeLayer(decorator);
    };
  }, [map, positions, color]);

  return (
    <Polyline 
      positions={positions} 
      pathOptions={{ color: color, weight: 4, opacity: 0.6 }}
    >
      {children}
    </Polyline>
  );
};

const VRP = () => {
  // --- STATE MANAGEMENT ---
  const [customers, setCustomers] = useState([]);
  const [facilities, setFacilities] = useState([]);

  // Form Inputs
  const [inputName, setInputName] = useState('');
  const [inputLat, setInputLat] = useState('');
  const [inputLon, setInputLon] = useState('');
  
  // Default is now empty string (UI shows placeholder)
  const [inputDemand, setInputDemand] = useState(''); 

  // Optimization Parameters
  const [vehicleCount, setVehicleCount] = useState(2);
  const [vehicleCapacity, setVehicleCapacity] = useState(10);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  // File Inputs Refs
  const customerFileRef = useRef(null);
  const depotFileRef = useRef(null);

  // --- HANDLERS ---

  const handleFileUpload = (e, type) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const lines = text.split('\n');
      const newPoints = [];
      
      lines.forEach((line) => {
        if (!line.trim() || line.toLowerCase().includes('lat')) return;
        const parts = line.split(',');
        if (parts.length >= 3) {
          const name = parts[0].trim();
          const lat = parseFloat(parts[1].trim());
          const lon = parseFloat(parts[2].trim());
          const demand = parts[3] ? parseInt(parts[3].trim()) : 1;

          if (!isNaN(lat) && !isNaN(lon)) {
            newPoints.push({ id: name, lat: lat, lng: lon, demand: demand });
          }
        }
      });

      if (type === 'customer') {
        setCustomers(prev => [...prev, ...newPoints]);
      } else {
        setFacilities(prev => [...prev, ...newPoints]);
      }
    };
    reader.readAsText(file);
    e.target.value = null; 
  };

  const handleMapClick = (latlng) => {
    setInputLat(latlng.lat.toFixed(4));
    setInputLon(latlng.lng.toFixed(4));
  };

  const handleAddPoint = (type) => {
    if (!inputLat || !inputLon) {
      alert("Please select a location on the map or enter coordinates.");
      return;
    }

    // Auto-generate Name if empty
    let finalName = inputName.trim();
    if (!finalName) {
      const count = type === 'customer' ? customers.length : facilities.length;
      const prefix = type === 'customer' ? 'Customer' : 'Depot';
      finalName = `${prefix} ${count + 1}`;
    }

    // Auto-fill Demand with 1 if empty
    let finalDemand = 1;
    if (inputDemand.trim() !== '') {
        finalDemand = parseInt(inputDemand);
        if (isNaN(finalDemand)) finalDemand = 1; 
    }

    const newPoint = {
      id: finalName,
      lat: parseFloat(inputLat),
      lng: parseFloat(inputLon),
      demand: finalDemand
    };

    if (type === 'customer') {
      setCustomers([...customers, newPoint]);
    } else {
      setFacilities([...facilities, newPoint]);
    }
    
    // Reset inputs
    setInputName('');
    setInputDemand(''); 
  };

  const removePoint = (listType, index) => {
    if (listType === 'customer') {
      const newList = [...customers];
      newList.splice(index, 1);
      setCustomers(newList);
    } else {
      const newList = [...facilities];
      newList.splice(index, 1);
      setFacilities(newList);
    }
  };

  // New handler to update demand for a specific customer
  const handleCustomerDemandChange = (index, newDemand) => {
    const updatedCustomers = [...customers];
    const val = parseInt(newDemand);
    updatedCustomers[index].demand = isNaN(val) ? 0 : val;
    setCustomers(updatedCustomers);
  };

  const handleOptimize = async () => {
    if (facilities.length === 0) {
      alert("You need at least 1 Depot.");
      return;
    }
    if (customers.length === 0) {
        alert("You need at least 1 Customer.");
        return;
    }
    
    setLoading(true);
    
    const payload = {
      facility: facilities[0], 
      customers: customers,
      n_vehicles: parseInt(vehicleCount),
      vehicle_capacity: parseInt(vehicleCapacity)
    };

    try {
      const response = await axios.post('/api/optimize/vrp/gps', payload);
      setResult(response.data);
    } catch (error) {
      console.error("Error:", error);
      alert("Optimization failed. Check backend console.");
    }
    setLoading(false);
  };

  const handleDownloadJSON = () => {
    if (!result) return;
    const jsonString = JSON.stringify(result, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vrp_result_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.container}>
      
      {/* LEFT PANEL: INPUTS */}
      <div className={styles.sidebar}>
        
        {/* --- Result Summary --- */}
        {result && (
          <div style={{ background: '#e8f5e9', border: '1px solid #c8e6c9', padding: '15px', borderRadius: '4px', marginBottom: '0px', color: '#0d47a1' }}>
            <h4 style={{ margin: '0 0 5px 0' }}>VRP Results</h4>
            <div style={{ fontSize: '14px' }}><strong>Status:</strong> {result.solution_status}</div>
            <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '5px' }}>
              Total Dist: {(result.total_distance / 1000).toFixed(2)} km
            </div>
            <div style={{ fontSize: '12px', marginTop: '5px' }}>
              <strong>Computation Time:</strong> {result.computation_time.toFixed(6)} seconds
            </div>
            <div style={{ fontSize: '12px', marginTop: '5px' }}>
              <strong>Routes:</strong>
              <ul style={{ paddingLeft: '20px', margin: '5px 0' }}>
                {result.routes.map((route, idx) => (
                  <li key={idx}>
                    Vehicle {route.vehicle_id}: {route.stops.length} stops
                  </li>
                ))}
              </ul>
            </div>
            <Button 
              variant="outlined" color="primary" size="small" startIcon={<DownloadIcon />}
              onClick={handleDownloadJSON} fullWidth
              style={{ background: 'white', marginTop: '10px' }}
            >
              Download JSON
            </Button>
          </div>
        )}

        <h3 className={styles.label}>VRP Solver</h3>

        {/* Input Fields */}
        <div className={styles.inputGroup}>
          <input 
            className={styles.inputField}
            placeholder="Location Name (Optional)" 
            value={inputName} 
            onChange={(e) => setInputName(e.target.value)}
          />
          <div className={styles.row}>
            <input 
              className={styles.inputField}
              style={{ flex: 1 }}
              placeholder="Lat" 
              value={inputLat} 
              onChange={(e) => setInputLat(e.target.value)}
            />
            <input 
              className={styles.inputField}
              style={{ flex: 1 }}
              placeholder="Lon" 
              value={inputLon} 
              onChange={(e) => setInputLon(e.target.value)}
            />
          </div>
          
          <input 
            className={styles.inputField}
            type="number"
            placeholder="Demand (Default: 1)" 
            value={inputDemand} 
            onChange={(e) => setInputDemand(e.target.value)}
          />
          <small className={styles.subtext}>💡 Click map to set Lat/Lon</small>
          
          <div style={{ display: 'flex', gap: '10px', marginTop: '5px' }}>
            <Button 
              variant="contained" color="primary" onClick={() => handleAddPoint('customer')} fullWidth
            >
              + Customer
            </Button>
            <Button 
              variant="contained" color="secondary" onClick={() => handleAddPoint('depot')} fullWidth
              style={{ backgroundColor: '#ff9800', color: 'white' }}
            >
              + Facility
            </Button>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <input type="file" accept=".csv" ref={customerFileRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'customer')} />
            <input type="file" accept=".csv" ref={depotFileRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'depot')} />

            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => customerFileRef.current.click()} fullWidth size="small">
              Import Customer.csv
            </Button>
            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => depotFileRef.current.click()} fullWidth size="small" style={{ color: '#ed6c02', borderColor: '#ed6c02' }}>
              Import Facility.csv
            </Button>
          </div>
        </div>

        <hr style={{borderTop: '1px solid #eee', width: '100%'}}/>

        {/* Lists */}
        <h4 className={styles.label}>Customers ({customers.length})</h4>
        <ul className={styles.list}>
          {customers.map((c, i) => (
            <li className={styles.subtext} key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {c.id}
              </span>
              
              {/* Added Demand Input per Customer */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ fontSize: '0.8em', color: '#666' }}>D:</span>
                <input 
                  type="number" 
                  value={c.demand}
                  onChange={(e) => handleCustomerDemandChange(i, e.target.value)}
                  style={{ width: '40px', padding: '2px', fontSize: '12px' }}
                />
                <button onClick={() => removePoint('customer', i)} className={styles.deleteBtn}>x</button>
              </div>
            </li>
          ))}
        </ul>

        <h4 className={styles.label}>Facilities ({facilities.length})</h4>
        <ul className={styles.list}>
          {facilities.map((d, i) => (
            <li className={styles.subtext} key={i}>
              {d.id}
              <button onClick={() => removePoint('depot', i)} className={styles.deleteBtn}>x</button>
            </li>
          ))}
        </ul>

        <hr style={{borderTop: '1px solid #eee', width: '100%'}}/>

        {/* Execution */}
        <div style={{ marginTop: 'auto' }}>
            <div className={styles.row}>
                <TextField
                    label="Vehicles"
                    value={vehicleCount}
                    onChange={(e) => setVehicleCount(e.target.value)}
                    type="number"
                    size="small"
                    style={{ flex: 1, marginRight: '5px' }}
                />
                <TextField
                    label="Capacity"
                    value={vehicleCapacity}
                    onChange={(e) => setVehicleCapacity(e.target.value)}
                    type="number"
                    size="small"
                    style={{ flex: 1 }}
                />
            </div>
          
          <Button 
            variant="contained"
            color="success"
            onClick={handleOptimize} 
            disabled={loading || customers.length === 0 || facilities.length === 0}
            className={styles.runButton}
            fullWidth
            style={{ marginTop: '15px', backgroundColor: '#28a745', color: 'white' }}
          >
            {loading ? 'Running Optimization...' : 'Run Optimization'}
          </Button>
        </div>
      </div>

      {/* RIGHT PANEL: MAP */}
      <div className={styles.mapContainer}>
        <MapContainer center={[13.7563, 100.5018]} zoom={12} style={{ height: '100%', width: '100%' }}>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapEvents onMapClick={handleMapClick} />

            {facilities.map((d, idx) => (
                <Marker key={`depot-${idx}`} position={[d.lat, d.lng]} icon={depotIcon}>
                    <Popup><b>{d.id}</b><br/>Depot</Popup>
                </Marker>
            ))}

            {customers.map((c, idx) => (
                <Marker key={`cust-${idx}`} position={[c.lat, c.lng]} icon={customerIcon}>
                    <Popup><b>{c.id}</b><br/>Demand: {c.demand}</Popup>
                </Marker>
            ))}

            {result && result.routes.map((route, idx) => {
                // Flip coordinates from [Lon, Lat] to [Lat, Lon] for Leaflet
                const routeCoordinates = route.route_geometry.coordinates.map(coord => [coord[1], coord[0]]);

                const routeColor = ['blue', 'red', 'green', 'purple', 'orange'][idx % 5];

                return (
                    <RouteWithArrow 
                        key={`route-${idx}`} 
                        positions={routeCoordinates} 
                        color={routeColor}
                    >
                        <Popup>
                            <b>Vehicle {route.vehicle_id}</b><br/>
                            Load: {route.load || 'N/A'}<br/>
                            Stops: {route.stops.length}
                        </Popup>
                    </RouteWithArrow>
                );
            })}
        </MapContainer>
      </div>

    </div>
  );
};

export default VRP;
