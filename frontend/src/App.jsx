import React, { useState } from 'react';
import PMedian from './PMedian.jsx';
import PMedian_Sweep from './PMedian_Sweep.jsx';
import VRP from './Vrp.jsx';
import Button from '@mui/material/Button';

function App() {
  const [activeModule, setActiveModule] = useState('p-median');

  // Modular View Switcher
  const renderModule = () => {
    switch (activeModule) {
      case 'p-median':
        return <PMedian />;
      case 'vrp':
        return <VRP />;
      case 'p-median-sweep':
        return <PMedian_Sweep />;
      default:
        return <div>Select an optimization module</div>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw' }}>
      
      {/* 1. Top Navigation Bar */}
      <nav style={{ 
        background: '#333', 
        color: 'white', 
        padding: '15px 20px', 
        display: 'flex', 
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <h1 style={{ margin: 0, fontSize: '20px' }}>Web-Optimizer</h1>
        
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button 
            onClick={() => setActiveModule('p-median')}
            style={navButtonStyle(activeModule === 'p-median')}
          >
            P-Median Problem
          </Button>
          <Button 
            onClick={() => setActiveModule('p-median-sweep')}
            style={navButtonStyle(activeModule === 'p-median-sweep')}
          >
            P-Median Problem - Sweep
          </Button>
          <Button 
            onClick={() => setActiveModule('vrp')}
            style={navButtonStyle(activeModule === 'vrp')}
          >
            Vehicle Routing Problem
          </Button>
        </div>
      </nav>

      {/* 2. Main Content Area */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {renderModule()}
      </div>
      
    </div>
  );
}

// Simple styling helper for the nav Buttons
const navButtonStyle = (isActive) => ({
  background: isActive ? '#007bff' : 'transparent',
  color: 'white',
  border: '1px solid #555',
  padding: '8px 16px',
  cursor: 'pointer',
  borderRadius: '4px',
  fontWeight: isActive ? 'bold' : 'normal',
  transition: 'background 0.2s'
});

export default App;