"use client";

import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/api";

interface AttemptRow {
  id: string;
  user_name: string | null;
  user_email: string | null;
  user_phone: string | null;
  location_name: string | null;
  attempted_at: string;
  rejection_code: string;
  rejection_message: string;
  platform: string;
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

export default function AdminScanAttemptsPage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const [items, setItems] = useState<AttemptRow[]>([]);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<FilterPeriod>("today");
  const [dateVal, setDateVal] = useState(todayIso);
  const [monthVal, setMonthVal] = useState(currentMonth);
  const [weekdayVal, setWeekdayVal] = useState("1");
  const [weekdayDateVal, setWeekdayDateVal] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  function getDatesForWeekdayInMonth(ym: string, isoDay: number): string[] {
    const [y, m] = ym.split("-").map(Number);
    if (!y || !m) return [];
    const dates: string[] = [];
    const d = new Date(Date.UTC(y, m - 1, 1));
    while (d.getUTCMonth() === m - 1) {
      const jsDay = d.getUTCDay();
      const iso = jsDay === 0 ? 7 : jsDay;
      if (iso === isoDay) {
        dates.push(d.toISOString().slice(0, 10));
      }
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return dates;
  }

  async function loadAttempts(p = page) {
    const params: Record<string, string> = {
      page: String(p),
      per_page: "20",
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

    const qs = new URLSearchParams(params);
    const res = await adminFetch<{ items: AttemptRow[]; pagination: { pages: number } }>(
      `/admin/scan-attempts?${qs.toString()}`
    );
    setItems(res.items);
    setPages(res.pagination.pages || 1);
  }

  useEffect(() => {
    loadAttempts(page);
  }, [page, period, dateVal, monthVal, weekdayVal, weekdayDateVal]);

  const activeExcelDate =
    period === "date"
      ? dateVal
      : period === "weekday" && weekdayDateVal && weekdayDateVal !== "ALL_TIME"
        ? weekdayDateVal
        : "";
  const excelDateParam = activeExcelDate ? `?date=${encodeURIComponent(activeExcelDate)}` : "";

  return (
    <AdminShell title="Rejected Scan Attempts">
      <div className="card" style={{ marginBottom: "1rem", display: "flex", gap: "0.65rem", flexWrap: "wrap", alignItems: "center" }}>
        <input
          className="input"
          style={{ maxWidth: 240 }}
          placeholder="Search user, mobile, reason..."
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
            loadAttempts(1);
          }}
        >
          Search
        </button>

        <a
          href={`${process.env.NEXT_PUBLIC_API_URL || "/api/v1"}/admin/reports/export-rejected${excelDateParam}`}
          className="btn btnDanger"
          style={{ marginLeft: "auto" }}
          target="_blank"
          rel="noreferrer"
        >
          Rejected Excel
        </a>
      </div>

      <div className="card tableWrap">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>User</th>
              <th>Mobile</th>
              <th>Location</th>
              <th>Code</th>
              <th>Reason</th>
              <th>Platform</th>
            </tr>
          </thead>
          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.attempted_at).toLocaleString()}</td>
                <td>{a.user_name || a.user_email || "Unauthenticated"}</td>
                <td>{a.user_phone || "-"}</td>
                <td>{a.location_name || "-"}</td>
                <td>
                  <span className="badge badgeDanger">{a.rejection_code}</span>
                </td>
                <td>{a.rejection_message}</td>
                <td>{a.platform}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  No rejected attempts found for the selected filter.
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
