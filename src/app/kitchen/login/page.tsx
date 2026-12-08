import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { validateSession, SESSION_COOKIE_NAME } from "@/lib/auth/kitchen";
import { KitchenLoginClient } from "@/components/kitchen/KitchenLoginClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kitchen Staff Login | QRDER",
  description: "Secure login for QRDER Kitchen Display System personnel.",
};

export default async function KitchenLoginPage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (sessionCookie?.value) {
    const session = validateSession(sessionCookie.value);
    if (session) {
      redirect("/kitchen");
    }
  }

  return <KitchenLoginClient />;
}
