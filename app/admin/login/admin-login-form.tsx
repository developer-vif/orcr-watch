"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LoginStep = "email" | "code" | "verifying";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminLoginForm({ initialError = null }: { initialError?: string | null }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<LoginStep>("email");
  const [error, setError] = useState<string | null>(initialError);
  const [sending, setSending] = useState(false);

  async function sendCode() {
    if (!EMAIL_REGEX.test(email)) {
      setError("Enter a valid admin email address.");
      return;
    }

    setError(null);
    setSending(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });

      if (error) {
        setError(error.message);
        return;
      }

      setStep("code");
    } finally {
      setSending(false);
    }
  }

  async function verifyCode() {
    if (code.length < 6) return;

    setError(null);
    setStep("verifying");
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });

    if (error) {
      setError(error.message);
      setStep("code");
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setError("Could not establish an admin session. Try signing in again.");
      setStep("code");
      return;
    }

    window.location.assign("/admin");
  }

  return (
    <div className="grid gap-4 rounded-md border p-5">
      {error ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-950">
          {error}
        </div>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor="admin-email">Admin email</Label>
        <Input
          id="admin-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="admin@example.com"
          disabled={step !== "email"}
          autoComplete="email"
        />
      </div>

      {step !== "email" ? (
        <div className="grid gap-2">
          <Label htmlFor="admin-code">Verification code</Label>
          <Input
            id="admin-code"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            placeholder="6-digit code"
            autoComplete="one-time-code"
          />
        </div>
      ) : null}

      {step === "email" ? (
        <Button type="button" onClick={sendCode} disabled={sending}>
          {sending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Sending...
            </>
          ) : (
            "Send login code"
          )}
        </Button>
      ) : (
        <Button type="button" onClick={verifyCode} disabled={code.length < 6 || step === "verifying"}>
          {step === "verifying" ? "Verifying..." : "Sign in"}
        </Button>
      )}
    </div>
  );
}
