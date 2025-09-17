"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  User,
  Mail,
  MapPin,
  Star,
  Trash2,
  Edit,
  Plus,
  Loader2,
  Settings,
  Home,
  Check,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { LocationSelector } from "./LocationSelector";

interface SavedAddress {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  isPrimary: boolean;
  createdAt: string;
}

interface UserProfile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any; // Supabase user object
}

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  isOpen,
  onClose,
  user,
}) => {
  // Profile state
  const [profile, setProfile] = useState<UserProfile>({
    id: user?.id || "",
    email: user?.email || "",
    firstName: "",
    lastName: "",
    phone: "",
  });
  const [emailEdit, setEmailEdit] = useState(false);
  const [newEmail, setNewEmail] = useState(user?.email || "");

  // Addresses state
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([
    {
      id: "1",
      name: "Home",
      address: "G-10 Markaz, Islamabad, Pakistan",
      lat: 33.7077,
      lng: 73.0536,
      isPrimary: true,
      createdAt: "2024-01-15",
    },
    {
      id: "2",
      name: "Parents House",
      address: "F-8 Markaz, Islamabad, Pakistan",
      lat: 33.7,
      lng: 73.05,
      isPrimary: false,
      createdAt: "2024-01-10",
    },
  ]);
  const [editingAddress, setEditingAddress] = useState<string | null>(null);
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");

  // Load user data on mount
  useEffect(() => {
    if (user) {
      setProfile({
        id: user.id,
        email: user.email,
        firstName: user.user_metadata?.firstName || "",
        lastName: user.user_metadata?.lastName || "",
        phone: user.user_metadata?.phone || "",
      });
      setNewEmail(user.email);
    }
  }, [user]);

  const handleUpdateProfile = async () => {
    try {
      setLoading(true);

      // API call to update profile
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(profile),
      });

      if (!response.ok) {
        throw new Error("Failed to update profile");
      }

      toast.success("Profile updated successfully");
    } catch (error) {
      console.error("Profile update error:", error);
      toast.error("Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEmail = async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/user/email", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: newEmail }),
      });

      if (!response.ok) {
        throw new Error("Failed to update email");
      }

      setProfile((prev) => ({ ...prev, email: newEmail }));
      setEmailEdit(false);
      toast.success(
        "Email update request sent. Please check your new email to confirm."
      );
    } catch (error) {
      console.error("Email update error:", error);
      toast.error("Failed to update email");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    try {
      const response = await fetch(`/api/user/addresses/${addressId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete address");
      }

      setSavedAddresses((prev) => prev.filter((addr) => addr.id !== addressId));
      toast.success("Address deleted successfully");
    } catch (error) {
      console.error("Delete address error:", error);
      toast.error("Failed to delete address");
    }
  };

  const handleSetPrimaryAddress = async (addressId: string) => {
    try {
      const response = await fetch(`/api/user/addresses/${addressId}/primary`, {
        method: "PUT",
      });

      if (!response.ok) {
        throw new Error("Failed to update primary address");
      }

      setSavedAddresses((prev) =>
        prev.map((addr) => ({
          ...addr,
          isPrimary: addr.id === addressId,
        }))
      );
      toast.success("Primary address updated");
    } catch (error) {
      console.error("Update primary address error:", error);
      toast.error("Failed to update primary address");
    }
  };

  const handleEditAddress = (addressId: string) => {
    setEditingAddress(editingAddress === addressId ? null : addressId);
  };

  const handleSaveAddress = async (addressId: string, newName: string) => {
    try {
      const response = await fetch(`/api/user/addresses/${addressId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: newName }),
      });

      if (!response.ok) {
        throw new Error("Failed to update address");
      }

      setSavedAddresses((prev) =>
        prev.map((addr) =>
          addr.id === addressId ? { ...addr, name: newName } : addr
        )
      );
      setEditingAddress(null);
      toast.success("Address updated successfully");
    } catch (error) {
      console.error("Update address error:", error);
      toast.error("Failed to update address");
    }
  };

  const handleAddNewLocation = (location: any) => {
    const newAddress: SavedAddress = {
      id: Date.now().toString(),
      name: "New Location",
      address: location.address,
      lat: location.lat,
      lng: location.lng,
      isPrimary: false,
      createdAt: new Date().toISOString(),
    };

    setSavedAddresses((prev) => [...prev, newAddress]);
    setShowAddLocation(false);
    setEditingAddress(newAddress.id); // Immediately edit the name
    toast.success("Location added successfully");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Settings
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Manage your profile and preferences.
          </p>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="locations" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Locations
            </TabsTrigger>
          </TabsList>

          <div className="max-h-[60vh] overflow-y-auto">
            <TabsContent value="profile" className="space-y-4">
              {/* Profile Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    Personal Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firstName">First Name</Label>
                      <Input
                        id="firstName"
                        value={profile.firstName}
                        onChange={(e) =>
                          setProfile((prev) => ({
                            ...prev,
                            firstName: e.target.value,
                          }))
                        }
                        placeholder="Enter first name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="lastName">Last Name</Label>
                      <Input
                        id="lastName"
                        value={profile.lastName}
                        onChange={(e) =>
                          setProfile((prev) => ({
                            ...prev,
                            lastName: e.target.value,
                          }))
                        }
                        placeholder="Enter last name"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                      id="phone"
                      value={profile.phone}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="Enter phone number"
                    />
                  </div>

                  <Button onClick={handleUpdateProfile} disabled={loading}>
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : null}
                    Update Profile
                  </Button>
                </CardContent>
              </Card>

              {/* Email Management */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="h-5 w-5" />
                    Email Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Current Email</div>
                      <div className="text-sm text-muted-foreground">
                        {profile.email}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => setEmailEdit(!emailEdit)}
                    >
                      <Edit className="h-4 w-4 mr-2" />
                      Change Email
                    </Button>
                  </div>

                  <AnimatePresence>
                    {emailEdit && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-3 border-t pt-4"
                      >
                        <div>
                          <Label htmlFor="newEmail">New Email Address</Label>
                          <Input
                            id="newEmail"
                            type="email"
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                            placeholder="Enter new email address"
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={handleUpdateEmail}
                            disabled={loading || newEmail === profile.email}
                          >
                            {loading ? (
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            ) : null}
                            Update Email
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setEmailEdit(false);
                              setNewEmail(profile.email);
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          You'll receive a confirmation email at your new
                          address to complete the change.
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="locations" className="space-y-4">
              {/* Saved Addresses */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Home className="h-5 w-5" />
                      Saved Addresses ({savedAddresses.length})
                    </CardTitle>
                    <Button
                      onClick={() => setShowAddLocation(true)}
                      size="sm"
                      className="flex items-center gap-2"
                    >
                      <Plus className="h-4 w-4" />
                      Add Location
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Manage your frequently used addresses for quick selection.
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <AnimatePresence>
                      {savedAddresses.map((address) => (
                        <motion.div
                          key={address.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -20 }}
                          className="border border-border rounded-lg p-4"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3 flex-1">
                              {address.isPrimary ? (
                                <Star className="h-5 w-5 text-yellow-500 mt-0.5 fill-current" />
                              ) : (
                                <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                              )}

                              <div className="flex-1">
                                {editingAddress === address.id ? (
                                  <div className="space-y-2">
                                    <Input
                                      defaultValue={address.name}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          handleSaveAddress(
                                            address.id,
                                            e.currentTarget.value
                                          );
                                        }
                                        if (e.key === "Escape") {
                                          setEditingAddress(null);
                                        }
                                      }}
                                      placeholder="Enter address name"
                                      autoFocus
                                    />
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        onClick={(e) => {
                                          const input = e.currentTarget
                                            .parentElement
                                            ?.previousElementSibling as HTMLInputElement;
                                          handleSaveAddress(
                                            address.id,
                                            input.value
                                          );
                                        }}
                                      >
                                        <Check className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setEditingAddress(null)}
                                      >
                                        <X className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="font-medium flex items-center gap-2">
                                      {address.name}
                                      {address.isPrimary && (
                                        <Badge
                                          variant="secondary"
                                          className="bg-yellow-100 text-yellow-800 text-xs"
                                        >
                                          Primary
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                      {address.address}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      Added{" "}
                                      {new Date(
                                        address.createdAt
                                      ).toLocaleDateString()}
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>

                            {editingAddress !== address.id && (
                              <div className="flex items-center gap-2">
                                {!address.isPrimary && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      handleSetPrimaryAddress(address.id)
                                    }
                                    className="text-yellow-600 hover:text-yellow-700"
                                  >
                                    <Star className="h-4 w-4" />
                                  </Button>
                                )}

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleEditAddress(address.id)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    handleDeleteAddress(address.id)
                                  }
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {savedAddresses.length === 0 && (
                      <div className="text-center py-8">
                        <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <div className="text-muted-foreground">
                          No saved addresses yet
                        </div>
                        <Button
                          onClick={() => setShowAddLocation(true)}
                          className="mt-2"
                        >
                          Add Your First Address
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </div>
        </Tabs>

        {/* Add Location Dialog */}
        <Dialog open={showAddLocation} onOpenChange={setShowAddLocation}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add New Location</DialogTitle>
            </DialogHeader>
            <LocationSelector
              onLocationSelect={handleAddNewLocation}
              title=""
              placeholder="Search for a new address to save..."
              showMapDialog={true}
            />
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileSettingsModal;
