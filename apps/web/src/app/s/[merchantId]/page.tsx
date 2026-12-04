"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { BackButton } from "@/components/BackButton";

const errorReactions = ["😒", "🤦‍♂️", "🤦‍♀️", "🤷‍♂️", "🫤"];

type QueuedFile = {
  id: string;
  file: File;
  previewUrl: string;
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export default function MerchantPrintPage() {
  const params = useParams<{ merchantId: string }>();
  const router = useRouter();
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copies, setCopies] = useState(1);
  const [colorMode, setColorMode] = useState("BW");
  const [duplex, setDuplex] = useState(false);
  const [paperSize, setPaperSize] = useState("A4");
  const [orientation, setOrientation] = useState("PORTRAIT");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const [errorReaction, setErrorReaction] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<QueuedFile[]>([]);

  const activeItem = queue.find((item) => item.id === selectedId) ?? queue[0] ?? null;

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) URL.revokeObjectURL(item.previewUrl);
    };
  }, []);

  useEffect(() => {
    if (activeItem?.previewUrl) previewRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeItem?.id, activeItem?.previewUrl]);

  function addFiles(selected: FileList | null) {
    const incoming = Array.from(selected ?? []);
    if (incoming.length === 0) return;
    const nextItems = incoming.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setQueue((prev) => [...prev, ...nextItems]);
    setSelectedId(nextItems[0].id);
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

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (queue.length === 0) { setMessageError(true); setErrorReaction(errorReactions[(errorReactions.indexOf(errorReaction) + 1) % errorReactions.length]); setMessage("Choose a file first."); return; }
    setBusy(true); setMessageError(false); setMessage("");
    const submittedIds: string[] = [];
    const jobIds: string[] = [];
    let lastDevMessage = "";
    try {
      for (const item of queue) {
        const form = new FormData();
        form.append("file", item.file);
        form.append("merchantId", params.merchantId);
        form.append("copies", String(copies));
        form.append("colorMode", colorMode);
        form.append("duplex", String(duplex));
        form.append("paperSize", paperSize);
        form.append("orientation", orientation);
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
        <p className="eyebrow">PRINTMESH</p>
        <h1>Send a document to print</h1>
        <p className="muted">Upload a PDF, photo, screenshot, or document image. Choose print settings and track it.</p>
        <form onSubmit={submit} className="form">
          <label className="upload" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>Document or image<input type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} /><div className="upload-sources"><small>Choose files or drag them here.</small><button type="button" className="choice-button" onClick={() => cameraInputRef.current?.click()}>Use camera</button><input ref={cameraInputRef} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} /></div></label>
          {queue.length > 0 && (
            <div className="upload-queue" aria-label="Queued documents">
              <p className="eyebrow">QUEUED FILES ({queue.length})</p>
              <ul className="upload-queue-list">
                {queue.map((item, index) => (
                  <li key={item.id} className={`upload-queue-item${item.id === activeItem?.id ? " is-active" : ""}`}>
                    <button type="button" className="upload-queue-select" onClick={() => setSelectedId(item.id)}>
                      <strong>{index + 1}. {item.file.name}</strong>
                      <small>{formatFileSize(item.file.size)}</small>
                    </button>
                    <div className="upload-queue-actions">
                      <button type="button" className="choice-button" aria-label={`Move ${item.file.name} up`} disabled={index === 0} onClick={() => moveFile(index, -1)}>↑</button>
                      <button type="button" className="choice-button" aria-label={`Move ${item.file.name} down`} disabled={index === queue.length - 1} onClick={() => moveFile(index, 1)}>↓</button>
                      <button type="button" className="choice-button" aria-label={`Remove ${item.file.name}`} onClick={() => removeFile(item.id)}>Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {activeItem && <div ref={previewRef} className="pdf-preview"><p className="eyebrow">PREVIEW</p>{activeItem.file.type === "application/pdf" ? <div className="pdf-fallback" style={{ aspectRatio: orientation === "LANDSCAPE" ? "1.414 / 1" : "1 / 1.414" }}><strong>PDF ready to print</strong><span>{activeItem.file.name}</span><small>PDF preview is not available in this browser, but the original file will be sent unchanged.</small></div> : <img className="image-preview" alt="Document preview" src={activeItem.previewUrl} style={{ filter: colorMode === "BW" ? "grayscale(1)" : "none", aspectRatio: orientation === "LANDSCAPE" ? "1.414 / 1" : "1 / 1.414" }} />}</div>}
          <div className="grid">
            <label>Copies<input type="number" min="1" max="100" value={copies} onChange={(e) => setCopies(Number(e.target.value))} /></label>
            <fieldset><legend>Paper</legend><div className="choice-row">{[["A4","A4"],["A3","A3"],["LETTER","Letter"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={paperSize === value} onClick={() => setPaperSize(value)}>{paperSize === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
            <fieldset><legend>Color</legend><div className="choice-row">{[["BW","Black & White"],["COLOR","Color"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={colorMode === value} onClick={() => setColorMode(value)}>{colorMode === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
            <fieldset><legend>Orientation</legend><div className="choice-row">{[["PORTRAIT","Portrait"],["LANDSCAPE","Landscape"]].map(([value,label]) => <button type="button" key={value} className="choice-button" aria-pressed={orientation === value} onClick={() => setOrientation(value)}>{orientation === value ? "✓ " : ""}{label}</button>)}</div></fieldset>
          </div>
          <label className="check"><input type="checkbox" checked={duplex} onChange={(e) => setDuplex(e.target.checked)} /> Double-sided</label>
          <button disabled={busy || submitted}>{busy ? (queue.length > 1 ? "Sending files to store..." : "Sending to store...") : submitted ? "Print job accepted" : queue.length > 1 ? `Submit ${queue.length} print jobs` : "Submit print job"}</button>
          {message && <p className={messageError ? "error" : "message"} role={messageError ? "alert" : undefined}>{messageError && <span className="error-reaction" aria-hidden="true">{errorReaction}</span>}{messageError ? `Error: ${message}` : message}</p>}
        </form>
        {submitted && <div className="print-confirm" role="status"><div className="printer-animation"><span className="paper-sheet" /></div><strong>Your document is on its way</strong><span>Opening live tracking…</span></div>}
      </section>
    </main>
  );
}
