import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { api } from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      setRestaurant(null);
      setLoading(false);
      return;
    }
    try {
      const { user: u } = await api.get("/auth/me");
      setUser(u);
      const r = u?.restaurantId;
      setRestaurant(r ? { ...r, id: r._id ?? r.id } : null);
    } catch {
      localStorage.removeItem("token");
      setUser(null);
      setRestaurant(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (email, password) => {
    const {
      token,
      user: u,
      restaurant: r,
    } = await api.post("/auth/login", { email, password }, { auth: false });
    localStorage.setItem("token", token);
    setUser(u);
    const rest = r ?? u?.restaurantId;
    setRestaurant(rest ? { ...rest, id: rest._id ?? rest.id } : null);
    return {
      user: u,
      restaurant: rest ? { ...rest, id: rest._id ?? rest.id } : null,
    };
  };

  const register = async (data) => {
    const {
      token,
      user: u,
      restaurant: r,
    } = await api.post("/auth/register", data, { auth: false });
    localStorage.setItem("token", token);
    setUser(u);
    const rest = r ?? u?.restaurantId;
    setRestaurant(rest ? { ...rest, id: rest._id ?? rest.id } : null);
    return {
      user: u,
      restaurant: rest ? { ...rest, id: rest._id ?? rest.id } : null,
    };
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
    setRestaurant(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        restaurant,
        loading,
        login,
        register,
        logout,
        loadUser,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
