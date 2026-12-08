import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { lookupTableByToken } from "@/lib/qr/generator";
import { AlertTriangle, ArrowRight, Store, QrCode } from "lucide-react";
import { BrandColorBar } from "@/components/brand/BrandColorBar";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{
    qrToken: string;
  }>;
}

export const metadata: Metadata = {
  title: "Scanning Table QR Code | QRDER",
  description: "Resolving restaurant table from scanned QR code.",
};

export default async function ScanPage({ params }: PageProps) {
  const { qrToken } = await params;
  const decodedToken = decodeURIComponent(qrToken);

  const tableRecord = lookupTableByToken(decodedToken);

  // If table exists and is active, immediately redirect to the customer digital menu with token
  if (tableRecord && tableRecord.isActive) {
    redirect(`/r/${tableRecord.restaurantId}/t/${tableRecord.id}?token=${encodeURIComponent(tableRecord.qrCodeToken)}`);
  }

  // Handle inactive table
  if (tableRecord && !tableRecord.isActive) {
    return (
      <div className="min-h-screen bg-[#faf9f6] flex flex-col justify-between">
        <BrandColorBar height="h-2" />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-amber-200 shadow-xl text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto ring-8 ring-amber-50/50">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-gray-950">Table Currently Inactive</h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              Table {tableRecord.tableNumber} is temporarily closed or not open for seating. Please approach our staff counter for assistance.
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="w-full py-3 px-4 rounded-xl bg-[#45030e] text-white font-bold text-xs hover:bg-[#5a0715] transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>Return to Homepage</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </main>
        <footer className="text-center py-4 text-xs text-gray-400">QRDER Contactless Table Ordering</footer>
      </div>
    );
  }

  // Handle invalid / unrecognized QR token
  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col justify-between">
      <BrandColorBar height="h-2" />
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 border border-red-200 shadow-xl text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto ring-8 ring-red-50/50">
            <QrCode className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-gray-950">Unrecognized Table QR Code</h2>
          <p className="text-xs text-gray-600 leading-relaxed">
            The QR code token <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 font-mono text-[11px]">{decodedToken}</code> does not match any registered restaurant table in our SQLite database.
          </p>
          <div className="pt-2 space-y-2">
            <Link
              href="/r/demo-cafe/t/table-05"
              className="w-full py-3 px-4 rounded-xl bg-[#45030e] text-white font-bold text-xs hover:bg-[#5a0715] transition-colors inline-flex items-center justify-center gap-2"
            >
              <Store className="w-4 h-4" />
              <span>Open Demo Restaurant (Table 05)</span>
            </Link>
            <Link
              href="/"
              className="w-full py-3 px-4 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-50 transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Return to Homepage</span>
            </Link>
          </div>
        </div>
      </main>
      <footer className="text-center py-4 text-xs text-gray-400">QRDER Contactless Table Ordering</footer>
    </div>
  );
}
