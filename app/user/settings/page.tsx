"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { LocationSelector } from "@/components/LocationSelector";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, ArrowLeft, Star, Trash2, Edit, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { motion } from "motion/react";

interface User {
  id: string;
  email?: string;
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

export default function UserSettingsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const getUser = async () => {
      const supabase = createClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.push("/auth/login");
        return;
      }

      setUser(user);
      setLoading(false);

      // Load saved addresses
      await loadSavedAddresses();
    };

    getUser();
  }, [router]);

  const loadSavedAddresses = async () => {
    try {
      setAddressesLoading(true);
      const response = await fetch("/api/user/addresses");
      if (!response.ok) {
        throw new Error("Failed to load addresses");
      }
      const data = await response.json();
      setSavedAddresses(data.success ? data.addresses : []);
    } catch (error) {
      console.error("Error loading saved addresses:", error);
      toast.error("Failed to load saved addresses");
    } finally {
      setAddressesLoading(false);
    }
  };

  const handleLocationSelect = (location: any) => {
    console.log("New location selected:", location);
    // Refresh saved addresses after new location is added
    loadSavedAddresses();
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      const response = await fetch(`/api/user/addresses/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete address");
      }

      setSavedAddresses((prev) => prev.filter((addr) => addr.id !== id));
      toast.success("Address deleted successfully");
    } catch (error) {
      console.error("Error deleting address:", error);
      toast.error("Failed to delete address");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        Loading...
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Link href="/protected">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">User Settings</h1>
            <p className="text-muted-foreground">
              Manage your profile and location settings
            </p>
          </div>
        </div>

        <div className="grid gap-6">
          {/* User Info */}
          <Card>
            <CardHeader>
              <CardTitle>Account Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email:</span>
                  <span>{user.email}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Location Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Home Location Settings
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Update your home address for accurate commute calculations to
                EOBI Building, I-8 Markaz, Islamabad
              </p>
            </CardHeader>
            <CardContent>
              <LocationSelector
                onLocationSelect={handleLocationSelect}
                title=""
                placeholder="Enter your home address (e.g., G-10, Islamabad)"
                showMapDialog={true}
              />
            </CardContent>
          </Card>

          {/* Saved Addresses Management */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Saved Addresses
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadSavedAddresses}
                  disabled={addressesLoading}
                >
                  {addressesLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Refresh"
                  )}
                </Button>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Manage your saved home addresses
              </p>
            </CardHeader>
            <CardContent>
              {addressesLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : savedAddresses.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No saved addresses yet</p>
                  <p className="text-sm">Add an address using the form above</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {savedAddresses.map((address) => (
                    <motion.div
                      key={address.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 border border-border rounded-lg bg-card hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          {address.isPrimary ? (
                            <Star className="h-5 w-5 text-yellow-500 mt-0.5 fill-current" />
                          ) : (
                            <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                          )}
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {address.name}
                              {address.isPrimary && (
                                <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                                  Primary
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {address.address}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              Added{" "}
                              {address.createdAt
                                ? new Date(
                                    address.createdAt
                                  ).toLocaleDateString()
                                : "Recently"}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAddress(address.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Office Location (Fixed) */}
          <Card>
            <CardHeader>
              <CardTitle>Office Location (Fixed)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-muted rounded-lg">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <div className="font-medium">EOBI Building</div>
                    <div className="text-sm text-muted-foreground">
                      Mall & Shopping Complex, 3rd Floor, FDOC Plaza, I-8
                      Markaz, Islamabad
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Coordinates: 33.6607, 73.0718
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
