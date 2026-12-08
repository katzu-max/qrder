import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { validateSession, SESSION_COOKIE_NAME } from "@/lib/auth/kitchen";
import { KitchenPaymentsClient } from "@/components/kitchen/KitchenPaymentsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Staff Cashier Counter | QRDER",
  description: "Demonstration cash payment receipt recorder for Technopreneurship Demo staff.",
};

export default async function KitchenPaymentsPage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (!sessionCookie?.value) {
    redirect("/kitchen/login");
  }

  const session = validateSession(sessionCookie.value);
  if (!session) {
    redirect("/kitchen/login");
  }

  return <KitchenPaymentsClient initialStaff={session.user} />;
}
