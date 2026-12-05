import { useState, useEffect, useContext } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import "./EditarCursoTemas.css";

function generarSlugTema(texto) {
  let limpio = texto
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
  return limpio;
}

function extraerNumeroIdTema(temaId) {
  const textoId = String(temaId || "");
  const indice = textoId.lastIndexOf("-t");
  if (indice === -1) return 0;
  const sufijo = textoId.slice(indice + 2);
  if (!sufijo) return 0;
  const parsed = Number.parseInt(sufijo, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function FormularioNuevoTema({
  nombreCurso,
  nuevoTema,
  onTituloChange,
  onChangeCampo,
  onSubmit,
}) {
  return (
    <form
      className="formulario-crear-curso"
      onSubmit={(e) => {
        void onSubmit(e);
      }}
    >
      <h3>Agregar Nuevo Tema a {nombreCurso}</h3>

      <div className="campo-form">
        <label htmlFor="tema-titulo">Título del Tema</label>
        <input
          id="tema-titulo"
          type="text"
          placeholder="Ej: Inecuaciones Lineales"
          value={nuevoTema.titulo}
          onChange={(e) => onTituloChange(e.target.value)}
          className="input-admin"
        />
      </div>

      <div className="campo-form">
        <label htmlFor="tema-slug">Slug (URL amigable)</label>
        <input
          id="tema-slug"
          type="text"
          placeholder="ej: inecuaciones-lineales"
          value={nuevoTema.slug}
          onChange={(e) => onChangeCampo("slug", e.target.value)}
          className="input-admin"
        />
      </div>

      <div className="campo-form">
        <label htmlFor="tema-duracion">Duración Estimada</label>
        <input
          id="tema-duracion"
          type="text"
          placeholder="Ej: 45 min"
          value={nuevoTema.duracion_estimada}
          onChange={(e) => onChangeCampo("duracion_estimada", e.target.value)}
          className="input-admin"
        />
      </div>

      <div className="campo-form">
        <label htmlFor="tema-descripcion">Descripción Breve</label>
        <textarea
          id="tema-descripcion"
          placeholder="Resumen de lo que aprenderá el estudiante..."
          value={nuevoTema.descripcion}
          onChange={(e) => onChangeCampo("descripcion", e.target.value)}
          className="input-admin textarea"
          rows={2}
        />
      </div>

      <button type="submit" className="boton-principal-admin">
        Guardar Tema
      </button>
    </form>
  );
}

function TarjetaTemaAdmin({
  tema,
  index,
  totalTemas,
  enEdicion,
  datosEdicion,
  guardandoEdicion,
  onChangeEdicion,
  onGuardarEdicion,
  onCancelarEdicion,
  onIniciarEdicion,
  onMover,
  onVerBloques,
  onSolicitarEliminar,
}) {
  if (enEdicion) {
    return (
      <div className="tarjeta-tema-admin editando">
        <div className="fila-edicion-tema-grid">
          <div className="campo-form">
            <label htmlFor={`edit-titulo-${tema.id}`}>Título del Tema</label>
            <input
              id={`edit-titulo-${tema.id}`}
              type="text"
              className="input-admin"
              value={datosEdicion.titulo}
              onChange={(e) => onChangeEdicion("titulo", e.target.value)}
            />
          </div>

          <div className="campo-form">
            <label htmlFor={`edit-slug-${tema.id}`}>Slug (URL)</label>
            <input
              id={`edit-slug-${tema.id}`}
              type="text"
              className="input-admin"
              value={datosEdicion.slug}
              onChange={(e) => onChangeEdicion("slug", e.target.value)}
            />
          </div>

          <div className="campo-form">
            <label htmlFor={`edit-duracion-${tema.id}`}>Duración</label>
            <input
              id={`edit-duracion-${tema.id}`}
              type="text"
              className="input-admin"
              value={datosEdicion.duracion_estimada}
              onChange={(e) =>
                onChangeEdicion("duracion_estimada", e.target.value)
              }
            />
          </div>
        </div>

        <div className="campo-form">
          <label htmlFor={`edit-desc-${tema.id}`}>Descripción Breve</label>
          <textarea
            id={`edit-desc-${tema.id}`}
            className="input-admin textarea"
            rows={2}
            value={datosEdicion.descripcion}
            onChange={(e) => onChangeEdicion("descripcion", e.target.value)}
          />
        </div>

        <div className="acciones-tema">
          <button
            type="button"
            className="boton-principal-admin"
            disabled={guardandoEdicion}
            onClick={() => {
              void onGuardarEdicion(tema.id);
            }}
          >
            {guardandoEdicion ? "Guardando..." : "Guardar"}
          </button>
          <button
            type="button"
            className="boton-tabla secundario"
            disabled={guardandoEdicion}
            onClick={onCancelarEdicion}
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="tarjeta-tema-admin">
      <div className="info-tema">
        <span className="numero-orden">{tema.orden || index + 1}</span>
        <div>
          <h3>{tema.titulo}</h3>
          <p>{tema.descripcion || "Sin descripción."}</p>
          <small className="meta-tema-admin">
            /{tema.slug} · {tema.duracion_estimada || "45 min"}
          </small>
        </div>
      </div>

      <div className="acciones-tema">
        <button
          type="button"
          className="boton-tabla secundario"
          disabled={index === 0}
          onClick={() => {
            void onMover(index, -1);
          }}
          title="Subir orden"
        >
          ↑
        </button>
        <button
          type="button"
          className="boton-tabla secundario"
          disabled={index === totalTemas - 1}
          onClick={() => {
            void onMover(index, 1);
          }}
          title="Bajar orden"
        >
          ↓
        </button>
        <button
          type="button"
          className="boton-tabla secundario"
          onClick={() => onVerBloques(tema.id)}
        >
          Ver Bloques
        </button>
        <button
          type="button"
          className="boton-tabla secundario"
          onClick={() => onIniciarEdicion(tema)}
        >
          Editar
        </button>
        <button
          type="button"
          className="boton-tabla peligro"
          onClick={() => onSolicitarEliminar(tema)}
        >
          Eliminar
        </button>
      </div>
    </div>
  );
}

export default function EditarCursoTemas() {
  const { cursoId } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();

  const apiUrl = import.meta.env.VITE_API_URL;
  const [curso, setCurso] = useState(null);
  const [temas, setTemas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const [nuevoTema, setNuevoTema] = useState({
    titulo: "",
    slug: "",
    descripcion: "",
    duracion_estimada: "45 min",
  });

  const [temaEditandoId, setTemaEditandoId] = useState(null);
  const [datosEdicion, setDatosEdicion] = useState({
    titulo: "",
    slug: "",
    descripcion: "",
    duracion_estimada: "45 min",
  });
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  useEffect(() => {
    if (!apiUrl || !cursoId || !user?.token) {
      setCargando(false);
      return undefined;
    }

    const controller = new AbortController();

    const cargarTemas = async () => {
      try {
        const res = await fetch(`${apiUrl}/cursos/${cursoId}`, {
          method: "GET",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        });
        if (!res.ok) {
          throw new Error("No se pudo obtener el curso");
        }
        const data = await res.json();
        setCurso(data.curso);
        const temasOrdenados = [...(data.temas || [])].sort(
          (a, b) => (a.orden || 0) - (b.orden || 0)
        );
        setTemas(temasOrdenados);
      } catch (err) {
        if (err?.name !== "AbortError") {
          console.error(err);
          showToast("Error al cargar los temas del curso", "error");
        }
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      }
    };

    void cargarTemas();

    return () => {
      controller.abort();
    };
  }, [apiUrl, cursoId, user?.token, showToast]);

  const handleTituloChange = (valor) => {
    setNuevoTema((prev) => ({
      ...prev,
      titulo: valor,
      slug: generarSlugTema(valor),
    }));
  };

  const handleCampoNuevoChange = (campo, valor) => {
    setNuevoTema((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleCampoEdicionChange = (campo, valor) => {
    setDatosEdicion((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleCrearTema = async (e) => {
    e.preventDefault();

    const tituloLimpio = nuevoTema.titulo.trim();
    if (!tituloLimpio) {
      showToast("El título del tema es obligatorio", "warning");
      return;
    }

    const slugFinal = generarSlugTema(nuevoTema.slug.trim() || tituloLimpio);
    if (!slugFinal) {
      showToast("El slug no es válido", "warning");
      return;
    }

    if (temas.some((t) => t.slug === slugFinal)) {
      showToast(
        `Ya existe un tema con el slug "${slugFinal}" en este curso`,
        "warning"
      );
      return;
    }

    const numerosExistentes = temas.map((t) => extraerNumeroIdTema(t.id));
    const siguienteNumeroId = Math.max(0, ...numerosExistentes, temas.length) + 1;

    const payload = {
      id: `${cursoId}-t${siguienteNumeroId}`,
      curso_id: cursoId,
      titulo: tituloLimpio,
      slug: slugFinal,
      descripcion: nuevoTema.descripcion.trim(),
      duracion_estimada: nuevoTema.duracion_estimada.trim() || "45 min",
      orden: temas.length + 1,
    };

    try {
      const res = await fetch(`${apiUrl}/cursos/${cursoId}/temas`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || `Error HTTP ${res.status} al crear el tema`
        );
      }
      const temaCreado = await res.json();
      setTemas((prev) => [...prev, temaCreado]);
      setNuevoTema({
        titulo: "",
        slug: "",
        descripcion: "",
        duracion_estimada: "45 min",
      });
      setMostrarFormulario(false);
      showToast("Tema creado exitosamente", "success");
    } catch (err) {
      console.error(err);
      showToast(err.message || "Error al crear el tema", "error");
    }
  };

  const iniciarEdicionTema = (tema) => {
    setTemaEditandoId(tema.id);
    setDatosEdicion({
      titulo: tema.titulo || "",
      slug: tema.slug || "",
      descripcion: tema.descripcion || "",
      duracion_estimada: tema.duracion_estimada || "45 min",
    });
  };

  const handleGuardarEdicionTema = async (temaId) => {
    const tituloLimpio = datosEdicion.titulo.trim();
    if (!tituloLimpio) {
      showToast("El título del tema no puede quedar vacío", "warning");
      return;
    }

    const slugFinal = generarSlugTema(datosEdicion.slug.trim() || tituloLimpio);
    if (!slugFinal) {
      showToast("El slug no es válido", "warning");
      return;
    }

    if (temas.some((t) => t.id !== temaId && t.slug === slugFinal)) {
      showToast(
        `Ya existe otro tema con el slug "${slugFinal}" en este curso`,
        "warning"
      );
      return;
    }

    setGuardandoEdicion(true);
    try {
      const res = await fetch(`${apiUrl}/cursos/${cursoId}/temas/${temaId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          titulo: tituloLimpio,
          slug: slugFinal,
          descripcion: datosEdicion.descripcion.trim(),
          duracion_estimada: datosEdicion.duracion_estimada.trim() || "45 min",
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "No se pudo actualizar el tema");
      }
      const actualizado = await res.json();
      setTemas((prev) =>
        prev.map((t) => (t.id === temaId ? { ...t, ...actualizado } : t))
      );
      setTemaEditandoId(null);
      showToast("Tema actualizado", "success");
    } catch (err) {
      console.error(err);
      showToast(err.message || "Error al guardar los cambios del tema", "error");
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const handleMoverTema = async (index, direccion) => {
    const nuevoIndex = index + direccion;
    if (nuevoIndex < 0 || nuevoIndex >= temas.length) return;

    const copiaTemas = [...temas];
    const [temaMovido] = copiaTemas.splice(index, 1);
    copiaTemas.splice(nuevoIndex, 0, temaMovido);

    const reordenados = copiaTemas.map((t, idx) => ({ ...t, orden: idx + 1 }));
    setTemas(reordenados);

    try {
      const res = await fetch(`${apiUrl}/cursos/${cursoId}/temas/reordenar`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: reordenados.map((t) => ({ id: t.id, orden: t.orden })),
        }),
      });
      if (!res.ok) {
        throw new Error(`Error HTTP ${res.status} al reordenar`);
      }
      showToast("Orden actualizado", "success");
    } catch (err) {
      console.error(err);
      showToast("No se pudo guardar el nuevo orden", "error");
    }
  };

  const handleEliminarTema = async (temaId) => {
    try {
      const res = await fetch(`${apiUrl}/cursos/${cursoId}/temas/${temaId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });
      if (!res.ok) {
        throw new Error(`Error HTTP ${res.status} al eliminar el tema`);
      }
      setTemas((prev) => prev.filter((t) => t.id !== temaId));
      showToast("Tema eliminado", "info");
    } catch (err) {
      console.error(err);
      showToast("No se pudo eliminar el tema", "error");
    }
  };

  const solicitarEliminarTema = (tema) => {
    showModal({
      title: "Eliminar Tema",
      message: `¿Estás seguro de eliminar el tema "${tema.titulo}"?`,
      onConfirm: () => {
        void handleEliminarTema(tema.id);
      },
    });
  };

  const irABloquesTema = (temaId) => {
    void navigate(`/admin/dashboard/cursos/${cursoId}/temas/${temaId}/bloques`);
  };

  if (cargando) {
    return (
      <div className="mensaje-cargando">Cargando contenido del curso...</div>
    );
  }

  return (
    <div className="seccion-admin">
      <button
        type="button"
        className="boton-volver"
        onClick={() => {
          void navigate("/admin/dashboard/cursos");
        }}
      >
        ← Volver a Cursos
      </button>

      <div className="encabezado-seccion">
        <div>
          <h1>Temas de: {curso?.nombre || "Curso"}</h1>
          <p>
            {curso?.descripcion || "Gestión de capítulos y temas teóricos."}
          </p>
        </div>
        <button
          type="button"
          className="boton-principal-admin"
          onClick={() => setMostrarFormulario((prev) => !prev)}
        >
          {mostrarFormulario ? "Cancelar" : "+ Nuevo Tema"}
        </button>
      </div>

      {mostrarFormulario && (
        <FormularioNuevoTema
          nombreCurso={curso?.nombre}
          nuevoTema={nuevoTema}
          onTituloChange={handleTituloChange}
          onChangeCampo={handleCampoNuevoChange}
          onSubmit={handleCrearTema}
        />
      )}

      {temas.length === 0 ? (
        <div className="bloque-vacio-admin">
          Este curso aún no tiene temas asignados. Haz clic en{" "}
          <strong>&quot;+ Nuevo Tema&quot;</strong> para agregar el primero.
        </div>
      ) : (
        <div className="lista-temas-container">
          {temas.map((tema, index) => (
            <TarjetaTemaAdmin
              key={tema.id || index}
              tema={tema}
              index={index}
              totalTemas={temas.length}
              enEdicion={temaEditandoId === tema.id}
              datosEdicion={datosEdicion}
              guardandoEdicion={guardandoEdicion}
              onChangeEdicion={handleCampoEdicionChange}
              onGuardarEdicion={handleGuardarEdicionTema}
              onCancelarEdicion={() => setTemaEditandoId(null)}
              onIniciarEdicion={iniciarEdicionTema}
              onMover={handleMoverTema}
              onVerBloques={irABloquesTema}
              onSolicitarEliminar={solicitarEliminarTema}
            />
          ))}
        </div>
      )}
    </div>
  );
}