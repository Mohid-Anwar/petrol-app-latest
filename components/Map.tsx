"use client";

import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import { useRef } from "react";

// Map click handler component
function MapClickHandler({
  onLocationClick,
}: {
  onLocationClick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click: (e: any) => {
      const { lat, lng } = e.latlng;
      onLocationClick(lat, lng);
    },
  });
  return null;
}

// Draggable map pin component
function DraggableMapPin({
  position,
  onPositionChange,
}: {
  position: [number, number];
  onPositionChange: (lat: number, lng: number) => void;
}) {
  const markerRef = useRef<any>(null);

  const eventHandlers = {
    dragend() {
      const marker = markerRef.current;
      if (marker != null) {
        const { lat, lng } = marker.getLatLng();
        onPositionChange(lat, lng);
      }
    },
  };

  return (
    <Marker
      draggable={true}
      eventHandlers={eventHandlers}
      position={position}
      ref={markerRef}
    />
  );
}

// Main Map component
interface MapProps {
  center: [number, number];
  zoom: number;
  onLocationClick: (lat: number, lng: number) => void;
  markerPosition?: [number, number] | null;
  onMarkerPositionChange: (lat: number, lng: number) => void;
  className?: string;
}

export default function Map({
  center,
  zoom,
  onLocationClick,
  markerPosition,
  onMarkerPositionChange,
  className = "h-full w-full",
}: MapProps) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom={true}
      className={className}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler onLocationClick={onLocationClick} />
      {markerPosition && (
        <DraggableMapPin
          position={markerPosition}
          onPositionChange={onMarkerPositionChange}
        />
      )}
    </MapContainer>
  );
}
