import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    // Parse request body once and store it
    const body = await request.json();
    const { origin, destination } = body;

    console.log("Route calculation request:", { origin, destination });

    // Validate coordinates
    if (
      !Array.isArray(origin) ||
      !Array.isArray(destination) ||
      origin.length !== 2 ||
      destination.length !== 2
    ) {
      return NextResponse.json(
        { error: "Invalid coordinates format" },
        { status: 400 }
      );
    }

    // Check if API key exists and is valid
    const apiKey = process.env.NEXT_PUBLIC_OPENROUTE_API_KEY;

    if (!apiKey || apiKey.trim() === "") {
      console.log(
        "No OpenRouteService API key found, using Haversine distance"
      );
      return calculateHaversineDistance(origin, destination);
    }

    try {
      const requestBody = {
        coordinates: [origin, destination],
        format: "geojson",
        instructions: false,
      };

      console.log("Calling OpenRouteService API with:", requestBody);

      const orsResponse = await fetch(
        `https://api.openrouteservice.org/v2/directions/driving-car`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(requestBody),
        }
      );

      if (!orsResponse.ok) {
        const errorText = await orsResponse.text();
        console.error(
          "OpenRouteService API error:",
          orsResponse.status,
          errorText
        );

        // Fall back to Haversine calculation
        console.log("Falling back to Haversine distance calculation");
        return calculateHaversineDistance(origin, destination);
      }

      const data = await orsResponse.json();
      console.log("OpenRouteService response received, processing...");

      // Check if we got valid route data
      if (!data.routes || data.routes.length === 0) {
        console.log("No routes found in response, falling back to Haversine");
        return calculateHaversineDistance(origin, destination);
      }

      const route = data.routes[0];

      // Try different possible route data structures
      let distance = 0;
      let duration = 0;

      if (route.summary) {
        // Standard OpenRouteService response format
        distance = route.summary.distance / 1000; // Convert to km
        duration = route.summary.duration / 60; // Convert to minutes

        console.log("Route calculation successful:", {
          distance: distance,
          duration: duration,
          roundedDistance: Math.round(distance * 10) / 10,
          source: "OpenRouteService",
        });
      } else {
        console.log("Invalid route summary, falling back to Haversine");
        return calculateHaversineDistance(origin, destination);
      }

      return NextResponse.json({
        success: true,
        distance: Math.round(distance * 10) / 10, // Round to 1 decimal
        duration: Math.round(duration),
        coordinates: route.geometry || [
          [origin[0], origin[1]],
          [destination[0], destination[1]],
        ],
        source: "OpenRouteService",
        fallback: false,
      });
    } catch (orsError) {
      console.error("OpenRouteService API call failed:", orsError);
      console.log("Falling back to Haversine distance calculation");
      return calculateHaversineDistance(origin, destination);
    }
  } catch (error) {
    console.error("Route calculation error:", error);
    return NextResponse.json(
      { error: "Failed to calculate route" },
      { status: 500 }
    );
  }
}

// Haversine distance calculation (fallback)
function calculateHaversineDistance(origin: number[], destination: number[]) {
  const [originLng, originLat] = origin;
  const [destLng, destLat] = destination;

  console.log("Using Haversine calculation for:", {
    originLat,
    originLng,
    destLat,
    destLng,
  });

  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(destLat - originLat);
  const dLng = toRadians(destLng - originLng);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(originLat)) *
      Math.cos(toRadians(destLat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  // Estimate duration assuming average speed of 30 km/h in city traffic
  const duration = (distance / 30) * 60; // Convert to minutes

  console.log("Haversine calculation result:", {
    distance: distance,
    roundedDistance: Math.round(distance * 10) / 10,
    duration: Math.round(duration),
    source: "Haversine",
  });

  return NextResponse.json({
    success: true,
    distance: Math.round(distance * 10) / 10,
    duration: Math.round(duration),
    coordinates: [origin, destination],
    source: "Haversine",
    fallback: true,
  });
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}
