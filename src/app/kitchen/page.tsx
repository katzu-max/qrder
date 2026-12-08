import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { validateSession, SESSION_COOKIE_NAME } from "@/lib/auth/kitchen";
import { KitchenDashboardClient } from "@/components/kitchen/KitchenDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kitchen Display System | QRDER",
  description: "Live Kitchen Order Queue and Processing Dashboard for Technopreneurship Demo staff.",
};

export default async function KitchenPage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (!sessionCookie?.value) {
    redirect("/kitchen/login");
  }

  const session = validateSession(sessionCookie.value);
  if (!session) {
    redirect("/kitchen/login");
  }

  return <KitchenDashboardClient initialStaff={session.user} />;
}
