import { Link } from "react-router-dom";
import { useState, useEffect, useContext, useMemo } from "react";
import { Search, X, CheckCircle2, Clock, BookOpen } from "lucide-react";
import { UserContext } from "../../context/UserContext";
import { IconoCurso } from "../../components/common/IconoCurso";
import "./CatalogoCursos.css";
import "./Cursos.css";

function normalizarTexto(texto = "") {
  return String(texto)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

async function cargarTemasDeCurso(curso, apiUrl, headers, signal) {
  if (Array.isArray(curso.temas) && curso.temas.length > 0) {
    return curso;
  }

  try {
    const resDetalle = await fetch(`${apiUrl}/cursos/${curso.id}`, {
      headers,
      signal,
    });
    if (!resDetalle.ok) {
      return { ...curso, temas: [] };
    }
    const detalle = await resDetalle.json();
    return {
      ...curso,
      temas: detalle.temas || detalle.lista_temas || [],
    };
  } catch (err) {
    if (err?.name === "AbortError") {
      throw err;
    }
    return { ...curso, temas: [] };
  }
}

function enriquecerCursoParaFiltro(curso, termino) {
  const listaTemas = Array.isArray(curso.temas) ? curso.temas : [];
  const completadosEnCurso = listaTemas.filter((t) =>
    Boolean(t.completado)
  ).length;

  const totalTemas = curso.total_temas ?? listaTemas.length;
  const estaCompletado =
    Boolean(curso.completado) ||
    (totalTemas > 0 && completadosEnCurso >= totalTemas);

  const temasCoincidentes = termino
    ? listaTemas.filter((t) =>
        normalizarTexto(t.titulo || t.nombre || "").includes(termino)
      )
    : [];

  return {
    ...curso,
    totalTemas,
    estaCompletado,
    completadosEnCurso,
    temasCoincidentes,
  };
}

function coincideFiltroCurso(curso, filtroEstado, termino) {
  if (filtroEstado === "completados" && !curso.estaCompletado) {
    return false;
  }
  if (filtroEstado === "pendientes" && curso.estaCompletado) {
    return false;
  }
  if (!termino) {
    return true;
  }

  const coincideNombre = normalizarTexto(curso.nombre).includes(termino);
  const coincideDesc = normalizarTexto(curso.descripcion).includes(termino);
  const coincideTema = curso.temasCoincidentes.length > 0;

  return coincideNombre || coincideDesc || coincideTema;
}

function TarjetaCursoCatalogo({ curso, autenticado }) {
  return (
    <article className="curso-card">
      <div>
        <div className="curso-card-top">
          <span className="curso-icono">
            <IconoCurso valor={curso.icono_url} size={26} />
          </span>
          <h2 className="curso-nombre">{curso.nombre}</h2>
          {autenticado && curso.estaCompletado && (
            <span className="curso-badge-completado" title="Curso completado">
              <CheckCircle2 size={14} />
              <span>Completado</span>
            </span>
          )}
        </div>

        <p className="curso-descripcion">{curso.descripcion}</p>

        {curso.temasCoincidentes.length > 0 && (
          <div className="curso-temas-match">
            <span className="curso-temas-match-label">
              Temas encontrados ({curso.temasCoincidentes.length}):
            </span>
            <div className="curso-temas-match-lista">
              {curso.temasCoincidentes.map((tema) => (
                <Link
                  key={tema.id}
                  to={`/cursos/${curso.id}/${tema.slug}`}
                  className="curso-tema-item-link"
                >
                  <span className="curso-tema-item-titulo">
                    {tema.titulo || tema.nombre}
                  </span>
                  {autenticado && Boolean(tema.completado) && (
                    <span className="curso-tema-item-check">Completado</span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="curso-card-bottom">
        <span className="curso-cant-temas">
          <BookOpen size={15} aria-hidden="true" />
          <span>
            {curso.totalTemas} {curso.totalTemas === 1 ? "tema" : "temas"}
          </span>
        </span>
        <Link to={`/cursos/${curso.id}`} className="curso-btn-explorar">
          <span>Ver Temario</span>
        </Link>
      </div>
    </article>
  );
}

export default function CatalogoCursos() {
  const { user } = useContext(UserContext);
  const apiUrl = import.meta.env.VITE_API_URL;

  const [cursos, setCursos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");

  useEffect(() => {
    if (!apiUrl) {
      setCargando(false);
      return undefined;
    }

    const controller = new AbortController();
    const headers = user?.token
      ? { Authorization: `Bearer ${user.token}` }
      : {};

    const obtenerCatalogo = async () => {
      try {
        const res = await fetch(`${apiUrl}/cursos/listar`, {
          headers,
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Error al consultar el catálogo");
        }
        const listaCursos = await res.json();
        const base = Array.isArray(listaCursos) ? listaCursos : [];

        const cursosConTemas = await Promise.all(
          base.map((curso) =>
            cargarTemasDeCurso(curso, apiUrl, headers, controller.signal)
          )
        );

        setCursos(cursosConTemas);
      } catch (err) {
        if (err?.name !== "AbortError") {
          console.error("Error al obtener los cursos:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      }
    };

    void obtenerCatalogo();

    return () => {
      controller.abort();
    };
  }, [apiUrl, user?.token]);

  useEffect(() => {
    if (!user?.token) {
      setFiltroEstado("todos");
    }
  }, [user?.token]);

  const cursosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda.trim());
    return cursos
      .map((curso) => enriquecerCursoParaFiltro(curso, termino))
      .filter((curso) => coincideFiltroCurso(curso, filtroEstado, termino));
  }, [cursos, busqueda, filtroEstado]);

  const limpiarFiltros = () => {
    setBusqueda("");
    setFiltroEstado("todos");
  };

  if (cargando) {
    return (
      <div className="catalogo-container">
        <div className="skeleton-header animate-pulse" />
        <div className="catalogo-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton-card animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const hayFiltrosActivos = busqueda.trim() !== "" || filtroEstado !== "todos";
  const autenticado = Boolean(user?.token);

  return (
    <div className="catalogo-container">
      <header className="catalogo-header">
        <h1 className="catalogo-titulo">Explora los Cursos</h1>
        <p className="catalogo-subtitulo">
          Domina las matemáticas paso a paso. Elige un curso para ver su
          temario.
        </p>
      </header>

      <section className="catalogo-controles" aria-label="Filtrar cursos">
        <div className="catalogo-buscador-box">
          <Search size={18} className="catalogo-buscador-icono" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="¿Qué deseas aprender hoy?"
            className="catalogo-buscador-input"
            aria-label="Buscar cursos o temas"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda("")}
              className="catalogo-buscador-limpiar"
              aria-label="Limpiar búsqueda"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {autenticado && (
          <div
            className="catalogo-filtros-estado"
            aria-label="Filtrar por estado"
          >
            <button
              type="button"
              className={`filtro-pill ${
                filtroEstado === "todos" ? "activo" : ""
              }`}
              onClick={() => setFiltroEstado("todos")}
            >
              Todos
            </button>
            <button
              type="button"
              className={`filtro-pill ${
                filtroEstado === "pendientes" ? "activo" : ""
              }`}
              onClick={() => setFiltroEstado("pendientes")}
            >
              <Clock size={14} />
              <span>Pendientes</span>
            </button>
            <button
              type="button"
              className={`filtro-pill ${
                filtroEstado === "completados" ? "activo" : ""
              }`}
              onClick={() => setFiltroEstado("completados")}
            >
              <CheckCircle2 size={14} />
              <span>Completados</span>
            </button>
          </div>
        )}
      </section>

      {hayFiltrosActivos && (
        <div className="catalogo-resultados-meta">
          <span>
            Mostrando <strong>{cursosFiltrados.length}</strong> de{" "}
            {cursos.length} {cursos.length === 1 ? "curso" : "cursos"}
          </span>
          <button
            type="button"
            onClick={limpiarFiltros}
            className="catalogo-reset-link"
          >
            Restablecer filtros
          </button>
        </div>
      )}

      {cursosFiltrados.length === 0 ? (
        <div className="catalogo-vacio">
          <BookOpen size={36} className="catalogo-vacio-icono" />
          <h3>No encontramos cursos con ese criterio</h3>
          <p>Prueba con otra palabra clave o quita los filtros activos.</p>
          {hayFiltrosActivos && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="curso-btn-explorar"
            >
              Ver todos los cursos
            </button>
          )}
        </div>
      ) : (
        <div className="catalogo-grid">
          {cursosFiltrados.map((curso) => (
            <TarjetaCursoCatalogo
              key={curso.id}
              curso={curso}
              autenticado={autenticado}
            />
          ))}
        </div>
      )}
    </div>
  );
}