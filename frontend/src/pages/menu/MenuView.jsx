import React, { useEffect, useState, useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "zh", label: "中文" },
  { code: "ar", label: "العربية" },
];

function detectLanguage() {
  const nav = typeof navigator !== "undefined" ? navigator : { language: "en" };
  const lang = (nav.language || nav.userLanguage || "en")
    .slice(0, 2)
    .toLowerCase();
  return LANGUAGES.some((l) => l.code === lang) ? lang : "en";
}

export default function MenuView() {
  const { restaurantId, menuId, slug } = useParams();
  const [searchParams] = useSearchParams();
  const langParam = searchParams.get("lang");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState(() => langParam || detectLanguage());
  const [highContrast, setHighContrast] = useState(false);

  const menuUrl = useMemo(() => {
    if (slug) return `/api/menu/slug/${slug}`;
    if (menuId) return `/api/menu/${restaurantId}/${menuId}`;
    return `/api/menu/${restaurantId}`;
  }, [slug, restaurantId, menuId]);

  useEffect(() => {
    let cancelled = false;
    const url = `${menuUrl}?lang=${langParam || language}`;
    setLoading(true);
    fetch(url, { headers: { Accept: "application/json" } })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          if (d.success) setData(d);
          else setError(d.message || "Failed to load menu");
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || "Failed to load menu");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [menuUrl, language, langParam]);

  const translations = data?.translations || {};
  const restaurant = data?.restaurant;
  const menu = data?.menu;
  const categories = menu?.categories || [];
  const itemsByCat = (catId) =>
    (menu?.items || []).filter((i) => i.categoryId === catId);
  const availableLangs = useMemo(() => {
    const def = restaurant?.defaultLanguage || "en";
    const set = new Set([
      def,
      ...(restaurant?.supportedLanguages || []),
      language,
    ]);
    return LANGUAGES.filter((l) => set.has(l.code));
  }, [restaurant, language]);

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-gray-50"
        role="status"
        aria-live="polite"
      >
        <div className="animate-spin w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full" />
        <span className="sr-only">Loading menu…</span>
      </div>
    );
  }

  if (error || !data?.success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="text-center">
          <p className="text-red-600 font-medium">
            {error || "Menu not found"}
          </p>
        </div>
      </div>
    );
  }

  const rootClass = highContrast
    ? "high-contrast min-h-screen"
    : "min-h-screen bg-gray-50 text-gray-900";

  return (
    <div className={rootClass}>
      {/* Accessibility: skip to content */}
      <a
        href="#menu-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-brand-500 focus:text-white focus:rounded-lg"
      >
        Skip to menu content
      </a>

      <header className="sticky top-0 z-10 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <h1
            className="font-display font-semibold text-lg truncate"
            id="restaurant-name"
          >
            {restaurant?.name}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <label
              htmlFor="lang-select"
              className="text-sm font-medium sr-only"
            >
              Language
            </label>
            <select
              id="lang-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 bg-white"
              aria-label="Select language"
            >
              {availableLangs.length
                ? availableLangs.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))
                : LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
            </select>
            <button
              type="button"
              onClick={() => setHighContrast((h) => !h)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-100 focus:ring-2 focus:ring-brand-500"
              aria-pressed={highContrast}
              aria-label={
                highContrast ? "Disable high contrast" : "Enable high contrast"
              }
            >
              {highContrast ? "☀️ High contrast on" : "High contrast"}
            </button>
          </div>
        </div>
      </header>

      <main
        id="menu-content"
        className="max-w-4xl mx-auto px-4 py-6"
        role="main"
        aria-labelledby="restaurant-name"
      >
        {menu?.name && (
          <p className="text-gray-600 mb-6" aria-hidden>
            {menu.name}
          </p>
        )}

        <div className="space-y-8">
          {categories.map((cat) => (
            <section
              key={cat._id}
              aria-labelledby={`cat-${cat._id}`}
              className="scroll-mt-4"
            >
              <h2
                id={`cat-${cat._id}`}
                className="font-display font-semibold text-xl text-gray-900 border-b border-gray-200 pb-2 mb-4"
              >
                {cat.name}
              </h2>
              <ul className="space-y-4" role="list">
                {(itemsByCat(cat._id) || []).map((item) => (
                  <li
                    key={item._id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 rounded-lg bg-white border border-gray-100 shadow-sm"
                  >
                    <div>
                      <span className="font-medium text-gray-900">
                        {item.name}
                      </span>
                      {item.description && (
                        <p className="text-sm text-gray-600 mt-0.5">
                          {item.description}
                        </p>
                      )}
                      {item.dietaryTags?.length > 0 && (
                        <p className="text-xs text-gray-500 mt-1">
                          {item.dietaryTags.join(", ")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="font-semibold text-gray-900"
                        aria-label={`Price ${item.price}`}
                      >
                        ${Number(item.price).toFixed(2)}
                      </span>
                      {item.currency && item.currency !== "USD" && (
                        <span className="text-xs text-gray-500">
                          {item.currency}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <footer className="max-w-4xl mx-auto px-4 py-6 text-center text-sm text-gray-500 border-t border-gray-200 mt-8">
        <p>Digital menu · Scan the QR code to view on your device</p>
      </footer>
    </div>
  );
}
