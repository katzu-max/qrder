"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Header } from "@/components/common/Header";

export const KitchenLoginClient: React.FC = () => {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/kitchen/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Authentication failed");
      }

      // Navigate to kitchen display system
      router.push("/kitchen");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed. Please check credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#faf9f6]">
      <Header />
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <section className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 sm:p-8" aria-labelledby="staff-title">
          <h1 id="staff-title" className="qrder-display text-4xl text-[#45030e]">Staff sign in</h1>
          <p className="mt-2 text-sm text-gray-600">Sign in to manage kitchen orders.</p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-900">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}
            <div>
              <label htmlFor="staff-username" className="block text-sm font-semibold text-gray-900">Username</label>
              <input id="staff-username" type="text" value={username} onChange={(event) => setUsername(event.target.value)}
                autoComplete="username" required
                className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3 focus-visible:outline-2 focus-visible:outline-[#45030e]"
              />
            </div>
            <div>
              <label htmlFor="staff-password" className="block text-sm font-semibold text-gray-900">Password</label>
              <input id="staff-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password" required
                className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3 focus-visible:outline-2 focus-visible:outline-[#45030e]"
              />
            </div>
            <button type="submit" disabled={loading} className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#45030e] px-4 text-sm font-semibold text-white hover:bg-[#5f0817] disabled:opacity-60">
              {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <Link href="/r/demo-cafe/t/table-05" className="mt-4 inline-block text-sm font-semibold text-[#45030e] hover:underline">Back to menu</Link>
        </section>
      </main>
    </div>
  );
};
