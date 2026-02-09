import React, { createContext, useContext, useMemo, useState } from "react";

const MenuContext = createContext(null);

export function MenuProvider({ children }) {
  const [activeMenu, setActiveMenu] = useState(null);
  const [menus, setMenus] = useState([]);

  const value = useMemo(
    () => ({ activeMenu, setActiveMenu, menus, setMenus }),
    [activeMenu, menus],
  );

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenuContext() {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error("useMenuContext must be used within MenuProvider");
  return ctx;
}
