import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface SaveCalculationRequest {
  calculation: {
    dailyDistance: number;
    monthlyDistance: number;
    fuelRequired: number;
    fuelCost: number;
    allowanceAmount: number;
    companyContribution: number;
    employeeContribution: number;
    workingDays: number;
    wfoDays: number;
    petrolPrice: number;
    routeInfo: {
      distance: number;
      duration: number;
      fallback: boolean;
    };
  };
  month: number;
  year: number;
  calculationMethod: "calendar" | "percentage";
  routeData?: {
    distance: number;
    duration: number;
    origin: [number, number];
    destination: [number, number];
  };
  selectedWFODays?: Date[];
  wfoPercentage?: number;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: SaveCalculationRequest = await request.json();

    // Save to monthly_calculations table using UPSERT to handle duplicates
    const { data: savedCalculation, error: saveError } = await supabase
      .from("monthly_calculations")
      .upsert(
        {
          user_id: user.id,
          month: body.month,
          year: body.year,
          wfo_percentage:
            body.wfoPercentage ||
            (body.calculation.wfoDays / body.calculation.workingDays) * 100,
          working_days: body.calculation.workingDays,
          estimated_wfo_days: body.calculation.wfoDays,
          total_distance_km: body.calculation.monthlyDistance,
          fuel_consumed_liters: body.calculation.fuelRequired,
          fuel_cost_pkr: body.calculation.fuelCost,
          allowance_amount_pkr: body.calculation.allowanceAmount,
          petrol_price_used: body.calculation.petrolPrice || 264.61, // Fallback price
          calculation_method: body.calculationMethod,
          calculation_details: {
            dailyDistance: body.calculation.dailyDistance,
            companyContribution: body.calculation.companyContribution,
            employeeContribution: body.calculation.employeeContribution,
            routeInfo: body.calculation.routeInfo,
          },
          working_days_breakdown: body.selectedWFODays
            ? {
                selectedDays: body.selectedWFODays,
                wfoPercentage: null,
              }
            : {
                selectedDays: null,
                wfoPercentage: body.wfoPercentage,
              },
          fuel_price_snapshot: {
            price: body.calculation.petrolPrice || 264.61,
            source: "API",
            updatedAt: new Date().toISOString(),
          },
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "user_id,month,year",
        }
      )
      .select()
      .single();

    if (saveError) {
      console.error("Database save error:", saveError);
      return NextResponse.json(
        {
          error: "Failed to save calculation",
          details: saveError.message,
          code: saveError.code,
        },
        { status: 500 }
      );
    }

    console.log("Calculation saved successfully:", {
      id: savedCalculation.id,
      month: savedCalculation.month,
      year: savedCalculation.year,
      user_id: savedCalculation.user_id,
    });

    return NextResponse.json({
      success: true,
      message: "Calculation saved successfully",
      data: {
        id: savedCalculation.id,
        savedAt: savedCalculation.created_at,
      },
    });
  } catch (error) {
    console.error("Save calculation error:", error);
    return NextResponse.json(
      { error: "Failed to save calculation" },
      { status: 500 }
    );
  }
}
