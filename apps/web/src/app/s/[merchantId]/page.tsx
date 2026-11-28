"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { BackButton } from "@/components/BackButton";

const errorReactions = ["😒", "🤦‍♂️", "🤦‍♀️", "🤷‍♂️", "🫤"];

export default function MerchantPrintPage() {
  const params = useParams<{ merchantId: string }>();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [copies, setCopies] = useState(1);
  const [colorMode, setColorMode] = useState("BW");
  const [duplex, setDuplex] = useState(false);
  const [paperSize, setPaperSize] = useState("A4");
  const [orientation, setOrientation] = useState("PORTRAIT");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [errorReaction, setErrorReaction] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (previewUrl) previewRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [previewUrl]);

  function selectFile(selected: File | null) {
    setFile(selected);
    setPreviewUrl(selected ? URL.createObjectURL(selected) : "");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) { setMessageError(true); setErrorReaction(errorReactions[(errorReactions.indexOf(errorReaction) + 1) % errorReactions.length]); setMessage("Choose a file first."); return; }
    setBusy(true); setMessageError(false); setMessage("");
    const form = new FormData();
    form.append("file", file);
    form.append("merchantId", params.merchantId);
    form.append("copies", String(copies));
    form.append("colorMode", colorMode);
    form.append("duplex", String(duplex));
    form.append("paperSize", paperSize);
    form.append("orientation", orientation);
    try {
      const response = await fetch("/api/jobs", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not submit print job.");
      if (data.jobId) {
        setSubmitted(true);
        window.setTimeout(() => router.push(`/track/${data.jobId}`), 1400);
      }
      else { setMessageError(false); setMessage(data.message ?? "PDF validated."); }
    } catch (error) {
      setMessageError(true); setErrorReaction(errorReactions[(errorReactions.indexOf(errorReaction) + 1) % errorReactions.length]); setMessage(error instanceof Error ? error.message : "Could not submit print job.");
    } finally { setBusy(false); }
  }

  return (
    <main className="page-shell customer-print-shell">
      <nav className="portal-nav"><div><BackButton/></div><Link className="brand" href="/">PRINT<span>MESH</span></Link><div><Link href="/">Home</Link><Link href="/merchant/login">Merchant portal</Link></div></nav>
      <section className="card customer-print-card">
        <p className="eyebrow">PRINTMESH</p>
        <h1>Send a document to print</h1>
        <p className="muted">Upload a PDF, photo, screenshot, or document image. Choose print settings and track it.</p>
        <form onSubmit={submit} className="form">
          <label className="upload" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); selectFile(e.dataTransfer.files?.[0] ?? null); }}>Document or image<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => selectFile(e.target.files?.[0] ?? null)} /><div className="upload-sources"><small>Choose a file or drag it here.</small><button type="button" className="choice-button" onClick={() => cameraInputRef.current?.click()}>Use camera</button><input ref={cameraInputRef} hidden type="file" accept="image/*" capture="environment" onChange={(e) => selectFile(e.target.files?.[0] ?? null)} /></div></label>
          {previewUrl && <div ref={previewRef} className="pdf-preview"><p className="eyebrow">PREVIEW</p>{file?.type === "application/pdf" ? <div className="pdf-fallback" style={{ aspectRatio: orientation === "LANDSCAPE" ? "1.414 / 1" : "1 / 1.414" }}><strong>PDF ready to print</strong><span>{file.name}</span><small>PDF preview is not available in this browser, but the original file will be sent unchanged.</small></div> : <img className="image-preview" alt="Document preview" src={previewUrl} style={{ filter: colorMode === "BW" ? "grayscale(1)" : "none", aspectRatio: orientation === "LANDSCAPE" ? "1.414 / 1" : "1 / 1.414" }} />}</div>}
          <div className="grid">
            <label>Copies<input type="number" min="1" max="100" value={copies} onChange={(e) => setCopies(Number(e.target.value))} /></label>
            <fieldset><legend>Paper</legend><div className="choice-row">{[["A4","A4"],["A3","A3"],["LETTER","Letter"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={paperSize === value} onClick={() => setPaperSize(value)}>{paperSize === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
            <fieldset><legend>Color</legend><div className="choice-row">{[["BW","Black & White"],["COLOR","Color"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={colorMode === value} onClick={() => setColorMode(value)}>{colorMode === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
            <fieldset><legend>Orientation</legend><div className="choice-row">{[["PORTRAIT","Portrait"],["LANDSCAPE","Landscape"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={orientation === value} onClick={() => setOrientation(value)}>{orientation === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
          </div>
          <label className="check"><input type="checkbox" checked={duplex} onChange={(e) => setDuplex(e.target.checked)} /> Double-sided</label>
          <button disabled={busy || submitted}>{busy ? "Sending to store..." : submitted ? "Print job accepted" : "Submit print job"}</button>
          {message && <p className={messageError ? "error" : "message"} role={messageError ? "alert" : undefined}>{messageError && <span className="error-reaction" aria-hidden="true">{errorReaction}</span>}{messageError ? `Error: ${message}` : message}</p>}
        </form>
        {submitted && <div className="print-confirm" role="status"><div className="printer-animation"><span className="paper-sheet" /></div><strong>Your document is on its way</strong><span>Opening live tracking…</span></div>}
      </section>
    </main>
  );
}
