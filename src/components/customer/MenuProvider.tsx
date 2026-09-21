"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { api } from "@/lib/api";

export interface MenuCategory {
  id: string;
  name: string;
  slug: string;
}
export interface MenuAddOn {
  id: string;
  name: string;
  pricePaise: number;
}
export interface MenuItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  pricePaise: number;
  imageUrl: string;
  categoryId: string;
  category: MenuCategory;
  tags: string[];
  isFeatured: boolean;
  isChefsPick: boolean;
  isAvailable: boolean;
  addOns: MenuAddOn[];
}

interface MenuCtx {
  items: MenuItem[];
  categories: MenuCategory[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

const Ctx = createContext<MenuCtx>({
  items: [],
  categories: [],
  loading: true,
  error: null,
  reload: () => {},
});

export const useMenu = () => useContext(Ctx);

/** Fetches the public menu once and shares it across customer pages. */
export function MenuProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  // Background refreshes (menu edits from the admin panel) stay silent —
  // no loading flash and the last good menu is kept on failure.
  const firstLoad = useRef(true);

  useEffect(() => {
    let alive = true;
    const silent = !firstLoad.current;
    if (!silent) setLoading(true);
    api<{ items: MenuItem[]; categories: MenuCategory[] }>("/api/menu")
      .then((d) => {
        if (!alive) return;
        setItems(d.items);
        setCategories(d.categories);
        setError(null);
      })
      .catch((e) => {
        if (alive && !silent) setError(e.message);
      })
      .finally(() => {
        if (!alive) return;
        firstLoad.current = false;
        if (!silent) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  // Pick up admin menu changes (availability, prices) while browsing.
  useEffect(() => {
    const bump = () => {
      if (!document.hidden) setTick((t) => t + 1);
    };
    const id = setInterval(bump, 30000);
    document.addEventListener("visibilitychange", bump);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", bump);
    };
  }, []);

  const value = useMemo(
    () => ({
      items,
      categories,
      loading,
      error,
      reload: () => setTick((t) => t + 1),
    }),
    [items, categories, loading, error],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
