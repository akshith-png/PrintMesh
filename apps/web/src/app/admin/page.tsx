import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/owner-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { OwnerLogoutButton } from "./OwnerLogoutButton";
import { AdminStoreDirectory, type AdminStoreRow } from "./AdminStoreDirectory";

export default async function AdminPage() {
  const owner = await requireOwner();
  if (!owner) redirect("/owner/login");
  const db = createSupabaseAdminClient();
  const [{ data: stores }, { count: jobs }] = await Promise.all([
    db.from("merchants").select("id,public_id,name,address,phone,status,lifecycle_status,created_at").order("created_at", { ascending: false }),
    db.from("print_jobs").select("id", { count: "exact", head: true }),
  ]);
  const storeRows = (stores ?? []) as AdminStoreRow[];
  const active = storeRows.filter((s) => s.status === "ACTIVE" && s.lifecycle_status !== "ARCHIVED").length;

  return (
    <main className="page-shell">
      <nav className="portal-nav">
        <Link className="brand" href="/">PRINT<span>MESH</span></Link>
        <div className="portal-actions">
          <Link className="button secondary" href="/owner/password">Change password</Link>
          <Link className="button primary" href="/admin/stores/new">Add store</Link>
          <OwnerLogoutButton />
        </div>
      </nav>
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">PRINTMESH OWNER</p>
          <h1>Platform operations</h1>
          <p className="muted">{owner.user.email}</p>
        </div>
      </header>
      <section className="stats-grid">
        <div className="stat-card"><span>Total stores</span><strong>{storeRows.length}</strong></div>
        <div className="stat-card"><span>Active stores</span><strong>{active}</strong></div>
        <div className="stat-card"><span>All jobs</span><strong>{jobs ?? 0}</strong></div>
      </section>
      <section className="card">
        <p className="eyebrow">STORES</p>
        <h2>Store directory</h2>
        {storeRows.length === 0 ? (
          <p className="muted">Create your first live store.</p>
        ) : (
          <AdminStoreDirectory stores={storeRows} />
        )}
      </section>
    </main>
  );
}
