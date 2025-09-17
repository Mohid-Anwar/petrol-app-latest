import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// PUT /api/user/addresses/[id] - Update a specific address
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
    const body = await request.json();
    const { name, address, lat, lng } = body;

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

    // Prepare update data (only include provided fields)
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (address !== undefined) updateData.address = address;
    if (lat !== undefined) updateData.latitude = lat;
    if (lng !== undefined) updateData.longitude = lng;

    const { data: updatedAddress, error } = await supabase
      .from("saved_addresses")
      .update(updateData)
      .eq("id", addressId)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Update address error:", error);
      return NextResponse.json(
        { error: "Failed to update address" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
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
    console.error("Update address error:", error);
    return NextResponse.json(
      { error: "Failed to update address" },
      { status: 500 }
    );
  }
}

// DELETE /api/user/addresses/[id] - Delete a specific address
export async function DELETE(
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

    // Verify the address belongs to the user and get its details
    const { data: existingAddress, error: fetchError } = await supabase
      .from("saved_addresses")
      .select("*")
      .eq("id", addressId)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !existingAddress) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }

    // Don't allow deleting the primary address if there are other addresses
    if (existingAddress.is_primary) {
      const { count } = await supabase
        .from("saved_addresses")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      if (count && count > 1) {
        return NextResponse.json(
          {
            error:
              "Cannot delete primary address. Please set another address as primary first.",
          },
          { status: 400 }
        );
      }
    }

    const { error } = await supabase
      .from("saved_addresses")
      .delete()
      .eq("id", addressId)
      .eq("user_id", user.id);

    if (error) {
      console.error("Delete address error:", error);
      return NextResponse.json(
        { error: "Failed to delete address" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Address deleted successfully",
    });
  } catch (error) {
    console.error("Delete address error:", error);
    return NextResponse.json(
      { error: "Failed to delete address" },
      { status: 500 }
    );
  }
}
