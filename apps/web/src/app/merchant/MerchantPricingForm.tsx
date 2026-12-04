"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import type { PricingConfig } from "@/lib/pricing";

export function MerchantPricingForm({ initialPricing }: { initialPricing: PricingConfig }) {
  const router = useRouter();
  const [bwPerPage, setBwPerPage] = useState(String(initialPricing.bwPerPage));
  const [colorPerPage, setColorPerPage] = useState(String(initialPricing.colorPerPage));
  const [a3Multiplier, setA3Multiplier] = useState(String(initialPricing.a3Multiplier));
  const [taxPercent, setTaxPercent] = useState(String(initialPricing.taxPercent));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/merchant/pricing", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bwPerPage: Number(bwPerPage),
          colorPerPage: Number(colorPerPage),
          a3Multiplier: Number(a3Multiplier),
          taxPercent: Number(taxPercent),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setIsError(true);
        setMessage(data.error ?? "Could not save store pricing.");
        return;
      }
      setMessage("Store pricing saved.");
      router.refresh();
    } catch {
      setIsError(true);
      setMessage("Could not save store pricing.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={save}>
      <div className="grid">
        <label>
          B&amp;W per page ({initialPricing.currency})
          <input type="number" step="0.5" min="0" max="1000" value={bwPerPage} onChange={(e) => setBwPerPage(e.target.value)} required />
        </label>
        <label>
          Color per page ({initialPricing.currency})
          <input type="number" step="0.5" min="0" max="1000" value={colorPerPage} onChange={(e) => setColorPerPage(e.target.value)} required />
        </label>
        <label>
          A3 size multiplier (× A4)
          <input type="number" step="0.5" min="1" max="10" value={a3Multiplier} onChange={(e) => setA3Multiplier(e.target.value)} required />
        </label>
        <label>
          Tax / GST (%)
          <input type="number" step="0.5" min="0" max="100" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} required />
        </label>
      </div>
      <button type="submit" disabled={busy}>{busy ? "Saving pricing..." : "Save store pricing"}</button>
      {message && <p className={isError ? "error" : "message"} role={isError ? "alert" : "status"}>{message}</p>}
    </form>
  );
}
