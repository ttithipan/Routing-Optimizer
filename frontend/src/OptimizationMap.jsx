// src/components/OptimizationMap.jsx
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import 'leaflet-polylinedecorator'; // <--- Import the library

// --- 1. Icons (Unchanged) ---
const customerIcon = L.icon({
  iconUrl: '/marker-customer.png',
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  popupAnchor: [0, -36],
});

const facilityIcon = L.icon({
  iconUrl: '/marker-facility.png',
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  popupAnchor: [0, -36],
});

// --- 2. Helper: Route Colors (Unchanged) ---
const getRouteColor = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00ffffff).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
};

// --- 3. NEW COMPONENT: Polyline with Arrows ---
const RouteWithArrow = ({ positions, color, children }) => {
  const map = useMap(); // Access the map instance

  useEffect(() => {
    if (!map || !positions) return;

    // Define the Arrow Pattern
    const arrowPattern = {
      offset: '5%',      // Start arrows 5% into the path
      repeat: '100px',   // Repeat every 100 pixels
      symbol: L.Symbol.arrowHead({
        pixelSize: 12,   // Size of the arrow
        polygon: false,  // True = solid triangle, False = simple 'V' shape
        pathOptions: { 
          stroke: true, 
          color: color, 
          weight: 3 
        }
      })
    };

    // Create the decorator and add to map
    const decorator = L.polylineDecorator(positions, {
      patterns: [arrowPattern]
    }).addTo(map);

    // Cleanup: Remove arrows when route changes or component unmounts
    return () => {
      map.removeLayer(decorator);
    };
  }, [map, positions, color]);

  // Render the base Polyline (the line itself)
  return (
    <Polyline 
      positions={positions} 
      pathOptions={{ color: color, weight: 4, opacity: 0.6 }}
    >
      {children}
    </Polyline>
  );
};

// --- Click Handler ---
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => onMapClick(e.latlng),
  });
  return null;
}

const OptimizationMap = ({ assignments, customers, facilities, onMapClick }) => {
  return (
    <MapContainer center={[13.7563, 100.5018]} zoom={11} style={{ height: '100%', width: '100%' }}>
      <TileLayer 
        attribution='&copy; OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
      />
      
      <MapClickHandler onMapClick={onMapClick} />

      {/* Render Customers */}
      {customers && customers.map((c, idx) => (
        <Marker key={`cust-${idx}`} position={[c.lat, c.lng]} icon={customerIcon}>
          <Popup><strong>Customer:</strong> {c.id}</Popup>
        </Marker>
      ))}

      {/* Render Facilities */}
      {facilities && facilities.map((f, idx) => (
        <Marker key={`fac-${idx}`} position={[f.lat, f.lng]} icon={facilityIcon}>
           <Popup><strong>Facility:</strong> {f.id}</Popup>
        </Marker>
      ))}

      {/* Render Routes with Arrows */}
      {assignments && assignments.map((assignment, index) => {
        if (!assignment.route_geometry?.coordinates) return null;

        
        // Flip Coordinates: [Lon, Lat] -> [Lat, Lon]
        let latLngs = assignment.route_geometry.coordinates.map(c => [c[1], c[0]]);
        const routeColor = getRouteColor(assignment.assigned_facility_id);
        latLngs = latLngs.reverse(); // Ensure correct direction (facility -> customer)

        return (
          <RouteWithArrow 
            key={`route-${index}`} 
            positions={latLngs} 
            color={routeColor}
          >
            <Popup>
              <strong>Route</strong><br/>
              From: {assignment.assigned_facility_id}<br/>
              To: {assignment.customers_id}<br/>
              Dist: {(assignment.drive_distance_meters / 1000).toFixed(2)} km
            </Popup>
          </RouteWithArrow>
        );
      })}
    </MapContainer>
  );
};

export default OptimizationMap;