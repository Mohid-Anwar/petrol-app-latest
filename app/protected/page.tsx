"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CalendarIcon,
  DollarSign,
  TrendingUp,
  Fuel,
  Plus,
  History,
  FileText,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";

interface CalculationHistory {
  id: string;
  month: number;
  year: number;
  allowance_amount_pkr: number;
  fuel_consumed_liters: number;
  total_distance_km: number;
  working_days: number;
  estimated_wfo_days: number;
  calculation_method: string;
  created_at: string;
}

interface User {
  id: string;
  email?: string;
}

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [recentCalculations, setRecentCalculations] = useState<
    CalculationHistory[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const loadData = async () => {
    try {
      const supabase = createClient();
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData?.user) {
        router.push("/auth/login");
        return;
      }

      setUser(userData.user);

      // Fetch recent calculations
      const { data: calculations, error: calcError } = await supabase
        .from("monthly_calculations")
        .select("*")
        .eq("user_id", userData.user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (calcError) {
        console.error("Error loading calculations:", calcError);
        toast.error("Failed to load calculations");
      } else {
        setRecentCalculations(calculations || []);
      }
    } catch (error) {
      console.error("Dashboard load error:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [router]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Calculate statistics
  const totalCalculations = recentCalculations?.length || 0;
  const totalAllowances =
    recentCalculations?.reduce(
      (sum, calc) => sum + calc.allowance_amount_pkr,
      0
    ) || 0;
  const averageAllowance =
    totalCalculations > 0 ? totalAllowances / totalCalculations : 0;

  // Get current month calculation
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  const currentMonthCalc = recentCalculations?.find(
    (calc) => calc.month === currentMonth && calc.year === currentYear
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">
              DPL Fuel Allowance Calculator
            </h1>
            <p className="text-muted-foreground">
              Calculate your monthly petrol allowance for{" "}
              {format(new Date(), "MMMM yyyy")}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              <RefreshCw
                className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
            <Link href="/calculator">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Calculate Now
              </Button>
            </Link>
            <Link href="/user/settings">
              <Button variant="outline">Settings</Button>
            </Link>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Calculations
              </CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalCalculations}</div>
              <p className="text-xs text-muted-foreground">
                All time calculations
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Allowances
              </CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                Rs {totalAllowances.toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">Total earned</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Average Allowance
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                Rs {Math.round(averageAllowance).toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">Per month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {currentMonthCalc
                  ? `Rs ${currentMonthCalc.allowance_amount_pkr.toLocaleString()}`
                  : "Not calculated"}
              </div>
              <p className="text-xs text-muted-foreground">
                {format(new Date(), "MMMM yyyy")}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Recent Calculations */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Recent Calculations
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Your latest fuel allowance calculations
              </p>
            </div>
          </CardHeader>
          <CardContent>
            {recentCalculations.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <Fuel className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold mb-2">
                  No calculations yet
                </h3>
                <p className="text-muted-foreground mb-4">
                  Start by calculating your first fuel allowance
                </p>
                <Link href="/calculator">
                  <Button>Calculate Now</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {recentCalculations.map((calculation) => (
                  <div
                    key={calculation.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <CalendarIcon className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <div className="font-medium">
                          {format(
                            new Date(calculation.year, calculation.month - 1),
                            "MMMM yyyy"
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground flex items-center gap-4">
                          <span>
                            WFO Days: {calculation.estimated_wfo_days}
                          </span>
                          <span>
                            Distance: {calculation.total_distance_km}km
                          </span>
                          <span>
                            Fuel: {calculation.fuel_consumed_liters.toFixed(1)}L
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-green-600">
                        Rs {calculation.allowance_amount_pkr.toLocaleString()}
                      </div>
                      <div className="text-sm text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(calculation.created_at), "MMM dd")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
