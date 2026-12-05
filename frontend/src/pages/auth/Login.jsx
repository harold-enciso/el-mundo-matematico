import "./Login.css";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useContext, useState, useEffect } from "react";
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";
import { ModalContext } from "../../context/ModalContext";
import Seo from "../../components/common/Seo";

import visible from "../../assets/visible.svg";
import invisible from "../../assets/invisible.svg";

const RUTA_INTERNA_REGEX = /^\/(?!\/)[a-zA-Z0-9\-_/?=&%]{1,512}$/;
const JWT_TOKEN_REGEX = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/;

function esCorreoValido(valor) {
  const limpio = valor.trim();
  const indiceArroba = limpio.indexOf("@");
  if (indiceArroba <= 0 || indiceArroba !== limpio.lastIndexOf("@")) {
    return false;
  }
  const dominio = limpio.slice(indiceArroba + 1);
  const indicePunto = dominio.indexOf(".");
  return indicePunto > 0 && indicePunto < dominio.length - 1;
}

function sanitizarRutaInterna(rutaCruda) {
  if (typeof rutaCruda !== "string") return null;
  const recortada = rutaCruda.trim();
  if (!RUTA_INTERNA_REGEX.test(recortada)) return null;
  try {
    const url = new URL(recortada, globalThis.location.origin);
    if (url.origin !== globalThis.location.origin) return null;
    const rutaNormalizada = `${url.pathname}${url.search}`;
    return RUTA_INTERNA_REGEX.test(rutaNormalizada) ? rutaNormalizada : null;
  } catch {
    return null;
  }
}

function sanitizarTokenJwt(tokenCrudo) {
  if (typeof tokenCrudo !== "string" || tokenCrudo.length > 2048) {
    return null;
  }
  const recortado = tokenCrudo.trim();
  return JWT_TOKEN_REGEX.test(recortado) ? recortado : null;
}

function sanitizarTextoCorto(valor, maxLen = 200) {
  if (valor === null || valor === undefined) return null;
  return String(valor).replaceAll(/[<>]/g, "").trim().slice(0, maxLen);
}

function sanitizarUsuarioLogin(data, tokenSeguro) {
  return {
    token: tokenSeguro,
    id: Number.isFinite(Number(data?.id)) ? Number(data.id) : null,
    email: sanitizarTextoCorto(data?.email, 254),
    username: sanitizarTextoCorto(data?.username, 100),
    role: data?.role === "admin" ? "admin" : "student",
    first_name: sanitizarTextoCorto(data?.first_name, 120),
    last_name: sanitizarTextoCorto(data?.last_name, 120),
    birth_date: sanitizarTextoCorto(data?.birth_date, 20),
    country: sanitizarTextoCorto(data?.country, 100),
    verified: Boolean(data?.verified),
  };
}

function leerRutaPostLoginAlmacenada() {
  const valorCrudo = localStorage.getItem("post_auth_redirect");
  localStorage.removeItem("post_auth_redirect");
  if (!valorCrudo) return null;
  try {
    return sanitizarRutaInterna(decodeURIComponent(valorCrudo));
  } catch {
    return null;
  }
}

function obtenerMensajeErrorLogin(err) {
  if (err?.status_code === 401) {
    return {
      mensaje: "Credenciales incorrectas. Por favor, verifica tus datos.",
      tipo: "warning",
    };
  }
  if (err?.status_code === 403) {
    return {
      mensaje: "Cuenta no verificada. Por favor, revisa tu correo.",
      tipo: "warning",
    };
  }
  return {
    mensaje: "Error al iniciar sesión",
    tipo: "error",
  };
}

async function enviarCredencialesLogin(loginUrl, correo, contrasena) {
  const res = await fetch(loginUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: correo.trim().toLowerCase(),
      password: contrasena,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(
      data.detail || data.message || "Error en la solicitud"
    );
    Object.assign(error, data, { status_code: res.status });
    throw error;
  }

  return data;
}

export default function Login() {
  const { showLoading, hideLoading } = useContext(ModalContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUser } = useContext(UserContext);

  const [correo, setCorreo] = useState("");
  const [correoTocado, setCorreoTocado] = useState(false);
  const [contrasena, setContrasena] = useState("");
  const [contrasenaTocada, setContrasenaTocada] = useState(false);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);

  const apiUrl = import.meta.env.VITE_API_URL;
  const loginUrl = `${apiUrl}/auth/login`;

  useEffect(() => {
    const rutaSegura = sanitizarRutaInterna(searchParams.get("redirect"));
    if (rutaSegura) {
      localStorage.setItem(
        "post_auth_redirect",
        encodeURIComponent(rutaSegura)
      );
    }
  }, [searchParams]);

  const limpiarFormulario = () => {
    setCorreo("");
    setCorreoTocado(false);
    setContrasena("");
    setContrasenaTocada(false);
  };

  const redirigirPostLogin = (rol) => {
    const destinoSeguro = leerRutaPostLoginAlmacenada();
    if (destinoSeguro) {
      void navigate(destinoSeguro);
      return;
    }

    if (rol === "admin") {
      void navigate("/admin/dashboard");
      return;
    }
    void navigate("/dashboard");
  };

  const completarInicioSesion = (data) => {
    const tokenSeguro = sanitizarTokenJwt(data?.token);
    if (!tokenSeguro) {
      throw new Error("Token de autenticación inválido");
    }

    const usuarioSanitizado = sanitizarUsuarioLogin(data, tokenSeguro);
    localStorage.setItem("token", encodeURIComponent(tokenSeguro));
    setUser(usuarioSanitizado);
    hideLoading();
    showToast("Login exitoso", "success");
    redirigirPostLogin(usuarioSanitizado.role);
  };

  const handleLogin = async (e) => {
    e?.preventDefault();

    if (!correo.trim() || !contrasena.trim()) {
      showToast("Completa todos los campos", "warning");
      return;
    }

    if (!esCorreoValido(correo)) {
      showToast("Ingresa un correo electrónico válido", "warning");
      return;
    }

    showLoading("Iniciando sesión...");
    try {
      const data = await enviarCredencialesLogin(loginUrl, correo, contrasena);
      completarInicioSesion(data);
    } catch (err) {
      hideLoading();
      const { mensaje, tipo } = obtenerMensajeErrorLogin(err);
      showToast(mensaje, tipo);
      limpiarFormulario();
    }
  };

  return (
    <div className="fondo-login">
      <Seo title="Iniciar Sesión | El Mundo Matemático" noindex />
      <form
        className="recuadro-login"
        onSubmit={(e) => {
          void handleLogin(e);
        }}
        autoComplete="off"
      >
        <h1>Iniciar Sesión</h1>
        <div className="grupo-input">
          <label htmlFor="email">Correo electrónico</label>
          <input
            id="email"
            type="text"
            placeholder=""
            autoCapitalize="none"
            autoCorrect="off"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            onBlur={() => setCorreoTocado(true)}
          />
          <span
            className={
              correoTocado && correo.length === 0
                ? "error-visible"
                : "error-oculto"
            }
          >
            Ingrese su correo electrónico
          </span>
        </div>

        <div className="grupo-input">
          <div className="label-wrapper">
            <label htmlFor="password">Contraseña</label>
            <Link to="/forgot-password" className="link-login">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="password-wrapper">
            <input
              id="password"
              type={mostrarContrasena ? "text" : "password"}
              placeholder=""
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              onBlur={() => setContrasenaTocada(true)}
            />
            <button
              type="button"
              className="btn-toggle-password"
              onClick={() => setMostrarContrasena((prev) => !prev)}
              aria-label={
                mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              tabIndex={-1}
            >
              <img src={mostrarContrasena ? visible : invisible} alt="" />
            </button>
          </div>

          <span
            className={
              contrasenaTocada && contrasena.length === 0
                ? "error-visible"
                : "error-oculto"
            }
          >
            Ingrese su contraseña
          </span>
        </div>

        <button type="submit" className="boton-login">
          Inicia Sesión
        </button>

        <span>
          ¿No tienes cuenta?{" "}
          <Link to="/register" className="link-login">
            Regístrate ahora
          </Link>
        </span>
      </form>
    </div>
  );
}