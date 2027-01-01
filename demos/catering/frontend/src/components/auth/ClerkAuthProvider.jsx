import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { LogOut } from "lucide-react";

const TOKEN_KEY = "msj_auth_token";
const USER_KEY = "msj_auth_user";
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL !== undefined ? process.env.REACT_APP_BACKEND_URL : "http://localhost:8000";

const AuthCtx = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside ClerkAuthProvider");
  return ctx;
}

export function Show({ when, children }) {
  const { isSignedIn, isLoaded } = useAuth();
  if (!isLoaded) return null;
  if (when === "signed-in" && isSignedIn) return children;
  if (when === "signed-out" && !isSignedIn) return children;
  return null;
}

export function UserButton() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const initial = (user?.name || user?.email || "U").charAt(0).toUpperCase();
  const handleLogout = () => {
    signOut();
    navigate("/");
  };
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-9 w-9 rounded-full bg-emerald-700 text-white grid place-items-center text-sm font-semibold select-none"
        title={user?.email || ""}
      >
        {initial}
      </div>
      <button
        type="button"
        onClick={handleLogout}
        title="Keluar"
        data-testid="logout-btn"
        className="h-9 px-2.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-red-700 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Keluar</span>
      </button>
    </div>
  );
}

export default function ClerkAuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isLoaded, setIsLoaded] = useState(true);

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  const persist = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    if (newToken) localStorage.setItem(TOKEN_KEY, newToken);
    else localStorage.removeItem(TOKEN_KEY);
    if (newUser) localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    else localStorage.removeItem(USER_KEY);
  };

  const signIn = useCallback(async (email, password) => {
    const res = await axios.post(`${BACKEND_URL}/api/auth/login`, { email, password });
    persist(res.data.token, res.data.user);
    return res.data.user;
  }, []);

  const signUp = useCallback(async (name, email, password) => {
    const res = await axios.post(`${BACKEND_URL}/api/auth/register`, { name, email, password });
    persist(res.data.token, res.data.user);
    return res.data.user;
  }, []);

  const signOut = useCallback(() => {
    persist("", null);
  }, []);

  const getToken = useCallback(async () => token || localStorage.getItem(TOKEN_KEY) || "", [token]);

  return (
    <AuthCtx.Provider
      value={{
        token,
        user,
        isSignedIn: Boolean(token),
        isLoaded,
        getToken,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}
