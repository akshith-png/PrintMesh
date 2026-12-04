"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export type AdminStoreRow = {
  id: string;
  public_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  status: string;
  lifecycle_status?: string | null;
  created_at: string;
};

export function AdminStoreDirectory({ stores }: { stores: AdminStoreRow[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = stores.filter((store) => {
      const effectiveStatus = (store.lifecycle_status === "ARCHIVED" ? "ARCHIVED" : store.status).toUpperCase();
      if (statusFilter !== "ALL" && effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        store.name.toLowerCase().includes(q) ||
        (store.address ?? "").toLowerCase().includes(q) ||
        (store.phone ?? "").toLowerCase().includes(q) ||
        store.public_id.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === "NAME_ASC") return a.name.localeCompare(b.name);
      if (sortBy === "NAME_DESC") return b.name.localeCompare(a.name);
      const timeA = new Date(a.created_at).getTime();
      const timeB = new Date(b.created_at).getTime();
      return sortBy === "OLDEST" ? timeA - timeB : timeB - timeA;
    });
  }, [stores, query, statusFilter, sortBy]);

  return (
    <>
      <div className="admin-toolbar">
        <input
          type="search"
          aria-label="Search stores"
          placeholder="Search by store name, address, phone, or ID..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="OFFLINE">Offline</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="BLACKLISTED">Blacklisted</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <select aria-label="Sort stores" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="NEWEST">Newest first</option>
          <option value="OLDEST">Oldest first</option>
          <option value="NAME_ASC">Name A–Z</option>
          <option value="NAME_DESC">Name Z–A</option>
        </select>
      </div>
      <p className="muted">Showing {filtered.length} of {stores.length} stores</p>
      {filtered.length === 0 ? (
        <p className="muted">No matching stores found.</p>
      ) : (
        <div className="resource-list">
          {filtered.map((store) => {
            const displayStatus = store.lifecycle_status === "ARCHIVED" ? "ARCHIVED" : store.status;
            return (
              <div className="resource-row" key={store.id}>
                <div>
                  <strong>{store.name}</strong>
                  <span>{store.address ?? "Address not set"} · {store.phone ?? "No phone"}</span>
                </div>
                <div className="row-actions">
                  <span className={`status status-${String(displayStatus).toLowerCase()}`}>{displayStatus}</span>
                  <Link className="queue-action" href={`/admin/stores/${store.id}`}>Manage</Link>
                  <Link className="button secondary" href={`/s/${store.public_id}`}>Customer page</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
