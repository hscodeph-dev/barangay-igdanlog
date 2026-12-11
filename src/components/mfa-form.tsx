"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

export function MfaForm() {
  const [qr, setQr] = useState("");
  const [factor, setFactor] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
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
  }, []);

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

  return (
    <form
      onSubmit={handleSubmit}
      style={{ maxWidth: 440, margin: "60px auto", display: "grid", gap: 14 }}
    >
      <h1>Super Admin MFA</h1>

      {qr && (
        // The QR code is an SVG data URL from Supabase, so next/image
        // gives no optimization benefit here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qr}
          alt="Scan with authenticator"
          width={180}
          height={180}
        />
      )}

      <label htmlFor="code">Six-digit authenticator code</label>
      <input
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
      />

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={!factor || code.length !== 6 || busy}>
        {busy ? "Verifying..." : "Verify"}
      </button>
    </form>
  );
}