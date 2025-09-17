import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// GET /api/user/addresses - Get all saved addresses for the user
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: addresses, error } = await supabase
      .from("saved_addresses")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch addresses error:", error);
      return NextResponse.json(
        { error: "Failed to fetch addresses" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      addresses: (addresses || []).map((addr) => ({
        id: addr.id,
        name: addr.name,
        address: addr.address,
        lat: addr.latitude,
        lng: addr.longitude,
        isPrimary: addr.is_primary,
        createdAt: addr.created_at,
      })),
    });
  } catch (error) {
    console.error("Fetch addresses error:", error);
    return NextResponse.json(
      { error: "Failed to fetch addresses" },
      { status: 500 }
    );
  }
}

// POST /api/user/addresses - Create a new saved address
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, address, lat, lng, isPrimary = false } = body;

    // Validate required fields
    if (!name || !address || !lat || !lng) {
      return NextResponse.json(
        { error: "Missing required fields: name, address, lat, lng" },
        { status: 400 }
      );
    }

    // If setting as primary, first unset all other primary addresses
    if (isPrimary) {
      await supabase
        .from("saved_addresses")
        .update({ is_primary: false })
        .eq("user_id", user.id);
    }

    const { data: newAddress, error } = await supabase
      .from("saved_addresses")
      .insert({
        user_id: user.id,
        name,
        address,
        latitude: lat,
        longitude: lng,
        is_primary: isPrimary,
      })
      .select()
      .single();

    if (error) {
      console.error("Create address error:", error);
      return NextResponse.json(
        { error: "Failed to create address" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      address: {
        id: newAddress.id,
        name: newAddress.name,
        address: newAddress.address,
        lat: newAddress.latitude,
        lng: newAddress.longitude,
        isPrimary: newAddress.is_primary,
        createdAt: newAddress.created_at,
      },
    });
  } catch (error) {
    console.error("Create address error:", error);
    return NextResponse.json(
      { error: "Failed to create address" },
      { status: 500 }
    );
  }
}
