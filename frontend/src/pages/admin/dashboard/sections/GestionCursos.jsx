import { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Pencil, Trash2, X } from "lucide-react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import {
  IconoCurso,
  ICONOS_CURSO_DISPONIBLES,
} from "../../../../components/common/IconoCurso";
import "./GestionCursos.css";

function generarSlugCurso(texto) {
  let limpio = (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-");

  while (limpio.startsWith("-")) {
    limpio = limpio.slice(1);
  }
  while (limpio.endsWith("-")) {
    limpio = limpio.slice(0, -1);
  }
  return limpio.slice(0, 20);
}

function SelectorIconoCurso({ valorActual, onSeleccionar }) {
  return (
    <div className="selector-iconos-grid" aria-label="Ícono del curso">
      {ICONOS_CURSO_DISPONIBLES.map(({ clave, etiqueta, Componente }) => {
        const activo = String(valorActual || "").toLowerCase() === clave;
        return (
          <button
            key={clave}
            type="button"
            title={etiqueta}
            aria-label={etiqueta}
            aria-pressed={activo}
            onClick={() => onSeleccionar(clave)}
            className={`selector-icono-btn ${activo ? "activo" : ""}`}
          >
            <Componente size={18} />
          </button>
        );
      })}
    </div>
  );
}

export default function GestionCursos() {
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();
  const navigate = useNavigate();
  const apiUrl = import.meta.env.VITE_API_URL;

  const [cursos, setCursos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [idEditadoManualmente, setIdEditadoManualmente] = useState(false);

  const [cursoEditandoId, setCursoEditandoId] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({
    nombre: "",
    descripcion: "",
    icono_url: "book",
  });
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [nuevoCurso, setNuevoCurso] = useState({
    id: "",
    nombre: "",
    descripcion: "",
    icono_url: "calculator",
  });

  useEffect(() => {
    if (!apiUrl || !user?.token) {
      setCargando(false);
      return undefined;
    }

    const controller = new AbortController();

    fetch(`${apiUrl}/cursos/listar`, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const lista = Array.isArray(data) ? data : [];
        const ordenados = [...lista].sort(
          (a, b) => (a.orden || 0) - (b.orden || 0)
        );
        setCursos(ordenados);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        showToast("Error al obtener los cursos", "error");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [apiUrl, user?.token, showToast]);

  const cerrarFormularioCreacion = () => {
    setMostrarFormulario(false);
    setIdEditadoManualmente(false);
    setNuevoCurso({
      id: "",
      nombre: "",
      descripcion: "",
      icono_url: "calculator",
    });
  };

  const handleNombreChange = (valor) => {
    setNuevoCurso((prev) => ({
      ...prev,
      nombre: valor,
      id: idEditadoManualmente ? prev.id : generarSlugCurso(valor),
    }));
  };

  const handleCrearCurso = async (e) => {
    e.preventDefault();
    if (!apiUrl || !user?.token) return;

    if (!nuevoCurso.id.trim() || !nuevoCurso.nombre.trim()) {
      showToast(
        "El identificador (ID) y el nombre del curso son obligatorios",
        "warning"
      );
      return;
    }

    const payload = {
      id: nuevoCurso.id.trim().toLowerCase(),
      nombre: nuevoCurso.nombre.trim(),
      descripcion: nuevoCurso.descripcion.trim(),
      icono_url: nuevoCurso.icono_url.trim() || "book",
      orden: cursos.length + 1,
    };

    try {
      const res = await fetch(`${apiUrl}/cursos/create`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(`Error HTTP ${res.status} al crear el curso`);
      }

      const data = await res.json();
      setCursos((prev) => [...prev, data]);
      cerrarFormularioCreacion();
      showToast("Curso creado exitosamente", "success");
    } catch {
      showToast("Error al crear el curso", "error");
    }
  };

  const iniciarEdicionCurso = (curso) => {
    setCursoEditandoId(curso.id);
    setDatosEdicion({
      nombre: curso.nombre || "",
      descripcion: curso.descripcion || "",
      icono_url: curso.icono_url || "book",
    });
  };

  const cancelarEdicionCurso = () => {
    setCursoEditandoId(null);
  };

  const handleGuardarEdicionCurso = async (cursoId) => {
    if (!apiUrl || !user?.token) return;

    if (!datosEdicion.nombre.trim()) {
      showToast("El nombre del curso no puede quedar vacío", "warning");
      return;
    }

    setGuardandoEdicion(true);
    try {
      const res = await fetch(`${apiUrl}/cursos/${cursoId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: datosEdicion.nombre.trim(),
          descripcion: datosEdicion.descripcion.trim(),
          icono_url: datosEdicion.icono_url.trim() || "book",
        }),
      });

      if (!res.ok) {
        throw new Error("No se pudo actualizar el curso");
      }

      const actualizado = await res.json();
      setCursos((prev) =>
        prev.map((c) => (c.id === cursoId ? { ...c, ...actualizado } : c))
      );
      setCursoEditandoId(null);
      showToast("Curso actualizado", "success");
    } catch {
      showToast("Error al guardar los cambios del curso", "error");
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const handleMoverCurso = async (index, direccion) => {
    if (!apiUrl || !user?.token) return;

    const nuevoIndex = index + direccion;
    if (nuevoIndex < 0 || nuevoIndex >= cursos.length) return;

    const copia = [...cursos];
    const [movido] = copia.splice(index, 1);
    copia.splice(nuevoIndex, 0, movido);

    const reordenados = copia.map((c, idx) => ({
      ...c,
      orden: idx + 1,
    }));

    setCursos(reordenados);

    try {
      const res = await fetch(`${apiUrl}/cursos/reordenar`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: reordenados.map((c) => ({ id: c.id, orden: c.orden })),
        }),
      });

      if (!res.ok) {
        throw new Error("Error al reordenar cursos");
      }
      showToast("Orden de cursos actualizado", "success");
    } catch {
      showToast("No se pudo guardar el nuevo orden", "error");
    }
  };

  const handleEliminarCurso = async (cursoId) => {
    if (!apiUrl || !user?.token) return;

    try {
      const res = await fetch(`${apiUrl}/cursos/${cursoId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (!res.ok) {
        throw new Error(`Error HTTP ${res.status} al eliminar el curso`);
      }

      setCursos((prev) => prev.filter((c) => c.id !== cursoId));
      showToast("Curso eliminado", "info");
    } catch {
      showToast("No se pudo eliminar el curso", "error");
    }
  };

  const confirmarEliminacionCurso = (curso) => {
    showModal({
      title: "Eliminar curso permanentemente",
      message: `¿Estás seguro de eliminar el curso "${curso.nombre}" junto con todos sus temas y bloques de contenido? Esta acción no se puede deshacer.`,
      onConfirm: () => {
        void handleEliminarCurso(curso.id);
      },
    });
  };

  const renderTarjetaEdicion = (curso) => (
    <div className="tarjeta-curso-admin editando" key={curso.id}>
      <div className="edicion-curso-header">
        <h3 className="edicion-curso-titulo">
          Editar curso: <span>{curso.nombre}</span>
        </h3>
        <button
          type="button"
          className="btn-cerrar-edicion"
          onClick={cancelarEdicionCurso}
          disabled={guardandoEdicion}
          title="Cerrar edición"
          aria-label="Cerrar edición"
        >
          <X size={16} />
        </button>
      </div>

      <div className="fila-edicion-nombre-slug">
        <div className="campo-form campo-nombre-70">
          <label htmlFor={`edit-nombre-${curso.id}`}>Nombre del curso</label>
          <input
            id={`edit-nombre-${curso.id}`}
            type="text"
            className="input-admin"
            value={datosEdicion.nombre}
            onChange={(e) =>
              setDatosEdicion({ ...datosEdicion, nombre: e.target.value })
            }
            placeholder="Nombre del curso"
          />
        </div>

        <div className="campo-form campo-slug-30">
          <label htmlFor={`edit-slug-${curso.id}`}>Slug</label>
          <input
            id={`edit-slug-${curso.id}`}
            type="text"
            className="input-admin input-slug-readonly"
            value={curso.id}
            readOnly
            title="Identificador único del curso"
          />
        </div>
      </div>

      <div className="campo-form">
        <span className="etiqueta-campo-edicion">Ícono del curso</span>
        <SelectorIconoCurso
          valorActual={datosEdicion.icono_url}
          onSeleccionar={(clave) =>
            setDatosEdicion({ ...datosEdicion, icono_url: clave })
          }
        />
      </div>

      <div className="campo-form">
        <label htmlFor={`edit-desc-${curso.id}`}>Descripción</label>
        <textarea
          id={`edit-desc-${curso.id}`}
          className="input-admin textarea textarea-edicion-curso"
          rows={4}
          value={datosEdicion.descripcion}
          onChange={(e) =>
            setDatosEdicion({ ...datosEdicion, descripcion: e.target.value })
          }
          placeholder="Descripción del curso..."
        />
      </div>

      <div className="footer-edicion-curso">
        <button
          type="button"
          className="btn-cancelar-secundario"
          disabled={guardandoEdicion}
          onClick={cancelarEdicionCurso}
        >
          Cancelar
        </button>
        <button
          type="button"
          className="boton-principal-admin"
          disabled={guardandoEdicion}
          onClick={() => {
            void handleGuardarEdicionCurso(curso.id);
          }}
        >
          {guardandoEdicion ? "Guardando..." : "Guardar cambios"}
        </button>
      </div>
    </div>
  );

  const renderTarjetaCurso = (curso, index) => {
    if (cursoEditandoId === curso.id) {
      return renderTarjetaEdicion(curso);
    }

    return (
      <div className="tarjeta-curso-admin" key={curso.id}>
        <div>
          <div className="header-tarjeta-curso">
            <div className="curso-orden-badge-grupo">
              <span className="categoria-tag">
                <IconoCurso valor={curso.icono_url} size={18} />
              </span>
              <small className="curso-id-pill">
                #{curso.orden || index + 1} · {curso.id}
              </small>
            </div>

            <div className="controles-orden-curso">
              <button
                type="button"
                className="boton-tabla secundario btn-orden-mini"
                disabled={index === 0}
                onClick={() => {
                  void handleMoverCurso(index, -1);
                }}
                title="Mover antes"
              >
                ↑
              </button>
              <button
                type="button"
                className="boton-tabla secundario btn-orden-mini"
                disabled={index === cursos.length - 1}
                onClick={() => {
                  void handleMoverCurso(index, 1);
                }}
                title="Mover después"
              >
                ↓
              </button>
            </div>
          </div>

          <h2>{curso.nombre}</h2>
          <p>{curso.descripcion || "Sin descripción asignada."}</p>
        </div>

        <div className="footer-tarjeta-curso">
          <div className="acciones-principales-curso">
            <button
              type="button"
              className="boton-tabla secundario btn-accion-curso"
              onClick={() => {
                void navigate(`/admin/dashboard/cursos/${curso.id}/temas`);
              }}
            >
              <BookOpen size={14} />
              <span>Temas</span>
            </button>
            <button
              type="button"
              className="boton-tabla secundario btn-accion-curso"
              onClick={() => iniciarEdicionCurso(curso)}
            >
              <Pencil size={14} />
              <span>Editar</span>
            </button>
          </div>

          <button
            type="button"
            className="boton-tabla peligro btn-accion-curso"
            onClick={() => confirmarEliminacionCurso(curso)}
          >
            <Trash2 size={14} />
            <span>Eliminar</span>
          </button>
        </div>
      </div>
    );
  };

  const renderContenidoCursos = () => {
    if (cargando) {
      return <div className="mensaje-cargando">Cargando catálogo...</div>;
    }

    if (cursos.length === 0) {
      return (
        <div className="bloque-vacio-admin">
          No hay cursos creados. Haz clic en{" "}
          <strong>&quot;+ Nuevo Curso&quot;</strong> para empezar.
        </div>
      );
    }

    return (
      <div className="grid-cursos-admin">
        {cursos.map((curso, index) => renderTarjetaCurso(curso, index))}
      </div>
    );
  };

  return (
    <div className="seccion-admin">
      <div className="encabezado-seccion">
        <div>
          <h1>Gestión de Cursos</h1>
          <p>Crea, edita y organiza el contenido teórico de tus cursos.</p>
        </div>
        {!mostrarFormulario && (
          <button
            type="button"
            className="boton-principal-admin"
            onClick={() => setMostrarFormulario(true)}
          >
            + Nuevo Curso
          </button>
        )}
      </div>

      {mostrarFormulario && (
        <form className="formulario-crear-curso" onSubmit={handleCrearCurso}>
          <div className="edicion-curso-header">
            <h3 className="formulario-crear-titulo">
              Crear Nuevo Curso Teórico
            </h3>
            <button
              type="button"
              className="btn-cerrar-edicion"
              onClick={cerrarFormularioCreacion}
              title="Cerrar formulario"
              aria-label="Cerrar formulario"
            >
              <X size={16} />
            </button>
          </div>

          <div className="fila-edicion-nombre-slug">
            <div className="campo-form campo-nombre-70">
              <label htmlFor="curso-nombre">Nombre del Curso</label>
              <input
                id="curso-nombre"
                type="text"
                placeholder="Ej: Cálculo Diferencial"
                value={nuevoCurso.nombre}
                onChange={(e) => handleNombreChange(e.target.value)}
                className="input-admin"
              />
            </div>

            <div className="campo-form campo-slug-30">
              <label htmlFor="curso-id">Identificador / Slug</label>
              <input
                id="curso-id"
                type="text"
                placeholder="Ej: calc"
                value={nuevoCurso.id}
                onChange={(e) => {
                  setIdEditadoManualmente(true);
                  setNuevoCurso({ ...nuevoCurso, id: e.target.value });
                }}
                className="input-admin"
              />
            </div>
          </div>

          <div className="campo-form">
            <span className="etiqueta-campo-edicion">Ícono del curso</span>
            <SelectorIconoCurso
              valorActual={nuevoCurso.icono_url}
              onSeleccionar={(clave) =>
                setNuevoCurso({ ...nuevoCurso, icono_url: clave })
              }
            />
          </div>

          <div className="campo-form">
            <label htmlFor="curso-descripcion">Descripción Breve</label>
            <textarea
              id="curso-descripcion"
              placeholder="De qué trata este curso..."
              value={nuevoCurso.descripcion}
              onChange={(e) =>
                setNuevoCurso({ ...nuevoCurso, descripcion: e.target.value })
              }
              className="input-admin textarea textarea-edicion-curso"
              rows={4}
            />
          </div>

          <div className="footer-formulario-crear">
            <button
              type="button"
              className="btn-cancelar-secundario"
              onClick={cerrarFormularioCreacion}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="boton-principal-admin btn-compacto-form"
            >
              Guardar Curso
            </button>
          </div>
        </form>
      )}

      {renderContenidoCursos()}
    </div>
  );
}