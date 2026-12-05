import {
  createContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useToast } from "./useToast";

export const UserContext = createContext(null);

const PREFIJOS_RUTAS_PRIVADAS = ["/dashboard", "/admin/dashboard", "/perfil"];
const RUTA_REDIRECCION_REGEX = /^\/(?!\/)[a-zA-Z0-9\-_/?=&%]{1,512}$/;
const JWT_ESTRICTO_REGEX = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/;
const MENSAJE_SESION_EXPIRADA =
  "Tu sesión ha expirado. Inicia sesión nuevamente.";

export function esRutaPrivada(pathname = "") {
  return PREFIJOS_RUTAS_PRIVADAS.some(
    (prefijo) => pathname === prefijo || pathname.startsWith(`${prefijo}/`)
  );
}

function sanitizarRutaLocal(rutaCruda) {
  if (typeof rutaCruda !== "string") return null;
  const recortada = rutaCruda.trim();
  if (!RUTA_REDIRECCION_REGEX.test(recortada)) return null;
  try {
    const url = new URL(recortada, globalThis.location.origin);
    if (url.origin !== globalThis.location.origin) return null;
    const rutaNormalizada = `${url.pathname}${url.search}`;
    return RUTA_REDIRECCION_REGEX.test(rutaNormalizada) ? rutaNormalizada : null;
  } catch {
    return null;
  }
}

function extraerTokenAlmacenado() {
  const tokenCrudo = localStorage.getItem("token");
  if (typeof tokenCrudo !== "string" || tokenCrudo.length > 2048) {
    return null;
  }
  try {
    const decodificado = decodeURIComponent(tokenCrudo).trim();
    return JWT_ESTRICTO_REGEX.test(decodificado) ? decodificado : null;
  } catch {
    return null;
  }
}

function obtenerExpiracionMs(token) {
  if (!token) return null;
  try {
    const payloadBase64 = token.split(".")[1];
    if (!payloadBase64) return null;
    const normalizado = payloadBase64
      .replaceAll("-", "+")
      .replaceAll("_", "/");
    const payloadJson = JSON.parse(atob(normalizado));
    return payloadJson.exp ? payloadJson.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function obtenerUsuarioActual(meUrl, token, signal) {
  const res = await fetch(meUrl, {
    method: "GET",
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    return { noAutorizado: res.status === 401, userData: null };
  }

  const userData = await res.json();
  return { noAutorizado: false, userData };
}

async function restaurarSesionDesdeApi({
  meUrl,
  token,
  signal,
  setUser,
  setCargando,
  showToast,
}) {
  try {
    const { noAutorizado, userData } = await obtenerUsuarioActual(
      meUrl,
      token,
      signal
    );

    if (noAutorizado) {
      localStorage.removeItem("token");
      setUser(null);
      showToast(MENSAJE_SESION_EXPIRADA, "warning");
      return;
    }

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
  } catch (err) {
    if (err?.name === "AbortError") {
      return;
    }
  } finally {
    if (!signal.aborted) {
      setCargando(false);
    }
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

    const pathnameActual = globalThis.location.pathname;
    const requiereRedireccion = esRutaPrivada(pathnameActual);

    if (requiereRedireccion) {
      const rutaSegura = sanitizarRutaLocal(
        `${pathnameActual}${globalThis.location.search}`
      );
      if (rutaSegura) {
        localStorage.setItem(
          "redirectAfterLogin",
          encodeURIComponent(rutaSegura)
        );
      }
    }

    logout();
    showToast(MENSAJE_SESION_EXPIRADA, "warning");

    if (requiereRedireccion) {
      setTimeout(() => {
        globalThis.location.href = "/login";
      }, 600);
    }
  }, [logout, showToast]);

  useEffect(() => {
    if (user?.token) {
      expiracionEnCursoRef.current = false;
    }
  }, [user?.token]);

  useEffect(() => {
    const token = extraerTokenAlmacenado();
    if (!token) {
      localStorage.removeItem("token");
      setUser(null);
      setCargando(false);
      return undefined;
    }

    const expMs = obtenerExpiracionMs(token);
    if (expMs && expMs <= Date.now()) {
      localStorage.removeItem("token");
      setUser(null);
      setCargando(false);
      showToast(MENSAJE_SESION_EXPIRADA, "warning");
      return undefined;
    }

    const controller = new AbortController();

    void restaurarSesionDesdeApi({
      meUrl,
      token,
      signal: controller.signal,
      setUser,
      setCargando,
      showToast,
    });

    return () => {
      controller.abort();
    };
  }, [meUrl, showToast]);

  useEffect(() => {
    if (!user?.token) return undefined;

    const expMs = obtenerExpiracionMs(user.token);
    if (!expMs) return undefined;

    const tiempoRestante = expMs - Date.now();
    if (tiempoRestante <= 0) {
      manejarSesionExpirada();
      return undefined;
    }

    const timer = setTimeout(() => {
      manejarSesionExpirada();
    }, tiempoRestante);

    return () => clearTimeout(timer);
  }, [user?.token, manejarSesionExpirada]);

  useEffect(() => {
    if (!user?.token) return undefined;

    const fetchOriginal = globalThis.fetch;

    globalThis.fetch = async (...args) => {
      const response = await fetchOriginal(...args);
      const urlPeticion =
        typeof args[0] === "string" ? args[0] : args[0]?.url || "";

      if (response.status === 401 && apiUrl && urlPeticion.startsWith(apiUrl)) {
        manejarSesionExpirada();
      }

      return response;
    };

    return () => {
      globalThis.fetch = fetchOriginal;
    };
  }, [user?.token, apiUrl, manejarSesionExpirada]);

  const contextValue = useMemo(
    () => ({ user, setUser, cargando, logout }),
    [user, cargando, logout]
  );

  return (
    <UserContext.Provider value={contextValue}>{children}</UserContext.Provider>
  );
}