import React, { useEffect, useState, useCallback } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useAuth } from "../../contexts/AuthContext";
import { useSocket } from "../../hooks/useSocket";
import { api } from "../../lib/api";
import MenuBuilderEditor from "../../components/menu/MenuBuilderEditor";
import MenuPreview from "../../components/menu/MenuPreview";

export default function MenuBuilder() {
  const { restaurant } = useAuth();
  const { subscribe } = useSocket();
  const [menus, setMenus] = useState([]);
  const [selectedMenu, setSelectedMenu] = useState(null);
  const [menuDetail, setMenuDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewDevice, setPreviewDevice] = useState("mobile"); // mobile | tablet | desktop
  const [previewLanguage, setPreviewLanguage] = useState("en");

  const loadMenus = useCallback(async () => {
    if (!restaurant?.id) return;
    try {
      const res = await api.get(`/restaurants/${restaurant.id}/menus`);
      setMenus(res.menus || []);
      if (!selectedMenu && res.menus?.length) setSelectedMenu(res.menus[0]._id);
    } catch (_) {}
    setLoading(false);
  }, [restaurant?.id]);

  const loadMenuDetail = useCallback(async (menuId) => {
    if (!menuId) return setMenuDetail(null);
    try {
      const res = await api.get(`/menus/${menuId}`);
      setMenuDetail(res.menu);
    } catch (_) {
      setMenuDetail(null);
    }
  }, []);

  useEffect(() => {
    loadMenus();
  }, [loadMenus]);

  useEffect(() => {
    if (selectedMenu) loadMenuDetail(selectedMenu);
    else setMenuDetail(null);
  }, [selectedMenu, loadMenuDetail]);

  useEffect(() => {
    const unsub = subscribe("menu_update", () => {
      loadMenus();
      if (selectedMenu) loadMenuDetail(selectedMenu);
    });
    return unsub;
  }, [subscribe, loadMenus, loadMenuDetail, selectedMenu]);

  const handleCreateMenu = async () => {
    if (!restaurant?.id) return;
    try {
      const { menu } = await api.post("/menus", {
        restaurantId: restaurant.id,
        name: "New Menu",
        isDefault: menus.length === 0,
      });
      setMenus((m) => [...m, menu]);
      setSelectedMenu(menu._id);
    } catch (e) {
      alert(e.message);
    }
  };

  const handleCategoryReorder = async (categoryId, oldIndex, newIndex) => {
    if (!menuDetail?.categories) return;
    const cats = [...menuDetail.categories];
    const moved = arrayMove(cats, oldIndex, newIndex);
    const cat = moved.find((c) => c._id === categoryId);
    if (!cat) return;
    try {
      await api.put(`/categories/${categoryId}`, {
        sortOrder: moved.indexOf(cat),
      });
      setMenuDetail((m) => ({
        ...m,
        categories: moved.map((c, i) => ({ ...c, sortOrder: i })),
      }));
    } catch (e) {
      alert(e.message);
    }
  };

  const handleItemReorder = async (categoryId, itemId, oldIndex, newIndex) => {
    if (!menuDetail?.items) return;
    const items = menuDetail.items.filter((i) => i.categoryId === categoryId);
    const rest = menuDetail.items.filter((i) => i.categoryId !== categoryId);
    const reordered = arrayMove(items, oldIndex, newIndex);
    const item = reordered.find((i) => i._id === itemId);
    if (!item) return;
    try {
      await api.put(`/items/${itemId}`, { sortOrder: reordered.indexOf(item) });
      setMenuDetail((m) => ({
        ...m,
        items: [...rest, ...reordered],
      }));
    } catch (e) {
      alert(e.message);
    }
  };

  const handleItemMove = async (
    fromCategoryId,
    toCategoryId,
    itemId,
    targetIndex,
  ) => {
    if (!menuDetail?.items) return;
    const fromItems = menuDetail.items
      .filter((i) => i.categoryId === fromCategoryId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const toItems = menuDetail.items
      .filter((i) => i.categoryId === toCategoryId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const moving = menuDetail.items.find((i) => i._id === itemId);
    if (!moving) return;

    const nextFrom = fromItems.filter((i) => i._id !== itemId);
    const insertAt = Math.max(0, Math.min(targetIndex ?? 0, toItems.length));
    const nextTo = [
      ...toItems.slice(0, insertAt),
      { ...moving, categoryId: toCategoryId },
      ...toItems.slice(insertAt),
    ];

    try {
      // Update moved item category + sort order; then re-index affected target category items.
      await api.put(`/items/${itemId}`, {
        categoryId: toCategoryId,
        sortOrder: insertAt,
      });

      await Promise.all(
        nextTo.map((it, idx) =>
          it._id === itemId
            ? Promise.resolve()
            : api.put(`/items/${it._id}`, { sortOrder: idx }).catch(() => null),
        ),
      );

      setMenuDetail((m) => {
        const rest = (m.items || []).filter(
          (i) =>
            i.categoryId !== fromCategoryId && i.categoryId !== toCategoryId,
        );
        return {
          ...m,
          items: [
            ...rest,
            ...nextFrom.map((i, idx) => ({ ...i, sortOrder: idx })),
            ...nextTo.map((i, idx) => ({ ...i, sortOrder: idx })),
          ],
        };
      });
    } catch (e) {
      alert(e.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMenu || ""}
            onChange={(e) => setSelectedMenu(e.target.value || null)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500"
          >
            <option value="">Select menu</option>
            {menus.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCreateMenu}
            className="px-3 py-2 bg-brand-500 text-white rounded-lg hover:bg-brand-600 text-sm font-medium"
          >
            + New menu
          </button>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen((o) => !o)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
        >
          {previewOpen ? "Hide preview" : "Show preview"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-w-0">
          {menuDetail ? (
            <MenuBuilderEditor
              menu={menuDetail}
              restaurantId={restaurant?.id}
              onRefresh={() => loadMenuDetail(selectedMenu)}
              onCategoryReorder={handleCategoryReorder}
              onItemReorder={handleItemReorder}
              onItemMove={handleItemMove}
              previewLanguage={previewLanguage}
            />
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">
              Create or select a menu to edit.
            </div>
          )}
        </div>
        {previewOpen && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <MenuPreview
              menu={menuDetail}
              restaurantId={restaurant?.id}
              restaurantName={restaurant?.name}
              device={previewDevice}
              language={previewLanguage}
              onDeviceChange={setPreviewDevice}
              onLanguageChange={setPreviewLanguage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
