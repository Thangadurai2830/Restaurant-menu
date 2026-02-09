import React, { useMemo, useState } from "react";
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
import { api } from "../../lib/api";
import SortableCategory from "./SortableCategory";
import SortableItem from "./SortableItem";

export default function MenuBuilderEditor({
  menu,
  restaurantId,
  onRefresh,
  onCategoryReorder,
  onItemReorder,
  onItemMove,
  previewLanguage = "en",
}) {
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(menu?.name ?? "");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingItem, setAddingItem] = useState(null);
  const [newItem, setNewItem] = useState({
    name: "",
    price: "",
    description: "",
  });
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(
    () => new Set(),
  );
  const [editingItemId, setEditingItemId] = useState(null);
  const [editingItem, setEditingItem] = useState({
    name: "",
    price: "",
    description: "",
  });
  const [bulkPriceCatId, setBulkPriceCatId] = useState(null);
  const [bulkPriceMode, setBulkPriceMode] = useState("percent"); // percent | delta
  const [bulkPriceValue, setBulkPriceValue] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activeId = active.id;
    const overId = over.id;
    if (String(activeId).startsWith("cat-")) {
      const cats = menu.categories || [];
      const oldIdx = cats.findIndex(
        (c) => c._id === activeId.replace("cat-", ""),
      );
      const newIdx = cats.findIndex(
        (c) => c._id === overId.replace("cat-", ""),
      );
      if (oldIdx !== -1 && newIdx !== -1)
        onCategoryReorder(activeId.replace("cat-", ""), oldIdx, newIdx);
    }
    if (String(activeId).startsWith("item-")) {
      const [, categoryId, itemId] = String(activeId).split("-");
      const items = (menu.items || [])
        .filter((i) => i.categoryId === categoryId)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const oldIdx = items.findIndex((i) => i._id === itemId);
      // If dropped over another item, it could be in a different category.
      if (String(overId).startsWith("item-")) {
        const [, overCategoryId, overItemId] = String(overId).split("-");
        if (overCategoryId && overCategoryId !== categoryId) {
          const targetItems = (menu.items || [])
            .filter((i) => i.categoryId === overCategoryId)
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
          const newIdx = Math.max(
            0,
            targetItems.findIndex((i) => i._id === overItemId),
          );
          onItemMove?.(categoryId, overCategoryId, itemId, newIdx);
          return;
        }
        const newIdx = items.findIndex((i) => i._id === overItemId);
        if (oldIdx !== -1 && newIdx !== -1)
          onItemReorder(categoryId, itemId, oldIdx, newIdx);
        return;
      }
      // If dropped over category container, move item to that category.
      if (String(overId).startsWith("cat-")) {
        const toCategoryId = String(overId).replace("cat-", "");
        if (toCategoryId && toCategoryId !== categoryId) {
          onItemMove?.(categoryId, toCategoryId, itemId, 0);
        }
      }
    }
  };

  const saveMenuName = async () => {
    setEditingName(false);
    if (name === menu.name) return;
    try {
      await api.put(`/menus/${menu._id}`, { name });
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const addCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      await api.post("/categories", {
        menuId: menu._id,
        name: newCategoryName.trim(),
        sortOrder: menu.categories?.length ?? 0,
      });
      setNewCategoryName("");
      setAddingCategory(false);
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const addItem = async () => {
    if (!newItem.name.trim() || !newItem.price) return;
    try {
      await api.post("/items", {
        menuId: menu._id,
        categoryId: addingItem,
        name: newItem.name.trim(),
        price: parseFloat(newItem.price),
        description: newItem.description.trim() || undefined,
        sortOrder:
          menu.items?.filter((i) => i.categoryId === addingItem).length ?? 0,
      });
      setNewItem({ name: "", price: "", description: "" });
      setAddingItem(null);
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const categories = menu?.categories || [];
  const itemsByCat = (catId) =>
    (menu?.items || [])
      .filter((i) => i.categoryId === catId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const allSelected = useMemo(
    () =>
      categories.length > 0 && selectedCategoryIds.size === categories.length,
    [categories.length, selectedCategoryIds],
  );

  const toggleSelectAll = () => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev);
      if (allSelected) next.clear();
      else categories.forEach((c) => next.add(c._id));
      return next;
    });
  };

  const toggleSelectCategory = (catId) => {
    setSelectedCategoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const setCategoryVisibility = async (catId, isVisible) => {
    try {
      await api.put(`/categories/${catId}`, { isVisible });
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const bulkSetVisibility = async (isVisible) => {
    const ids = Array.from(selectedCategoryIds);
    if (ids.length === 0) return;
    try {
      await Promise.all(
        ids.map((id) =>
          api.put(`/categories/${id}`, { isVisible }).catch(() => null),
        ),
      );
      setSelectedCategoryIds(new Set());
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const bulkDeleteCategories = async () => {
    const ids = Array.from(selectedCategoryIds);
    if (ids.length === 0) return;
    if (
      !confirm(
        `Delete ${ids.length} categories? This will remove their items from the menu.`,
      )
    )
      return;
    try {
      await Promise.all(
        ids.map((id) => api.delete(`/categories/${id}`).catch(() => null)),
      );
      setSelectedCategoryIds(new Set());
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const startEditItem = (item) => {
    setEditingItemId(item._id);
    setEditingItem({
      name: item.name || "",
      price: String(item.price ?? ""),
      description: item.description || "",
    });
  };

  const saveEditItem = async () => {
    if (!editingItemId) return;
    try {
      await api.put(`/items/${editingItemId}`, {
        name: editingItem.name.trim(),
        price: editingItem.price === "" ? undefined : Number(editingItem.price),
        description: editingItem.description.trim() || undefined,
      });
      setEditingItemId(null);
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  const applyBulkPrice = async () => {
    const catId = bulkPriceCatId;
    if (!catId) return;
    const value = Number(bulkPriceValue);
    if (Number.isNaN(value)) return;
    const items = itemsByCat(catId);
    try {
      await Promise.all(
        items.map((it) => {
          const current = Number(it.price) || 0;
          const next =
            bulkPriceMode === "percent"
              ? Math.max(0, current * (1 + value / 100))
              : Math.max(0, current + value);
          return api
            .put(`/items/${it._id}`, { price: Number(next.toFixed(2)) })
            .catch(() => null);
        }),
      );
      setBulkPriceCatId(null);
      setBulkPriceValue("");
      onRefresh();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="p-4 border-b border-gray-200">
        {editingName ? (
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveMenuName}
              onKeyDown={(e) => e.key === "Enter" && saveMenuName()}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
              autoFocus
            />
            <button
              type="button"
              onClick={saveMenuName}
              className="px-3 py-2 bg-brand-500 text-white rounded-lg text-sm"
            >
              Save
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditingName(true)}
            className="font-display font-semibold text-lg text-gray-900 hover:underline"
          >
            {menu.name}
          </button>
        )}
      </div>

      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
            />
            Select all
          </label>
          <span className="text-xs text-gray-500">
            {selectedCategoryIds.size} selected
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => bulkSetVisibility(true)}
            className="px-2 py-1.5 text-sm border rounded-lg hover:bg-white"
          >
            Show
          </button>
          <button
            type="button"
            onClick={() => bulkSetVisibility(false)}
            className="px-2 py-1.5 text-sm border rounded-lg hover:bg-white"
          >
            Hide
          </button>
          <button
            type="button"
            onClick={bulkDeleteCategories}
            className="px-2 py-1.5 text-sm border border-red-300 text-red-700 rounded-lg hover:bg-white"
          >
            Delete
          </button>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={categories.map((c) => `cat-${c._id}`)}
          strategy={verticalListSortingStrategy}
        >
          <div className="divide-y divide-gray-100">
            {categories.map((cat) => (
              <SortableCategory
                key={cat._id}
                id={`cat-${cat._id}`}
                className="p-4 hover:bg-gray-50/50"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="cursor-grab active:cursor-grabbing text-gray-400"
                      aria-hidden
                    >
                      ⋮⋮
                    </span>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedCategoryIds.has(cat._id)}
                        onChange={() => toggleSelectCategory(cat._id)}
                      />
                    </label>
                    <h3 className="font-medium text-gray-900 truncate">
                      {cat.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCategoryVisibility(cat._id, cat?.isVisible === false)
                      }
                      className="px-2 py-1 text-xs border rounded-lg hover:bg-white"
                      title="Toggle visibility"
                    >
                      {cat?.isVisible === false ? "Hidden" : "Visible"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkPriceCatId((id) =>
                          id === cat._id ? null : cat._id,
                        );
                        setBulkPriceValue("");
                      }}
                      className="px-2 py-1 text-xs border rounded-lg hover:bg-white"
                      title="Bulk price update"
                    >
                      Bulk price
                    </button>
                  </div>
                </div>

                {bulkPriceCatId === cat._id ? (
                  <div className="ml-6 mb-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={bulkPriceMode}
                        onChange={(e) => setBulkPriceMode(e.target.value)}
                        className="px-2 py-1 border rounded"
                      >
                        <option value="percent">Percent (%)</option>
                        <option value="delta">Delta (+/-)</option>
                      </select>
                      <input
                        value={bulkPriceValue}
                        onChange={(e) => setBulkPriceValue(e.target.value)}
                        placeholder={
                          bulkPriceMode === "percent"
                            ? "e.g. 10 or -5"
                            : "e.g. 1.00 or -0.50"
                        }
                        className="px-2 py-1 border rounded w-48"
                      />
                      <button
                        type="button"
                        onClick={applyBulkPrice}
                        className="px-2 py-1 bg-brand-500 text-white rounded"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkPriceCatId(null)}
                        className="px-2 py-1 border rounded"
                      >
                        Cancel
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Applies to all items in this category. Preview language:{" "}
                      {previewLanguage.toUpperCase()}.
                    </p>
                  </div>
                ) : null}

                <SortableContext
                  items={(itemsByCat(cat._id) || []).map(
                    (i) => `item-${cat._id}-${i._id}`,
                  )}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-1 ml-6">
                    {(itemsByCat(cat._id) || []).map((item) => (
                      <SortableItem
                        key={item._id}
                        id={`item-${cat._id}-${item._id}`}
                        className="rounded-lg border border-transparent hover:border-gray-200 hover:bg-white"
                      >
                        <div className="flex items-center gap-3 py-2 px-2">
                          <span
                            className="cursor-grab active:cursor-grabbing text-gray-400 text-sm"
                            aria-hidden
                          >
                            ⋮⋮
                          </span>
                          {Array.isArray(item.images) && item.images[0] ? (
                            <img
                              src={item.images[0]}
                              alt=""
                              className="w-10 h-10 rounded-md object-cover border border-gray-200"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-md bg-gray-100 border border-gray-200" />
                          )}

                          <div className="min-w-0 flex-1">
                            {editingItemId === item._id ? (
                              <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    value={editingItem.name}
                                    onChange={(e) =>
                                      setEditingItem((s) => ({
                                        ...s,
                                        name: e.target.value,
                                      }))
                                    }
                                    className="px-2 py-1 border rounded text-sm"
                                    placeholder="Name"
                                  />
                                  <input
                                    value={editingItem.price}
                                    onChange={(e) =>
                                      setEditingItem((s) => ({
                                        ...s,
                                        price: e.target.value,
                                      }))
                                    }
                                    className="px-2 py-1 border rounded text-sm"
                                    placeholder="Price"
                                    type="number"
                                    step="0.01"
                                  />
                                </div>
                                <input
                                  value={editingItem.description}
                                  onChange={(e) =>
                                    setEditingItem((s) => ({
                                      ...s,
                                      description: e.target.value,
                                    }))
                                  }
                                  className="px-2 py-1 border rounded text-sm w-full"
                                  placeholder="Description"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={saveEditItem}
                                    className="px-2 py-1 bg-brand-500 text-white rounded text-sm"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    className="px-2 py-1 border rounded text-sm"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm text-gray-900 font-medium truncate">
                                    {item.name}
                                  </span>
                                  <span className="text-sm font-semibold text-gray-900">
                                    ${Number(item.price).toFixed(2)}
                                  </span>
                                </div>
                                {item.description ? (
                                  <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">
                                    {item.description}
                                  </p>
                                ) : null}
                              </>
                            )}
                          </div>

                          {editingItemId !== item._id ? (
                            <button
                              type="button"
                              onClick={() => startEditItem(item)}
                              className="px-2 py-1 text-xs border rounded-lg hover:bg-gray-50"
                            >
                              Edit
                            </button>
                          ) : null}
                        </div>
                      </SortableItem>
                    ))}
                  </div>
                </SortableContext>
                {addingItem === cat._id ? (
                  <div className="ml-6 mt-2 p-3 bg-gray-50 rounded-lg space-y-2">
                    <input
                      placeholder="Item name"
                      value={newItem.name}
                      onChange={(e) =>
                        setNewItem((n) => ({ ...n, name: e.target.value }))
                      }
                      className="w-full px-2 py-1.5 border rounded text-sm"
                    />
                    <input
                      placeholder="Price"
                      type="number"
                      step="0.01"
                      value={newItem.price}
                      onChange={(e) =>
                        setNewItem((n) => ({ ...n, price: e.target.value }))
                      }
                      className="w-full px-2 py-1.5 border rounded text-sm"
                    />
                    <input
                      placeholder="Description (optional)"
                      value={newItem.description}
                      onChange={(e) =>
                        setNewItem((n) => ({
                          ...n,
                          description: e.target.value,
                        }))
                      }
                      className="w-full px-2 py-1.5 border rounded text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={addItem}
                        className="px-2 py-1 bg-brand-500 text-white rounded text-sm"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingItem(null);
                          setNewItem({ name: "", price: "", description: "" });
                        }}
                        className="px-2 py-1 border rounded text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingItem(cat._id)}
                    className="ml-6 mt-1 text-sm text-brand-600 hover:underline"
                  >
                    + Add item
                  </button>
                )}
              </SortableCategory>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {addingCategory ? (
        <div className="p-4 border-t border-gray-200 flex gap-2">
          <input
            placeholder="Category name"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCategory()}
            className="flex-1 px-3 py-2 border rounded-lg"
          />
          <button
            type="button"
            onClick={addCategory}
            className="px-3 py-2 bg-brand-500 text-white rounded-lg"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setAddingCategory(false);
              setNewCategoryName("");
            }}
            className="px-3 py-2 border rounded-lg"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="p-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => setAddingCategory(true)}
            className="text-sm text-brand-600 hover:underline"
          >
            + Add category
          </button>
        </div>
      )}
    </div>
  );
}
