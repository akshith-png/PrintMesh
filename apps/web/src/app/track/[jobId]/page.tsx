"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";

type JobData = {
  job: { id: string; status: string; copies: number; color_mode: string; duplex: boolean; paper_size: string; created_at: string; print_files?: { original_filename: string; size_bytes: number; mime_type: string }[] | { original_filename: string; size_bytes: number; mime_type: string }; };
  events: { id: string; status: string; message: string | null; created_at: string }[];
  retention?: { state: string; label: string; access: string };
};

export default function TrackPage() {
  const params = useParams<{ jobId: string }>();
  const [data, setData] = useState<JobData | null>(null);
  const [error, setError] = useState("");
  const [cancelSeconds, setCancelSeconds] = useState(14);
  const [cancelled, setCancelled] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/jobs/${params.jobId}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load job.");
      setData(body); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load job."); }
  }, [params.jobId]);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 3000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    if (cancelSeconds <= 0 || cancelled) return;
    const timer = window.setTimeout(() => setCancelSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cancelSeconds, cancelled]);

  async function cancelJob() {
    const response = await fetch(`/api/jobs/${params.jobId}/cancel`, { method: "POST" });
    const body = await response.json();
    if (!response.ok) { setError(body.error ?? "Cancellation failed."); return; }
    setCancelled(true); await load();
  }

  if (error) return <main className="shell"><section className="card"><h1>Print job</h1><p className="error" role="alert">Error: {error}</p></section></main>;
  if (!data) return <main className="shell"><section className="card"><h1>Loading print job...</h1></section></main>;

  const file = Array.isArray(data.job.print_files) ? data.job.print_files[0] : data.job.print_files;
  return (
    <main className="shell">
      <section className="card">
        <p className="eyebrow">PRINTMESH</p>
        <h1>Print job status</h1>
        <div className="status">{data.job.status}</div>
        {data.job.status === "QUEUED" && !cancelled && <button type="button" disabled={cancelSeconds === 0} onClick={cancelJob}>{cancelSeconds ? `Cancel print (${cancelSeconds}s)` : "Cancel window closed"}</button>}
        {data.job.status === "CANCELLED" && <p className="message">Print job cancelled.</p>}
        <p><strong>{file?.original_filename ?? "PDF document"}</strong></p>
        <p className="muted">{data.job.copies} copy/copies · {data.job.color_mode} · {data.job.paper_size} · {data.job.duplex ? "Double-sided" : "Single-sided"}</p>
        {data.retention && (
          <div className="privacy-notice" role="note">
            <strong>{data.retention.access}</strong>
            <span>{data.retention.label}</span>
          </div>
        )}
        <h2>Timeline</h2>
        <ol className="timeline">{data.events.map((event) => <li key={event.id}><strong>{event.status}</strong><span>{event.message ?? ""}</span><small>{new Date(event.created_at).toLocaleString()}</small></li>)}</ol>
      </section>
    </main>
  );
}
