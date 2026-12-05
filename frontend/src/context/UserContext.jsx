import { createContext, useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "./useToast";

export const UserContext = createContext();

const PREFIJOS_RUTAS_PRIVADAS = ["/dashboard", "/admin/dashboard", "/perfil"];

export function esRutaPrivada(pathname = "") {
  return PREFIJOS_RUTAS_PRIVADAS.some(
    (prefijo) => pathname === prefijo || pathname.startsWith(`${prefijo}/`)
  );
}

function obtenerExpiracionMs(token) {
  if (!token) return null;
  try {
    const payloadBase64 = token.split(".")[1];
    const normalizado = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
    const payloadJson = JSON.parse(atob(normalizado));
    return payloadJson.exp ? payloadJson.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function UserProvider({ children }) {
  const [user, setUser] = useState(null);
  const [cargando, setCargando] = useState(true);

  const { showToast } = useToast();
  const apiUrl = import.meta.env.VITE_API_URL;
  const meUrl = `${apiUrl}/auth/me`;
  const expiracionEnCursoRef = useRef(false);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setUser(null);
  }, []);

  const manejarSesionExpirada = useCallback(() => {
    if (expiracionEnCursoRef.current) return;
    expiracionEnCursoRef.current = true;

    const pathnameActual = window.location.pathname;
    const rutaActual = pathnameActual + window.location.search;
    const requiereRedireccion = esRutaPrivada(pathnameActual);

    if (requiereRedireccion) {
      localStorage.setItem("redirectAfterLogin", rutaActual);
    }

    logout();
    showToast("Tu sesión ha expirado. Inicia sesión nuevamente.", "warning");

    if (requiereRedireccion) {
      setTimeout(() => {
        window.location.href = "/login";
      }, 600);
    }
  }, [logout, showToast]);

  // Reinicia el bloqueo cuando el usuario vuelve a iniciar sesión
  useEffect(() => {
    if (user?.token) {
      expiracionEnCursoRef.current = false;
    }
  }, [user?.token]);

  // 1. Validación inicial al cargar o refrescar la página
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setUser(null);
      setCargando(false);
      return;
    }

    const expMs = obtenerExpiracionMs(token);
    if (expMs && expMs <= Date.now()) {
      localStorage.removeItem("token");
      setUser(null);
      setCargando(false);
      showToast("Tu sesión ha expirado. Inicia sesión nuevamente.", "warning");
      return;
    }

    fetch(meUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 401) {
            localStorage.removeItem("token");
            setUser(null);
            showToast("Tu sesión ha expirado. Inicia sesión nuevamente.", "warning");
          }
          return null;
        }
        return res.json();
      })
      .then((userData) => {
        if (!userData) return;
        setUser({
          token,
          id: userData.id,
          email: userData.email,
          username: userData.username,
          role: userData.role,
          first_name: userData.first_name,
          last_name: userData.last_name,
          birth_date: userData.birth_date,
          country: userData.country,
          verified: userData.verified,
        });
      })
      .catch(() => {
        // Error de red temporal: no borra el token
      })
      .finally(() => setCargando(false));
  }, [meUrl, showToast]);

  // 2. Temporizador exacto según el campo "exp" del JWT
  useEffect(() => {
    if (!user?.token) return;

    const expMs = obtenerExpiracionMs(user.token);
    if (!expMs) return;

    const tiempoRestante = expMs - Date.now();
    if (tiempoRestante <= 0) {
      manejarSesionExpirada();
      return;
    }

    const timer = setTimeout(() => {
      manejarSesionExpirada();
    }, tiempoRestante);

    return () => clearTimeout(timer);
  }, [user?.token, manejarSesionExpirada]);

  // 3. Interceptor global: cualquier clic que dispare una petición 401 bota y avisa
  useEffect(() => {
    if (!user?.token) return;

    const fetchOriginal = window.fetch;

    window.fetch = async (...args) => {
      const response = await fetchOriginal(...args);
      const urlPeticion = typeof args[0] === "string" ? args[0] : args[0]?.url || "";

      if (response.status === 401 && apiUrl && urlPeticion.startsWith(apiUrl)) {
        manejarSesionExpirada();
      }

      return response;
    };

    return () => {
      window.fetch = fetchOriginal;
    };
  }, [user?.token, apiUrl, manejarSesionExpirada]);

  return (
    <UserContext.Provider value={{ user, setUser, cargando, logout }}>
      {children}
    </UserContext.Provider>
  );
}