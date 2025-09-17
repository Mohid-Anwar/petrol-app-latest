import { NextRequest, NextResponse } from "next/server";

// In-memory storage for demo purposes (shared with parent route)
// In production, this would use Supabase
const leaveStore: {
  id: string;
  startDate: string;
  endDate: string;
  type: string;
  reason: string;
  isHalfDay: boolean;
  color: string;
}[] = [];

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const updateData = await request.json();

    const leaveIndex = leaveStore.findIndex((leave) => leave.id === id);

    if (leaveIndex === -1) {
      return NextResponse.json({ error: "Leave not found" }, { status: 404 });
    }

    // Validate dates if provided
    if (updateData.startDate && updateData.endDate) {
      const startDate = new Date(updateData.startDate);
      const endDate = new Date(updateData.endDate);

      if (startDate > endDate) {
        return NextResponse.json(
          { error: "End date must be after start date" },
          { status: 400 }
        );
      }
    }

    // Update leave
    leaveStore[leaveIndex] = {
      ...leaveStore[leaveIndex],
      ...updateData,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      data: leaveStore[leaveIndex],
      message: "Leave updated successfully",
    });
  } catch (error) {
    console.error("Leave update error:", error);
    return NextResponse.json(
      { error: "Failed to update leave" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const leaveIndex = leaveStore.findIndex((leave) => leave.id === id);

    if (leaveIndex === -1) {
      return NextResponse.json({ error: "Leave not found" }, { status: 404 });
    }

    // Remove leave
    const deletedLeave = leaveStore.splice(leaveIndex, 1)[0];

    return NextResponse.json({
      success: true,
      data: deletedLeave,
      message: "Leave deleted successfully",
    });
  } catch (error) {
    console.error("Leave deletion error:", error);
    return NextResponse.json(
      { error: "Failed to delete leave" },
      { status: 500 }
    );
  }
}
