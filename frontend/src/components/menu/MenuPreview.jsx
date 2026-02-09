import React, { useMemo } from "react";

function getTranslated(entity, language) {
  if (!entity || !language) return null;
  const t = entity.translations?.[language];
  return t && typeof t === "object" ? t : null;
}

export default function MenuPreview({
  menu,
  restaurantId,
  restaurantName,
  device = "mobile",
  language = "en",
  onDeviceChange,
  onLanguageChange,
}) {
  if (!menu) {
    return (
      <div className="bg-gray-100 rounded-xl border border-gray-200 p-6 text-center text-gray-500 text-sm">
        Select a menu to see preview.
      </div>
    );
  }

  const categories = useMemo(() => {
    const raw = menu.categories || [];
    // Support either `isVisible` (frontend) or `isActive` (legacy-ish).
    return raw.filter((c) => c?.isVisible !== false && c?.isActive !== false);
  }, [menu.categories]);
  const itemsByCat = (catId) =>
    (menu.items || [])
      .filter((i) => i.categoryId === catId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const previewUrl = restaurantId
    ? `${window.location.origin}/menu/${restaurantId}/${menu._id}`
    : "#";

  return (
    <div className="bg-white rounded-xl border-2 border-gray-200 shadow-lg overflow-hidden">
      <div className="bg-gray-100 px-4 py-2 text-xs text-gray-600 border-b border-gray-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-gray-500">Real-time preview</span>
          <span className="text-gray-300">·</span>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-600 hover:underline"
          >
            Open
          </a>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={device}
            onChange={(e) => onDeviceChange?.(e.target.value)}
            className="px-2 py-1 border border-gray-300 rounded bg-white"
            aria-label="Preview device"
          >
            <option value="mobile">Mobile</option>
            <option value="tablet">Tablet</option>
            <option value="desktop">Desktop</option>
          </select>
          <select
            value={language}
            onChange={(e) => onLanguageChange?.(e.target.value)}
            className="px-2 py-1 border border-gray-300 rounded bg-white"
            aria-label="Preview language"
          >
            {(menu?.languages || ["en", "es", "fr", "de", "zh", "ar"]).map(
              (l) => (
                <option key={l} value={l}>
                  {l.toUpperCase()}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <div className="p-4">
        <div
          className={`mx-auto bg-white rounded-xl border border-gray-200 overflow-hidden ${
            device === "mobile"
              ? "w-[380px]"
              : device === "tablet"
                ? "w-[820px]"
                : "w-full"
          }`}
        >
          <div className="p-4 max-h-[70vh] overflow-y-auto">
            <h1 className="font-display font-semibold text-xl text-gray-900">
              {restaurantName || "Restaurant"}
            </h1>
            <p className="text-sm text-gray-600 mb-4">{menu.name}</p>
            {categories.map((cat) => {
              const ct = getTranslated(cat, language);
              const catName = ct?.name || cat.name;
              const catDesc = ct?.description || cat.description;
              return (
                <section key={cat._id} className="mb-6">
                  <h2 className="font-medium text-gray-900 border-b border-gray-200 pb-1 mb-2">
                    {catName}
                  </h2>
                  {catDesc ? (
                    <p className="text-sm text-gray-600 mb-2">{catDesc}</p>
                  ) : null}
                  <ul className="space-y-3">
                    {(itemsByCat(cat._id) || []).map((item) => {
                      const it = getTranslated(item, language);
                      const name = it?.name || item.name;
                      const desc = it?.description || item.description;
                      const img = Array.isArray(item.images)
                        ? item.images[0]
                        : null;
                      return (
                        <li key={item._id} className="flex gap-3">
                          {img ? (
                            <img
                              src={img}
                              alt=""
                              className="w-14 h-14 rounded-lg object-cover border border-gray-200"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-lg bg-gray-100 border border-gray-200" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex justify-between gap-2 text-sm">
                              <span className="text-gray-900 font-medium truncate">
                                {name}
                              </span>
                              <span className="font-semibold text-gray-900 shrink-0">
                                ${Number(item.price).toFixed(2)}
                              </span>
                            </div>
                            {desc ? (
                              <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                                {desc}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
