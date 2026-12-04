export const dynamic = "force-dynamic";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireOwner } from "@/lib/owner-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { StoreStatusForm } from "./StoreStatusForm";
import { ArchiveStoreButton } from "./ArchiveStoreButton";
function storagePath(value: string) { const marker = "/store-images/"; const index = value.indexOf(marker); return index >= 0 ? decodeURIComponent(value.slice(index + marker.length).split("?")[0]) : value; }
export default async function StorePage({
  params,
}: {
  params: Promise<{ storeId: string }>;
}) {
  if (!(await requireOwner())) redirect("/owner/login?next=/admin");
  const { storeId } = await params;
  const admin = createSupabaseAdminClient();
  let { data: store } = await admin
    .from("merchants")
    .select("id,public_id,name,address,phone,image_url,status,lifecycle_status,created_at")
    .eq("id", storeId)
    .maybeSingle();
  if (!store) {
    const fallback = await admin
      .from("merchants")
      .select("id,public_id,name,address,phone,status,lifecycle_status,created_at")
      .eq("id", storeId)
      .maybeSingle();
    store = fallback.data as typeof store;
  }
  if (!store) notFound();
  const displayImage = store.image_url ? `/api/store-images/${storagePath(store.image_url)}` : "";
  const { data: assignment } = await admin
    .from("merchant_users")
    .select("auth_user_id")
    .eq("merchant_id", store.id)
    .maybeSingle();
  let merchantEmail = "";
  if (assignment?.auth_user_id) {
    const { data: user } = await admin.auth.admin.getUserById(
      assignment.auth_user_id,
    );
    merchantEmail = user.user?.email ?? "";
  }
  const { data: logs } = await admin
    .from("owner_audit_logs")
    .select("id,action,reason,before_state,after_state,created_at")
    .eq("target_id", store.id)
    .order("created_at", { ascending: false })
    .limit(20);
  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <Link href="/admin">&#x2190; Owner dashboard</Link>
        <span className="eyebrow">PRINTMESH OWNER</span>
      </header>
      <section className="card">
        <p className="eyebrow">STORE DETAILS</p>
        <h1>{store.name}</h1>
        <p className="muted">
          Customer URL:{" "}
          <Link href={`/s/${store.public_id}`}>/s/{store.public_id}</Link>
        </p>
        <div className="resource-list">
          <div className="resource-row">
            <span>Address</span>
            <strong>{store.address ?? "&#x2014;"}</strong>
          </div>
          <div className="resource-row">
            <span>Phone</span>
            <strong>{store.phone ?? "&#x2014;"}</strong>
          </div>
          <div className="resource-row">
            <span>Status</span>
            <strong>{store.status}</strong>
          </div>
        </div>
        <StoreStatusForm
          storeId={store.id}
          status={store.status}
          currentName={store.name}
          currentAddress={store.address ?? ""}
          currentPhone={store.phone ?? ""}
          currentImageUrl={displayImage}
          currentMerchantEmail={merchantEmail}
        />
        <ArchiveStoreButton storeId={store.id} archived={store.lifecycle_status === "ARCHIVED"} />
      </section>
      <section className="card">
        <p className="eyebrow">AUDIT HISTORY</p>
        {!logs?.length ? (
          <p className="muted">No owner actions recorded yet.</p>
        ) : (
          <div className="resource-list">
            {logs.map((log, i) => (
              <div className="resource-row" key={log.id ?? i}>
                <div>
                  <strong>{log.action}</strong>
                  <span>{log.reason ?? "No reason provided"}</span>
                  {(log.before_state || log.after_state) && (
                    <details className="audit-details">
                      <summary>Audit details</summary>
                      <pre>{JSON.stringify({ before: log.before_state, after: log.after_state }, null, 2)}</pre>
                    </details>
                  )}
                </div>
                <span>{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
