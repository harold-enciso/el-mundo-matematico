import { useState, useEffect, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import "./GestionCursos.css";

function generarSlugCurso(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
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

  // Estado para edición rápida de un curso existente
  const [cursoEditandoId, setCursoEditandoId] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({
    nombre: "",
    descripcion: "",
    icono_url: "📚",
  });
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [nuevoCurso, setNuevoCurso] = useState({
    id: "",
    nombre: "",
    descripcion: "",
    icono_url: "📚",
  });

  // 1. Cargar catálogo ordenado
  useEffect(() => {
    fetch(`${apiUrl}/cursos/listar`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const ordenados = [...data].sort((a, b) => (a.orden || 0) - (b.orden || 0));
        setCursos(ordenados);
        setCargando(false);
      })
      .catch((err) => {
        console.error(err);
        showToast("Error al obtener los cursos", "error");
        setCargando(false);
      });
  }, [apiUrl, user.token]);

  const handleNombreChange = (valor) => {
    setNuevoCurso((prev) => ({
      ...prev,
      nombre: valor,
      id: idEditadoManualmente ? prev.id : generarSlugCurso(valor),
    }));
  };

  // 2. Crear curso
  const handleCrearCurso = (e) => {
    e.preventDefault();

    if (!nuevoCurso.id.trim() || !nuevoCurso.nombre.trim()) {
      showToast("El identificador (ID) y el nombre del curso son obligatorios", "warning");
      return;
    }

    const payload = {
      id: nuevoCurso.id.trim().toLowerCase(),
      nombre: nuevoCurso.nombre.trim(),
      descripcion: nuevoCurso.descripcion.trim(),
      icono_url: nuevoCurso.icono_url.trim() || "📚",
      orden: cursos.length + 1,
    };

    fetch(`${apiUrl}/cursos/create`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Error HTTP ${res.status} al crear el curso`);
        return res.json();
      })
      .then((data) => {
        setCursos((prev) => [...prev, data]);
        setNuevoCurso({ id: "", nombre: "", descripcion: "", icono_url: "📚" });
        setIdEditadoManualmente(false);
        setMostrarFormulario(false);
        showToast("Curso creado exitosamente", "success");
      })
      .catch((err) => {
        console.error(err);
        showToast("Error al crear el curso", "error");
      });
  };

  // 3. Activar y guardar edición de un curso
  const iniciarEdicionCurso = (curso) => {
    setCursoEditandoId(curso.id);
    setDatosEdicion({
      nombre: curso.nombre || "",
      descripcion: curso.descripcion || "",
      icono_url: curso.icono_url || "📚",
    });
  };

  const cancelarEdicionCurso = () => {
    setCursoEditandoId(null);
  };

  const handleGuardarEdicionCurso = (cursoId) => {
    if (!datosEdicion.nombre.trim()) {
      showToast("El nombre del curso no puede quedar vacío", "warning");
      return;
    }

    setGuardandoEdicion(true);
    fetch(`${apiUrl}/cursos/${cursoId}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nombre: datosEdicion.nombre.trim(),
        descripcion: datosEdicion.descripcion.trim(),
        icono_url: datosEdicion.icono_url.trim() || "📚",
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo actualizar el curso");
        return res.json();
      })
      .then((actualizado) => {
        setCursos((prev) =>
          prev.map((c) => (c.id === cursoId ? { ...c, ...actualizado } : c))
        );
        setCursoEditandoId(null);
        showToast("Curso actualizado", "success");
      })
      .catch((err) => {
        console.error(err);
        showToast("Error al guardar los cambios del curso", "error");
      })
      .finally(() => setGuardandoEdicion(false));
  };

  // 4. Reordenar cursos (↑ / ↓)
  const handleMoverCurso = (index, direccion) => {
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

    fetch(`${apiUrl}/cursos/reordenar`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items: reordenados.map((c) => ({ id: c.id, orden: c.orden })),
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Error al reordenar cursos");
        showToast("Orden de cursos actualizado", "success");
      })
      .catch((err) => {
        console.error(err);
        showToast("No se pudo guardar el nuevo orden", "error");
      });
  };

  // 5. Eliminar curso
  const handleEliminarCurso = (cursoId) => {
    fetch(`${apiUrl}/cursos/${cursoId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Error HTTP ${res.status} al eliminar el curso`);
        setCursos((prev) => prev.filter((c) => c.id !== cursoId));
        showToast("Curso eliminado", "info");
      })
      .catch((err) => {
        console.error(err);
        showToast("No se pudo eliminar el curso", "error");
      });
  };

  const renderTarjetaCurso = (curso, index) => {
    const enEdicion = cursoEditandoId === curso.id;

    if (enEdicion) {
      return (
        <div className="tarjeta-curso-admin editando" key={curso.id}>
          <div className="fila-edicion-curso-top">
            <input
              type="text"
              className="input-admin input-emoji-curso"
              value={datosEdicion.icono_url}
              onChange={(e) => setDatosEdicion({ ...datosEdicion, icono_url: e.target.value })}
              placeholder="📚"
              aria-label="Icono del curso"
            />
            <input
              type="text"
              className="input-admin"
              value={datosEdicion.nombre}
              onChange={(e) => setDatosEdicion({ ...datosEdicion, nombre: e.target.value })}
              placeholder="Nombre del curso"
              aria-label="Nombre del curso"
            />
          </div>

          <textarea
            className="input-admin textarea"
            rows={3}
            value={datosEdicion.descripcion}
            onChange={(e) => setDatosEdicion({ ...datosEdicion, descripcion: e.target.value })}
            placeholder="Descripción del curso..."
            aria-label="Descripción del curso"
          />

          <div className="footer-tarjeta-curso">
            <button
              type="button"
              className="boton-principal-admin"
              disabled={guardandoEdicion}
              onClick={() => handleGuardarEdicionCurso(curso.id)}
            >
              {guardandoEdicion ? "Guardando..." : "Guardar"}
            </button>
            <button
              type="button"
              className="boton-tabla secundario"
              disabled={guardandoEdicion}
              onClick={cancelarEdicionCurso}
            >
              Cancelar
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="tarjeta-curso-admin" key={curso.id}>
        <div className="header-tarjeta-curso">
          <div className="curso-orden-badge-grupo">
            <span className="categoria-tag">{curso.icono_url || "📚"}</span>
            <small className="curso-id-pill">#{curso.orden || index + 1} · {curso.id}</small>
          </div>

          <div className="controles-orden-curso">
            <button
              type="button"
              className="boton-tabla secundario btn-orden-mini"
              disabled={index === 0}
              onClick={() => handleMoverCurso(index, -1)}
              title="Mover antes"
            >
              ↑
            </button>
            <button
              type="button"
              className="boton-tabla secundario btn-orden-mini"
              disabled={index === cursos.length - 1}
              onClick={() => handleMoverCurso(index, 1)}
              title="Mover después"
            >
              ↓
            </button>
          </div>
        </div>

        <h2>{curso.nombre}</h2>
        <p>{curso.descripcion || "Sin descripción asignada."}</p>

        <div className="footer-tarjeta-curso">
          <button
            type="button"
            className="boton-tabla secundario"
            onClick={() => navigate(`/admin/dashboard/cursos/${curso.id}/temas`)}
          >
            Temas
          </button>
          <button
            type="button"
            className="boton-tabla secundario"
            onClick={() => iniciarEdicionCurso(curso)}
          >
            Editar
          </button>
          <button
            type="button"
            className="boton-tabla peligro"
            onClick={() =>
              showModal({
                title: "Eliminar Curso",
                message: `¿Estás seguro de eliminar el curso "${curso.nombre}"?`,
                onConfirm: () => handleEliminarCurso(curso.id),
              })
            }
          >
            Eliminar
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
          No hay cursos creados. Haz clic en <strong>&quot;+ Nuevo Curso&quot;</strong> para empezar.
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
        <button
          type="button"
          className="boton-principal-admin"
          onClick={() => setMostrarFormulario(!mostrarFormulario)}
        >
          {mostrarFormulario ? "Cancelar" : "+ Nuevo Curso"}
        </button>
      </div>

      {mostrarFormulario && (
        <form className="formulario-crear-curso" onSubmit={handleCrearCurso}>
          <h3>Crear Nuevo Curso Teórico</h3>

          <div className="campo-form">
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

          <div className="campo-form">
            <label htmlFor="curso-id">Código / ID del Curso (slug corto)</label>
            <input
              id="curso-id"
              type="text"
              placeholder="Ej: calc (como alg, geo, ari)"
              value={nuevoCurso.id}
              onChange={(e) => {
                setIdEditadoManualmente(true);
                setNuevoCurso({ ...nuevoCurso, id: e.target.value });
              }}
              className="input-admin"
            />
          </div>

          <div className="campo-form">
            <label htmlFor="curso-icono">Icono (Emoji)</label>
            <input
              id="curso-icono"
              type="text"
              placeholder="Ej: 📐, 🧮, ⚡"
              value={nuevoCurso.icono_url}
              onChange={(e) => setNuevoCurso({ ...nuevoCurso, icono_url: e.target.value })}
              className="input-admin"
            />
          </div>

          <div className="campo-form">
            <label htmlFor="curso-descripcion">Descripción Breve</label>
            <textarea
              id="curso-descripcion"
              placeholder="De qué trata este curso..."
              value={nuevoCurso.descripcion}
              onChange={(e) => setNuevoCurso({ ...nuevoCurso, descripcion: e.target.value })}
              className="input-admin textarea"
              rows={3}
            />
          </div>

          <button type="submit" className="boton-principal-admin">
            Guardar Curso
          </button>
        </form>
      )}

      {renderContenidoCursos()}
    </div>
  );
}