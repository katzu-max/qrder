import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Header } from "@/components/common/Header";
import { Footer } from "@/components/common/Footer";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6]">
      <Header showStaffLink />
      <main className="flex flex-1 items-center bg-brand-maroon text-white">
        <section className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-9 sm:px-6 sm:py-14 md:grid-cols-[0.9fr_1.1fr] md:items-center md:gap-12">
          <div>
            <h1 className="qrder-display max-w-xl text-5xl leading-[0.98] text-white sm:text-6xl lg:text-7xl">
              Order from your table.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/85 sm:text-lg">
              Scan your table’s QR code, choose what you’d like, and let your phone tell you when it’s ready.
            </p>
            <Link
              href="/r/demo-cafe/t/table-05"
              className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-lg bg-[var(--brand-strip-green)] px-5 text-sm font-semibold text-gray-950 hover:bg-[#00b248] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Try the demo menu <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-brand-maroon-dark sm:aspect-[5/4]">
            <Image
              src="/images/foods/crispy-chicken-fillet-burger.jpg"
              alt=""
              fill
              preload
              sizes="(max-width: 767px) 100vw, 580px"
              className="object-cover"
            />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
