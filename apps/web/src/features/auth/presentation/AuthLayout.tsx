import type { ReactNode } from 'react';
import { BrandMark } from '@/shared/components/BrandMark';

export const AuthLayout = ({ children }: { children: ReactNode }) => (
  <main className="auth-layout relative isolate flex min-h-dvh flex-col items-center justify-center gap-7 overflow-clip px-3 text-slate-950 sm:gap-9">
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[65%] w-full text-brand-600/25"
      viewBox="0 0 1440 600"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
    >
      {Array.from({ length: 30 }, (_, i) => (
        <path
          key={i}
          vectorEffect="non-scaling-stroke"
          strokeWidth=".8"
          d={`M -10 ${160 + i * 10} C 440 ${720 - i * 20}, 930 ${690 + i * 6}, 1450 ${60 + i * 16}`}
        />
      ))}
    </svg>
    <BrandMark />
    <section className="auth-panel w-full max-w-[28rem] rounded-3xl bg-white px-[clamp(1rem,6vw,2.5rem)] py-8 sm:py-10">
      {children}
    </section>
  </main>
);
