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
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";
import { useModal } from "../../context/useModal";
import { PAISES } from "../../data/paises";
import "./MiPerfil.css";

const MESES = [
  { valor: "01", nombre: "Enero" },
  { valor: "02", nombre: "Febrero" },
  { valor: "03", nombre: "Marzo" },
  { valor: "04", nombre: "Abril" },
  { valor: "05", nombre: "Mayo" },
  { valor: "06", nombre: "Junio" },
  { valor: "07", nombre: "Julio" },
  { valor: "08", nombre: "Agosto" },
  { valor: "09", nombre: "Septiembre" },
  { valor: "10", nombre: "Octubre" },
  { valor: "11", nombre: "Noviembre" },
  { valor: "12", nombre: "Diciembre" },
];

const ANIO_ACTUAL = new Date().getFullYear();
const ANIOS = Array.from({ length: ANIO_ACTUAL - 1930 + 1 }, (_, i) =>
  String(ANIO_ACTUAL - i)
);
const DIAS = Array.from({ length: 31 }, (_, i) =>
  String(i + 1).padStart(2, "0")
);

function normalizarTexto(str) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "");
}

function sanitizarCampoPerfil(valor, maxLen = 120) {
  if (valor === null || valor === undefined) return null;
  return String(valor).replaceAll(/[<>]/g, "").trim().slice(0, maxLen);
}

function sanitizarRespuestaPerfil(data) {
  return {
    username: sanitizarCampoPerfil(data?.username, 100),
    first_name: sanitizarCampoPerfil(data?.first_name, 120),
    last_name: sanitizarCampoPerfil(data?.last_name, 120),
    birth_date: sanitizarCampoPerfil(data?.birth_date, 20),
    country: sanitizarCampoPerfil(data?.country, 100),
  };
}

function filtrarPaisesSugeridos(paisActual) {
  const textoBusqueda = normalizarTexto(paisActual || "");
  return PAISES.filter((pais) =>
    normalizarTexto(pais).includes(textoBusqueda)
  ).sort((a, b) => {
    if (!textoBusqueda) return 0;
    const aEmpieza = normalizarTexto(a).startsWith(textoBusqueda);
    const bEmpieza = normalizarTexto(b).startsWith(textoBusqueda);
    if (aEmpieza && !bEmpieza) return -1;
    if (!aEmpieza && bEmpieza) return 1;
    return 0;
  });
}

async function enviarActualizacionPerfil(meUrl, token, copiaUser) {
  const res = await fetch(meUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username: copiaUser.username?.trim() || null,
      first_name: copiaUser.first_name?.trim() || null,
      last_name: copiaUser.last_name?.trim() || null,
      birth_date: copiaUser.birth_date || null,
      country: copiaUser.country?.trim() || null,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error("No se pudieron actualizar los datos del perfil");
  }
  return sanitizarRespuestaPerfil(data);
}

function parsearFechaNacimiento(birthDate) {
  const [anioNac = "", mesNac = "", diaNac = ""] = (birthDate || "").split("-");
  const fechaCompleta = Boolean(anioNac && mesNac && diaNac);
  return { anioNac, mesNac, diaNac, fechaCompleta };
}

function construirFechaNacimiento(actual, parte, valor) {
  const nuevoAnio = parte === "anio" ? valor : actual.anioNac;
  const nuevoMes = parte === "mes" ? valor : actual.mesNac;
  const nuevoDia = parte === "dia" ? valor : actual.diaNac;

  if (!nuevoAnio && !nuevoMes && !nuevoDia) {
    return "";
  }
  return `${nuevoAnio}-${nuevoMes}-${nuevoDia}`;
}

function validarDatosPerfil(copiaUser, fechaCompleta) {
  const paisIngresado = copiaUser.country?.trim();
  if (paisIngresado && !PAISES.includes(paisIngresado)) {
    return "Selecciona un país válido de la lista sugerida.";
  }
  if (copiaUser.birth_date && !fechaCompleta) {
    return "Completa día, mes y año de nacimiento (o déjalos en blanco).";
  }
  return null;
}

function calcularPorcentajePerfil(copiaUser, fechaCompleta) {
  const camposEvaluables = [
    copiaUser.username,
    copiaUser.first_name,
    copiaUser.last_name,
    fechaCompleta ? copiaUser.birth_date : "",
    copiaUser.country,
  ];
  const completados = camposEvaluables.filter(
    (val) => val && String(val).trim() !== ""
  ).length;
  return Math.round((completados / camposEvaluables.length) * 100);
}

function obtenerDatosIdentidad(copiaUser) {
  const nombreCompleto = [copiaUser.first_name, copiaUser.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  const nombreDisplay =
    nombreCompleto ||
    copiaUser.username ||
    copiaUser.email?.split("@")[0] ||
    "Estudiante";
  const inicial = nombreDisplay.charAt(0).toUpperCase();
  return { nombreDisplay, inicial, nombreCertificado: nombreCompleto };
}

function ListaSugerenciasPais({ visible, paises, onSeleccionar }) {
  if (!visible || paises.length === 0) return null;

  return (
    <ul className="lista-sugerencias-pais">
      {paises.map((pais) => (
        <li key={pais}>
          <button
            type="button"
            className="item-sugerencia-pais"
            style={{
              width: "100%",
              textAlign: "left",
              background: "none",
              border: "none",
              font: "inherit",
              color: "inherit",
            }}
            onMouseDown={() => onSeleccionar(pais)}
          >
            {pais}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function MiPerfil() {
  const { showModal } = useModal();
  const { showToast } = useToast();
  const { user, cargando, setUser } = useContext(UserContext);
  const navigate = useNavigate();

  const apiUrl = import.meta.env.VITE_API_URL;
  const meUrl = `${apiUrl}/auth/me`;

  const [copiaUser, setCopiaUser] = useState(null);
  const [editable, setEditable] = useState(false);
  const [mostrarSugerenciasPais, setMostrarSugerenciasPais] = useState(false);

  useEffect(() => {
    if (!cargando && !user?.token) {
      void navigate("/login");
    }
  }, [user, cargando, navigate]);

  useEffect(() => {
    if (user) {
      setCopiaUser({ ...user });
    }
  }, [user]);

  const handleUpdate = async () => {
    try {
      const perfilSanitizado = await enviarActualizacionPerfil(
        meUrl,
        user.token,
        copiaUser
      );
      setUser((prevUser) => ({
        ...prevUser,
        ...perfilSanitizado,
      }));
      setEditable(false);
      setMostrarSugerenciasPais(false);
      showToast("Tus datos han sido actualizados correctamente", "success");
    } catch {
      showToast("Ocurrió un error al actualizar tus datos", "error");
    }
  };

  const handleCancelar = () => {
    setCopiaUser({ ...user });
    setEditable(false);
    setMostrarSugerenciasPais(false);
  };

  if (cargando || !copiaUser) return null;

  const paisesFiltrados = filtrarPaisesSugeridos(copiaUser.country);
  const fechaNac = parsearFechaNacimiento(copiaUser.birth_date);
  const porcentajePerfil = calcularPorcentajePerfil(
    copiaUser,
    fechaNac.fechaCompleta
  );
  const { nombreDisplay, inicial, nombreCertificado } =
    obtenerDatosIdentidad(copiaUser);
  const claseInput = `input-perfil ${editable ? "" : "deshabilitado"}`;

  const handleFechaChange = (parte, valor) => {
    setCopiaUser({
      ...copiaUser,
      birth_date: construirFechaNacimiento(fechaNac, parte, valor),
    });
  };

  const handleConfirmarGuardar = () => {
    const errorValidacion = validarDatosPerfil(
      copiaUser,
      fechaNac.fechaCompleta
    );
    if (errorValidacion) {
      showToast(errorValidacion, "error");
      return;
    }
    showModal({
      title: "Guardar cambios",
      message: "¿Deseas actualizar tu información personal?",
      onConfirm: () => {
        void handleUpdate();
      },
    });
  };

  return (
    <div className="pagina-perfil-contenedor">
      <div className="perfil-layout-principal">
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
                  <span className="perfil-hero-handle">
                    @{copiaUser.username}
                  </span>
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
              {editable ? (
                <div className="perfil-botones-edicion">
                  <button
                    type="button"
                    className="boton-accion guardar"
                    onClick={handleConfirmarGuardar}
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
              ) : (
                <button
                  type="button"
                  className="boton-accion primario"
                  onClick={() => setEditable(true)}
                >
                  <Edit3 size={16} />
                  <span>Editar perfil</span>
                </button>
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

        <section
          className={`tarjeta-perfil ${editable ? "modo-edicion-activo" : ""}`}
        >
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
              <label htmlFor="perfil-username" className="etiqueta-input">
                Nombre de Usuario (Apodo público)
              </label>
              <input
                id="perfil-username"
                type="text"
                placeholder="Ej. EulerMaster24"
                value={copiaUser.username ?? ""}
                onChange={(e) =>
                  setCopiaUser({ ...copiaUser, username: e.target.value })
                }
                disabled={!editable}
                className={claseInput}
              />
              <span className="ayuda-campo">
                Se mostrará en juegos y tablas de clasificación.
              </span>
            </div>

            <div className="campo-grupo">
              <label htmlFor="perfil-country" className="etiqueta-input">
                País
              </label>
              <div className="input-pais-wrapper">
                <input
                  id="perfil-country"
                  type="text"
                  placeholder="Escribe para buscar (ej. Perú)"
                  value={copiaUser.country ?? ""}
                  onFocus={() => setMostrarSugerenciasPais(true)}
                  onBlur={() =>
                    setTimeout(() => setMostrarSugerenciasPais(false), 150)
                  }
                  onChange={(e) => {
                    setCopiaUser({ ...copiaUser, country: e.target.value });
                    setMostrarSugerenciasPais(true);
                  }}
                  disabled={!editable}
                  autoComplete="off"
                  className={claseInput}
                />

                <ListaSugerenciasPais
                  visible={editable && mostrarSugerenciasPais}
                  paises={paisesFiltrados}
                  onSeleccionar={(pais) => {
                    setCopiaUser({ ...copiaUser, country: pais });
                    setMostrarSugerenciasPais(false);
                  }}
                />
              </div>
            </div>

            <div className="campo-grupo">
              <label htmlFor="perfil-first-name" className="etiqueta-input">
                Nombre(s)
              </label>
              <input
                id="perfil-first-name"
                type="text"
                placeholder="Tu nombre"
                value={copiaUser.first_name ?? ""}
                onChange={(e) =>
                  setCopiaUser({ ...copiaUser, first_name: e.target.value })
                }
                disabled={!editable}
                className={claseInput}
              />
            </div>

            <div className="campo-grupo">
              <label htmlFor="perfil-last-name" className="etiqueta-input">
                Apellidos
              </label>
              <input
                id="perfil-last-name"
                type="text"
                placeholder="Tus apellidos"
                value={copiaUser.last_name ?? ""}
                onChange={(e) =>
                  setCopiaUser({ ...copiaUser, last_name: e.target.value })
                }
                disabled={!editable}
                className={claseInput}
              />
            </div>

            <div className="campo-grupo">
              <label htmlFor="perfil-dia" className="etiqueta-input">
                Fecha de Nacimiento (Opcional)
              </label>
              <div className="fecha-selects-grid">
                <select
                  id="perfil-dia"
                  aria-label="Día de nacimiento"
                  value={fechaNac.diaNac}
                  onChange={(e) => handleFechaChange("dia", e.target.value)}
                  disabled={!editable}
                  className={`${claseInput} select-fecha`}
                >
                  <option value="">Día</option>
                  {DIAS.map((d) => (
                    <option key={d} value={d}>
                      {Number.parseInt(d, 10)}
                    </option>
                  ))}
                </select>

                <select
                  id="perfil-mes"
                  aria-label="Mes de nacimiento"
                  value={fechaNac.mesNac}
                  onChange={(e) => handleFechaChange("mes", e.target.value)}
                  disabled={!editable}
                  className={`${claseInput} select-fecha`}
                >
                  <option value="">Mes</option>
                  {MESES.map((m) => (
                    <option key={m.valor} value={m.valor}>
                      {m.nombre}
                    </option>
                  ))}
                </select>

                <select
                  id="perfil-anio"
                  aria-label="Año de nacimiento"
                  value={fechaNac.anioNac}
                  onChange={(e) => handleFechaChange("anio", e.target.value)}
                  disabled={!editable}
                  className={`${claseInput} select-fecha`}
                >
                  <option value="">Año</option>
                  {ANIOS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="preview-diploma-box">
            <div className="preview-diploma-icono">
              <Award size={22} />
            </div>
            <div className="preview-diploma-texto">
              <span className="preview-diploma-titulo">
                Vista previa en certificados
              </span>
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