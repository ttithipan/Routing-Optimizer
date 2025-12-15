// src/components/PMedian.jsx
import React, { useState, useRef } from 'react';
import axios from 'axios';
import OptimizationMap from './OptimizationMap';
import styles from './PMedian.module.css';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';

const PMedian_Sweep = () => {
  // --- STATE MANAGEMENT ---
  const [customers, setCustomers] = useState([]);
  const [facilities, setFacilities] = useState([]);

  // Form Inputs
  const [inputName, setInputName] = useState('');
  const [inputLat, setInputLat] = useState('');
  const [inputLon, setInputLon] = useState('');
  
  // Optimization Parameters
  const [pValue, setPValue] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const [sweepStart, setSweepStart] = useState(1);
  const [sweepEnd, setSweepEnd] = useState(5);

  // File Inputs Refs
  const customerFileRef = useRef(null);
  const facilityFileRef = useRef(null);

  // --- HANDLERS ---

  // 1. Handle CSV Import
  const handleFileUpload = (e, type) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const lines = text.split('\n');
      const newPoints = [];
      
      lines.forEach((line) => {
        // Skip empty or header lines
        if (!line.trim() || line.toLowerCase().includes('lat')) return;

        const parts = line.split(',');
        // Expect format: Name, Lat, Lon
        if (parts.length >= 3) {
          const name = parts[0].trim();
          const lat = parseFloat(parts[1].trim());
          const lon = parseFloat(parts[2].trim());

          if (!isNaN(lat) && !isNaN(lon)) {
            newPoints.push({ id: name, lat: lat, lng: lon });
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

  // 2. Handle Map Clicks
  const handleMapClick = (latlng) => {
    setInputLat(latlng.lat.toFixed(4));
    setInputLon(latlng.lng.toFixed(4));
  };

  // 3. Add Point
  const handleAddPoint = (type) => {
    if (!inputLat || !inputLon) {
      alert("Please select a location on the map or enter coordinates.");
      return;
    }

    let finalName = inputName.trim();
    if (!finalName) {
      const count = type === 'customer' ? customers.length : facilities.length;
      const prefix = type === 'customer' ? 'Customer' : 'Facility';
      finalName = `${prefix} ${count + 1}`;
    }

    const newPoint = {
      id: finalName,
      lat: parseFloat(inputLat),
      lng: parseFloat(inputLon)
    };

    if (type === 'customer') {
      setCustomers([...customers, newPoint]);
    } else {
      setFacilities([...facilities, newPoint]);
    }
    setInputName('');
  };

  // 4. Remove Point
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

  // 5. Run Optimization
  const handleOptimize = async () => {
    if (facilities.length < pValue) {
      alert(`You need at least ${pValue} facilities for P=${pValue}`);
      return;
    }
    
    setLoading(true);
    const payload = {
      customers: customers,
      facilities: facilities,
      sweepStart: parseInt(sweepStart),
      sweepEnd: parseInt(sweepEnd),
    };

    try {
      const response = await axios.post('http://127.0.0.1:8000/optimize/p-median/gps-sweep', payload);
      setResult(response.data);
    } catch (error) {
      console.error("Error:", error);
      alert("Optimization failed. Check backend console.");
    }
    setLoading(false);
  };
  // 6. Download Result as JSON
  const handleDownloadJSON = () => {
    if (!result) return;
    
    // Convert result object to formatted JSON string
    const jsonString = JSON.stringify(result, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    
    // Create temporary link and trigger click
    const link = document.createElement('a');
    link.href = url;
    link.download = `optimization_result_${new Date().toISOString().slice(0,10)}.json`; // e.g. optimization_result_2025-12-15.json
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- RENDER ---
  return (
    <div className={styles.container}>
      
      {/* LEFT PANEL: INPUTS */}
      <div className={styles.sidebar}>
        {/* --- Result Summary --- */}
        {result && result.sweep_data && (
          <div style={{ background: '#e8f5e9', border: '1px solid #c8e6c9', padding: '15px', borderRadius: '4px', color: '#2e7d32' }}>
            <h4 style={{ margin: '0 0 10px 0' }}>Optimization Results</h4>

            {(() => {
              // 1. Create a sorted copy of the data (Sort by P)
              const sortedData = [...result.sweep_data].sort((a, b) => a.p - b.p);
              
              // 2. Find the lowest cost value
              const minDistance = Math.min(...sortedData.map(d => d.total_distance));

              return (
                <>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', marginBottom: '10px' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #a5d6a7' }}>
                        <th style={{ textAlign: 'left', padding: '6px' }}>P</th>
                        <th style={{ textAlign: 'right', padding: '6px' }}>Cost (km)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedData.map((item, i) => {
                        // Check if this row has the lowest cost
                        const isBest = item.total_distance === minDistance;
                        
                        return (
                          <tr key={i} style={{ 
                            backgroundColor: isBest ? 'rgba(46, 125, 50, 0.2)' : 'transparent', 
                            fontWeight: isBest ? 'bold' : 'normal'
                          }}>
                            <td style={{ padding: '6px', borderBottom: '1px solid #c8e6c9' }}>
                              {item.p}
                            </td>
                            <td style={{ padding: '6px', textAlign: 'right', borderBottom: '1px solid #c8e6c9' }}>
                              {(item.total_distance / 1000).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* 3. Display Computation Time */}
                  <div style={{ fontSize: '12px', textAlign: 'right', color: '#1b5e20' }}>
                    Computation Time: {result.computation_time_seconds.toFixed(6)}s
                  </div>
                </>
              );
            })()}
          </div>
        )}
        <h3 className={styles.label}>P-Median - Sweep</h3>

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
          <small className={styles.subtext}>💡 Click map to set Lat/Lon</small>
          
          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '5px' }}>
            <Button 
              variant="contained" 
              color="primary"
              onClick={() => handleAddPoint('customer')}
              fullWidth
            >
              + Customer
            </Button>
            <Button 
              variant="contained" 
              color="secondary"
              onClick={() => handleAddPoint('facility')}
              fullWidth
              style={{ backgroundColor: '#ff9800', color: 'white' }}
            >
              + Facility
            </Button>
          </div>

          {/* CSV Import Buttons */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            {/* Hidden File Inputs */}
            <input type="file" accept=".csv" ref={customerFileRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'customer')} />
            <input type="file" accept=".csv" ref={facilityFileRef} style={{ display: 'none' }} onChange={(e) => handleFileUpload(e, 'facility')} />

            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => customerFileRef.current.click()} fullWidth size="small">
              Import Customer.csv
            </Button>
            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => facilityFileRef.current.click()} fullWidth size="small" style={{ color: '#ed6c02', borderColor: '#ed6c02' }}>
              Import Facility.csv
            </Button>
          </div>
        </div>

        <hr style={{borderTop: '1px solid #eee', width: '100%'}}/>

        {/* Lists */}
        <h4 className={styles.label}>Customers ({customers.length})</h4>
        <ul className={styles.list}>
          {customers.map((c, i) => (
            <li className={styles.subtext} key={i}>
              {c.id} 
              <button onClick={() => removePoint('customer', i)} className={styles.deleteBtn}>x</button>
            </li>
          ))}
        </ul>

        <h4 className={styles.label}>Facilities ({facilities.length})</h4>
        <ul className={styles.list}>
          {facilities.map((f, i) => (
            <li className={styles.subtext} key={i}>
              {f.id}
              <button onClick={() => removePoint('facility', i)} className={styles.deleteBtn}>x</button>
            </li>
          ))}
        </ul>
        <hr style={{borderTop: '1px solid #eee', width: '100%'}}/>
        {/* Execution */}
        <div style={{marginTop: 'auto'}}>
          <div className={styles.row}>
            {/* Sweep P Start */}
            <TextField
              label="Start sweep P value"
              value={sweepStart}
              onChange={(e) => {setSweepStart(e.target.value);}}
              type='number'
              size="small"
              variant="outlined"
              style={{ flex: 1 }}
            />
            {/* Sweep P End */}
            <TextField
              label="End sweep P value"
              value={sweepEnd}
              onChange={(e) => {setSweepEnd(e.target.value);}}
              type='number'
              size="small"
              variant="outlined"
              style={{ flex: 1 }}
            />
          </div>
          <Button 
            variant="contained"
            color="success"
            onClick={handleOptimize} 
            disabled={loading || customers.length === 0}
            className={styles.runButton}
            fullWidth
            style={{ marginTop: '15px', backgroundColor: '#28a745', color: 'white' }}
          >
            {loading ? 'Calculating...' : 'Run Optimization'}
          </Button>
        </div>
      </div>
      {/* RIGHT PANEL: MAP */}
      <div className={styles.mapContainer}>
        <OptimizationMap 
          customers={customers}
          facilities={facilities}
          assignments={result ? result.assignments : null} 
          onMapClick={handleMapClick}
        />
      </div>

    </div>
  );
};

export default PMedian_Sweep;