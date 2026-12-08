import { NextRequest, NextResponse } from "next/server";
import { getStaffSessionFromRequest } from "@/lib/auth/kitchen";
import { listPendingCashOrders } from "@/lib/db/payments";

export async function GET(request: NextRequest) {
  // 1. Authenticate Staff
  const session = getStaffSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Staff login required." },
      { status: 401 }
    );
  }

  const restaurantId = session.restaurantId;
  const pendingOrders = listPendingCashOrders(restaurantId);

  const response = NextResponse.json({
    success: true,
    restaurantId,
    userRole: session.user.role,
    userDisplayName: session.user.displayName,
    count: pendingOrders.length,
    orders: pendingOrders,
  });

  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return response;
}
