import { NextRequest, NextResponse } from "next/server";

interface CalculationRequest {
  origin: [number, number]; // [lng, lat]
  destination?: [number, number]; // Default to EOBI building
  wfoPercentage: number;
  workingDays: number;
  vehicleEfficiency?: number; // Default to 20 km/L for CD-70
  companyContributionRate?: number; // Default to 30%
  month: number;
  year: number;
  holidays?: string[]; // Holiday date strings
  leaves?: string[]; // Leave date strings
}

interface CalculationResult {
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
}

export async function POST(request: NextRequest) {
  try {
    const body: CalculationRequest = await request.json();

    // Validate required fields
    if (
      !body.origin ||
      !body.wfoPercentage ||
      !body.workingDays ||
      !body.month ||
      !body.year
    ) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: origin, wfoPercentage, workingDays, month, year",
        },
        { status: 400 }
      );
    }

    // Set defaults
    const destination = body.destination || [
      73.07549506554363, 33.668180513414214,
    ]; // EOBI Building

    const vehicleEfficiency = body.vehicleEfficiency || 20; // CD-70 efficiency
    const companyContributionRate = body.companyContributionRate || 0.3; // 30%

    // Get current fuel price
    let petrolPrice = 264.61; // Fallback
    try {
      const fuelResponse = await fetch(
        new URL("/api/fuel/current-price", request.url).href
      );
      if (fuelResponse.ok) {
        const fuelData = await fuelResponse.json();
        if (fuelData.success) {
          petrolPrice = fuelData.data.price;
        }
      }
    } catch {
      console.warn("Failed to fetch current fuel price, using fallback");
    }

    // Calculate route distance
    let routeInfo = { distance: 15, duration: 30, fallback: true }; // Default fallback
    try {
      const routeResponse = await fetch(
        new URL("/api/routes/calculate", request.url).href,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origin: body.origin,
            destination: destination,
          }),
        }
      );

      if (routeResponse.ok) {
        const routeData = await routeResponse.json();
        if (routeData.success) {
          routeInfo = {
            distance: routeData.distance,
            duration: routeData.duration,
            fallback: routeData.fallback || false,
          };
        }
      }
    } catch {
      console.warn("Failed to calculate route, using fallback distance");
    }

    // Perform calculations
    const wfoDays = Math.round((body.wfoPercentage / 100) * body.workingDays);
    const dailyDistance = routeInfo.distance * 2; // Round trip
    const monthlyDistance = dailyDistance * wfoDays;
    const fuelRequired = monthlyDistance / vehicleEfficiency;
    const fuelCost = fuelRequired * petrolPrice;
    const companyContribution = fuelCost * companyContributionRate;
    const employeeContribution = fuelCost - companyContribution;

    const result: CalculationResult = {
      dailyDistance,
      monthlyDistance,
      fuelRequired,
      fuelCost,
      allowanceAmount: companyContribution,
      companyContribution,
      employeeContribution,
      workingDays: body.workingDays,
      wfoDays,
      petrolPrice,
      routeInfo,
    };

    return NextResponse.json({
      success: true,
      data: result,
      message: "Allowance calculated successfully",
      calculatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Allowance calculation error:", error);
    return NextResponse.json(
      {
        error: "Failed to calculate allowance",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
