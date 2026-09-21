"use client";
import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Card, CardBody } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Fields";
import { post } from "@/lib/api";
import { ToastProvider, useToast } from "@/components/ui/Toast";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const next = searchParams.get("next") || "/admin/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Admin sign in · FoodPoint";
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Enter your password.";
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    setGeneralError(null);
    try {
      await post<{ admin: { email: string } }>("/api/admin/login", {
        email: email.trim(),
        password,
      });
      toast("success", "Welcome back!");
      router.replace(next);
      router.refresh();
    } catch (err) {
      setGeneralError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-cream px-4 py-10">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          <p className="flex items-center justify-center gap-2.5">
            <span
              aria-hidden
              className="grid size-10 place-items-center rounded-[11px] bg-mark font-display text-2xl font-bold text-mark-ink"
            >
              F
            </span>
            <span className="font-display text-3xl font-bold tracking-tight">
              FoodPoint
            </span>
          </p>
          <p className="mt-2 text-sm text-muted">Admin console — sign in to continue</p>
        </div>
        <Card>
          <CardBody>
            <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
              <Field label="Email" htmlFor="email" error={fieldErrors.email} required>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={!!fieldErrors.email}
                />
              </Field>
              <Field label="Password" htmlFor="password" error={fieldErrors.password} required>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!fieldErrors.password}
                />
              </Field>
              {generalError && (
                <p role="alert" className="rounded-[10px] bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
                  {generalError}
                </p>
              )}
              <Button type="submit" loading={loading} className="mt-1 w-full">
                Sign in
              </Button>
            </form>
          </CardBody>
        </Card>
        <p className="mt-6 text-center text-xs text-muted">
          Authorized staff only. Sessions expire automatically.
        </p>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <ToastProvider>
      <Suspense>
        <LoginForm />
      </Suspense>
    </ToastProvider>
  );
}
