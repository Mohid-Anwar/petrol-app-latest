"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  MapPin,
  Search,
  Crosshair,
  Star,
  X,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  Loader2,
  Navigation,
} from "lucide-react";
import { toast } from "sonner";
import dynamic from "next/dynamic";

// Dynamically import the Map component to avoid SSR issues
const Map = dynamic(() => import("@/components/Map"), {
  loading: () => (
    <div className="h-full w-full bg-muted animate-pulse rounded-lg flex items-center justify-center">
      <div className="text-center">
        <MapPin className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <p>Loading map...</p>
      </div>
    </div>
  ),
  ssr: false,
});

interface LocationData {
  address: string;
  lat: number;
  lng: number;
  verified: boolean;
  isDefault: boolean;
}

interface SavedAddress {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  isPrimary: boolean;
  createdAt: string;
}

interface LocationSelectorProps {
  onLocationSelect: (location: LocationData) => void;
  defaultLocation?: LocationData | null;
  title?: string;
  placeholder?: string;
  showMapDialog?: boolean;
}

// Geocoding service using OpenRouteService
const geocodeAddress = async (address: string): Promise<any[]> => {
  const apiKey = process.env.NEXT_PUBLIC_OPENROUTE_API_KEY;

  if (!apiKey) {
    throw new Error("OpenRouteService API key not configured");
  }

  const response = await fetch(
    `https://api.openrouteservice.org/geocode/search?api_key=${apiKey}&text=${encodeURIComponent(
      address
    )}&boundary.country=PK&size=5`
  );

  if (!response.ok) {
    throw new Error("Geocoding failed");
  }

  const data = await response.json();
  return data.features || [];
};

const reverseGeocode = async (lat: number, lng: number): Promise<string> => {
  const apiKey = process.env.NEXT_PUBLIC_OPENROUTE_API_KEY;

  if (!apiKey) {
    throw new Error("OpenRouteService API key not configured");
  }

  const response = await fetch(
    `https://api.openrouteservice.org/geocode/reverse?api_key=${apiKey}&point.lon=${lng}&point.lat=${lat}&size=1`
  );

  if (!response.ok) {
    throw new Error("Reverse geocoding failed");
  }

  const data = await response.json();
  return (
    data.features?.[0]?.properties?.label ||
    `${lat.toFixed(6)}, ${lng.toFixed(6)}`
  );
};

// Replace mock saved addresses with real database integration
const loadSavedAddresses = async (): Promise<SavedAddress[]> => {
  try {
    const response = await fetch("/api/user/addresses");
    if (!response.ok) {
      throw new Error("Failed to load addresses");
    }
    const data = await response.json();
    return data.success ? data.addresses : [];
  } catch (error) {
    console.error("Error loading saved addresses:", error);
    return [];
  }
};

export const LocationSelector: React.FC<LocationSelectorProps> = ({
  onLocationSelect,
  defaultLocation,
  title = "Select Your Location",
  placeholder = "Search for an address...",
  showMapDialog = true,
}) => {
  const [address, setAddress] = useState(defaultLocation?.address || "");
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(
    defaultLocation || null
  );
  const [loading, setLoading] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [mapLocation, setMapLocation] = useState<[number, number] | null>(
    defaultLocation ? [defaultLocation.lat, defaultLocation.lng] : null
  );
  const [tempMapLocation, setTempMapLocation] = useState<
    [number, number] | null
  >(null);
  const [mounted, setMounted] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]); // Initialize with empty array
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [addressName, setAddressName] = useState("");
  const [expandedSavedAddresses, setExpandedSavedAddresses] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | undefined>(undefined);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Load saved addresses on mount
  useEffect(() => {
    const loadAddresses = async () => {
      try {
        setLoading(true);
        const loadedAddresses = await loadSavedAddresses();
        setSavedAddresses(loadedAddresses);
      } catch (error) {
        console.error("Error loading saved addresses:", error);
        toast.error("Failed to load saved addresses");
      } finally {
        setLoading(false);
      }
    };
    loadAddresses();
  }, []);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (address.length < 3) {
      setSuggestions([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        setLoading(true);
        const results = await geocodeAddress(address);
        setSuggestions(results);
      } catch (error) {
        console.error("Geocoding error:", error);
        toast.error("Failed to search addresses");
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [address]);

  const handleSuggestionSelect = (suggestion: any) => {
    const location: LocationData = {
      address: suggestion.properties.label,
      lat: suggestion.geometry.coordinates[1],
      lng: suggestion.geometry.coordinates[0],
      verified: true,
      isDefault: false,
    };

    setTempMapLocation([location.lat, location.lng]);
    setAddress(suggestion.properties.label);
    setSuggestions([]);
    setShowMap(true); // Open map for fine-tuning
  };

  const handleSavedAddressSelect = (savedAddress: SavedAddress) => {
    const location: LocationData = {
      address: savedAddress.address,
      lat: savedAddress.lat,
      lng: savedAddress.lng,
      verified: true,
      isDefault: savedAddress.isPrimary,
    };

    setSelectedLocation(location);
    setAddress(savedAddress.address);
    setMapLocation([location.lat, location.lng]);
    onLocationSelect(location);
    toast.success(`Selected ${savedAddress.name}`);
  };

  const handleMapPositionChange = async (lat: number, lng: number) => {
    try {
      const addressFromCoords = await reverseGeocode(lat, lng);
      setTempMapLocation([lat, lng]);
      setAddress(addressFromCoords);
    } catch (error) {
      console.error("Reverse geocoding error:", error);
    }
  };

  const handleConfirmLocation = async () => {
    if (!tempMapLocation) return;

    try {
      setLoading(true);
      const [lat, lng] = tempMapLocation;
      const addressFromCoords = await reverseGeocode(lat, lng);

      const location: LocationData = {
        address: addressFromCoords,
        lat,
        lng,
        verified: true,
        isDefault: false,
      };

      setSelectedLocation(location);
      setMapLocation([lat, lng]);
      setAddress(addressFromCoords);
      onLocationSelect(location);
      setShowMap(false);
      setTempMapLocation(null);

      toast.success("Location confirmed successfully!");
    } catch (error) {
      console.error("Error confirming location:", error);
      toast.error("Failed to confirm location");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAddress = async () => {
    if (!addressName.trim() || !selectedLocation) {
      toast.error("Please provide an address name");
      return;
    }

    const newAddress = {
      name: addressName.trim(),
      address: selectedLocation.address,
      lat: selectedLocation.lat,
      lng: selectedLocation.lng,
      isPrimary: false,
    };

    try {
      setLoading(true);
      const response = await fetch("/api/user/addresses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newAddress),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to save address");
      }

      const data = await response.json();
      if (data.success) {
        // Reload saved addresses
        const updatedAddresses = await loadSavedAddresses();
        setSavedAddresses(updatedAddresses);
        setAddressName("");
        setShowSaveDialog(false);
        toast.success(`Saved "${newAddress.name}" to your addresses`);
      } else {
        throw new Error(data.error || "Failed to save address");
      }
    } catch (error) {
      console.error("Error saving address:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save address"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSavedAddress = async (id: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/user/addresses/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete address");
      }

      const data = await response.json();
      if (data.success) {
        // Reload saved addresses
        const updatedAddresses = await loadSavedAddresses();
        setSavedAddresses(updatedAddresses);
        toast.success("Address removed from saved locations");
      } else {
        throw new Error(data.error || "Failed to delete address");
      }
    } catch (error) {
      console.error("Error deleting address:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to remove address"
      );
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          setTempMapLocation([latitude, longitude]);
          setShowMap(true);
        } catch (error) {
          toast.error("Failed to get current location");
        } finally {
          setLoading(false);
        }
      },
      (error) => {
        setLoading(false);
        toast.error("Failed to get current location");
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  if (!mounted) {
    return (
      <Card className="w-full">
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-blue-600" />
              {title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Saved Addresses Section */}
            {savedAddresses.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Saved Addresses
                  </h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setExpandedSavedAddresses(!expandedSavedAddresses)
                    }
                    className="text-xs"
                  >
                    {expandedSavedAddresses ? "Show Less" : "Show All"}
                  </Button>
                </div>
                <div className="grid gap-2">
                  {savedAddresses
                    .slice(
                      0,
                      expandedSavedAddresses ? savedAddresses.length : 2
                    )
                    .map((savedAddr) => (
                      <motion.div
                        key={savedAddr.id}
                        whileHover={{ scale: 1.01 }}
                        className="p-3 border border-border rounded-lg cursor-pointer hover:bg-muted transition-colors group"
                        onClick={() => handleSavedAddressSelect(savedAddr)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-2">
                            {savedAddr.isPrimary ? (
                              <Star className="h-4 w-4 text-yellow-500 mt-0.5 fill-current" />
                            ) : (
                              <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                            )}
                            <div>
                              <div className="font-medium text-sm">
                                {savedAddr.name}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {savedAddr.address}
                              </div>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSavedAddress(savedAddr.id);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                </div>
              </div>
            )}

            {/* Address Search Input */}
            <div className="relative">
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={placeholder}
                className="pr-10"
              />
              {loading && (
                <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />
              )}
            </div>

            {/* Search Suggestions */}
            {suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="border border-border rounded-md bg-card shadow-lg max-h-48 overflow-y-auto"
              >
                {suggestions.map((suggestion, index) => (
                  <motion.div
                    key={index}
                    whileHover={{ backgroundColor: "hsl(var(--muted))" }}
                    className="p-3 cursor-pointer border-b border-border last:border-b-0 flex items-start gap-2 hover:bg-muted transition-colors"
                    onClick={() => handleSuggestionSelect(suggestion)}
                  >
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="font-medium text-sm text-foreground">
                        {suggestion.properties.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {suggestion.properties.label}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={getCurrentLocation}
                disabled={loading}
                className="flex items-center gap-2"
              >
                <Navigation className="h-4 w-4" />
                Current Location
              </Button>

              {showMapDialog && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMap(true)}
                  disabled={loading}
                  className="flex items-center gap-2"
                >
                  <MapPin className="h-4 w-4" />
                  Select on Map
                </Button>
              )}

              {selectedLocation && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSaveDialog(true)}
                  className="flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Save Address
                </Button>
              )}
            </div>

            {/* Selected Location Display */}
            {selectedLocation && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 bg-green-50 border border-green-200 rounded-lg"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                  <div className="flex-1">
                    <div className="font-medium text-green-900">
                      Selected Location
                    </div>
                    <div className="text-sm text-green-700">
                      {selectedLocation.address}
                    </div>
                    <div className="flex gap-2 mt-2">
                      {selectedLocation.verified && (
                        <Badge
                          variant="secondary"
                          className="bg-green-100 text-green-800"
                        >
                          Verified
                        </Badge>
                      )}
                      {selectedLocation.isDefault && (
                        <Badge
                          variant="secondary"
                          className="bg-blue-100 text-blue-800"
                        >
                          Primary Address
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Enhanced Map Dialog with Draggable Pin */}
      <Dialog open={showMap} onOpenChange={setShowMap}>
        <DialogContent className="max-w-5xl max-h-[90vh] p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-4">
            <DialogTitle className="text-lg font-semibold">
              Fine-tune Your Location
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              Drag the pin to set your exact location for accurate distance
              calculations
            </p>
          </DialogHeader>
          <div className="flex flex-col h-[calc(90vh-140px)]">
            <div className="flex-1 px-6">
              <Map
                center={tempMapLocation || mapLocation || [33.6844, 73.0479]}
                zoom={15}
                onLocationClick={handleMapPositionChange}
                markerPosition={tempMapLocation || mapLocation}
                onMarkerPositionChange={handleMapPositionChange}
                className="h-full w-full rounded-lg border-2 border-border shadow-sm"
              />
            </div>

            <div className="p-6 border-t bg-muted/30">
              <div className="flex items-start gap-3 mb-4">
                <div className="mt-0.5">
                  <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground mb-1">
                    🎯 Perfect! Your location is ready
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Drag the pin above to fine-tune your exact position for the
                    most accurate distance calculations.
                  </p>
                </div>
              </div>

              {tempMapLocation && address && (
                <div className="mb-4 p-3 bg-background rounded-lg border">
                  <div className="text-sm font-medium text-foreground mb-1">
                    Selected Address:
                  </div>
                  <div className="text-sm text-muted-foreground">{address}</div>
                </div>
              )}

              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowMap(false)}
                  className="min-w-[80px]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmLocation}
                  disabled={!tempMapLocation || loading}
                  className="min-w-[120px]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Confirming...
                    </>
                  ) : (
                    "Confirm Location"
                  )}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Save Address Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Address</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Address Name</label>
              <Input
                placeholder="e.g., Home, Office, Gym..."
                value={addressName}
                onChange={(e) => setAddressName(e.target.value)}
              />
            </div>
            <div className="p-3 bg-muted rounded-lg text-sm">
              <strong>Address:</strong> {selectedLocation?.address}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowSaveDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveAddress}
                disabled={!addressName.trim()}
              >
                Save Address
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
