import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";

export const metadata: Metadata = {
  title: "QRDER — Scan. Order. Enjoy. | Fast Food Queuing & Ordering System",
  description:
    "An alternative fast food queuing and ordering system using QR codes. Fast, contactless ordering for students, diners, and cafeteria kitchens.",
  icons: {
    icon: "/images/QRder_logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#45030e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col font-sans antialiased text-gray-900 bg-[#faf9f6]">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
