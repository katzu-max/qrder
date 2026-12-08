"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  QrCode,
  Printer,
  ArrowLeft,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { BrandColorBar } from "@/components/brand/BrandColorBar";
import { TableQrCardData } from "@/lib/qr/generator";

interface NetworkMeta {
  ip: string;
  port: number;
  baseUrl: string;
  effectiveBaseUrl: string;
  isLocalhost: boolean;
}

interface PrintableQrCardsClientProps {
  initialCards: TableQrCardData[];
  initialNetwork: NetworkMeta;
}

export const PrintableQrCardsClient: React.FC<PrintableQrCardsClientProps> = ({
  initialCards,
  initialNetwork,
}) => {
  const [cards, setCards] = useState<TableQrCardData[]>(initialCards);
  const [network, setNetwork] = useState<NetworkMeta>(initialNetwork);
  const [customIp, setCustomIp] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const handleRefreshWithIp = async (ipToUse?: string) => {
    setLoading(true);
    try {
      const url = ipToUse
        ? `/api/kitchen/tables/qr?hostIp=${encodeURIComponent(ipToUse)}`
        : "/api/kitchen/tables/qr";
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setCards(data.cards);
        setNetwork(data.network);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (url: string) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6] text-gray-900 flex flex-col">
      <BrandColorBar height="h-1.5" />

      {/* Screen-Only Header Navigation */}
      <header className="no-print bg-[#45030e] text-white py-4 px-4 sm:px-6 shadow-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/kitchen"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Return to Kitchen Queue"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>

            <div>
              <h1 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#00c853]" />
                Restaurant Table QR Cards
              </h1>
              <p className="text-xs text-white/70">
                Official QR codes for Technopreneurship Demo (Table 01 – Table 08)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handlePrint}
              className="py-2.5 px-4 rounded-xl bg-[#00c853] hover:bg-[#00b047] text-gray-950 font-black text-xs shadow-md transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Table Cards</span>
            </button>
          </div>
        </div>
      </header>

      {/* Screen-Only Network Host Banner */}
      <section className="no-print max-w-7xl mx-auto px-4 sm:px-6 pt-6 w-full space-y-4">
        <div className="bg-white rounded-3xl p-5 border border-gray-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00c853] animate-ping" />
              <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                Active Local Wi-Fi Host IP
              </span>
            </div>
            <p className="text-sm font-black text-gray-900 font-mono">
              {network.effectiveBaseUrl}
            </p>
            <p className="text-xs text-gray-500">
              Smartphones connected to this local Wi-Fi will open this address when scanning tables.
            </p>
          </div>

          {/* IP Override Input if operator switches to phone hotspot */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customIp}
              onChange={(e) => setCustomIp(e.target.value)}
              placeholder="Override IP (e.g. 192.168.1.5)"
              className="text-xs px-3 py-2 rounded-xl border border-gray-300 w-48 font-mono"
            />
            <button
              onClick={() => handleRefreshWithIp(customIp.trim())}
              disabled={loading}
              className="py-2 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Update</span>
            </button>
          </div>
        </div>

        {/* Security / Physical Presence Note */}
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-bold">Demonstration Security Note:</span> A table QR code encodes the table identifier and restaurant token. Physical presence is not cryptographically verified—customers scanning Table 05 are assigned Table 05. Table tokens are validated against SQLite on order submission.
          </p>
        </div>
      </section>

      {/* Printable Grid of Table QR Cards */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 print:grid-cols-2 print:gap-8">
          {cards.map((card) => (
            <div
              key={card.tableId}
              className="bg-white rounded-3xl border border-gray-200 shadow-md p-6 text-center flex flex-col justify-between overflow-hidden relative break-inside-avoid print:shadow-none print:border-2 print:border-gray-800"
            >
              {/* Card Brand Header */}
              <div>
                <BrandColorBar height="h-1.5" />

                <div className="pt-4 pb-2">
                  <div className="inline-block mx-auto mb-2 bg-[#4C0012] px-3 py-1.5 rounded-xl shadow-xs">
                    <Image
                      src="/images/QRder_logo.png"
                      alt="QRDER"
                      width={90}
                      height={40}
                      className="h-7 w-auto object-contain mx-auto rounded-sm"
                      priority
                    />
                  </div>
                  <h2 className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                    {card.restaurantName}
                  </h2>
                  <div className="mt-1 inline-block bg-[#45030e] text-white font-black text-xl px-4 py-1 rounded-xl shadow-xs">
                    TABLE {card.tableNumber}
                  </div>
                </div>

                {/* Scannable High-Res QR Code */}
                <div className="my-4 p-3 bg-white rounded-2xl border border-gray-100 shadow-inner inline-block mx-auto">
                  <div
                    className="w-44 h-44 mx-auto [&>svg]:w-full [&>svg]:h-full"
                    dangerouslySetInnerHTML={{ __html: card.qrSvg }}
                  />
                </div>

                {/* Instructions */}
                <div className="space-y-1">
                  <span className="text-sm font-black text-gray-950 uppercase tracking-wider block">
                    Scan to Order
                  </span>
                  <p className="text-[11px] text-gray-600 leading-tight">
                    Open your phone camera and scan the code. No app download needed!
                  </p>
                </div>
              </div>

              {/* Card Footer: Tagline & URL */}
              <div className="pt-4 mt-4 border-t border-gray-100 text-[10px] text-gray-400 font-mono space-y-1">
                <span className="font-bold text-[#45030e] tracking-wider block font-sans">
                  Scan. Order. Enjoy.
                </span>
                <span className="truncate block select-all text-[9px] text-gray-500">
                  {card.targetUrl}
                </span>

                {/* Screen-Only Quick Action Buttons */}
                <div className="no-print pt-2 flex items-center justify-center gap-2">
                  <button
                    onClick={() => handleCopy(card.targetUrl)}
                    className="py-1 px-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    {copiedUrl === card.targetUrl ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>

                  <a
                    href={card.targetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-1 px-2.5 rounded-lg bg-[#fdf2f4] hover:bg-[#fae1e5] text-[#45030e] text-[10px] font-semibold transition-colors flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Test Open</span>
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Screen-Only Footer */}
      <footer className="no-print text-center py-4 text-xs text-gray-400 border-t border-gray-200 bg-white">
        QRDER Table QR Generator • Designed for local Wi-Fi smartphone scanning
      </footer>

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
          }
        }
      `}</style>
    </div>
  );
};
