"use client";
import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { get, post } from "@/lib/api";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import "../print.css";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/admin/orders", label: "Orders", icon: "🧾" },
  { href: "/admin/tables", label: "Tables & QR", icon: "🪑" },
  { href: "/admin/menu", label: "Menu", icon: "🍽️" },
  { href: "/admin/reservations", label: "Reservations", icon: "📅" },
  { href: "/admin/offers", label: "Offers & Discounts", icon: "🏷️" },
  { href: "/admin/payments", label: "Payments", icon: "💳" },
  { href: "/admin/analytics", label: "Analytics", icon: "📈" },
  { href: "/admin/settings", label: "Settings", icon: "⚙️" },
];

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string>("");
  const [restaurantName, setRestaurantName] = useState("FoodPoint");

  useEffect(() => {
    get<{ admin: { email: string } }>("/api/admin/me")
      .then((d) => setAdminEmail(d.admin.email))
      .catch(() => {});
    get<{ settings: { name: string } | null }>("/api/admin/settings")
      .then((d) => {
        if (d.settings?.name) setRestaurantName(d.settings.name);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  async function logout() {
    try {
      await post("/api/admin/logout");
    } catch {
      // fall through — session is likely already gone
    }
    toast("info", "Signed out.");
    router.replace("/admin/login");
    router.refresh();
  }

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-0.5 p-3.5">
      {NAV.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] font-semibold transition-colors",
              active
                ? "bg-white/15 text-white shadow-sm"
                : "text-white/70 hover:bg-white/10 hover:text-white",
            )}
          >
            <span aria-hidden className="text-lg">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  const brandMark = (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-mark font-display text-[22px] font-bold text-mark-ink"
    >
      {restaurantName.charAt(0).toUpperCase()}
    </span>
  );

  return (
    <div className="min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-coffee text-coffee-ink lg:flex">
        <div className="flex items-center gap-2.5 px-5 pb-2 pt-5">
          {brandMark}
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-bold tracking-tight text-white">
              {restaurantName}
            </span>
            <span className="block truncate text-[11px] font-medium text-white/60">
              Admin console
            </span>
          </span>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="border-t border-white/10 p-4">
          <p className="truncate px-2 text-xs text-white/60" title={adminEmail}>
            {adminEmail || "Admin"}
          </p>
          <button
            onClick={logout}
            className="mt-2 flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-semibold text-[#f0b3ac] hover:bg-white/10"
          >
            <span aria-hidden>🚪</span> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
          <div className="absolute inset-0 bg-black/45" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-fade-up flex-col bg-coffee text-coffee-ink shadow-[var(--shadow-pop)]">
            <div className="flex items-center justify-between px-4 pb-2 pt-4">
              <span className="flex items-center gap-2.5">
                {brandMark}
                <span className="font-display text-lg font-bold text-white">
                  {restaurantName}
                </span>
              </span>
              <button
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="grid size-9 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{nav}</div>
            <div className="border-t border-white/10 p-4">
              <button
                onClick={logout}
                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-semibold text-[#f0b3ac] hover:bg-white/10"
              >
                <span aria-hidden>🚪</span> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 border-b border-line bg-card/90 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              className="grid size-10 place-items-center rounded-[10px] hover:bg-black/5 lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <span aria-hidden className="text-xl">☰</span>
            </button>
            <span className="flex items-center gap-2 font-display text-lg font-bold lg:hidden">
              <span
                aria-hidden
                className="grid size-8 place-items-center rounded-[9px] bg-mark font-display text-lg font-bold text-mark-ink"
              >
                {restaurantName.charAt(0).toUpperCase()}
              </span>
              {restaurantName}
            </span>
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden text-sm text-muted sm:block" title={adminEmail}>
                {adminEmail}
              </span>
              <span className="grid size-9 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary-deep" aria-hidden>
                {(adminEmail || "A").charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}

export default function AdminShellLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <Shell>{children}</Shell>
    </ToastProvider>
  );
}
