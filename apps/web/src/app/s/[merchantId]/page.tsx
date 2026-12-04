"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { BackButton } from "@/components/BackButton";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { calculateItemPrice, calculateOrderPricing, formatMoney, getPricingConfig, normalizePricingConfig, type PricingConfig } from "@/lib/pricing";

const errorReactions = ["😒", "🤦‍♂️", "🤦‍♀️", "🤷‍♂️", "🫤"];

type PrintSettings = {
  copies: number;
  colorMode: string;
  duplex: boolean;
  paperSize: string;
  orientation: string;
  pageMode: "ALL" | "CUSTOM";
  pageRange: string;
};

type QueuedFile = {
  id: string;
  file: File;
  previewUrl: string;
  pageCount: number;
  currentPage: number;
  settings: PrintSettings;
};

const defaultSettings: PrintSettings = {
  copies: 1,
  colorMode: "BW",
  duplex: false,
  paperSize: "A4",
  orientation: "PORTRAIT",
  pageMode: "ALL",
  pageRange: "",
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

async function detectPdfPageCount(file: File): Promise<number> {
  if (file.type !== "application/pdf") return 1;
  try {
    const text = new TextDecoder("latin1").decode(await file.arrayBuffer());
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    return matches && matches.length > 0 ? matches.length : 1;
  } catch {
    return 1;
  }
}

function countSelectedPages(pageCount: number, pageMode: "ALL" | "CUSTOM", pageRange: string): number | null {
  if (pageMode === "ALL") return pageCount;
  const trimmed = pageRange.trim();
  if (!trimmed) return null;
  const pages = new Set<number>();
  for (const part of trimmed.split(",")) {
    const token = part.trim();
    if (!token) return null;
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < start || end > pageCount) return null;
      for (let p = start; p <= end; p++) pages.add(p);
      continue;
    }
    if (/^\d+$/.test(token)) {
      const page = Number(token);
      if (page < 1 || page > pageCount) return null;
      pages.add(page);
      continue;
    }
    return null;
  }
  return pages.size > 0 ? pages.size : null;
}

export default function MerchantPrintPage() {
  const params = useParams<{ merchantId: string }>();
  const router = useRouter();
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftSettings, setDraftSettings] = useState<PrintSettings>(defaultSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [errorReaction, setErrorReaction] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(() => getPricingConfig());
  const previewRef = useRef<HTMLDivElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<QueuedFile[]>([]);

  const activeItem = queue.find((item) => item.id === selectedId) ?? queue[0] ?? null;
  const activeSettings = activeItem?.settings ?? draftSettings;

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) URL.revokeObjectURL(item.previewUrl);
    };
  }, []);

  useEffect(() => {
    if (!params.merchantId) return;
    let active = true;
    fetch(`/api/merchant/pricing?merchantId=${encodeURIComponent(params.merchantId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.pricing) setPricingConfig(normalizePricingConfig(data.pricing));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [params.merchantId]);

  useEffect(() => {
    if (activeItem?.previewUrl) {
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      window.setTimeout(() => window.scrollBy({ top: 680, behavior: "smooth" }), 350);
    }
  }, [activeItem?.id, activeItem?.previewUrl]);

  async function addFiles(selected: FileList | null) {
    const incoming = Array.from(selected ?? []);
    if (incoming.length === 0) return;
    const baseSettings = activeItem?.settings ?? draftSettings;
    const nextItems = await Promise.all(
      incoming.map(async (file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        pageCount: await detectPdfPageCount(file),
        currentPage: 1,
        settings: { ...baseSettings },
      }))
    );
    setQueue((prev) => [...prev, ...nextItems]);
    setSelectedId(nextItems[0].id);
  }

  function updateActiveSettings(patch: Partial<PrintSettings>) {
    if (!activeItem) {
      setDraftSettings((prev) => ({ ...prev, ...patch }));
      return;
    }
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeItem.id ? { ...item, settings: { ...item.settings, ...patch } } : item
      )
    );
  }

  function applySettingsToAll() {
    if (!activeItem || queue.length < 2) return;
    const source = activeItem.settings;
    setQueue((prev) => prev.map((item) => ({ ...item, settings: { ...source } })));
    setMessageError(false);
    setMessage(`Applied ${activeItem.file.name} settings to all ${queue.length} files.`);
  }

  function stepPage(delta: -1 | 1) {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const nextPage = Math.min(item.pageCount, Math.max(1, item.currentPage + delta));
        return { ...item, currentPage: nextPage };
      })
    );
  }

  function removeFile(id: string) {
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  }

  function moveFile(index: number, delta: -1 | 1) {
    setQueue((prev) => {
      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  }

  const activeSelectedPages = activeItem
    ? countSelectedPages(activeItem.pageCount, activeSettings.pageMode, activeSettings.pageRange)
    : 0;
  const totalPagesToPrint = queue.reduce((sum, item) => {
    const selected = countSelectedPages(item.pageCount, item.settings.pageMode, item.settings.pageRange);
    return sum + (selected ?? item.pageCount) * item.settings.copies;
  }, 0);
  const pricing = calculateOrderPricing(
    queue.map((item) => ({
      pages: countSelectedPages(item.pageCount, item.settings.pageMode, item.settings.pageRange) ?? item.pageCount,
      copies: item.settings.copies,
      colorMode: item.settings.colorMode,
      paperSize: item.settings.paperSize,
      duplex: item.settings.duplex,
    })),
    pricingConfig
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (queue.length === 0) {
      setMessageError(true);
      setErrorReaction(errorReactions[(errorReactions.indexOf(errorReaction) + 1) % errorReactions.length]);
      setMessage("Choose a file first.");
      return;
    }
    const invalidRangeItem = queue.find(
      (item) => countSelectedPages(item.pageCount, item.settings.pageMode, item.settings.pageRange) === null
    );
    if (invalidRangeItem) {
      setSelectedId(invalidRangeItem.id);
      setReviewing(false);
      setMessageError(true);
      setErrorReaction(errorReactions[(errorReactions.indexOf(errorReaction) + 1) % errorReactions.length]);
      setMessage(`Enter valid pages (1-${invalidRangeItem.pageCount}) for ${invalidRangeItem.file.name}.`);
      return;
    }
    if (!reviewing) {
      setMessageError(false);
      setMessage("");
      setReviewing(true);
      return;
    }
    setBusy(true); setMessageError(false); setMessage("");
    const submittedIds: string[] = [];
    const jobIds: string[] = [];
    let lastDevMessage = "";
    try {
      for (const item of queue) {
        const form = new FormData();
        form.append("file", item.file);
        form.append("merchantId", params.merchantId);
        form.append("copies", String(item.settings.copies));
        form.append("colorMode", item.settings.colorMode);
        form.append("duplex", String(item.settings.duplex));
        form.append("paperSize", item.settings.paperSize);
        form.append("orientation", item.settings.orientation);
        const response = await fetch("/api/jobs", { method: "POST", body: form });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not submit print job.");
        submittedIds.push(item.id);
        if (data.jobId) jobIds.push(data.jobId);
        else lastDevMessage = data.message ?? "PDF validated.";
      }
      if (jobIds.length > 0) {
        setSubmitted(true);
        window.setTimeout(() => router.push(`/track/${jobIds[0]}`), 1400);
      } else {
        setMessageError(false);
        setMessage(lastDevMessage || "PDF validated.");
      }
    } catch (error) {
      if (submittedIds.length > 0) {
        setQueue((prev) => {
          for (const item of prev) {
            if (submittedIds.includes(item.id)) URL.revokeObjectURL(item.previewUrl);
          }
          return prev.filter((item) => !submittedIds.includes(item.id));
        });
      }
      setMessageError(true); setErrorReaction(errorReactions[(errorReactions.indexOf(errorReaction) + 1) % errorReactions.length]); setMessage(error instanceof Error ? error.message : "Could not submit print job.");
    } finally { setBusy(false); }
  }

  return (
    <main className="page-shell customer-print-shell">
      <nav className="portal-nav"><div><BackButton/></div><Link className="brand" href="/">PRINT<span>MESH</span></Link><div><Link href="/">Home</Link><Link href="/merchant/login">Merchant portal</Link></div></nav>
      <section className="card customer-print-card">
        <InstallAppBanner />
        <p className="eyebrow">PRINTMESH</p>
        <h1>Send a document to print</h1>
        <p className="muted">Upload a PDF, photo, screenshot, or document image. Choose print settings and track it.</p>
        <form onSubmit={submit} className="form">
          {!reviewing ? (
            <>
              <label className="upload" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void addFiles(e.dataTransfer.files); }}>Document or image<input type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} /><div className="upload-sources"><small>Choose files or drag them here.</small><button type="button" className="choice-button" onClick={() => cameraInputRef.current?.click()}>Use camera</button><input ref={cameraInputRef} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} /></div></label>
              {queue.length > 0 && (
                <div className="upload-queue" aria-label="Queued documents">
                  <p className="eyebrow">QUEUED FILES ({queue.length})</p>
                  <ul className="upload-queue-list">
                    {queue.map((item, index) => {
                      const selectedPages = countSelectedPages(item.pageCount, item.settings.pageMode, item.settings.pageRange) ?? item.pageCount;
                      return (
                        <li key={item.id} className={`upload-queue-item${item.id === activeItem?.id ? " is-active" : ""}`}>
                          <button type="button" className="upload-queue-select" onClick={() => setSelectedId(item.id)}>
                            <strong>{index + 1}. {item.file.name}</strong>
                            <small>{selectedPages}/{item.pageCount}p · {item.settings.copies}× · {item.settings.colorMode === "BW" ? "B&W" : "Color"} · {formatFileSize(item.file.size)}</small>
                          </button>
                          <div className="upload-queue-actions">
                            <button type="button" className="choice-button" aria-label={`Move ${item.file.name} up`} disabled={index === 0} onClick={() => moveFile(index, -1)}>↑</button>
                            <button type="button" className="choice-button" aria-label={`Move ${item.file.name} down`} disabled={index === queue.length - 1} onClick={() => moveFile(index, 1)}>↓</button>
                            <button type="button" className="choice-button" aria-label={`Remove ${item.file.name}`} onClick={() => removeFile(item.id)}>Remove</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {activeItem && (
                <div ref={previewRef} className="pdf-preview">
                  <div className="preview-header">
                    <p className="eyebrow">PREVIEW · {activeItem.file.name}</p>
                    <div className="preview-pager">
                      <button type="button" className="choice-button" disabled={activeItem.currentPage <= 1} onClick={() => stepPage(-1)}>Prev</button>
                      <span>Page {activeItem.currentPage} of {activeItem.pageCount}</span>
                      <button type="button" className="choice-button" disabled={activeItem.currentPage >= activeItem.pageCount} onClick={() => stepPage(1)}>Next</button>
                    </div>
                  </div>
                  {activeItem.file.type === "application/pdf" ? (
                    <div className="pdf-fallback" style={{ aspectRatio: activeSettings.orientation === "LANDSCAPE" ? "1.414 / 1" : "1 / 1.414" }}>
                      <strong>PDF ready to print</strong>
                      <span>{activeItem.file.name} (Page {activeItem.currentPage} of {activeItem.pageCount})</span>
                      <small>PDF preview is not available in this browser, but the original file will be sent unchanged.</small>
                    </div>
                  ) : (
                    <img className="image-preview" alt="Document preview" src={activeItem.previewUrl} style={{ filter: activeSettings.colorMode === "BW" ? "grayscale(1)" : "none", aspectRatio: activeSettings.orientation === "LANDSCAPE" ? "1.414 / 1" : "1 / 1.414" }} />
                  )}
                </div>
              )}
              <div className="settings-header">
                <p className="eyebrow">{activeItem ? `SETTINGS FOR: ${activeItem.file.name}` : "PRINT SETTINGS"}</p>
                {queue.length > 1 && <button type="button" className="choice-button" onClick={applySettingsToAll}>Apply to all files</button>}
              </div>
              <div className="grid">
                <label>Copies<input type="number" min="1" max="100" value={activeSettings.copies} onChange={(e) => updateActiveSettings({ copies: Math.max(1, Number(e.target.value) || 1) })} /></label>
                <fieldset><legend>Paper</legend><div className="choice-row">{[["A4","A4"],["A3","A3"],["LETTER","Letter"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={activeSettings.paperSize === value} onClick={() => updateActiveSettings({ paperSize: value })}>{activeSettings.paperSize === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
                <fieldset><legend>Color</legend><div className="choice-row">{[["BW","Black & White"],["COLOR","Color"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={activeSettings.colorMode === value} onClick={() => updateActiveSettings({ colorMode: value })}>{activeSettings.colorMode === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
                <fieldset><legend>Orientation</legend><div className="choice-row">{[["PORTRAIT","Portrait"],["LANDSCAPE","Landscape"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={activeSettings.orientation === value} onClick={() => updateActiveSettings({ orientation: value })}>{activeSettings.orientation === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
              </div>
              <fieldset>
                <legend>Pages{activeItem ? ` (1–${activeItem.pageCount})` : ""}</legend>
                <div className="choice-row">
                  <button type="button" className="choice-button" aria-pressed={activeSettings.pageMode === "ALL"} onClick={() => updateActiveSettings({ pageMode: "ALL" })}>{activeSettings.pageMode === "ALL" ? "✓ " : ""}All pages</button>
                  <button type="button" className="choice-button" aria-pressed={activeSettings.pageMode === "CUSTOM"} onClick={() => updateActiveSettings({ pageMode: "CUSTOM" })}>{activeSettings.pageMode === "CUSTOM" ? "✓ " : ""}Custom range</button>
                </div>
                {activeSettings.pageMode === "CUSTOM" && (
                  <input
                    type="text"
                    className="page-range-input"
                    placeholder={activeItem ? `e.g. 1-${activeItem.pageCount} or 1,3` : "e.g. 1-3, 5"}
                    value={activeSettings.pageRange}
                    onChange={(e) => updateActiveSettings({ pageRange: e.target.value })}
                  />
                )}
              </fieldset>
              <label className="check"><input type="checkbox" checked={activeSettings.duplex} onChange={(e) => updateActiveSettings({ duplex: e.target.checked })} /> Double-sided</label>
              <div className="privacy-notice" role="note">
                <strong>File privacy</strong>
                <span>Your files are private to this print shop, never shared, and automatically deleted after printing or cancellation.</span>
              </div>
              {queue.length > 0 && (
                <div className="print-totals" role="status">
                  <strong>Total: {queue.length} {queue.length === 1 ? "file" : "files"} · {totalPagesToPrint} {totalPagesToPrint === 1 ? "page" : "pages"} · Est. {formatMoney(pricing.total, pricing.currency)}</strong>
                  {activeItem && (
                    <span>
                      {activeItem.file.name}: {activeSelectedPages ?? "invalid"} {activeSelectedPages === 1 ? "page" : "pages"} × {activeSettings.copies} {activeSettings.copies === 1 ? "copy" : "copies"} ({activeSettings.paperSize}, {activeSettings.colorMode === "BW" ? "B&W" : "Color"}, {activeSettings.duplex ? "Double-sided" : "Single-sided"})
                    </span>
                  )}
                </div>
              )}
              <button type="submit" disabled={busy || submitted}>{queue.length > 1 ? `Review ${queue.length} print jobs` : "Review order"}</button>
            </>
          ) : (
            <div className="order-review" aria-label="Order review">
              <p className="eyebrow">ORDER REVIEW</p>
              <strong>{queue.length} {queue.length === 1 ? "file" : "files"} · {totalPagesToPrint} {totalPagesToPrint === 1 ? "page" : "pages"} to print</strong>
              <ul className="order-review-list">
                {queue.map((item, index) => {
                  const selectedPages = countSelectedPages(item.pageCount, item.settings.pageMode, item.settings.pageRange) ?? item.pageCount;
                  const pageLabel = item.settings.pageMode === "ALL"
                    ? `All ${item.pageCount} ${item.pageCount === 1 ? "page" : "pages"}`
                    : `Pages ${item.settings.pageRange} (${selectedPages} of ${item.pageCount})`;
                  const itemPrice = calculateItemPrice({
                    pages: selectedPages,
                    copies: item.settings.copies,
                    colorMode: item.settings.colorMode,
                    paperSize: item.settings.paperSize,
                    duplex: item.settings.duplex,
                  }, pricingConfig);
                  return (
                    <li key={item.id} className="order-review-item">
                      <strong>{index + 1}. {item.file.name} · {formatMoney(itemPrice, pricing.currency)}</strong>
                      <span>
                        {pageLabel} · {item.settings.copies} {item.settings.copies === 1 ? "copy" : "copies"} · {item.settings.paperSize} · {item.settings.colorMode === "BW" ? "Black & White" : "Color"} · {item.settings.orientation === "LANDSCAPE" ? "Landscape" : "Portrait"} · {item.settings.duplex ? "Double-sided" : "Single-sided"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="price-breakdown" aria-label="Estimated price breakdown">
                <div className="price-row"><span>Subtotal</span><span>{formatMoney(pricing.subtotal, pricing.currency)}</span></div>
                <div className="price-row"><span>Tax ({pricing.taxPercent}% GST)</span><span>{formatMoney(pricing.taxAmount, pricing.currency)}</span></div>
                <div className="price-row total"><span>Estimated total</span><span>{formatMoney(pricing.total, pricing.currency)}</span></div>
              </div>
              <div className="payment-box">
                <p className="eyebrow">PAYMENT METHOD</p>
                <div className="choice-row">
                  <button type="button" className="choice-button" aria-pressed="true">✓ Pay at counter</button>
                  <button type="button" className="choice-button" disabled>Online payment (Soon)</button>
                </div>
                <small>Pay at the store counter when collecting your prints. Online UPI/card checkout is planned for a later release.</small>
              </div>
              <div className="order-review-actions">
                <button type="button" className="secondary-button" disabled={busy || submitted} onClick={() => setReviewing(false)}>Edit order</button>
                <button type="submit" disabled={busy || submitted}>{busy ? (queue.length > 1 ? "Sending files to store..." : "Sending to store...") : submitted ? "Print job accepted" : queue.length > 1 ? `Confirm & submit ${queue.length} jobs` : "Confirm & submit"}</button>
              </div>
            </div>
          )}
          {message && <p className={messageError ? "error" : "message"} role={messageError ? "alert" : undefined}>{messageError && <span className="error-reaction" aria-hidden="true">{errorReaction}</span>}{messageError ? `Error: ${message}` : message}</p>}
        </form>
        {submitted && <div className="print-confirm" role="status"><div className="printer-animation"><span className="paper-sheet" /></div><strong>Your document is on its way</strong><span>Opening live tracking…</span></div>}
      </section>
    </main>
  );
}
