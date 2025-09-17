import { NextRequest, NextResponse } from "next/server";

// Pakistani public holidays for 2025
const PUBLIC_HOLIDAYS_2025 = [
  {
    id: "new-year",
    date: "2025-01-01",
    name: "New Year Day",
    type: "public",
    color: "#ef4444",
    description: "International New Year",
  },
  {
    id: "kashmir-solidarity",
    date: "2025-02-05",
    name: "Kashmir Solidarity Day",
    type: "public",
    color: "#ef4444",
    description: "National solidarity with Kashmir",
  },
  {
    id: "pakistan-day",
    date: "2025-03-23",
    name: "Pakistan Day",
    type: "public",
    color: "#ef4444",
    description: "National day commemorating Pakistan Resolution",
  },
  {
    id: "eid-ul-fitr-1",
    date: "2025-03-31",
    name: "Eid ul-Fitr (Day 1)",
    type: "religious",
    color: "#84cc16",
    description: "Festival marking end of Ramadan",
  },
  {
    id: "eid-ul-fitr-2",
    date: "2025-04-01",
    name: "Eid ul-Fitr (Day 2)",
    type: "religious",
    color: "#84cc16",
    description: "Second day of Eid celebrations",
  },
  {
    id: "labour-day",
    date: "2025-05-01",
    name: "Labour Day",
    type: "public",
    color: "#ef4444",
    description: "International Workers Day",
  },
  {
    id: "eid-ul-azha-1",
    date: "2025-06-07",
    name: "Eid ul-Azha (Day 1)",
    type: "religious",
    color: "#84cc16",
    description: "Festival of Sacrifice",
  },
  {
    id: "eid-ul-azha-2",
    date: "2025-06-08",
    name: "Eid ul-Azha (Day 2)",
    type: "religious",
    color: "#84cc16",
    description: "Second day of Eid ul-Azha",
  },
  {
    id: "independence-day",
    date: "2025-08-14",
    name: "Independence Day",
    type: "public",
    color: "#ef4444",
    description: "Pakistan Independence Day",
  },
  {
    id: "iqbal-day",
    date: "2025-11-09",
    name: "Iqbal Day",
    type: "public",
    color: "#ef4444",
    description: "Birthday of Allama Iqbal",
  },
  {
    id: "quaid-birthday",
    date: "2025-12-25",
    name: "Quaid-e-Azam Birthday",
    type: "public",
    color: "#ef4444",
    description: "Birthday of Muhammad Ali Jinnah",
  },
];

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get("year") || "2025";
    const month = searchParams.get("month");

    let holidays = PUBLIC_HOLIDAYS_2025.map((h) => ({
      ...h,
      date: new Date(h.date),
    }));

    // Filter by month if specified
    if (month) {
      const monthNum = parseInt(month) - 1; // Convert to 0-based
      holidays = holidays.filter((h) => h.date.getMonth() === monthNum);
    }

    // Filter by year if not 2025
    if (year !== "2025") {
      // TODO: Implement dynamic year calculation or external API
      holidays = [];
    }

    return NextResponse.json({
      success: true,
      data: holidays,
      count: holidays.length,
      year: parseInt(year),
      month: month ? parseInt(month) : null,
    });
  } catch (error) {
    console.error("Holidays fetch error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch holidays",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
