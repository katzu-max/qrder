import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import fs from "node:fs";
import path from "node:path";
import { Header } from "@/components/common/Header";
import { Footer } from "@/components/common/Footer";
import { ArrowLeft, Camera, ExternalLink } from "lucide-react";

interface ImageManifestEntry {
  id: string;
  name: string;
  localPath: string;
  sizeKb: number;
  artist: string;
  license: string;
  sourceUrl: string;
}

export const metadata: Metadata = {
  title: "Photography & Image Credits | QRDER",
  description: "Open-license attributions for all food and beverage photographs used in QRDER.",
};

function loadManifest(): ImageManifestEntry[] {
  try {
    const filePath = path.join(process.cwd(), "data", "image-manifest.json");
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw) as ImageManifestEntry[];
  } catch {
    return [];
  }
}

export default function CreditsPage() {
  const entries = loadManifest();

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <Header />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/r/demo-cafe/t/table-05"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#45030e] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Demo Menu</span>
          </Link>
        </div>

        <section className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#fdf2f4] text-[#45030e]">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-gray-900">
                Photography & Image Credits
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                All menu photography is stored locally from open-licensed Wikimedia Commons sources for offline Wi-Fi reliability.
              </p>
            </div>
          </div>

          <div className="divide-y divide-gray-100 border-t border-gray-100">
            {entries.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-gray-900 block">{item.name}</span>
                  <span className="text-gray-500">
                    Creator: <span className="font-semibold text-gray-700">{item.artist}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-0.5 rounded-full font-bold text-[11px] bg-gray-100 text-gray-800 border border-gray-200">
                    {item.license}
                  </span>
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#45030e] font-semibold hover:underline"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
