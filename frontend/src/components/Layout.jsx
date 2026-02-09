import React, { useState } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: "📊" },
  { to: "/menus", label: "Menu Builder", icon: "📋" },
  { to: "/qr", label: "QR Codes", icon: "📱" },
  { to: "/analytics", label: "Analytics", icon: "📈" },
];

export default function Layout() {
  const { user, restaurant, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-200 transform transition-transform lg:transform-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-gray-200">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 font-display font-semibold text-gray-900"
            >
              <span className="text-2xl">🍽</span>
              <span>Menu Catalog</span>
            </Link>
            {restaurant && (
              <p
                className="mt-1 text-sm text-gray-500 truncate"
                title={restaurant.name}
              >
                {restaurant.name}
              </p>
            )}
          </div>
          <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
            {nav.map(({ to, label, icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname === to
                    ? "bg-brand-100 text-brand-700"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <span aria-hidden>{icon}</span>
                {label}
              </Link>
            ))}
          </nav>
          <div className="p-3 border-t border-gray-200">
            <p className="text-xs text-gray-500 truncate px-2">{user?.email}</p>
            <button
              type="button"
              onClick={logout}
              className="mt-2 w-full text-left px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-30 lg:hidden"
          aria-hidden
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
          <h1 className="font-display font-semibold text-gray-900 truncate">
            {nav.find((n) => n.to === location.pathname)?.label || "Dashboard"}
          </h1>
        </header>
        <div className="flex-1 p-4 lg:p-6 overflow-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
