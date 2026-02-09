import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../lib/api";

export default function RestaurantLanding() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/public/restaurant/${slug}`, { auth: false })
      .then((res) => {
        if (!cancelled) setData(res.restaurant);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || "Failed to load restaurant");
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (error) return <div className="p-6 text-red-600">{error}</div>;
  if (!data) return <div className="p-6 text-gray-600">Loading…</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="max-w-3xl mx-auto p-6">
        <h1 className="font-display font-semibold text-2xl text-gray-900">
          {data.name}
        </h1>
        <p className="text-gray-600 mt-1">Welcome. View our digital menu.</p>
        <div className="mt-4 flex gap-2">
          <Link
            to={`/menu/slug/${data.slug}`}
            className="px-4 py-2 bg-brand-500 text-white rounded-lg font-medium"
          >
            Open menu
          </Link>
        </div>
      </header>
    </div>
  );
}
