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
  const coincide = RUTA_INTERNA_REGEX.exec(rutaCruda.trim());
  if (!coincide) return null;
  try {
    const url = new URL(coincide[0], globalThis.location.origin);
    if (url.origin !== globalThis.location.origin) return null;
    const rutaNormalizada = `${url.pathname}${url.search}`;
    const validada = RUTA_INTERNA_REGEX.exec(rutaNormalizada);
    return validada ? validada[0] : null;
  } catch {
    return null;
  }
}

function sanitizarTokenJwt(tokenCrudo) {
  if (typeof tokenCrudo !== "string" || tokenCrudo.length > 2048) {
    return null;
  }
  const coincide = JWT_TOKEN_REGEX.exec(tokenCrudo.trim());
  return coincide ? coincide[0] : null;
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
      localStorage.setItem("post_auth_redirect", rutaSegura);
    }
  }, [searchParams]);

  const limpiarFormulario = () => {
    setCorreo("");
    setCorreoTocado(false);
    setContrasena("");
    setContrasenaTocada(false);
  };

  const redirigirPostLogin = (rol) => {
    const destinoGuardado = localStorage.getItem("post_auth_redirect");
    localStorage.removeItem("post_auth_redirect");

    const destinoSeguro = sanitizarRutaInterna(destinoGuardado);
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

    localStorage.setItem("token", tokenSeguro);
    setUser({
      token: tokenSeguro,
      id: data.id,
      email: data.email,
      username: data.username,
      role: data.role,
      first_name: data.first_name,
      last_name: data.last_name,
      birth_date: data.birth_date,
      country: data.country,
      verified: data.verified,
    });
    hideLoading();
    showToast("Login exitoso", "success");
    redirigirPostLogin(data.role);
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