// src/components/PMedian.jsx
import React, { useState, useRef } from 'react';
import axios from 'axios';
import OptimizationMap from './OptimizationMap';
import styles from './PMedian.module.css';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';

const PMedian = () => {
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
      p: parseInt(pValue)
    };

    try {
      const response = await axios.post('http://127.0.0.1:8000/optimize/p-median/gps', payload);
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
        {result && (
          <div style={{ background: '#e8f5e9', border: '1px solid #c8e6c9', padding: '15px', borderRadius: '4px', marginBottom: '0px', color: '#2e7d32' }}>
            <h4 style={{ margin: '0 0 5px 0' }}>Optimization Results</h4>
            
            <div style={{ fontSize: '14px' }}><strong>Status:</strong> {result.status}</div>
            
            <div style={{ fontSize: '18px', fontWeight: 'bold', marginTop: '5px' }}>
              Total Cost: {(result.total_distance / 1000).toFixed(2)} km
            </div>

            {/* LOGIC CHANGE: Filter only facilities that actually appear in assignments */}
            <div style={{ fontSize: '12px', marginTop: '5px' }}>
              <strong>Actually Used Facilities:</strong>
              <ul style={{ paddingLeft: '20px', margin: '5px 0' }}>
                {[...new Set(result.assignments.map(a => a.assigned_facility_id))].map((facId, idx) => (
                  <li key={idx}>{facId}</li>
                ))}
              </ul>
            </div>
            
            {/* Optional: Show how many were requested vs used */}
            <div style={{ fontSize: '11px', marginTop: '5px' }}>
              (Requested P={pValue}, Used {new Set(result.assignments.map(a => a.assigned_facility_id)).size})
            </div>
            <div style={{ fontSize: '12px', marginTop: '5px' }}>
              <strong>Computation Time:</strong> {result.computation_time.toFixed(6)} seconds
            </div>
            {/* DOWNLOAD BUTTON */}
            <Button 
              variant="outlined" 
              color="success" 
              size="small" 
              startIcon={<DownloadIcon />}
              onClick={handleDownloadJSON}
              fullWidth
              style={{ background: 'white' }}
            >
              Download JSON
            </Button>
          </div>
        )}
        <h3 className={styles.label}>P-Median</h3>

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
        <div style={{ marginTop: 'auto' }}>
          <TextField
            label="Number of Facilities (P)"
            value={pValue}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '' || /^[0-9\b]+$/.test(val)) setPValue(val);
            }}
            onBlur={() => { if (pValue === '' || parseInt(pValue) < 1) setPValue(1); }}
            onKeyDown={(e) => { if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault(); }}
            inputProps={{ inputMode: 'numeric', min: 1 }}
            size="small"
            fullWidth
            variant="outlined"
            style={{ marginBottom: '10px' }}
          />
          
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

export default PMedian;