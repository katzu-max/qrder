import React from "react";
import { Metadata } from "next";
import { Header } from "@/components/common/Header";
import { Footer } from "@/components/common/Footer";
import { OrderConfirmationClient } from "@/components/order/OrderConfirmationClient";
import { DEMO_RESTAURANT } from "@/data/restaurant";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    orderNumber: string;
  }>;
  searchParams: Promise<{
    token?: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderNumber } = await params;
  const decoded = decodeURIComponent(orderNumber);
  return {
    title: `Order ${decoded} Confirmation | QRDER`,
    description: `Order confirmation and tracking details for ${decoded} at ${DEMO_RESTAURANT.name}.`,
  };
}

export default async function OrderPage({ params, searchParams }: PageProps) {
  const { orderNumber } = await params;
  const { token } = await searchParams;
  const decoded = decodeURIComponent(orderNumber);

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <Header />
      <main className="flex-1">
        <OrderConfirmationClient
          orderNumber={decoded}
          initialToken={token}
        />
      </main>
      <Footer />
    </div>
  );
}
