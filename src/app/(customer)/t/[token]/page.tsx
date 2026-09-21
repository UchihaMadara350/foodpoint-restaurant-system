"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { post, ApiError } from "@/lib/api";

type Phase = "scanning" | "done" | "invalid" | "occupied" | "error";

export default function TableEntryPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("scanning");
  const [detail, setDetail] = useState<string>("");

  useEffect(() => {
    let alive = true;
    post<{ session: { tableNumber: string }; resumed: boolean }>("/api/tables/scan", {
      qrToken: token,
    })
      .then(() => {
        if (alive) {
          setPhase("done");
          router.replace("/session");
        }
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 409) {
          setPhase("occupied");
        } else if (e instanceof ApiError && e.status === 404) {
          setPhase("invalid");
        } else {
          setPhase("error");
          setDetail(e instanceof Error ? e.message : "");
        }
      });
    return () => {
      alive = false;
    };
  }, [token, router]);

  if (phase === "scanning" || phase === "done") {
    return <LoadingState label="Starting your table session…" />;
  }

  if (phase === "occupied") {
    return (
      <ErrorState
        title="This table is already in use"
        hint="Another device is actively ordering from this table. If this is your table, ask the staff for help — or ask them for a fresh QR code."
        onRetry={() => router.push("/")}
      />
    );
  }

  if (phase === "invalid") {
    return (
      <ErrorState
        title="This QR code isn't valid"
        hint="It may be old or from a different restaurant. Please scan the current QR code on your table, or ask the staff for help."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ErrorState
        title="Couldn't start your session"
        hint={detail || "Please try scanning again."}
        onRetry={() => window.location.reload()}
      />
      <Link href="/" className="mx-auto">
        <Button variant="secondary">Back to home</Button>
      </Link>
    </div>
  );
}
