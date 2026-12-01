import { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Award,
  ShieldCheck,
  Mail,
  Edit3,
  Check,
  X,
  Sparkles,
} from "lucide-react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import "./MiPerfil.css";

export default function MiPerfil() {
  const { showModal } = useModal();
  const { showToast } = useToast();
  const { user, cargando, setUser } = useContext(UserContext);
  const navigate = useNavigate();

  const apiUrl = import.meta.env.VITE_API_URL;
  const meUrl = `${apiUrl}/auth/me`;

  const [copiaUser, setCopiaUser] = useState(null);
  const [editable, setEditable] = useState(false);

  useEffect(() => {
    if (!cargando && !user?.token) {
      navigate("/login");
    }
  }, [user, cargando, navigate]);

  useEffect(() => {
    if (user) {
      setCopiaUser({ ...user });
    }
  }, [user]);

  const handleUpdate = () => {
    return fetch(meUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: copiaUser.username,
        first_name: copiaUser.first_name,
        last_name: copiaUser.last_name,
        birth_date: copiaUser.birth_date,
        country: copiaUser.country,
      }),
    })
      .then((res) =>
        res
          .json()
          .catch(() => ({}))
          .then((data) => {
            if (!res.ok) throw data;
            return data;
          })
      )
      .then((data) => {
        setUser((prevUser) => ({
          ...prevUser,
          username: data.username,
          first_name: data.first_name,
          last_name: data.last_name,
          birth_date: data.birth_date,
          country: data.country,
        }));
        setEditable(false);
        showToast("Tus datos han sido actualizados correctamente", "success");
      })
      .catch((err) => {
        console.error(err);
        showToast("Ocurrió un error al actualizar tus datos", "error");
      });
  };

  const handleCancelar = () => {
    setCopiaUser({ ...user });
    setEditable(false);
  };

  if (cargando || !copiaUser) return null;

  const camposEvaluables = [
    copiaUser.username,
    copiaUser.first_name,
    copiaUser.last_name,
    copiaUser.birth_date,
    copiaUser.country,
  ];
  const completados = camposEvaluables.filter((val) => val && String(val).trim() !== "").length;
  const porcentajePerfil = Math.round((completados / camposEvaluables.length) * 100);

  const nombreDisplay =
    [copiaUser.first_name, copiaUser.last_name].filter(Boolean).join(" ") ||
    copiaUser.username ||
    copiaUser.email?.split("@")[0] ||
    "Estudiante";

  const inicial = nombreDisplay.charAt(0).toUpperCase();
  const nombreCertificado = [copiaUser.first_name, copiaUser.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return (
    <div className="pagina-perfil-contenedor">
      <div className="perfil-layout-principal">
        {/* 1. CABECERA HERO DE IDENTIDAD */}
        <section className="perfil-hero-card">
          <div className="perfil-hero-banner" />

          <div className="perfil-hero-body">
            <div className="perfil-hero-avatar-wrap">
              <div className="perfil-hero-avatar">{inicial}</div>
              <span
                className={`perfil-hero-rol ${user.role === "admin" ? "admin" : ""}`}
              >
                {user.role === "admin" ? "Administrador" : "Estudiante"}
              </span>
            </div>

            <div className="perfil-hero-info">
              <div className="perfil-hero-titulos">
                <h1 className="perfil-hero-nombre">{nombreDisplay}</h1>
                {copiaUser.username && (
                  <span className="perfil-hero-handle">@{copiaUser.username}</span>
                )}
              </div>

              <div className="perfil-hero-meta">
                <span className="perfil-meta-item">
                  <Mail size={14} />
                  {copiaUser.email}
                </span>
                <span className="perfil-badge-verificado">
                  <ShieldCheck size={14} />
                  Cuenta verificada
                </span>
              </div>
            </div>

            <div className="perfil-hero-acciones">
              {!editable ? (
                <button
                  type="button"
                  className="boton-accion primario"
                  onClick={() => setEditable(true)}
                >
                  <Edit3 size={16} />
                  <span>Editar perfil</span>
                </button>
              ) : (
                <div className="perfil-botones-edicion">
                  <button
                    type="button"
                    className="boton-accion guardar"
                    onClick={() =>
                      showModal({
                        title: "Guardar cambios",
                        message: "¿Deseas actualizar tu información personal?",
                        onConfirm: () => handleUpdate(),
                      })
                    }
                  >
                    <Check size={16} />
                    <span>Guardar</span>
                  </button>
                  <button
                    type="button"
                    className="boton-accion secundario"
                    onClick={handleCancelar}
                  >
                    <X size={16} />
                    <span>Cancelar</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="perfil-progreso-box">
            <div className="perfil-progreso-top">
              <span className="perfil-progreso-label">
                <Sparkles size={15} className="icono-morado" />
                Perfil completado al <strong>{porcentajePerfil}%</strong>
              </span>
              <span className="perfil-progreso-hint">
                {porcentajePerfil === 100
                  ? "¡Excelente! Tu ficha está completa."
                  : "Completa tus datos para personalizar tu experiencia y futuros diplomas."}
              </span>
            </div>
            <div className="perfil-progreso-track">
              <div
                className="perfil-progreso-fill"
                style={{ width: `${porcentajePerfil}%` }}
              />
            </div>
          </div>
        </section>

        {/* 2. TARJETA DE DATOS PERSONALES */}
        <section className={`tarjeta-perfil ${editable ? "modo-edicion-activo" : ""}`}>
          <div className="tarjeta-perfil-header">
            <div>
              <h2 className="titulo-perfil">
                <User size={19} className="icono-morado" />
                <span>Información Personal</span>
              </h2>
              <p className="subtitulo-perfil">
                {editable
                  ? "Modifica los campos habilitados y guarda tus cambios arriba."
                  : "Haz clic en «Editar perfil» para actualizar tu apodo o datos personales."}
              </p>
            </div>
          </div>

          <div className="grid-perfil">
            <div className="campo-grupo">
              <label className="etiqueta-input">Nombre de Usuario (Apodo público)</label>
              <input
                type="text"
                placeholder="Ej. EulerMaster24"
                value={copiaUser.username ?? ""}
                onChange={(e) => setCopiaUser({ ...copiaUser, username: e.target.value })}
                disabled={!editable}
                className={`input-perfil ${!editable ? "deshabilitado" : ""}`}
              />
              <span className="ayuda-campo">Se mostrará en juegos y tablas de clasificación.</span>
            </div>

            <div className="campo-grupo">
              <label className="etiqueta-input">País</label>
              <input
                type="text"
                placeholder="Ej. Perú"
                value={copiaUser.country ?? ""}
                onChange={(e) => setCopiaUser({ ...copiaUser, country: e.target.value })}
                disabled={!editable}
                className={`input-perfil ${!editable ? "deshabilitado" : ""}`}
              />
            </div>

            <div className="campo-grupo">
              <label className="etiqueta-input">Nombre(s)</label>
              <input
                type="text"
                placeholder="Tu nombre"
                value={copiaUser.first_name ?? ""}
                onChange={(e) => setCopiaUser({ ...copiaUser, first_name: e.target.value })}
                disabled={!editable}
                className={`input-perfil ${!editable ? "deshabilitado" : ""}`}
              />
            </div>

            <div className="campo-grupo">
              <label className="etiqueta-input">Apellidos</label>
              <input
                type="text"
                placeholder="Tus apellidos"
                value={copiaUser.last_name ?? ""}
                onChange={(e) => setCopiaUser({ ...copiaUser, last_name: e.target.value })}
                disabled={!editable}
                className={`input-perfil ${!editable ? "deshabilitado" : ""}`}
              />
            </div>

            <div className="campo-grupo">
              <label className="etiqueta-input">Fecha de Nacimiento (Opcional)</label>
              <input
                type="date"
                value={copiaUser.birth_date ?? ""}
                onChange={(e) => setCopiaUser({ ...copiaUser, birth_date: e.target.value })}
                disabled={!editable}
                className={`input-perfil ${!editable ? "deshabilitado" : ""}`}
              />
            </div>
          </div>

          <div className="preview-diploma-box">
            <div className="preview-diploma-icono">
              <Award size={22} />
            </div>
            <div className="preview-diploma-texto">
              <span className="preview-diploma-titulo">Vista previa en certificados</span>
              <p className="preview-diploma-valor">
                {nombreCertificado ? (
                  <>
                    Se emitirá a nombre de: <strong>{nombreCertificado}</strong>
                  </>
                ) : (
                  "Agrega tu nombre y apellidos para personalizar tus certificados al completar cursos."
                )}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}