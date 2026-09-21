"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuProvider } from "./MenuProvider";
import { CartProvider, useCart } from "./CartProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { SegmentedControl } from "@/components/ui/Controls";
import { cn } from "@/lib/cn";

export type CustomerMode = "dinein" | "takeaway";

const ModeCtx = createContext<{
  mode: CustomerMode;
  setMode: (m: CustomerMode) => void;
}>({ mode: "dinein", setMode: () => {} });

export const useCustomerMode = () => useContext(ModeCtx);

const MODE_KEY = "fp_mode";

function Chrome({ children }: { children: ReactNode }) {
  const { mode, setMode } = useCustomerMode();
  const { count } = useCart();
  const pathname = usePathname();

  const tabs = [
    { href: "/", label: "Home", icon: "⌂" },
    { href: "/menu", label: "Menu", icon: "🍽️" },
    { href: "/cart", label: "Cart", icon: "🧺", badge: count },
    { href: "/session", label: "Table", icon: "🪑" },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2" aria-label="FoodPoint home">
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-[11px] bg-mark font-display text-[22px] font-bold text-mark-ink"
            >
              F
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              FoodPoint
            </span>
          </Link>
          <SegmentedControl<CustomerMode>
            ariaLabel="Ordering mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "dinein", label: "Dine-in" },
              { value: "takeaway", label: "Takeaway" },
            ]}
          />
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-4 md:pb-12">{children}</main>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur md:hidden"
      >
        <ul className="mx-auto grid max-w-2xl grid-cols-4">
          {tabs.map((t) => {
            const active =
              t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold",
                    active ? "text-primary-deep" : "text-muted",
                  )}
                >
                  <span className="text-xl" aria-hidden>
                    {t.icon}
                  </span>
                  {t.label}
                  {t.badge != null && t.badge > 0 && (
                    <span className="absolute right-1/2 top-1 grid min-w-5 translate-x-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
                      {t.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function CustomerShell({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<CustomerMode>("dinein");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      if (saved === "dinein" || saved === "takeaway") setMode(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const changeMode = (m: CustomerMode) => {
    setMode(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* ignore */
    }
  };

  return (
    <ToastProvider>
      <ModeCtx.Provider value={{ mode, setMode: changeMode }}>
        <MenuProvider>
          <CartProvider key={mode} mode={mode}>
            <Chrome>{children}</Chrome>
          </CartProvider>
        </MenuProvider>
      </ModeCtx.Provider>
    </ToastProvider>
  );
}
