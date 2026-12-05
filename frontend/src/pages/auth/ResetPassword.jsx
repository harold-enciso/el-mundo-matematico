import "./Login.css";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useState, useContext } from "react";
import { useToast } from "../../context/useToast";
import { ModalContext } from "../../context/ModalContext";
import visible from "../../assets/visible.svg";
import invisible from "../../assets/invisible.svg";
import Seo from "../../components/common/Seo";

// Exige al menos 8 caracteres, 1 mayúscula, 1 minúscula, 1 número y 1 carácter especial
const PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#_-])[A-Za-z\d@$!%*?&.#_-]{8,}$/;

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const { showLoading, hideLoading } = useContext(ModalContext);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [contrasena, setContrasena] = useState("");
  const [contrasenaTocada, setContrasenaTocada] = useState(false);
  const [contrasena2, setContrasena2] = useState("");
  const [contrasena2Tocada, setContrasena2Tocada] = useState(false);

  const apiUrl = import.meta.env.VITE_API_URL;
  const resetPasswordUrl = `${apiUrl}/auth/reset-password`;

  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [mostrarContrasena2, setMostrarContrasena2] = useState(false);

  const handleResetPassword = async (e) => {
    e?.preventDefault();

    if (!token) {
      showToast("Token de recuperación no encontrado o inválido", "error");
      return;
    }

    if (!contrasena.trim() || !contrasena2.trim()) {
      showToast("Completa todos los campos", "warning");
      return;
    }

    if (!PASSWORD_REGEX.test(contrasena)) {
      showToast(
        "La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial",
        "warning"
      );
      return;
    }

    if (contrasena !== contrasena2) {
      showToast("Las contraseñas no coinciden", "warning");
      return;
    }

    if (!apiUrl) {
      showToast("Servicio no disponible temporalmente", "error");
      return;
    }

    showLoading("Cambiando tu contraseña...");
    try {
      const res = await fetch(resetPasswordUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          new_password: contrasena,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.detail || "Error al restablecer la contraseña. Inténtalo más tarde."
        );
      }

      hideLoading();
      showToast("Se cambió tu contraseña, ahora inicia sesión", "success");
      void navigate("/login");
    } catch (err) {
      hideLoading();
      const mensajeError =
        err?.message || "Error al enviar el código. Inténtalo más tarde.";
      showToast(mensajeError, "error");

      setContrasena("");
      setContrasenaTocada(false);
      setContrasena2("");
      setContrasena2Tocada(false);
    }
  };

  return (
    <div className="fondo-login">
      <Seo title="Recuperar Contraseña | El Mundo Matemático" noindex />
      <form
        className="recuadro-login"
        onSubmit={(e) => {
          void handleResetPassword(e);
        }}
        autoComplete="off"
      >
        <h1>Recuperación de contraseña</h1>

        <div className="grupo-input">
          <div className="label-wrapper">
            <label htmlFor="password">Ingrese su nueva Contraseña</label>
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
            Ingrese una contraseña
          </span>

          <div className="label-wrapper">
            <label htmlFor="password2">Confirme su nueva contraseña</label>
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
                mostrarContrasena2
                  ? "Ocultar confirmación de contraseña"
                  : "Mostrar confirmación de contraseña"
              }
              tabIndex={-1}
            >
              <img
                src={mostrarContrasena2 ? visible : invisible}
                alt=""
                width="40px"
              />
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

        <button type="submit" className="boton-login">
          Cambia tu contraseña
        </button>
      </form>
    </div>
  );
}