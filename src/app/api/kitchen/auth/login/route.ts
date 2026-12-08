import { NextRequest, NextResponse } from "next/server";
import { authenticateStaff, createStaffSession, SESSION_COOKIE_NAME } from "@/lib/auth/kitchen";

export async function POST(request: NextRequest) {
  try {
    let body: { username?: string; password?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const { username, password } = body;
    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: "Username and password are required" },
        { status: 400 }
      );
    }

    // Extract client IP and User-Agent
    const forwardedFor = request.headers.get("x-forwarded-for");
    const ipAddress = forwardedFor ? forwardedFor.split(",")[0].trim() : "127.0.0.1";
    const userAgent = request.headers.get("user-agent") || undefined;

    // Authenticate credentials
    const staff = authenticateStaff(username, password, ipAddress);

    // Create server-side session
    const sessionId = createStaffSession(staff, ipAddress, userAgent);

    const response = NextResponse.json({
      success: true,
      message: `Welcome back, ${staff.displayName}!`,
      user: {
        id: staff.id,
        username: staff.username,
        displayName: staff.displayName,
        role: staff.role,
        restaurantId: staff.restaurantId,
      },
    });

    // Set secure HttpOnly cookie
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: sessionId,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && request.url.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: 12 * 3600, // 12 hours
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Authentication failed";
    const isRateLimited = message.includes("Too many failed login attempts");
    return NextResponse.json(
      { success: false, error: message },
      { status: isRateLimited ? 429 : 401 }
    );
  }
}
