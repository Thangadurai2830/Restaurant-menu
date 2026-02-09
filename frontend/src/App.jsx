import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";

import Layout from "./components/Layout";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ForgotPassword from "./pages/auth/ForgotPassword";

import Dashboard from "./pages/admin/Dashboard";
import MenuBuilder from "./pages/admin/MenuBuilder";
import QRManager from "./pages/admin/QRManager";
import AnalyticsPage from "./pages/admin/AnalyticsPage";

import ItemsManager from "./pages/admin/ItemsManager";
import Settings from "./pages/admin/Settings";

import MenuView from "./pages/menu/MenuView";
import RestaurantLanding from "./pages/public/RestaurantLanding";

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full" />
      </div>
    );
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Customer-facing public menu */}
      <Route path="/menu/:restaurantId" element={<MenuView />} />
      <Route path="/menu/:restaurantId/:menuId" element={<MenuView />} />
      <Route path="/menu/slug/:slug" element={<MenuView />} />
      <Route path="/r/:slug" element={<RestaurantLanding />} />

      {/* Admin (multi-tenant: one dashboard per restaurant) */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="menus" element={<MenuBuilder />} />
        <Route path="qr" element={<QRManager />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="items" element={<ItemsManager />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
