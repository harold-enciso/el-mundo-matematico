import "./Login.css";
import { Link, useSearchParams } from "react-router-dom";
import { useState, useContext, useEffect } from "react";
import { useToast } from "../../context/useToast";
import { ModalContext } from "../../context/ModalContext";
import { Turnstile } from "@marsidev/react-turnstile";
import Seo from "../../components/common/Seo";

import visible from "../../assets/visible.svg";
import invisible from "../../assets/invisible.svg";

const EMAIL_REGEX = /^[^\s@]+@[^\s@.]+\.[^\s@.]+$/;
const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#_-])[A-Za-z\d@$!%*?&.#_-]{8,}$/;

function validarDatosRegistro({ correo, contrasena, contrasena2, captchaToken }) {
  if (!correo.trim() || !contrasena.trim() || !contrasena2.trim()) {
    return "Completa todos los campos";
  }
  if (!EMAIL_REGEX.test(correo)) {
    return "Ingresa un correo electrónico válido";
  }
  if (contrasena !== contrasena2) {
    return "Las contraseñas no coinciden";
  }
  if (!PASSWORD_REGEX.test(contrasena)) {
    return "La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial";
  }
  if (!captchaToken) {
    return "Por favor, espera a que se valide el CAPTCHA";
  }
  return "";
}

export default function Register() {
  const { showLoading, hideLoading } = useContext(ModalContext);
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [captchaToken, setCaptchaToken] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [contrasenaTocada, setContrasenaTocada] = useState(false);
  const [contrasena2, setContrasena2] = useState("");
  const [contrasena2Tocada, setContrasena2Tocada] = useState(false);
  const [correo, setCorreo] = useState("");
  const [correoTocado, setCorreoTocado] = useState(false);
  const [verificadorEnviado, setVerificadorEnviado] = useState(false);

  const apiUrl = import.meta.env.VITE_API_URL;
  const registerUrl = `${apiUrl}/auth/register`;

  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarContrasena2, setMostrarContrasena2] = useState(false);
  const [aceptaPoliticas, setAceptaPoliticas] = useState(false);

  useEffect(() => {
    const redirectParam = searchParams.get("redirect");
    if (redirectParam?.startsWith("/")) {
      localStorage.setItem("post_auth_redirect", redirectParam);
    }
  }, [searchParams]);

  const handleRegister = async (e) => {
    e?.preventDefault();

    const errorValidacion = validarDatosRegistro({
      correo,
      contrasena,
      contrasena2,
      captchaToken,
    });

    if (errorValidacion) {
      showToast(errorValidacion, "warning");
      return;
    }

    if (!apiUrl) {
      showToast("Servicio no disponible temporalmente", "error");
      return;
    }

    showLoading("Enviando código de verificación a tu correo...");
    try {
      const res = await fetch(registerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: correo.trim().toLowerCase(),
          password: contrasena,
          captcha_token: captchaToken,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || "Error al registrar la cuenta");
      }

      hideLoading();
      setVerificadorEnviado(true);
      showToast("Código de verificación enviado, revisa tu correo", "success");
    } catch (err) {
      hideLoading();
      if (err?.message === "Email ya registrado") {
        showToast("Email ya registrado", "error");
        return;
      }

      showToast("Error, email incorrecto o repetido", "error");
      setCaptchaToken("");
      setCorreo("");
      setCorreoTocado(false);
      setContrasena("");
      setContrasenaTocada(false);
      setContrasena2("");
      setContrasena2Tocada(false);
    }
  };

  if (verificadorEnviado) {
    return (
      <div className="fondo-login">
        <Seo title="Registrarse | El Mundo Matemático" noindex />
        <div className="recuadro-login">
          <h2>Revisa tu correo electrónico</h2>
          <p>Hemos enviado un enlace de verificación de cuenta a:</p>
          <strong>{correo}</strong>

          <div>
            <p>1. Si no lo encuentras, revisa tu carpeta de Spam.</p>
            <p>2. Haz clic en el enlace de verificación dentro del mensaje.</p>
            <p>3. ¡Comienza a aprender en El Mundo Matemático!</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fondo-login">
      <Seo title="Registrarse | El Mundo Matemático" noindex />
      <form
        className="recuadro-login"
        onSubmit={(e) => {
          void handleRegister(e);
        }}
        autoComplete="off"
      >
        <h1>Registrarse</h1>
        <div className="grupo-input">
          <label htmlFor="email">Correo electrónico</label>
          <input
            id="email"
            type="text"
            placeholder=""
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

          <div className="label-wrapper">
            <label htmlFor="password2">Confirme su contraseña</label>
          </div>
          <div className="password-wrapper">
            <input
              id="password2"
              type={mostrarContrasena2 ? "text" : "password"}
              placeholder=""
              value={contrasena2}
              onChange={(e) => setContrasena2(e.target.value)}
              onBlur={() => setContrasena2Tocada(true)}
            />
            <button
              type="button"
              className="btn-toggle-password"
              onClick={() => setMostrarContrasena2((prev) => !prev)}
              aria-label={
                mostrarContrasena2 ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              tabIndex={-1}
            >
              <img src={mostrarContrasena2 ? visible : invisible} alt="" />
            </button>
          </div>
          <span
            className={
              contrasena2Tocada && contrasena2.length === 0
                ? "error-visible"
                : "error-oculto"
            }
          >
            Ingrese nuevamente su contraseña
          </span>
        </div>

        <Turnstile
          siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
          onSuccess={(token) => setCaptchaToken(token)}
        />

        <div className="checkbox-container">
          <input
            type="checkbox"
            id="politicas"
            checked={aceptaPoliticas}
            onChange={(e) => setAceptaPoliticas(e.target.checked)}
          />
          <label htmlFor="politicas">
            He leído y declaro que acepto la{" "}
            <a href="/privacy-policy" target="_blank" rel="noreferrer">
              Política de Privacidad
            </a>
          </label>
        </div>

        <button
          type="submit"
          className="boton-login"
          disabled={!captchaToken || !aceptaPoliticas}
        >
          Regístrate
        </button>

        <span>
          ¿Ya tienes una cuenta?{" "}
          <Link to="/login" className="link-login">
            Ingresa ahora
          </Link>
        </span>
      </form>
    </div>
  );
}