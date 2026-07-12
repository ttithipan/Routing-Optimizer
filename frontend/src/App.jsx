import React, { useState } from 'react';
import PMedian from './PMedian.jsx';
import PMedian_Sweep from './PMedian_sweep.jsx';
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
        padding: '10px 20px', 
        display: 'flex', 
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <h1 style={{ margin: 0, fontSize: '20px' }}>Routing Optimizer</h1>
          
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button 
              onClick={() => setActiveModule('p-median')}
              style={navButtonStyle(activeModule === 'p-median')}
              size="small"
            >
              P-Median
            </Button>
            <Button 
              onClick={() => setActiveModule('p-median-sweep')}
              style={navButtonStyle(activeModule === 'p-median-sweep')}
              size="small"
            >
              P-Median Sweep
            </Button>
            <Button 
              onClick={() => setActiveModule('vrp')}
              style={navButtonStyle(activeModule === 'vrp')}
              size="small"
            >
              VRP
            </Button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', color: '#aaa' }}>
          <span>by <a href="https://github.com/ttithipan" target="_blank" rel="noopener" style={{ color: '#4da6ff', textDecoration: 'none' }}>ttithipan</a></span>
          <a href="https://linkedin.com/in/ttithipan" target="_blank" rel="noopener" style={{ color: '#888', textDecoration: 'none' }}>LinkedIn</a>
          <a href="https://github.com/ttithipan/Routing-Optimizer" target="_blank" rel="noopener" style={{ color: '#888', textDecoration: 'none' }}>GitHub</a>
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
  padding: '4px 12px',
  cursor: 'pointer',
  borderRadius: '4px',
  fontWeight: isActive ? 'bold' : 'normal',
  transition: 'background 0.2s',
  fontSize: '13px'
});

export default App;
