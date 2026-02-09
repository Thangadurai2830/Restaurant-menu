import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../lib/api";
import QRCode from "qrcode";
import JSZip from "jszip";

export default function QRManager() {
  const { restaurant } = useAuth();
  const [qrCodes, setQrCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [designerOpen, setDesignerOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCount, setBulkCount] = useState(10);
  const [bulkPrefix, setBulkPrefix] = useState("Table ");
  const [bulkStart, setBulkStart] = useState(1);
  const [bulkPad, setBulkPad] = useState(0);
  const [bulkSuffix, setBulkSuffix] = useState("");
  const [style, setStyle] = useState({
    foreground: "#000000",
    background: "#ffffff",
    size: 256,
  });
  const [design, setDesign] = useState({
    frame: "none", // none | rounded | sticker | classic
    logoUrl: "",
    logoSize: 0.22, // relative 0..0.5
    logoX: 0.5, // relative 0..1
    logoY: 0.5, // relative 0..1
  });
  const [newName, setNewName] = useState("");
  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [menus, setMenus] = useState([]);
  const [printLayout, setPrintLayout] = useState("a4"); // a4 | cards
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [statsOpenId, setStatsOpenId] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const printRef = useRef(null);

  const brandingColors = useMemo(() => {
    const c = restaurant?.branding?.colors;
    if (!c || typeof c !== "object") return [];
    const vals = Object.values(c).filter(
      (v) => typeof v === "string" && v.startsWith("#"),
    );
    return Array.from(new Set(vals)).slice(0, 8);
  }, [restaurant?.branding?.colors]);

  const previewTargetUrl = useMemo(() => {
    if (!restaurant?.id) return "https://example.com/menu";
    if (selectedMenuId)
      return `${window.location.origin}/menu/${restaurant.id}/${selectedMenuId}`;
    return `${window.location.origin}/menu/${restaurant.id}`;
  }, [restaurant?.id, selectedMenuId]);

  const [previewDataUrl, setPreviewDataUrl] = useState("");
  useEffect(() => {
    let cancelled = false;
    const make = async () => {
      try {
        const url = await QRCode.toDataURL(previewTargetUrl, {
          width: style.size,
          margin: 2,
          color: { dark: style.foreground, light: style.background },
        });
        if (!cancelled) setPreviewDataUrl(url);
      } catch {
        if (!cancelled) setPreviewDataUrl("");
      }
    };
    make();
    return () => {
      cancelled = true;
    };
  }, [previewTargetUrl, style.foreground, style.background, style.size]);

  const load = async () => {
    if (!restaurant?.id) return;
    try {
      const [qrRes, menusRes] = await Promise.all([
        api.get(`/restaurants/${restaurant.id}/qr`),
        api.get(`/restaurants/${restaurant.id}/menus`),
      ]);
      setQrCodes(qrRes.qrCodes || []);
      setMenus(menusRes.menus || []);
      if (menusRes.menus?.length && !selectedMenuId)
        setSelectedMenuId(menusRes.menus[0]._id);
    } catch (_) {}
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [restaurant?.id]);

  const createSingle = async () => {
    if (!restaurant?.id) return;
    try {
      await api.post("/qr", {
        restaurantId: restaurant.id,
        menuId: selectedMenuId || undefined,
        name: newName || "Menu QR",
        style,
        design,
      });
      setNewName("");
      setDesignerOpen(false);
      load();
    } catch (e) {
      alert(e.message);
    }
  };

  const makeBulkName = (n) => {
    const num = String(n).padStart(bulkPad || 0, "0");
    return `${bulkPrefix}${num}${bulkSuffix}`;
  };

  const createBulk = async () => {
    if (!restaurant?.id || bulkCount < 1) return;
    try {
      for (let idx = 0; idx < bulkCount; idx++) {
        const n = (bulkStart || 1) + idx;
        await api.post("/qr", {
          restaurantId: restaurant.id,
          menuId: selectedMenuId || undefined,
          name: makeBulkName(n),
          style,
          design,
        });
      }
      setBulkOpen(false);
      setBulkCount(10);
      load();
    } catch (e) {
      alert(e.message);
    }
  };

  const downloadZip = async (list = qrCodes) => {
    if (!list?.length) return;
    setDownloadingZip(true);
    try {
      const zip = new JSZip();
      const folder = zip.folder(
        `qr-codes-${restaurant?.slug || restaurant?.id || "export"}`,
      );
      await Promise.all(
        list.map(async (qr) => {
          const url = qr.imageUrl;
          if (!url) return;
          const res = await fetch(url);
          const blob = await res.blob();
          const safe = (qr.name || qr.shortCode || "qr")
            .replace(/[^\w\- ]+/g, "")
            .trim()
            .replace(/\s+/g, "_");
          folder.file(`${safe || "qr"}.png`, blob);
        }),
      );
      const out = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      a.download = `qr-codes-${restaurant?.slug || restaurant?.id || "export"}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      alert(e.message || "ZIP download failed");
    } finally {
      setDownloadingZip(false);
    }
  };

  const fetchStats = async (qr) => {
    if (!qr?._id) return;
    setStatsLoading(true);
    setStats(null);
    try {
      // Prefer new endpoint, fallback to legacy if needed.
      const res =
        (await api.get(`/qrcodes/${qr._id}/stats`).catch(() => null)) ||
        (await api.get(`/qr/${qr._id}/stats`).catch(() => null));
      setStats(res);
    } catch (e) {
      setStats({ error: e.message || "Failed to load stats" });
    } finally {
      setStatsLoading(false);
    }
  };

  const printTemplate = (list = qrCodes) => {
    if (!printRef.current) return;
    const w = window.open("", "_blank");
    const isCards = printLayout === "cards";
    w.document.write(`
      <!DOCTYPE html>
      <html>
        <head><title>QR Codes - Print</title>
        <style>
          body { font-family: system-ui; padding: 20px; }
          @page { size: A4; margin: 12mm; }
          .grid { display: grid; gap: 16px; margin: 0 auto; }
          .grid.a4 { grid-template-columns: repeat(2, 1fr); max-width: 800px; }
          .grid.cards { grid-template-columns: repeat(3, 1fr); max-width: 1000px; }
          .card { border: 1px solid #eee; padding: 16px; text-align: center; break-inside: avoid; }
          .card img { max-width: ${isCards ? 120 : 200}px; height: auto; }
          .card p { margin: 8px 0 0; font-size: 14px; font-weight: 600; }
        </style>
        </head>
        <body>
          <h1 style="text-align:center;margin-bottom:24px">Scan for menu</h1>
          <div class="grid ${isCards ? "cards" : "a4"}">
            ${list
              .map(
                (qr) => `
              <div class="card">
                <img src="${qr.imageUrl || ""}" alt="QR Code ${qr.name}" width="200" height="200" />
                <p>${qr.name || qr.shortCode}</p>
              </div>
            `,
              )
              .join("")}
          </div>
        </body>
      </html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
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
        <h2 className="font-display font-semibold text-xl text-gray-900">
          QR Codes
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDesignerOpen(true)}
            className="px-4 py-2 bg-brand-500 text-white rounded-lg font-medium hover:bg-brand-600"
          >
            + Create QR
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50"
          >
            Bulk generate
          </button>
          <button
            type="button"
            onClick={() => printTemplate()}
            className="px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50"
          >
            Print template
          </button>
          <button
            type="button"
            onClick={() => downloadZip()}
            disabled={downloadingZip}
            className="px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50"
          >
            {downloadingZip ? "Preparing ZIP…" : "Download ZIP"}
          </button>
        </div>
      </div>

      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        ref={printRef}
      >
        {qrCodes.map((qr) => (
          <div
            key={qr._id}
            className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col items-center"
          >
            <img
              src={qr.imageUrl || ""}
              alt={`QR Code: ${qr.name}`}
              className="w-40 h-40 object-contain border border-gray-100 rounded"
            />
            <p className="mt-2 font-medium text-gray-900 text-center">
              {qr.name || qr.shortCode}
            </p>
            <p className="text-xs text-gray-500 truncate w-full text-center">
              {qr.shortCode}
            </p>
            <div className="mt-2 flex items-center justify-center gap-2 text-xs text-gray-600">
              <span>Scans: {qr.scanCount ?? 0}</span>
              {qr.lastScanned ? (
                <span>· {new Date(qr.lastScanned).toLocaleString()}</span>
              ) : null}
            </div>
            <a
              href={`/api/scan/${qr.shortCode}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 text-sm text-brand-600 hover:underline"
            >
              Test scan
            </a>
            <button
              type="button"
              onClick={async () => {
                const next = statsOpenId === qr._id ? null : qr._id;
                setStatsOpenId(next);
                if (next) await fetchStats(qr);
              }}
              className="mt-2 px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              {statsOpenId === qr._id ? "Hide analytics" : "View analytics"}
            </button>
            {statsOpenId === qr._id ? (
              <div className="mt-3 w-full text-sm bg-gray-50 border border-gray-200 rounded-lg p-3">
                {statsLoading ? (
                  <div className="text-gray-600">Loading…</div>
                ) : stats?.error ? (
                  <div className="text-red-600">{stats.error}</div>
                ) : (
                  <>
                    <div className="flex justify-between gap-2">
                      <span className="text-gray-700">Live scans</span>
                      <span className="font-semibold text-gray-900">
                        {stats?.scanCount ?? qr.scanCount ?? 0}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-gray-600">
                      {stats?.lastScanned
                        ? `Last scanned: ${new Date(stats.lastScanned).toLocaleString()}`
                        : "No scans yet"}
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {designerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full p-6">
            <h3 className="font-display font-semibold text-lg mb-4">
              Custom QR designer
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name
                  </label>
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Table 1"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Menu
                  </label>
                  <select
                    value={selectedMenuId}
                    onChange={(e) => setSelectedMenuId(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg"
                  >
                    <option value="">Default menu</option>
                    {menus.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    Preview URL: {previewTargetUrl}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Foreground
                    </label>
                    <input
                      type="color"
                      value={style.foreground}
                      onChange={(e) =>
                        setStyle((s) => ({ ...s, foreground: e.target.value }))
                      }
                      className="w-full h-10 rounded border"
                    />
                    {brandingColors.length ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {brandingColors.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() =>
                              setStyle((s) => ({ ...s, foreground: c }))
                            }
                            className="w-6 h-6 rounded border border-gray-200"
                            style={{ backgroundColor: c }}
                            title={`Use ${c}`}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Background
                    </label>
                    <input
                      type="color"
                      value={style.background}
                      onChange={(e) =>
                        setStyle((s) => ({ ...s, background: e.target.value }))
                      }
                      className="w-full h-10 rounded border"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Size (px)
                    </label>
                    <input
                      type="number"
                      min={128}
                      max={512}
                      value={style.size}
                      onChange={(e) =>
                        setStyle((s) => ({
                          ...s,
                          size: Number(e.target.value) || 256,
                        }))
                      }
                      className="w-full px-3 py-2 border rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Frame
                    </label>
                    <select
                      value={design.frame}
                      onChange={(e) =>
                        setDesign((d) => ({ ...d, frame: e.target.value }))
                      }
                      className="w-full px-3 py-2 border rounded-lg"
                    >
                      <option value="none">None</option>
                      <option value="rounded">Rounded</option>
                      <option value="classic">Classic</option>
                      <option value="sticker">Sticker</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Logo URL (optional)
                  </label>
                  <input
                    value={design.logoUrl}
                    onChange={(e) =>
                      setDesign((d) => ({ ...d, logoUrl: e.target.value }))
                    }
                    placeholder={restaurant?.branding?.logo || "https://..."}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                  {restaurant?.branding?.logo ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDesign((d) => ({
                          ...d,
                          logoUrl: restaurant.branding.logo,
                        }))
                      }
                      className="mt-2 text-sm text-brand-600 hover:underline"
                    >
                      Use restaurant logo
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Logo size
                    </label>
                    <input
                      type="range"
                      min="0.12"
                      max="0.4"
                      step="0.01"
                      value={design.logoSize}
                      onChange={(e) =>
                        setDesign((d) => ({
                          ...d,
                          logoSize: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Logo X
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={design.logoX}
                      onChange={(e) =>
                        setDesign((d) => ({
                          ...d,
                          logoX: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Logo Y
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={design.logoY}
                      onChange={(e) =>
                        setDesign((d) => ({
                          ...d,
                          logoY: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Live preview
                </p>
                <div
                  className={`mx-auto p-4 bg-white ${
                    design.frame === "rounded"
                      ? "rounded-2xl border border-gray-200 shadow-sm"
                      : design.frame === "classic"
                        ? "border-2 border-gray-900"
                        : design.frame === "sticker"
                          ? "rounded-3xl border border-gray-200 shadow-lg"
                          : ""
                  }`}
                  style={{ width: style.size + 32 }}
                >
                  <div
                    className="relative"
                    style={{ width: style.size, height: style.size }}
                  >
                    {previewDataUrl ? (
                      <img
                        src={previewDataUrl}
                        alt="QR preview"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full bg-gray-100 rounded" />
                    )}
                    {design.logoUrl ? (
                      <img
                        src={design.logoUrl}
                        alt=""
                        className="absolute rounded-md border border-white shadow"
                        style={{
                          width: Math.round(style.size * design.logoSize),
                          height: Math.round(style.size * design.logoSize),
                          left: Math.round(
                            style.size * design.logoX -
                              (style.size * design.logoSize) / 2,
                          ),
                          top: Math.round(
                            style.size * design.logoY -
                              (style.size * design.logoSize) / 2,
                          ),
                          objectFit: "cover",
                        }}
                      />
                    ) : null}
                  </div>
                </div>
                <div className="mt-3 text-xs text-gray-500">
                  Tip: keep high contrast (dark foreground, light background)
                  for best scan reliability.
                </div>
              </div>
            </div>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={createSingle}
                className="flex-1 py-2 bg-brand-500 text-white rounded-lg font-medium"
              >
                Create QR
              </button>
              <button
                type="button"
                onClick={() => setDesignerOpen(false)}
                className="px-4 py-2 border rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="font-display font-semibold text-lg mb-4">
              Bulk QR generation
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name prefix (e.g. "Table ")
                </label>
                <input
                  value={bulkPrefix}
                  onChange={(e) => setBulkPrefix(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={bulkStart}
                    onChange={(e) => setBulkStart(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Padding
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={bulkPad}
                    onChange={(e) => setBulkPad(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Suffix
                  </label>
                  <input
                    value={bulkSuffix}
                    onChange={(e) => setBulkSuffix(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Count
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={bulkCount}
                  onChange={(e) => setBulkCount(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <p className="text-sm text-gray-500">
                Names: {makeBulkName(bulkStart || 1)},{" "}
                {makeBulkName((bulkStart || 1) + 1)}, …{" "}
                {makeBulkName((bulkStart || 1) + (bulkCount - 1))}
              </p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Print layout
                </label>
                <select
                  value={printLayout}
                  onChange={(e) => setPrintLayout(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="a4">A4 (2 columns)</option>
                  <option value="cards">Business cards (3 columns)</option>
                </select>
              </div>
            </div>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={createBulk}
                className="flex-1 py-2 bg-brand-500 text-white rounded-lg font-medium"
              >
                Generate {bulkCount} QR codes
              </button>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-4 py-2 border rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {qrCodes.length === 0 && !designerOpen && !bulkOpen && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">
          No QR codes yet. Create one or bulk generate for tables.
        </div>
      )}
    </div>
  );
}
