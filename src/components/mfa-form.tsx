"use client";

import "@/styles/mfa.css";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";

export function MfaForm({ factorId }: { factorId?: string }) {
  const [qr, setQr] = useState("");
  const [factor, setFactor] = useState(factorId ?? "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // The server already found an enrolled factor, so there is nothing to load.
    if (factorId) return;

    let cancelled = false;
    const client = createClient();

    async function load() {
      const { data, error } = await client.auth.mfa.listFactors();
      if (cancelled) return;
      if (error || !data) {
        setError("Unable to load MFA");
        return;
      }

      // Already enrolled: just ask for a code.
      const existing = data.totp.find((x) => x.status === "verified");
      if (existing) {
        setFactor(existing.id);
        return;
      }

      // Remove abandoned, never-verified factors from earlier attempts.
      const stale = data.all.filter(
        (x) => x.factor_type === "totp" && x.status === "unverified",
      );
      for (const f of stale) {
        await client.auth.mfa.unenroll({ factorId: f.id });
      }
      if (cancelled) return;

      const enrolled = await client.auth.mfa.enroll({ factorType: "totp" });
      if (cancelled) return;
      if (enrolled.error || !enrolled.data) {
        setError("Enrollment failed");
        return;
      }
      setFactor(enrolled.data.id);
      setQr(enrolled.data.totp.qr_code);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [factorId]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);

    const client = createClient();
    const { data, error } = await client.auth.mfa.challenge({
      factorId: factor,
    });
    if (error || !data) {
      setError("Challenge failed");
      setBusy(false);
      return;
    }

    const result = await client.auth.mfa.verify({
      factorId: factor,
      challengeId: data.id,
      code,
    });
    if (result.error) {
      setError("Invalid code");
      setBusy(false);
      return;
    }

    router.replace("/admin/dashboard");
    router.refresh();
  }

  const enrolling = Boolean(qr);
  const loading = !factor && !error;
  const cells = Array.from({ length: 6 }, (_, i) => code[i] ?? "");
  const activeCell = Math.min(code.length, 5);

  return (
    <main className="mfa-page">
      <div className="mfa-shell">
        <aside className="mfa-brand">
          <div>
            <span className="mfa-seal" aria-hidden="true">
              BI
            </span>
            <h2>Barangay Igdanlog</h2>
            <p>Administration portal</p>
          </div>
          <p className="mfa-note">
            This area is restricted to authorized personnel. A second
            verification step protects the Super Admin account.
          </p>
        </aside>

        <section className="mfa-panel" aria-labelledby="mfa-title">
          <h1 id="mfa-title">
            {enrolling ? "Set up your authenticator" : "Verify your identity"}
          </h1>
          <p className="mfa-lead">
            {enrolling
              ? "Scan the QR code with an authenticator app such as Google Authenticator, Microsoft Authenticator or Authy, then enter the code it shows."
              : "Enter the 6-digit code from your authenticator app to continue to the Super Admin dashboard."}
          </p>

          {loading && (
            <p className="mfa-status" role="status">
              Preparing secure verification...
            </p>
          )}

          <form onSubmit={handleSubmit} noValidate>
            {qr && (
              <div className="mfa-qr">
                {/* The QR code is an SVG data URL from Supabase, so next/image
                    gives no optimization benefit here. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qr}
                  alt="Scan with authenticator"
                  width={176}
                  height={176}
                />
              </div>
            )}

            <label htmlFor="code" className="mfa-label">
              Six-digit authenticator code
            </label>
            <div className="mfa-cells">
              <input
                id="code"
                className="mfa-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
              />
              {cells.map((char, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className={
                    "mfa-cell" +
                    (char ? " filled" : "") +
                    (i === activeCell ? " active" : "")
                  }
                >
                  {char}
                </span>
              ))}
            </div>

            {error && (
              <p className="mfa-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="mfa-submit"
              disabled={!factor || code.length !== 6 || busy}
            >
              {busy && <span className="mfa-spinner" aria-hidden="true" />}
              {busy ? "Verifying..." : "Verify and continue"}
            </button>
          </form>

          <Link href="/admin/login" className="mfa-back">
            Back to sign in
          </Link>
        </section>
      </div>
    </main>
  );
}
