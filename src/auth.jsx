import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  useEffect(() => {
    if (getToken()) api("/auth/me").then(setUser).catch(() => {}) /* a 401 already clears the token in api(); a network error keeps it */.finally(() => setReady(true));
    const out = () => setUser(null);
    window.addEventListener("ariuss:logout", out);
    return () => window.removeEventListener("ariuss:logout", out);
  }, []);

  const login = async (email, password) => {
    const { token, user } = await api("/auth/login", { method: "POST", body: { email, password } });
    setToken(token);
    setUser(user);
  };
  const logout = () => { setToken(null); setUser(null); };

  return <Ctx.Provider value={{ user, ready, login, logout }}>{children}</Ctx.Provider>;
}
