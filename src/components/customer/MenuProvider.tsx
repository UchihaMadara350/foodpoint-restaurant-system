"use client";
import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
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

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api<{ items: MenuItem[]; categories: MenuCategory[] }>("/api/menu")
      .then((d) => {
        if (!alive) return;
        setItems(d.items);
        setCategories(d.categories);
        setError(null);
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [tick]);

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
