"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch, getExportUrl } from "@/lib/api";

interface ScanRow {
  scan_id: string;
  user_name: string;
  user_email: string;
  user_phone: string;
  location_name: string;
  qr_code_name: string;
  scanned_at: string;
  latitude: number;
  longitude: number;
  gps_accuracy: number;
  distance_meters: number;
  platform: string;
  status: string;
}

type FilterPeriod = "today" | "week" | "month" | "date" | "weekday" | "all";

const WEEKDAY_OPTIONS = [
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
  { value: "7", label: "Sunday" },
];

export default function AdminScansPage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const [items, setItems] = useState<ScanRow[]>([]);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<FilterPeriod>("today");
  const [dateVal, setDateVal] = useState(todayIso);
  const [monthVal, setMonthVal] = useState(currentMonth);
  const [weekdayVal, setWeekdayVal] = useState("1");
  const [weekdayDateVal, setWeekdayDateVal] = useState(""); // "" = all dates for that weekday in month, "ALL_TIME" = all time
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  function getDatesForWeekdayInMonth(ym: string, isoDay: number): string[] {
    const [y, m] = ym.split("-").map(Number);
    if (!y || !m) return [];
    const dates: string[] = [];
    const d = new Date(Date.UTC(y, m - 1, 1));
    while (d.getUTCMonth() === m - 1) {
      const jsDay = d.getUTCDay(); // 0=Sun..6=Sat
      const iso = jsDay === 0 ? 7 : jsDay;
      if (iso === isoDay) {
        dates.push(d.toISOString().slice(0, 10));
      }
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return dates;
  }

  function buildFilterParams() {
    const params: Record<string, string> = {
      search,
      period,
    };
    if (period === "date") params.date = dateVal;
    if (period === "month") params.month = monthVal;
    if (period === "weekday") {
      params.weekday = weekdayVal;
      if (weekdayDateVal && weekdayDateVal !== "ALL_TIME") {
        params.date = weekdayDateVal;
      } else if (weekdayDateVal !== "ALL_TIME") {
        params.month = monthVal;
      }
    }
    return params;
  }

  async function loadScans(p = page) {
    const qs = new URLSearchParams({
      page: String(p),
      per_page: "20",
      ...buildFilterParams(),
    });
    const res = await adminFetch<{ items: ScanRow[]; pagination: { pages: number } }>(
      `/admin/scans?${qs.toString()}`
    );
    setItems(res.items);
    setPages(res.pagination.pages || 1);
  }

  useEffect(() => {
    loadScans(page);
  }, [page, period, dateVal, monthVal, weekdayVal, weekdayDateVal]);

  const exportParams = buildFilterParams();
  const activeExcelDate =
    period === "date"
      ? dateVal
      : period === "weekday" && weekdayDateVal && weekdayDateVal !== "ALL_TIME"
        ? weekdayDateVal
        : "";
  const excelDateParam = activeExcelDate ? `?date=${encodeURIComponent(activeExcelDate)}` : "";

  return (
    <AdminShell title="Scan Records & Exports">
      <div className="card" style={{ marginBottom: "1rem", display: "flex", gap: "0.65rem", flexWrap: "wrap", alignItems: "center" }}>
        <input
          className="input"
          style={{ maxWidth: 240 }}
          placeholder="Search name, email, mobile..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="select"
          style={{ maxWidth: 180 }}
          value={period}
          onChange={(e) => {
            setPage(1);
            setPeriod(e.target.value as FilterPeriod);
          }}
        >
          <option value="today">Today (Default)</option>
          <option value="week">This Week</option>
          <option value="month">Month-wise</option>
          <option value="date">Specific Date</option>
          <option value="weekday">Day-wise (Mon–Sun)</option>
          <option value="all">All Time</option>
        </select>

        {period === "date" && (
          <input
            type="date"
            className="input"
            style={{ maxWidth: 165 }}
            value={dateVal}
            onChange={(e) => {
              setPage(1);
              setDateVal(e.target.value);
            }}
          />
        )}
        {period === "month" && (
          <input
            type="month"
            className="input"
            style={{ maxWidth: 165 }}
            value={monthVal}
            onChange={(e) => {
              setPage(1);
              setMonthVal(e.target.value);
            }}
          />
        )}
        {period === "weekday" && (
          <>
            <select
              className="select"
              style={{ maxWidth: 145 }}
              value={weekdayVal}
              onChange={(e) => {
                setPage(1);
                setWeekdayVal(e.target.value);
                setWeekdayDateVal("");
              }}
            >
              {WEEKDAY_OPTIONS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
            <input
              type="month"
              className="input"
              style={{ maxWidth: 155 }}
              value={monthVal}
              onChange={(e) => {
                setPage(1);
                setMonthVal(e.target.value);
                setWeekdayDateVal("");
              }}
            />
            <select
              className="select"
              style={{ maxWidth: 210 }}
              value={weekdayDateVal}
              onChange={(e) => {
                setPage(1);
                setWeekdayDateVal(e.target.value);
              }}
            >
              <option value="">All in {monthVal}</option>
              <option value="ALL_TIME">All Time</option>
              {getDatesForWeekdayInMonth(monthVal, Number(weekdayVal)).map((d) => (
                <option key={d} value={d}>
                  Date: {d}
                </option>
              ))}
            </select>
          </>
        )}

        <button
          type="button"
          className="btn btnPrimary"
          onClick={() => {
            setPage(1);
            loadScans(1);
          }}
        >
          Search
        </button>

        <div style={{ marginLeft: "auto", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <a href={getExportUrl("csv", exportParams)} className="btn btnOutline" target="_blank" rel="noreferrer">
            Export CSV
          </a>
          <a href={getExportUrl("xlsx", exportParams)} className="btn btnOutline" target="_blank" rel="noreferrer">
            Export Excel
          </a>
          <a href={getExportUrl("pdf", exportParams)} className="btn btnGold" target="_blank" rel="noreferrer">
            Export PDF
          </a>
          <a
            href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-approved${excelDateParam}`}
            className="btn btnPrimary"
            target="_blank"
            rel="noreferrer"
          >
            Approved Excel
          </a>
          <a
            href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-rejected${excelDateParam}`}
            className="btn btnDanger"
            target="_blank"
            rel="noreferrer"
          >
            Rejected Excel
          </a>
        </div>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>Location</th>
              <th>QR Code</th>
              <th>Timestamp</th>
              <th>Distance</th>
              <th>Accuracy</th>
              <th>Platform</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.scan_id}>
                <td>{r.user_name}</td>
                <td>{r.user_email}</td>
                <td>{r.user_phone || "-"}</td>
                <td>{r.location_name}</td>
                <td>{r.qr_code_name}</td>
                <td>{new Date(r.scanned_at).toLocaleString()}</td>
                <td>{r.distance_meters} m</td>
                <td>&plusmn;{Math.round(r.gps_accuracy * 10) / 10} m</td>
                <td>{r.platform}</td>
                <td>
                  <span className="badge badgeSuccess">{r.status}</span>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  No scan records found for the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", justifyContent: "flex-end" }}>
        <button className="btn btnOutline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <span style={{ alignSelf: "center", fontSize: "0.9rem" }}>
          Page {page} of {pages}
        </span>
        <button className="btn btnOutline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>
    </AdminShell>
  );
}
