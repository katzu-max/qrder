import React from "react";
import { Metadata } from "next";
import { Header } from "@/components/common/Header";
import { Footer } from "@/components/common/Footer";
import { SimulatedPaymentClient } from "@/components/payment/SimulatedPaymentClient";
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
    title: `Simulated Payment for Order ${decoded} | QRDER`,
    description: `Academic demonstration payment interface for order ${decoded} at ${DEMO_RESTAURANT.name}.`,
  };
}

export default async function SimulatedPaymentPage({ params, searchParams }: PageProps) {
  const { orderNumber } = await params;
  const { token } = await searchParams;
  const decoded = decodeURIComponent(orderNumber);

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <Header />
      <main className="flex-1 bg-[#faf9f6]">
        <SimulatedPaymentClient orderNumber={decoded} initialToken={token} />
      </main>
      <Footer />
    </div>
  );
}
