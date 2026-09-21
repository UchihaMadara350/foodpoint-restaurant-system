import { formatINR } from "@/lib/money";
import { formatDateTime } from "./hooks";

export interface ReceiptItem {
  name: string;
  quantity: number;
  lineTotalPaise: number;
  addOns?: { name: string; quantity: number }[];
  note?: string;
}

/** Printable receipt — shown in a modal and printed via window.print(). */
export function Receipt({
  title,
  number,
  meta,
  items,
  subtotalPaise,
  discountPaise,
  taxPaise,
  serviceChargePaise,
  totalPaise,
}: {
  title: string;
  number: string;
  meta: { label: string; value: string }[];
  items: ReceiptItem[];
  subtotalPaise: number;
  discountPaise?: number;
  taxPaise?: number;
  serviceChargePaise?: number;
  totalPaise: number;
}) {
  return (
    <div className="print-area mx-auto w-full max-w-xs bg-white p-6 text-sm text-ink">
      <div className="text-center">
        <p className="font-display text-xl font-bold">{title}</p>
        <p className="mt-1 font-mono text-xs text-muted">{number}</p>
      </div>
      <dl className="mt-4 space-y-1 border-t border-dashed border-line pt-3 text-[13px]">
        {meta.map((m) => (
          <div key={m.label} className="flex justify-between gap-4">
            <dt className="text-muted">{m.label}</dt>
            <dd className="text-right font-medium">{m.value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 space-y-2 border-t border-dashed border-line pt-3">
        {items.map((it, i) => (
          <li key={i} className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium">
                {it.quantity}× {it.name}
              </p>
              {it.addOns?.map((a) => (
                <p key={a.name} className="text-xs text-muted">
                  + {a.quantity}× {a.name}
                </p>
              ))}
              {it.note && <p className="text-xs italic text-muted">“{it.note}”</p>}
            </div>
            <p className="font-semibold tabular-nums">{formatINR(it.lineTotalPaise)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t border-dashed border-line pt-3 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd className="tabular-nums">{formatINR(subtotalPaise)}</dd>
        </div>
        {(discountPaise ?? 0) > 0 && (
          <div className="flex justify-between text-success">
            <dt>Discount</dt>
            <dd className="tabular-nums">−{formatINR(discountPaise!)}</dd>
          </div>
        )}
        {(taxPaise ?? 0) > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted">Tax</dt>
            <dd className="tabular-nums">{formatINR(taxPaise!)}</dd>
          </div>
        )}
        {(serviceChargePaise ?? 0) > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted">Service charge</dt>
            <dd className="tabular-nums">{formatINR(serviceChargePaise!)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-dashed border-line pt-2 text-base font-extrabold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatINR(totalPaise)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-center text-xs text-muted">
        Printed {formatDateTime(new Date())} · Thank you!
      </p>
    </div>
  );
}
