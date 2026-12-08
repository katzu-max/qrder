import { NextRequest, NextResponse } from "next/server";
import { getStaffSessionFromRequest } from "@/lib/auth/kitchen";
import { getAllTableQrCards } from "@/lib/qr/generator";
import { getNetworkInfo } from "@/lib/network";

export async function GET(request: NextRequest) {
  const session = getStaffSessionFromRequest(request);

  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Staff login required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const overrideIp = searchParams.get("hostIp");

  const network = getNetworkInfo();
  let effectiveBaseUrl = network.baseUrl;

  if (overrideIp && overrideIp.trim()) {
    effectiveBaseUrl = `http://${overrideIp.trim()}:${network.port}`;
  }

  const cards = await getAllTableQrCards(session.restaurantId, effectiveBaseUrl);

  const response = NextResponse.json({
    success: true,
    network: {
      ...network,
      effectiveBaseUrl,
    },
    restaurantId: session.restaurantId,
    cards,
  });

  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return response;
}
