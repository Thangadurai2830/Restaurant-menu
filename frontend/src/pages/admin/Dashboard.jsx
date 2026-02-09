import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useSocket } from "../../hooks/useSocket";
import { api } from "../../lib/api";

export default function Dashboard() {
  const { restaurant } = useAuth();
  const { connected } = useSocket();
  const [stats, setStats] = useState({ menus: 0, qrCodes: 0, scans: 0 });

  useEffect(() => {
    if (!restaurant?.id) return;
    const load = async () => {
      try {
        const [menusRes, qrRes, analyticsRes] = await Promise.all([
          api.get(`/restaurants/${restaurant.id}/menus`),
          api.get(`/restaurants/${restaurant.id}/qr`),
          api.get(
            `/restaurants/${restaurant.id}/analytics/engagement?since=${new Date(Date.now() - 7 * 864e5).toISOString()}`,
          ),
        ]);
        setStats({
          menus: menusRes.menus?.length ?? 0,
          qrCodes: qrRes.qrCodes?.length ?? 0,
          scans: analyticsRes.metrics?.scans ?? 0,
        });
      } catch (_) {}
    };
    load();
  }, [restaurant?.id]);

  const cards = [
    {
      label: "Menus",
      value: stats.menus,
      to: "/menus",
      icon: "📋",
      color: "bg-amber-50 text-amber-700",
    },
    {
      label: "QR Codes",
      value: stats.qrCodes,
      to: "/qr",
      icon: "📱",
      color: "bg-blue-50 text-blue-700",
    },
    {
      label: "Scans (7d)",
      value: stats.scans,
      to: "/analytics",
      icon: "📈",
      color: "bg-green-50 text-green-700",
    },
  ];

  const menuUrl = restaurant?.id
    ? `${window.location.origin}/menu/${restaurant.id}`
    : "#";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display font-semibold text-xl text-gray-900">
          Dashboard
        </h2>
        {connected && (
          <span className="inline-flex items-center gap-1.5 text-sm text-green-600">
            <span
              className="w-2 h-2 rounded-full bg-green-500 animate-pulse"
              aria-hidden
            />{" "}
            Real-time connected
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cards.map(({ label, value, to, icon, color }) => (
          <Link
            key={to}
            to={to}
            className={`rounded-xl border border-gray-200 p-4 ${color} hover:opacity-90 transition-opacity`}
          >
            <span className="text-2xl" aria-hidden>
              {icon}
            </span>
            <p className="mt-2 font-display font-semibold text-2xl">{value}</p>
            <p className="text-sm opacity-90">{label}</p>
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="font-display font-semibold text-gray-900 mb-2">
          Public menu link
        </h3>
        <p className="text-sm text-gray-600 mb-2">
          Share this URL with customers or use it in your QR codes.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <code
            className="flex-1 min-w-0 px-3 py-2 bg-gray-100 rounded-lg text-sm truncate"
            title={menuUrl}
          >
            {menuUrl}
          </code>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(menuUrl)}
            className="px-3 py-2 bg-brand-500 text-white text-sm font-medium rounded-lg hover:bg-brand-600"
          >
            Copy
          </button>
        </div>
      </div>
    </div>
  );
}
