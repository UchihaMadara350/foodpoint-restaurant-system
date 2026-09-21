"use client";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export interface CartAddOn {
  addOnId: string;
  quantity: number;
}
export interface CartLine {
  key: string; // menuItemId + addons + note, for merging
  menuItemId: string;
  quantity: number;
  note: string;
  addOns: CartAddOn[];
}

interface CartCtx {
  lines: CartLine[];
  count: number;
  addLine: (line: Omit<CartLine, "key">) => void;
  updateLine: (key: string, patch: Partial<CartLine>) => void;
  removeLine: (key: string) => void;
  clear: () => void;
}

const Ctx = createContext<CartCtx>({
  lines: [],
  count: 0,
  addLine: () => {},
  updateLine: () => {},
  removeLine: () => {},
  clear: () => {},
});

export const useCart = () => useContext(Ctx);

function lineKey(l: Omit<CartLine, "key">): string {
  const addons = [...l.addOns]
    .sort((a, b) => a.addOnId.localeCompare(b.addOnId))
    .map((a) => `${a.addOnId}x${a.quantity}`)
    .join(",");
  return `${l.menuItemId}|${addons}|${l.note.trim()}`;
}

/**
 * mode: "dinein" (QR table session) or "takeaway" — kept in separate
 * storage keys so the two flows never mix.
 */
export function CartProvider({
  mode,
  children,
}: {
  mode: "dinein" | "takeaway";
  children: ReactNode;
}) {
  const storageKey = `fp_cart_${mode}`;
  const [lines, setLines] = useState<CartLine[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setLines(JSON.parse(raw));
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(lines));
    } catch {
      /* ignore */
    }
  }, [lines, storageKey]);

  const addLine = useCallback((line: Omit<CartLine, "key">) => {
    const key = lineKey(line);
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key
            ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) }
            : l,
        );
      }
      return [...prev, { ...line, key }];
    });
  }, []);

  const updateLine = useCallback((key: string, patch: Partial<CartLine>) => {
    setLines((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, ...patch } : l))
        .filter((l) => l.quantity > 0),
    );
  }, []);

  const removeLine = useCallback((key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      addLine,
      updateLine,
      removeLine,
      clear,
    }),
    [lines, addLine, updateLine, removeLine, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
