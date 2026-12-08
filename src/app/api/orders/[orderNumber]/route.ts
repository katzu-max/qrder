import { NextRequest, NextResponse } from "next/server";
import { getOrderDetails } from "@/lib/db/orders";

interface RouteProps {
  params: Promise<{
    orderNumber: string;
  }>;
}

export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { orderNumber } = await params;
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token") || "";

    const decodedOrderNumber = decodeURIComponent(orderNumber);

    try {
      const order = getOrderDetails(decodedOrderNumber, token);
      if (!order) {
        return NextResponse.json(
          { success: false, error: `Order '${decodedOrderNumber}' not found` },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          order,
        },
        {
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate",
            Pragma: "no-cache",
          },
        }
      );
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        return NextResponse.json(
          {
            success: false,
            error: "Unauthorized: Invalid or missing order tracking token",
          },
          { status: 403 }
        );
      }
      throw err;
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to retrieve order";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
