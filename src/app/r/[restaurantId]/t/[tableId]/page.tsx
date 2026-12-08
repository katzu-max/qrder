import React from "react";
import { Metadata } from "next";
import { Header } from "@/components/common/Header";
import { Footer } from "@/components/common/Footer";
import { RestaurantMenuClient } from "@/components/restaurant/RestaurantMenuClient";
import { DEMO_RESTAURANT } from "@/data/restaurant";
import { TableDetails } from "@/types/restaurant";
import { getRestaurantMenu } from "@/lib/db/menu";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    restaurantId: string;
    tableId: string;
  }>;
  searchParams?: Promise<{
    token?: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tableId } = await params;
  const tableNum = tableId.replace("table-", "").padStart(2, "0");

  return {
    title: `${DEMO_RESTAURANT.name} — Table ${tableNum} | QRDER`,
    description: `Digital food menu for ${DEMO_RESTAURANT.name}, Table ${tableNum}. Scan, order, and enjoy contactless fast-food meals.`,
  };
}

export default async function RestaurantTablePage({ params, searchParams }: PageProps) {
  const { restaurantId, tableId } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const queryToken = resolvedSearchParams.token;

  const tableNum = tableId.replace("table-", "").padStart(2, "0");

  // Verify table in SQLite
  let isQrVerified = false;
  let isTableActive = true;
  let tableRecord: { id: string; table_number: string; qr_code_token: string; is_active: number } | undefined;

  try {
    const db = getDb();
    tableRecord = db.prepare(`
      SELECT id, table_number, qr_code_token, is_active
      FROM restaurant_tables
      WHERE restaurant_id = ? AND (id = ? OR table_number = ?)
    `).get(restaurantId, tableId, tableNum) as typeof tableRecord;

    if (tableRecord) {
      isTableActive = Boolean(tableRecord.is_active);
      if (queryToken && queryToken === tableRecord.qr_code_token) {
        isQrVerified = true;
      }
    }
  } catch (err) {
    console.error("Error verifying table in SQLite:", err);
  }

  const tableDetails: TableDetails = {
    id: tableId,
    name: `Table ${tableNum}`,
    number: tableNum,
    status: isTableActive ? "available" : "occupied",
  };

  let menuData = null;
  try {
    menuData = getRestaurantMenu(restaurantId);
  } catch (err) {
    console.error("Could not fetch menu from SQLite:", err);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <Header showCart />
      <main className="flex-1">
        <RestaurantMenuClient
          restaurant={DEMO_RESTAURANT}
          table={tableDetails}
          initialCategories={menuData?.categories}
          initialItems={menuData?.items}
          isQrVerified={isQrVerified}
          qrToken={queryToken}
        />
      </main>
      <Footer cartClearance />
    </div>
  );
}
