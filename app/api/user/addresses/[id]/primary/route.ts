import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// PUT /api/user/addresses/[id]/primary - Set an address as primary
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const addressId = (await params).id;

    // Verify the address belongs to the user
    const { data: existingAddress, error: fetchError } = await supabase
      .from("saved_addresses")
      .select("*")
      .eq("id", addressId)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !existingAddress) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }

    // First, unset all other primary addresses for this user
    const { error: unsetError } = await supabase
      .from("saved_addresses")
      .update({ is_primary: false })
      .eq("user_id", user.id);

    if (unsetError) {
      console.error("Unset primary addresses error:", unsetError);
      return NextResponse.json(
        { error: "Failed to update primary status" },
        { status: 500 }
      );
    }

    // Set the selected address as primary
    const { data: updatedAddress, error: setPrimaryError } = await supabase
      .from("saved_addresses")
      .update({ is_primary: true })
      .eq("id", addressId)
      .eq("user_id", user.id)
      .select()
      .single();

    if (setPrimaryError) {
      console.error("Set primary address error:", setPrimaryError);
      return NextResponse.json(
        { error: "Failed to set primary address" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Primary address updated successfully",
      address: {
        id: updatedAddress.id,
        name: updatedAddress.name,
        address: updatedAddress.address,
        lat: updatedAddress.latitude,
        lng: updatedAddress.longitude,
        isPrimary: updatedAddress.is_primary,
        createdAt: updatedAddress.created_at,
      },
    });
  } catch (error) {
    console.error("Set primary address error:", error);
    return NextResponse.json(
      { error: "Failed to set primary address" },
      { status: 500 }
    );
  }
}
