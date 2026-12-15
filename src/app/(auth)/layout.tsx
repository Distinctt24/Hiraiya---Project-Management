import type { ReactNode } from "react";
import { HiraiyaLogo } from "@/components/brand/HiraiyaLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Brand Panel (Deep Slate) */}
      <aside className="hidden flex-col justify-between bg-brand-slate p-10 text-brand-cream lg:col-span-5 lg:flex">
        <div>
          <HiraiyaLogo variant="wordmark-reverse" className="h-7" />
        </div>

        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-orange">
            Internal Operations
          </p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Understand the complexity. Build the simplicity.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-brand-cream/80">
            Centralized project registration, task ownership, milestone monitoring, and delivery
            visibility across every HIRAIYA service line.
          </p>
        </div>

        <div className="border-t border-white/15 pt-5 text-xs text-brand-cream/70">
          HIRAIYA • Software / Systems / Digital Experiences
        </div>
      </aside>

      {/* Right Sign-In Surface (Warm Cream) */}
      <main className="flex flex-col items-center justify-center bg-brand-cream px-6 py-12 lg:col-span-7">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
