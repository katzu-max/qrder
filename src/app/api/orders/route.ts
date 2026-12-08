import { NextRequest, NextResponse } from "next/server";
import { createOrder, CreateOrderInput } from "@/lib/db/orders";
import { getDb } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    let body: CreateOrderInput;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    // Check if this submission is an idempotent replay
    const db = getDb();
    let isReplay = false;
    if (body.idempotencyKey) {
      const existing = db
        .prepare("SELECT id FROM orders WHERE idempotency_key = ?")
        .get(body.idempotencyKey);
      if (existing) {
        isReplay = true;
      }
    }

    // Validate payment method if provided
    if (body.paymentMethod) {
      const validMethods = ["cash_counter", "gcash_demo", "maya_demo"];
      if (!validMethods.includes(body.paymentMethod)) {
        return NextResponse.json(
          {
            success: false,
            error: `Invalid paymentMethod '${body.paymentMethod}'. Allowed: [${validMethods.join(", ")}]`,
          },
          { status: 400 }
        );
      }
    }

    // Process order in SQLite transaction
    const order = createOrder(body);

    return NextResponse.json(
      {
        success: true,
        message: isReplay
          ? "Existing order returned (idempotent replay)"
          : "Order placed successfully in local SQLite database",
        order,
        isReplay,
      },
      { status: isReplay ? 200 : 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to process order";

    // Distinguish validation client error vs server error
    const isClientError =
      message.includes("not found") ||
      message.includes("not valid") ||
      message.includes("required") ||
      message.includes("Invalid") ||
      message.includes("exceeds") ||
      message.includes("unavailable");

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: isClientError ? 400 : 500 }
    );
  }
}
