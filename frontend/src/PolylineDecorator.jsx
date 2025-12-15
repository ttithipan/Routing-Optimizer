import React, { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-polylinedecorator';

const PolylineDecorator = ({ positions, color }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !positions) return;

    // 1. Create the arrow pattern
    const arrow = L.Symbol.arrowHead({
      pixelSize: 15,
      pathOptions: { fillOpacity: 1, color: color, weight: 0 }
    });

    // 2. Add the decorator to the map
    const decorator = L.polylineDecorator(positions, {
      patterns: [
        // Repeat the arrow every 100 pixels along the line
        { offset: '10%', repeat: 100, symbol: arrow }
      ]
    }).addTo(map);

    // 3. Cleanup when component updates/unmounts
    return () => {
      map.removeLayer(decorator);
    };
  }, [map, positions, color]);

  return null;
};

export default PolylineDecorator;