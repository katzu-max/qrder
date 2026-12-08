import { NextRequest, NextResponse } from "next/server";
import { getRestaurantMenu } from "@/lib/db/menu";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const restaurantId = searchParams.get("restaurantId") || "demo-cafe";

    const { categories, items } = getRestaurantMenu(restaurantId);

    return NextResponse.json({
      success: true,
      restaurantId,
      categories,
      items,
      source: "sqlite",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
