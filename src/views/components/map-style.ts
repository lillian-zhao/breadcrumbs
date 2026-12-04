import { AppleMaps, GoogleMaps } from 'expo-maps';

import { mapColors } from '@/views/theme';

/**
 * Google Maps style painted in the app's paper palette.
 * Apple Maps cannot take a color style; it uses the muted properties below.
 */
const paperFeatures = [
  { elementType: 'geometry', stylers: [{ color: mapColors.ground }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: mapColors.label }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#f8f3e4' }, { weight: 3 }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', stylers: [{ visibility: 'on' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: mapColors.park }] },
  { featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{ color: mapColors.parkLabel }] },
  { featureType: 'poi.park', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: mapColors.block }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#e7e1cc' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#f8f3e4' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: mapColors.street }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: mapColors.label }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#e7d3a8' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#c8bb96' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: mapColors.water }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6d7c74' }] },
];

export const paperMapStyle = JSON.stringify(paperFeatures);

export const googleMapProperties: GoogleMaps.MapProperties = {
  mapStyleOptions: { json: paperMapStyle },
  isBuildingEnabled: false,
  isIndoorEnabled: false,
  isTrafficEnabled: false,
  selectionEnabled: false,
};

export const googleMapUi: GoogleMaps.MapUISettings = {
  compassEnabled: false,
  indoorLevelPickerEnabled: false,
  mapToolbarEnabled: false,
  zoomControlsEnabled: false,
};

export const appleMapProperties = {
  emphasis: 'MUTED',
  elevation: 'FLAT',
  pointsOfInterest: { including: [] },
  isTrafficEnabled: false,
  selectionEnabled: false,
} as AppleMaps.MapProperties;

export const appleMapUi: AppleMaps.MapUISettings = {
  compassEnabled: false,
  scaleBarEnabled: false,
};
