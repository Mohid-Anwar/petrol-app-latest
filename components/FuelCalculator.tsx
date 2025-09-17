"use client";
import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  format,
  isWeekend,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  addMonths,
  subMonths,
} from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  MapPin,
  User,
  Fuel,
  Save,
  Download,
  History,
  Plus,
  ArrowLeft,
  ArrowRight,
  Calendar,
  TrendingUp,
  Route,
  DollarSign,
  Loader2,
  X,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import { Holiday, Leave } from "./CalendarWidget";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoutButton } from "./logout-button";

const LocationSelector = dynamic(
  () =>
    import("./LocationSelector").then((mod) => ({
      default: mod.LocationSelector,
    })),
  {
    ssr: false,
    loading: () => <div className="h-64 bg-muted animate-pulse rounded-lg" />,
  }
);

const CalendarWidget = dynamic(
  () =>
    import("./CalendarWidget").then((mod) => ({ default: mod.CalendarWidget })),
  {
    ssr: false,
    loading: () => <div className="h-96 bg-muted animate-pulse rounded-lg" />,
  }
);

interface UserProfile {
  id: string;
  email: string;
  homeAddress?: string;
  homeLat?: number;
  homeLng?: number;
  savedDistance?: number; // Saved distance to office
  lastCalculatedAt?: string;
}

interface RouteData {
  distance: number;
  duration: number;
  coordinates?: [number, number][];
  savedAt: string;
}

interface FuelCalculation {
  dailyDistance: number;
  monthlyDistance: number;
  fuelRequired: number;
  fuelCost: number;
  allowanceAmount: number;
  companyContribution: number;
  employeeContribution: number;
  workingDays: number;
  wfoDays: number;
}

// Helper function to get all weekdays for a given month (up to today only)
const getWeekdaysForMonth = (monthDate: Date): Date[] => {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  const today = new Date();
  const actualEnd = end > today ? today : end; // Don't go beyond today

  const allDays = eachDayOfInterval({ start, end: actualEnd });

  return allDays.filter((day) => !isWeekend(day));
};

export const FuelCalculator: React.FC = () => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(startOfMonth(new Date()));
  const [currentStep, setCurrentStep] = useState<
    "location" | "method" | "calendar" | "percentage" | "results"
  >("location");
  const [calculationMethod, setCalculationMethod] = useState<
    "calendar" | "percentage" | null
  >(null);

  // Route and calculation data
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [wfoPercentage, setWfoPercentage] = useState([75]);
  const [fuelPrice, setFuelPrice] = useState(264.61);
  const [calculation, setCalculation] = useState<FuelCalculation | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);

  // Calendar data - Initialize with all weekdays by default
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [leaves] = useState<Leave[]>([]);
  const [selectedWFODays, setSelectedWFODays] = useState<Date[]>(
    getWeekdaysForMonth(startOfMonth(new Date()))
  );

  // New states for enhanced functionality
  const [calculationHistory, setCalculationHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [isCalculationComplete, setIsCalculationComplete] = useState(false);
  const [user, setUser] = useState<any>(null);

  // Saved addresses functionality
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedSavedAddress, setSelectedSavedAddress] = useState<any>(null);

  // Load user data
  const loadUser = async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        console.error("Error loading user:", error);
        return;
      }

      setUser(user);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  // Load user profile data
  const loadUserProfile = async () => {
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.error("Error loading user:", userError);
        return;
      }

      // Get user profile from user metadata or database
      if (user) {
        const profile: UserProfile = {
          id: user.id,
          email: user.email || "",
          homeAddress: user.user_metadata?.homeAddress || "",
          homeLat: user.user_metadata?.homeLat || undefined,
          homeLng: user.user_metadata?.homeLng || undefined,
          savedDistance: user.user_metadata?.savedDistance || undefined,
          lastCalculatedAt: user.user_metadata?.lastCalculatedAt || undefined,
        };

        setUserProfile(profile);
      }
    } catch (error) {
      console.error("Error loading user profile:", error);
    } finally {
      setDataLoading(false);
    }
  };

  // Load user profile and saved data on mount
  useEffect(() => {
    loadUserProfile();
    loadFuelPrice();
    loadUser();
    loadSavedAddresses();
  }, []);

  // Load data when month changes
  useEffect(() => {
    if (userProfile) {
      loadMonthData();
    }
  }, [selectedMonth, userProfile]);

  // Update selected WFO days when month changes
  useEffect(() => {
    setSelectedWFODays(getWeekdaysForMonth(selectedMonth));
  }, [selectedMonth]);

  const saveLocationToDatabase = async (locationData: any) => {
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast.error("Please log in to save location");
        return false;
      }

      const { error } = await supabase
        .from("users")
        .update({
          home_address: locationData.address,
          home_lat: locationData.lat,
          home_lng: locationData.lng,
          location_verified: true,
          last_location_update: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) {
        console.error("Database save error:", error);
        toast.error("Failed to save location to database");
        return false;
      }

      return true;
    } catch (error) {
      console.error("Location save error:", error);
      toast.error("Failed to save location");
      return false;
    }
  };

  const calculateRoute = async (origin: [number, number]) => {
    setLoading(true);
    try {
      const response = await fetch("/api/routes/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: origin,
          destination: [73.0718, 33.6607], // EOBI Building
        }),
      });

      const data = await response.json();

      if (data.success) {
        setRouteData({
          distance: data.distance,
          duration: data.duration,
          savedAt: new Date().toISOString(),
        });
        toast.success(`Route calculated: ${data.distance.toFixed(1)}km`);
        return true;
      } else {
        toast.error("Failed to calculate route");
        return false;
      }
    } catch (error) {
      console.error("Route calculation error:", error);
      toast.error("Failed to calculate route");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleLocationSelect = async (locationData: any) => {
    // Save to database
    const saved = await saveLocationToDatabase(locationData);

    if (saved) {
      // Update local state
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              homeAddress: locationData.address,
              homeLat: locationData.lat,
              homeLng: locationData.lng,
            }
          : null
      );

      // Calculate route
      await calculateRoute([locationData.lng, locationData.lat]);

      // Reload saved addresses to include any new addresses
      loadSavedAddresses();
    }
  };

  // Function to save a new address
  const saveNewAddress = async (name: string, locationData: any) => {
    try {
      const response = await fetch("/api/user/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address: locationData.address,
          lat: locationData.lat,
          lng: locationData.lng,
          isPrimary: savedAddresses.length === 0, // First address is primary
        }),
      });

      const result = await response.json();
      if (result.success) {
        toast.success("Address saved successfully!");
        loadSavedAddresses();
        return result.address;
      } else {
        toast.error("Failed to save address");
        return null;
      }
    } catch (error) {
      console.error("Save address error:", error);
      toast.error("Failed to save address");
      return null;
    }
  };

  // Function to select a saved address
  const selectSavedAddress = async (address: any) => {
    setSelectedSavedAddress(address);

    // Update user profile with selected address
    setUserProfile((prev) =>
      prev
        ? {
            ...prev,
            homeAddress: address.address,
            homeLat: address.lat,
            homeLng: address.lng,
          }
        : null
    );

    // Calculate route with selected address
    await calculateRoute([address.lng, address.lat]);
  };

  // Function to delete a saved address
  const deleteSavedAddress = async (addressId: string) => {
    try {
      const response = await fetch(`/api/user/addresses/${addressId}`, {
        method: "DELETE",
      });

      const result = await response.json();
      if (result.success) {
        toast.success("Address deleted successfully!");
        loadSavedAddresses();

        // If we deleted the currently selected address, clear selection
        if (selectedSavedAddress?.id === addressId) {
          setSelectedSavedAddress(null);
        }
      } else {
        toast.error(result.error || "Failed to delete address");
      }
    } catch (error) {
      console.error("Delete address error:", error);
      toast.error("Failed to delete address");
    }
  };

  const canProceedFromLocation = () => {
    return (
      ((userProfile?.homeAddress &&
        userProfile?.homeLat &&
        userProfile?.homeLng) ||
        selectedSavedAddress) &&
      routeData
    );
  };

  const loadFuelPrice = async () => {
    try {
      const response = await fetch("/api/fuel/current-price");
      const data = await response.json();

      if (data.success && data.data.price) {
        setFuelPrice(data.data.price);
      }
    } catch (error) {
      console.error("Failed to load fuel price:", error);
      // Keep fallback price of 264.61
    }
  };

  const loadMonthData = async () => {
    try {
      // Load fuel price
      const fuelResponse = await fetch("/api/fuel/current-price");
      if (fuelResponse.ok) {
        const fuelData = await fuelResponse.json();
        if (fuelData.success) {
          setFuelPrice(fuelData.data.price);
        }
      }

      // Load holidays
      const holidaysResponse = await fetch(
        `/api/calendar/holidays?year=${selectedMonth.getFullYear()}`
      );
      if (holidaysResponse.ok) {
        const holidaysData = await holidaysResponse.json();
        if (holidaysData.success) {
          const parsedHolidays = holidaysData.data.map((h: any) => ({
            ...h,
            date: new Date(h.date),
          }));
          setHolidays(parsedHolidays);
        }
      }
    } catch (error) {
      console.error("Failed to load month data:", error);
    }
  };

  const calculateFuelAllowance = useCallback(() => {
    if (!routeData) return;

    let wfoDays: number;
    if (calculationMethod === "calendar") {
      // Filter out any future dates that might have been selected
      const today = new Date();
      const validSelectedDays = selectedWFODays.filter((day) => day <= today);
      wfoDays = validSelectedDays.length;

      // Update the selected days to remove any future dates
      if (validSelectedDays.length !== selectedWFODays.length) {
        setSelectedWFODays(validSelectedDays);
      }
    } else {
      const monthStart = startOfMonth(selectedMonth);
      const monthEnd = endOfMonth(selectedMonth);
      const today = new Date();
      const actualEnd = monthEnd > today ? today : monthEnd;

      const totalWorkingDays = eachDayOfInterval({
        start: monthStart,
        end: actualEnd,
      }).filter((day) => !isWeekend(day)).length;

      wfoDays = Math.round((wfoPercentage[0] / 100) * totalWorkingDays);
    }

    const dailyDistance = routeData.distance * 2; // Round trip
    const monthlyDistance = dailyDistance * wfoDays;
    const fuelRequired = monthlyDistance / 20; // CD-70 efficiency: 20km/L
    const fuelCost = fuelRequired * fuelPrice;
    const companyContribution = fuelCost * 0.3; // 30% company contribution
    const employeeContribution = fuelCost * 0.7; // 70% employee contribution

    // Calculate actual working days up to today
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);
    const today = new Date();
    const actualEnd = monthEnd > today ? today : monthEnd;
    const actualWorkingDays = eachDayOfInterval({
      start: monthStart,
      end: actualEnd,
    }).filter((day) => !isWeekend(day)).length;

    const calculationResult: FuelCalculation = {
      dailyDistance,
      monthlyDistance,
      fuelRequired,
      fuelCost,
      allowanceAmount: companyContribution,
      companyContribution,
      employeeContribution,
      workingDays: actualWorkingDays, // Use actual working days up to today
      wfoDays,
    };

    setCalculation(calculationResult);
    setIsCalculationComplete(true);
  }, [
    routeData,
    calculationMethod,
    wfoPercentage,
    selectedWFODays,
    fuelPrice,
    selectedMonth,
  ]);

  // PDF Export function
  const exportToPDF = async () => {
    if (!calculation || !userProfile) return;

    setExporting(true);
    try {
      const pdf = new jsPDF();

      // Header
      pdf.setFontSize(20);
      pdf.text("DPL Fuel Allowance Report", 20, 20);

      pdf.setFontSize(12);
      pdf.text(`Month: ${format(selectedMonth, "MMMM yyyy")}`, 20, 35);
      pdf.text(`Generated: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 20, 45);

      // Employee Details
      pdf.setFontSize(14);
      pdf.text("Employee Details:", 20, 65);
      pdf.setFontSize(11);
      pdf.text(`Email: ${userProfile.email || "N/A"}`, 25, 75);

      // Use selected saved address name/tag instead of full address
      const addressLabel =
        selectedSavedAddress?.name ||
        (userProfile.homeAddress ? "Home" : "N/A");
      pdf.text(`Location: ${addressLabel}`, 25, 85);

      // Calculation Details
      pdf.setFontSize(14);
      pdf.text("Calculation Breakdown:", 20, 105);

      const tableData = [
        ["Description", "Value"],
        ["WFO Days", `${calculation.wfoDays} days`],
        [
          "Daily Distance (Round Trip)",
          `${calculation.dailyDistance.toFixed(1)} km`,
        ],
        ["Monthly Distance", `${calculation.monthlyDistance.toFixed(1)} km`],
        ["Fuel Required", `${calculation.fuelRequired.toFixed(2)} L`],
        ["Petrol Price Used", `Rs ${fuelPrice}/L`],
        ["Total Fuel Cost", `Rs ${calculation.fuelCost.toFixed(2)}`],
        [
          "Company Contribution (30%)",
          `Rs ${calculation.companyContribution.toFixed(2)}`,
        ],
        [
          "Employee Contribution (70%)",
          `Rs ${calculation.employeeContribution.toFixed(2)}`,
        ],
      ];

      // Add table
      autoTable(pdf, {
        startY: 125,
        head: [tableData[0]],
        body: tableData.slice(1),
        theme: "grid",
        styles: { fontSize: 10 },
        headStyles: { fillColor: [59, 130, 246] },
      });

      // Save PDF
      pdf.save(`DPL-Fuel-Allowance-${format(selectedMonth, "MMM-yyyy")}.pdf`);
      toast.success("PDF exported successfully!");
    } catch (error) {
      console.error("PDF export error:", error);
      toast.error("Failed to export PDF");
    } finally {
      setExporting(false);
    }
  };

  // Save calculation function
  const saveCalculation = async () => {
    if (!calculation || !userProfile || saving) return;

    setSaving(true);
    try {
      // Filter out future dates from selectedWFODays
      const today = new Date();
      const validWFODays = selectedWFODays.filter((day) => day <= today);

      const saveData = {
        calculation: {
          ...calculation,
          petrolPrice: fuelPrice, // Ensure we have the current fuel price
        },
        month: selectedMonth.getMonth() + 1,
        year: selectedMonth.getFullYear(),
        calculationMethod,
        routeData,
        selectedWFODays:
          calculationMethod === "calendar" ? validWFODays : undefined,
        wfoPercentage:
          calculationMethod === "percentage" ? wfoPercentage[0] : undefined,
      };

      console.log("Saving calculation data:", saveData); // Debug log

      const response = await fetch("/api/calculate/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saveData),
      });

      const result = await response.json();

      if (result.success) {
        toast.success("Calculation saved successfully!");
        // Add to history only if not already present
        setCalculationHistory((prev) => {
          const existingIndex = prev.findIndex(
            (item) => item.id === result.data.id
          );
          const newItem = {
            id: result.data.id,
            monthLabel: format(selectedMonth, "MMM yyyy"),
            allowance: calculation.allowanceAmount,
            wfoDays: calculation.wfoDays,
            savedAt: new Date().toISOString(),
            ...saveData,
          };

          if (existingIndex >= 0) {
            // Update existing item
            const updated = [...prev];
            updated[existingIndex] = newItem;
            return updated;
          } else {
            // Add new item
            return [newItem, ...prev];
          }
        });
      } else {
        console.error("Save failed:", result);
        toast.error(result.error || "Failed to save calculation");
      }
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save calculation");
    } finally {
      setSaving(false);
    }
  };

  // Start new calculation
  const startNewCalculation = () => {
    setIsCalculationComplete(false);
    setCalculation(null);
    setCurrentStep("location");
  };

  // Load calculation history
  const loadCalculationHistory = async () => {
    try {
      // This would fetch from the database in a real implementation
      // For now, using local state
      setShowHistory(true);
    } catch (error) {
      console.error("Failed to load history:", error);
      toast.error("Failed to load calculation history");
    }
  };

  // Load saved addresses
  const loadSavedAddresses = async () => {
    try {
      const response = await fetch("/api/user/addresses");
      const data = await response.json();

      if (data.success) {
        setSavedAddresses(data.addresses || []);

        // Set the primary address as selected if none is selected
        const primaryAddress = data.addresses?.find(
          (addr: any) => addr.isPrimary
        );
        if (primaryAddress && !selectedSavedAddress) {
          setSelectedSavedAddress(primaryAddress);
        }
      }
    } catch (error) {
      console.error("Failed to load saved addresses:", error);
    }
  };

  // Recalculate when dependencies change
  useEffect(() => {
    if (routeData && calculationMethod) {
      calculateFuelAllowance();
    }
  }, [
    routeData,
    calculationMethod,
    wfoPercentage,
    selectedWFODays,
    fuelPrice,
    selectedMonth,
  ]);

  if (dataLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">
                DPL Fuel Allowance Calculator
              </h1>
              <p className="text-muted-foreground mt-1">
                Calculate your monthly petrol allowance for{" "}
                {format(selectedMonth, "MMMM yyyy")}
              </p>
            </div>

            {/* Status and Navigation */}
            <div className="flex items-center gap-4">
              {isCalculationComplete && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" />
                  Calculation Complete
                </Badge>
              )}

              {/* Month Navigation - Only available when not on results step */}
              {!isCalculationComplete && currentStep !== "results" && (
                <div className="flex items-center gap-2 bg-card rounded-lg border p-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setSelectedMonth(subMonths(selectedMonth, 1))
                    }
                    className="h-8 w-8"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm font-medium px-3">
                    {format(selectedMonth, "MMM yyyy")}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setSelectedMonth(addMonths(selectedMonth, 1))
                    }
                    className="h-8 w-8"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/protected" className="flex items-center gap-1">
                    <ArrowLeft className="h-3 w-3" />
                    Dashboard
                  </Link>
                </Button>
                {isCalculationComplete && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={loadCalculationHistory}
                      className="flex items-center gap-1"
                    >
                      <History className="h-3 w-3" />
                      History
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={startNewCalculation}
                      className="flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      New
                    </Button>
                  </>
                )}
                <Button variant="outline" size="icon" asChild>
                  <Link href="/user/settings" className="flex items-center">
                    <User className="h-4 w-4" />
                  </Link>
                </Button>
                <LogoutButton />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          {/* Step 1: Location Setup */}
          {currentStep === "location" && (
            <motion.div
              key="location"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">
                  Welcome! Let's set up your profile
                </h2>
                <p className="text-muted-foreground max-w-2xl mx-auto">
                  We need your home address to calculate the distance to your
                  office (EOBI Building, I-8 Markaz, Islamabad)
                </p>
              </div>

              {/* Saved Addresses Section */}
              {savedAddresses.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <MapPin className="h-5 w-5" />
                      Saved Addresses
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3">
                      {savedAddresses.map((address) => (
                        <div
                          key={address.id}
                          className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                            selectedSavedAddress?.id === address.id
                              ? "border-primary bg-primary/10"
                              : "border-border hover:border-primary/50"
                          }`}
                          onClick={() => selectSavedAddress(address)}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">
                                  {address.name}
                                </span>
                                {address.isPrimary && (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs"
                                  >
                                    Primary
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground mt-1">
                                {address.address}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteSavedAddress(address.id);
                              }}
                              className="text-destructive hover:text-destructive"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="text-center">
                <span className="text-sm text-muted-foreground">
                  Or add a new address:
                </span>
              </div>

              <LocationSelector
                onLocationSelect={handleLocationSelect}
                defaultLocation={
                  userProfile?.homeAddress
                    ? {
                        address: userProfile.homeAddress,
                        lat: userProfile.homeLat || 0,
                        lng: userProfile.homeLng || 0,
                        verified: true,
                        isDefault: false,
                      }
                    : null
                }
                title="Enter Your Home Address"
                placeholder="Enter your home address (e.g., G-10, Islamabad)"
              />

              {/* Validation Warning */}
              {!canProceedFromLocation() && (
                <div className="p-4 bg-yellow-900/20 border border-yellow-800 rounded-lg">
                  <div className="flex items-center gap-2 text-yellow-200">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-sm">
                      Please select your home address to calculate the route
                      distance
                    </span>
                  </div>
                </div>
              )}

              {/* Route Information */}
              {routeData && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-4 bg-green-900/20 border border-green-800 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <Route className="h-5 w-5 text-green-400" />
                    <div>
                      <div className="font-medium text-green-200">
                        Route Calculated Successfully
                      </div>
                      <div className="text-sm text-green-300">
                        Distance: {routeData.distance.toFixed(1)} km • Duration:{" "}
                        {Math.round(routeData.duration)} mins
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              <div className="flex justify-center">
                <Button
                  onClick={() => {
                    if (canProceedFromLocation()) {
                      setCurrentStep("method");
                    } else {
                      toast.error("Please select your home address first");
                    }
                  }}
                  disabled={!canProceedFromLocation() || loading}
                  className="min-w-64"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Calculating Route...
                    </>
                  ) : (
                    <>
                      Continue to Method Selection
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Method Choice */}
          {currentStep === "method" && (
            <motion.div
              key="method-choice"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold mb-2">Choose Your Method</h2>
                <p className="text-muted-foreground">
                  How would you like to set your working days for{" "}
                  {format(selectedMonth, "MMMM yyyy")}?
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Card
                    className="cursor-pointer hover:border-primary transition-colors h-full"
                    onClick={() => {
                      setCalculationMethod("calendar");
                      setCurrentStep("calendar");
                    }}
                  >
                    <CardContent className="p-8 text-center">
                      <Calendar className="h-16 w-16 text-primary mx-auto mb-4" />
                      <h3 className="text-xl font-bold mb-2">
                        Calendar Method
                      </h3>
                      <p className="text-muted-foreground">
                        Click on calendar days to mark them as WFO or non-WFO.
                        Perfect for irregular schedules.
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Card
                    className="cursor-pointer hover:border-primary transition-colors h-full"
                    onClick={() => {
                      setCalculationMethod("percentage");
                      setCurrentStep("percentage");
                    }}
                  >
                    <CardContent className="p-8 text-center">
                      <TrendingUp className="h-16 w-16 text-primary mx-auto mb-4" />
                      <h3 className="text-xl font-bold mb-2">
                        Percentage Method
                      </h3>
                      <p className="text-muted-foreground">
                        Set your WFO percentage and add any leave days. Quick
                        and simple for consistent schedules.
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              {/* Show saved route info */}
              {routeData && (
                <Card className="max-w-2xl mx-auto">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Route className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <div className="font-medium">
                            Home to Office: {routeData.distance.toFixed(1)} km
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Calculated and saved • Round trip:{" "}
                            {(routeData.distance * 2).toFixed(1)} km
                          </div>
                        </div>
                      </div>
                      <Badge variant="secondary">Saved</Badge>
                    </div>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          )}

          {/* Step 3: Calendar Method */}
          {currentStep === "calendar" && (
            <motion.div
              key="calendar"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Calendar Method</h2>
                  <p className="text-muted-foreground">
                    Click days to toggle WFO/Non-WFO
                  </p>
                </div>
                <Button
                  onClick={() => setCurrentStep("results")}
                  disabled={selectedWFODays.length === 0}
                >
                  Calculate Allowance
                </Button>
              </div>

              <CalendarWidget
                selectedMonth={selectedMonth}
                holidays={holidays}
                leaves={leaves}
                onHolidayAdd={() => {}}
                onHolidayEdit={() => {}}
                onHolidayDelete={() => {}}
                onLeaveAdd={() => {}}
                onLeaveEdit={() => {}}
                onLeaveDelete={() => {}}
                onMonthChange={setSelectedMonth}
                weekendWorkEnabled={false}
                selectedWFODays={selectedWFODays}
                onWFODaysChange={setSelectedWFODays}
                disableNavigation={false}
              />
            </motion.div>
          )}

          {/* Step 4: Percentage Method */}
          {currentStep === "percentage" && (
            <motion.div
              key="percentage"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Percentage Method</h2>
                  <p className="text-muted-foreground">
                    Set your WFO percentage for{" "}
                    {format(selectedMonth, "MMMM yyyy")}
                  </p>
                </div>
                <Button onClick={() => setCurrentStep("results")}>
                  Calculate Allowance
                </Button>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>WFO Percentage</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {(() => {
                      const monthStart = startOfMonth(selectedMonth);
                      const monthEnd = endOfMonth(selectedMonth);
                      const today = new Date();
                      const actualEnd = monthEnd > today ? today : monthEnd;
                      const availableWorkingDays = eachDayOfInterval({
                        start: monthStart,
                        end: actualEnd,
                      }).filter((day) => !isWeekend(day)).length;

                      return `Available working days in ${format(
                        selectedMonth,
                        "MMMM"
                      )}: ${availableWorkingDays} days`;
                    })()}
                  </p>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* WFO Percentage Slider */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        WFO Percentage
                      </span>
                      <Badge variant="secondary" className="text-lg px-3 py-1">
                        {wfoPercentage[0]}%
                      </Badge>
                    </div>
                    <Slider
                      value={wfoPercentage}
                      onValueChange={setWfoPercentage}
                      max={100}
                      min={0}
                      step={5}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>0% (All WFH)</span>
                      <span>100% (All WFO)</span>
                    </div>
                  </div>

                  {/* Calculated Days Preview */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-blue-900/20 rounded-lg border border-blue-800">
                      <div className="text-2xl font-bold text-blue-400">
                        {(() => {
                          const monthStart = startOfMonth(selectedMonth);
                          const monthEnd = endOfMonth(selectedMonth);
                          const today = new Date();
                          const actualEnd = monthEnd > today ? today : monthEnd;
                          const availableWorkingDays = eachDayOfInterval({
                            start: monthStart,
                            end: actualEnd,
                          }).filter((day) => !isWeekend(day)).length;

                          return Math.round(
                            (wfoPercentage[0] / 100) * availableWorkingDays
                          );
                        })()}
                      </div>
                      <div className="text-sm text-blue-300 mt-1">WFO Days</div>
                    </div>
                    <div className="text-center p-4 bg-gray-800 rounded-lg border border-gray-700">
                      <div className="text-2xl font-bold text-gray-300">
                        {(() => {
                          const monthStart = startOfMonth(selectedMonth);
                          const monthEnd = endOfMonth(selectedMonth);
                          const today = new Date();
                          const actualEnd = monthEnd > today ? today : monthEnd;
                          const availableWorkingDays = eachDayOfInterval({
                            start: monthStart,
                            end: actualEnd,
                          }).filter((day) => !isWeekend(day)).length;

                          const wfoDays = Math.round(
                            (wfoPercentage[0] / 100) * availableWorkingDays
                          );
                          return availableWorkingDays - wfoDays;
                        })()}
                      </div>
                      <div className="text-sm text-gray-400 mt-1">WFH Days</div>
                    </div>
                    <div className="text-center p-4 bg-green-900/20 rounded-lg border border-green-800">
                      <div className="text-2xl font-bold text-green-400">
                        {(() => {
                          const monthStart = startOfMonth(selectedMonth);
                          const monthEnd = endOfMonth(selectedMonth);
                          const today = new Date();
                          const actualEnd = monthEnd > today ? today : monthEnd;
                          return eachDayOfInterval({
                            start: monthStart,
                            end: actualEnd,
                          }).filter((day) => !isWeekend(day)).length;
                        })()}
                      </div>
                      <div className="text-sm text-green-300 mt-1">
                        Available Days
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 5: Results */}
          {currentStep === "results" && calculation && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Your Fuel Allowance</h2>
                  <p className="text-muted-foreground">
                    {format(selectedMonth, "MMMM yyyy")} calculation
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={loadCalculationHistory}
                    className="flex items-center gap-2"
                  >
                    <History className="h-4 w-4" />
                    History
                  </Button>
                  <Button
                    variant="outline"
                    onClick={startNewCalculation}
                    className="flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    New Calculation
                  </Button>
                </div>
              </div>

              {/* Main Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="bg-blue-900/20 border-blue-800">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-8 w-8 text-blue-400" />
                      <div>
                        <p className="text-2xl font-bold text-blue-400">
                          {calculation.wfoDays}
                        </p>
                        <p className="text-xs text-blue-300">WFO Days</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-gray-800 border-gray-700">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-2">
                      <Route className="h-8 w-8 text-gray-400" />
                      <div>
                        <p className="text-2xl font-bold text-gray-300">
                          {calculation.dailyDistance.toFixed(1)}
                        </p>
                        <p className="text-xs text-gray-400">
                          Daily Distance (km)
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-orange-900/20 border-orange-800">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-2">
                      <Fuel className="h-8 w-8 text-orange-400" />
                      <div>
                        <p className="text-2xl font-bold text-orange-400">
                          {calculation.fuelRequired.toFixed(1)}
                        </p>
                        <p className="text-xs text-orange-300">
                          Fuel Required (L)
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-green-900/20 border-green-800">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-2">
                      <DollarSign className="h-8 w-8 text-green-400" />
                      <div>
                        <p className="text-2xl font-bold text-green-400">
                          Rs {calculation.allowanceAmount.toFixed(0)}
                        </p>
                        <p className="text-xs text-green-300">Your Allowance</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Detailed Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle>Calculation Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-4">
                      <h4 className="font-semibold text-lg">Distance</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>One-way distance:</span>
                          <span className="font-medium">
                            {(calculation.dailyDistance / 2).toFixed(1)} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Round trip:</span>
                          <span className="font-medium">
                            {calculation.dailyDistance.toFixed(1)} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Monthly distance:</span>
                          <span className="font-medium">
                            {calculation.monthlyDistance.toFixed(1)} km
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="font-semibold text-lg">Cost</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Fuel required:</span>
                          <span className="font-medium">
                            {calculation.fuelRequired.toFixed(2)} L
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Fuel cost @ Rs {fuelPrice}/L:</span>
                          <span className="font-medium">
                            Rs {calculation.fuelCost.toFixed(0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-green-400">
                          <span>Company contribution (30%):</span>
                          <span className="font-bold">
                            Rs {calculation.companyContribution.toFixed(0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-gray-400">
                          <span>Your cost (70%):</span>
                          <span className="font-medium">
                            Rs {calculation.employeeContribution.toFixed(0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-center gap-4">
                <Button
                  onClick={saveCalculation}
                  disabled={saving}
                  className="flex items-center gap-2"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save Calculation"}
                </Button>

                <Button
                  variant="outline"
                  onClick={exportToPDF}
                  disabled={exporting}
                  className="flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  {exporting ? "Exporting..." : "Export PDF"}
                </Button>
              </div>

              {/* History Panel */}
              {showHistory && calculationHistory.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <History className="h-5 w-5" />
                      Calculation History
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {calculationHistory.slice(0, 5).map((calc) => (
                        <div
                          key={calc.id}
                          className="flex items-center justify-between p-3 bg-gray-800 rounded-lg"
                        >
                          <div>
                            <p className="font-medium">{calc.monthLabel}</p>
                            <p className="text-sm text-gray-400">
                              {calc.wfoDays} WFO days
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-green-400">
                              Rs {calc.allowance.toFixed(0)}
                            </p>
                            <p className="text-xs text-gray-500">
                              {format(calc.savedAt, "dd MMM, HH:mm")}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer with current fuel price */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t border-border z-10">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
            <Fuel className="h-4 w-4 text-orange-500" />
            <span>
              Current Petrol Price:{" "}
              <strong className="text-foreground">Rs {fuelPrice}/L</strong>
            </span>
            <Badge
              variant="secondary"
              className="bg-green-900/30 text-green-300 border-green-700"
            >
              Updated Today
            </Badge>
          </div>
        </div>
      </div>

      {/* Add bottom padding to prevent content overlap with fixed footer */}
      <div className="h-16"></div>

      {/* Settings Modal */}
      {/* Removed ProfileSettingsModal import and usage */}
    </div>
  );
};
