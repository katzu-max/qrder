import Link from "next/link";
import { BrandColorBar } from "@/components/brand/BrandColorBar";

export function Footer({ cartClearance = false }: { cartClearance?: boolean }) {
  return (
    <footer className="mt-auto bg-brand-maroon-dark text-white/75">
      <BrandColorBar height="h-1" />
      <div className={`mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${cartClearance ? "pb-24" : "pb-6"}`}>
        <p className="text-sm">QRDER · Computer Engineering prototype</p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-white" aria-label="Footer">
          <Link href="/r/demo-cafe/t/table-05" className="hover:underline">Demo menu</Link>
          <Link href="/kitchen/login" className="hover:underline">Kitchen</Link>
          <Link href="/credits" className="hover:underline">Image credits</Link>
        </nav>
      </div>
    </footer>
  );
}
