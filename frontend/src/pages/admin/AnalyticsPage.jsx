import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { useAuth } from "../../contexts/AuthContext";
import { useSocket } from "../../hooks/useSocket";
import { api } from "../../lib/api";
import { jsPDF } from "jspdf";
import "jspdf-autotable";

const COLORS = ["#ea771d", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6"];

export default function AnalyticsPage() {
  const { restaurant } = useAuth();
  const { connected } = useSocket();
  const [period, setPeriod] = useState(7); // days
  const [engagement, setEngagement] = useState(null);
  const [popularity, setPopularity] = useState([]);
  const [scans, setScans] = useState(null);
  const [loading, setLoading] = useState(true);

  const since = new Date(Date.now() - period * 864e5).toISOString();

  useEffect(() => {
    if (!restaurant?.id) return;
    const load = async () => {
      setLoading(true);
      try {
        const [engRes, popRes, scanRes] = await Promise.all([
          api.get(
            `/restaurants/${restaurant.id}/analytics/engagement?since=${since}`,
          ),
          api.get(
            `/restaurants/${restaurant.id}/analytics/popularity?since=${since}`,
          ),
          api.get(
            `/restaurants/${restaurant.id}/analytics/scans?since=${since}`,
          ),
        ]);
        setEngagement(engRes.metrics || {});
        setPopularity(popRes.popularity || []);
        setScans(scanRes.analytics || {});
      } catch (_) {}
      setLoading(false);
    };
    load();
  }, [restaurant?.id, period, since]);

  const scanByDay = scans?.byDay
    ? Object.entries(scans.byDay)
        .map(([date, count]) => ({ date, scans: count }))
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const deviceData = scans?.byDevice
    ? Object.entries(scans.byDevice).map(([name, value]) => ({ name, value }))
    : [];

  const exportCSV = () => {
    const rows = [
      ["Metric", "Value"],
      ["Views", engagement?.views ?? 0],
      ["Clicks", engagement?.clicks ?? 0],
      ["Shares", engagement?.shares ?? 0],
      ["Favorites", engagement?.favorites ?? 0],
      ["Scans", engagement?.scans ?? 0],
      [],
      ["Top items (views)"],
      ["Item", "Views", "Clicks"],
      ...popularity
        .slice(0, 20)
        .map((p) => [p.name || p.menuItemId, p.views ?? 0, p.clicks ?? 0]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${restaurant?.name || "restaurant"}-${period}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Analytics Report", 14, 20);
    doc.setFontSize(12);
    doc.text(
      `${restaurant?.name || "Restaurant"} · Last ${period} days`,
      14,
      28,
    );
    doc.setFontSize(10);
    doc.text(`Generated ${new Date().toLocaleString()}`, 14, 34);

    doc.autoTable({
      startY: 42,
      head: [["Metric", "Value"]],
      body: [
        ["Views", String(engagement?.views ?? 0)],
        ["Clicks", String(engagement?.clicks ?? 0)],
        ["Shares", String(engagement?.shares ?? 0)],
        ["Favorites", String(engagement?.favorites ?? 0)],
        ["Scans", String(engagement?.scans ?? 0)],
      ],
    });

    let finalY = doc.lastAutoTable.finalY || 42;
    if (popularity.length) {
      doc.text("Top menu items (views)", 14, finalY + 12);
      doc.autoTable({
        startY: finalY + 16,
        head: [["Item", "Views", "Clicks"]],
        body: popularity
          .slice(0, 15)
          .map((p) => [
            p.name || "-",
            String(p.views ?? 0),
            String(p.clicks ?? 0),
          ]),
      });
      finalY = doc.lastAutoTable.finalY;
    }
    doc.save(`analytics-${restaurant?.name || "restaurant"}-${period}d.pdf`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <label htmlFor="period" className="text-sm font-medium text-gray-700">
            Period
          </label>
          <select
            id="period"
            value={period}
            onChange={(e) => setPeriod(Number(e.target.value))}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportCSV}
            className="px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={exportPDF}
            className="px-4 py-2 bg-brand-500 text-white rounded-lg font-medium hover:bg-brand-600"
          >
            Export PDF
          </button>
        </div>
      </div>

      {connected && (
        <p className="text-sm text-green-600 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />{" "}
          Real-time data
        </p>
      )}

      {/* Engagement cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          {
            label: "Views",
            value: engagement?.views ?? 0,
            color: "bg-amber-50 text-amber-700",
          },
          {
            label: "Clicks",
            value: engagement?.clicks ?? 0,
            color: "bg-blue-50 text-blue-700",
          },
          {
            label: "Shares",
            value: engagement?.shares ?? 0,
            color: "bg-green-50 text-green-700",
          },
          {
            label: "Favorites",
            value: engagement?.favorites ?? 0,
            color: "bg-purple-50 text-purple-700",
          },
          {
            label: "Scans",
            value: engagement?.scans ?? 0,
            color: "bg-orange-50 text-orange-700",
          },
        ].map(({ label, value, color }) => (
          <div
            key={label}
            className={`rounded-xl border border-gray-200 p-4 ${color}`}
          >
            <p className="text-2xl font-display font-semibold">{value}</p>
            <p className="text-sm opacity-90">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Scans by day */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="font-display font-semibold text-gray-900 mb-4">
            Scans over time
          </h3>
          <div className="h-64">
            {scanByDay.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scanByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="scans"
                    stroke="#ea771d"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-500 text-sm flex items-center justify-center h-full">
                No scan data
              </p>
            )}
          </div>
        </div>

        {/* Scans by device */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="font-display font-semibold text-gray-900 mb-4">
            Scans by device
          </h3>
          <div className="h-64">
            {deviceData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deviceData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {deviceData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-500 text-sm flex items-center justify-center h-full">
                No device data
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Item popularity */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="font-display font-semibold text-gray-900 mb-4">
          Menu item popularity (views)
        </h3>
        <div className="h-80">
          {popularity.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={popularity.slice(0, 15)}
                layout="vertical"
                margin={{ left: 100 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={90}
                  tick={{ fontSize: 10 }}
                />
                <Tooltip />
                <Bar
                  dataKey="views"
                  fill="#ea771d"
                  name="Views"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-500 text-sm flex items-center justify-center h-full">
              No item data
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
