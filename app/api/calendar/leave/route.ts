import { NextRequest, NextResponse } from "next/server";

// In-memory storage for demo purposes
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");
    const year = searchParams.get("year");

    let filteredLeaves = leaveStore;

    if (month && year) {
      const monthNum = parseInt(month) - 1;
      const yearNum = parseInt(year);

      filteredLeaves = leaveStore.filter((leave) => {
        const startDate = new Date(leave.startDate);
        const endDate = new Date(leave.endDate);
        return (
          (startDate.getMonth() === monthNum &&
            startDate.getFullYear() === yearNum) ||
          (endDate.getMonth() === monthNum && endDate.getFullYear() === yearNum)
        );
      });
    }

    return NextResponse.json({
      success: true,
      data: filteredLeaves,
      count: filteredLeaves.length,
    });
  } catch (error) {
    console.error("Leave fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch leaves" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const leaveData = await request.json();

    // Validate required fields
    if (!leaveData.startDate || !leaveData.endDate || !leaveData.type) {
      return NextResponse.json(
        { error: "Missing required fields: startDate, endDate, type" },
        { status: 400 }
      );
    }

    // Validate dates
    const startDate = new Date(leaveData.startDate);
    const endDate = new Date(leaveData.endDate);

    if (startDate > endDate) {
      return NextResponse.json(
        { error: "End date must be after start date" },
        { status: 400 }
      );
    }

    const newLeave = {
      id: Date.now().toString(),
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      type: leaveData.type,
      reason: leaveData.reason || "",
      isHalfDay: leaveData.isHalfDay || false,
      color: leaveData.color || "#f59e0b",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    leaveStore.push(newLeave);

    return NextResponse.json({
      success: true,
      data: newLeave,
      message: "Leave added successfully",
    });
  } catch (error) {
    console.error("Leave creation error:", error);
    return NextResponse.json(
      { error: "Failed to create leave" },
      { status: 500 }
    );
  }
}
