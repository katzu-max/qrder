import React from "react";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { validateSession, SESSION_COOKIE_NAME } from "@/lib/auth/kitchen";
import { getAllTableQrCards } from "@/lib/qr/generator";
import { getNetworkInfo } from "@/lib/network";
import { PrintableQrCardsClient } from "@/components/kitchen/PrintableQrCardsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Print Table QR Cards | QRDER Kitchen",
  description: "Generate and print physical table QR codes for local Wi-Fi restaurant ordering.",
};

export default async function KitchenTablesPage() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (!sessionCookie?.value) {
    redirect("/kitchen/login");
  }

  const session = validateSession(sessionCookie.value);
  if (!session) {
    redirect("/kitchen/login");
  }

  const network = getNetworkInfo();
  const cards = await getAllTableQrCards(session.restaurantId);

  return (
    <PrintableQrCardsClient
      initialCards={cards}
      initialNetwork={{
        ip: network.ip,
        port: network.port,
        baseUrl: network.baseUrl,
        effectiveBaseUrl: network.baseUrl,
        isLocalhost: network.isLocalhost,
      }}
    />
  );
}
