import "./Login.css";
import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../context/useToast";
import { ModalContext } from "../../context/ModalContext";
import { Turnstile } from "@marsidev/react-turnstile";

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

export default function ForgotPassword() {
  const { showLoading, hideLoading } = useContext(ModalContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [correo, setCorreo] = useState("");
  const [correoTocado, setCorreoTocado] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");

  const apiUrl = import.meta.env.VITE_API_URL;
  const forgotPasswordUrl = `${apiUrl}/auth/forgot-password`;

  const handleForgotPassword = async (e) => {
    e?.preventDefault();

    if (!correo.trim()) {
      showToast("Ingresa tu correo", "warning");
      return;
    }

    if (!esCorreoValido(correo)) {
      showToast("Ingresa un correo electrónico válido", "warning");
      return;
    }

    if (!captchaToken) {
      showToast("Por favor, espera a que se valide el CAPTCHA", "warning");
      return;
    }

    showLoading("Enviando enlace de recuperación al correo electrónico...");
    try {
      const res = await fetch(forgotPasswordUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: correo.trim().toLowerCase(),
          captcha_token: captchaToken,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw data;
      }

      hideLoading();
      showToast(data.message, "success");
      void navigate("/login");
    } catch (err) {
      hideLoading();
      const mensajeError =
        err?.detail || "Error al enviar el código. Inténtalo más tarde.";
      showToast(mensajeError, "error");
      setCaptchaToken("");
      setCorreo("");
      setCorreoTocado(false);
    }
  };

  return (
    <div className="fondo-login">
      <form
        className="recuadro-login"
        onSubmit={(e) => {
          void handleForgotPassword(e);
        }}
        autoComplete="off"
      >
        <h1>Recuperación de contraseña</h1>
        <p>
          Ingrese su correo electrónico para enviarle el código de recuperación
          de su contraseña.
        </p>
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
        <Turnstile
          siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
          onSuccess={(token) => setCaptchaToken(token)}
          onExpire={() => setCaptchaToken("")}
          onError={() => setCaptchaToken("")}
        />
        <button type="submit" className="boton-login" disabled={!captchaToken}>
          Enviar enlace de recuperación
        </button>
      </form>
    </div>
  );
}