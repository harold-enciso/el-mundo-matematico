import { Link } from "react-router-dom";
import { useState, useEffect, useContext, useMemo } from "react";
import { Search, X, CheckCircle2, Clock, BookOpen } from "lucide-react";
import { UserContext } from "../../context/UserContext";
import "./CatalogoCursos.css";
import "./Cursos.css";

export default function CatalogoCursos() {
  const { user } = useContext(UserContext);

  const [cursos, setCursos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos"); // "todos" | "pendientes" | "completados"

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL;
    const cursosUrl = `${apiUrl}/cursos/listar`;
    const headers = user?.token
      ? { Authorization: `Bearer ${user.token}` }
      : {};

    fetch(cursosUrl, { headers })
      .then((res) => {
        if (!res.ok) throw new Error("Error al consultar el catálogo");
        return res.json();
      })
      .then(async (listaCursos) => {
        const base = Array.isArray(listaCursos) ? listaCursos : [];

        // Trae en paralelo el detalle de cada curso (incluye temas, slugs y progreso del usuario)
        const cursosConTemas = await Promise.all(
          base.map(async (curso) => {
            if (Array.isArray(curso.temas) && curso.temas.length > 0) {
              return curso;
            }
            try {
              const resDetalle = await fetch(`${apiUrl}/cursos/${curso.id}`, {
                headers,
              });
              if (!resDetalle.ok) return { ...curso, temas: [] };
              const detalle = await resDetalle.json();
              return {
                ...curso,
                temas: detalle.temas || detalle.lista_temas || [],
              };
            } catch {
              return { ...curso, temas: [] };
            }
          })
        );

        setCursos(cursosConTemas);
        setCargando(false);
      })
      .catch((err) => {
        console.error("Error al obtener los cursos:", err);
        setCargando(false);
      });
  }, [user?.token]);

  useEffect(() => {
    if (!user?.token) {
      setFiltroEstado("todos");
    }
  }, [user?.token]);

  const normalizar = (texto = "") =>
    String(texto)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const cursosFiltrados = useMemo(() => {
    const termino = normalizar(busqueda.trim());

    return cursos
      .map((curso) => {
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
              normalizar(t.titulo || t.nombre || "").includes(termino)
            )
          : [];

        return {
          ...curso,
          totalTemas,
          estaCompletado,
          completadosEnCurso,
          temasCoincidentes,
        };
      })
      .filter((curso) => {
        if (filtroEstado === "completados" && !curso.estaCompletado) return false;
        if (filtroEstado === "pendientes" && curso.estaCompletado) return false;

        if (!termino) return true;

        const coincideNombre = normalizar(curso.nombre).includes(termino);
        const coincideDesc = normalizar(curso.descripcion).includes(termino);
        const coincideTema = curso.temasCoincidentes.length > 0;

        return coincideNombre || coincideDesc || coincideTema;
      });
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

  return (
    <div className="catalogo-container">
      <header className="catalogo-header">
        <h1 className="catalogo-titulo">Catálogo de Cursos</h1>
        <p className="catalogo-subtitulo">
          Explora nuestras materias disponibles y selecciona una para ver su temario completo.
        </p>
      </header>

      {/* BARRA DE BÚSQUEDA Y FILTROS */}
      <section className="catalogo-controles" aria-label="Filtrar cursos">
        <div className="catalogo-buscador-box">
          <Search size={18} className="catalogo-buscador-icono" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar curso o tema (ej. Álgebra, exponentes, ecuaciones...)"
            className="catalogo-buscador-input"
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

        {user?.token && (
          <div className="catalogo-filtros-estado" role="group" aria-label="Filtrar por estado">
            <button
              type="button"
              className={`filtro-pill ${filtroEstado === "todos" ? "activo" : ""}`}
              onClick={() => setFiltroEstado("todos")}
            >
              Todos
            </button>
            <button
              type="button"
              className={`filtro-pill ${filtroEstado === "pendientes" ? "activo" : ""}`}
              onClick={() => setFiltroEstado("pendientes")}
            >
              <Clock size={14} />
              <span>Pendientes</span>
            </button>
            <button
              type="button"
              className={`filtro-pill ${filtroEstado === "completados" ? "activo" : ""}`}
              onClick={() => setFiltroEstado("completados")}
            >
              <CheckCircle2 size={14} />
              <span>Completados</span>
            </button>
          </div>
        )}
      </section>

      {/* CONTADOR DE RESULTADOS */}
      {hayFiltrosActivos && (
        <div className="catalogo-resultados-meta">
          <span>
            Mostrando <strong>{cursosFiltrados.length}</strong> de {cursos.length}{" "}
            {cursos.length === 1 ? "curso" : "cursos"}
          </span>
          <button type="button" onClick={limpiarFiltros} className="catalogo-reset-link">
            Restablecer filtros
          </button>
        </div>
      )}

      {/* GRILLA DE CURSOS O ESTADO VACÍO */}
      {cursosFiltrados.length === 0 ? (
        <div className="catalogo-vacio">
          <BookOpen size={36} className="catalogo-vacio-icono" />
          <h3>No encontramos cursos con ese criterio</h3>
          <p>Prueba con otra palabra clave o quita los filtros activos.</p>
          {hayFiltrosActivos && (
            <button type="button" onClick={limpiarFiltros} className="curso-btn-explorar">
              Ver todos los cursos
            </button>
          )}
        </div>
      ) : (
        <div className="catalogo-grid">
          {cursosFiltrados.map((curso) => (
            <article key={curso.id} className="curso-card">
              <div>
                <div className="curso-card-top">
                  <span className="curso-icono">{curso.icono_url}</span>
                  <h2 className="curso-nombre">{curso.nombre}</h2>
                  {user?.token && curso.estaCompletado && (
                    <span className="curso-badge-completado" title="Curso completado">
                      <CheckCircle2 size={14} />
                      <span>Completado</span>
                    </span>
                  )}
                </div>

                <p className="curso-descripcion">{curso.descripcion}</p>

                {/* Lista clicable de temas encontrados durante la búsqueda */}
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
                          {user?.token && Boolean(tema.completado) && (
                            <span className="curso-tema-item-check">
                              Completado
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="curso-card-bottom">
                <span className="curso-cant-temas">
                  📚 {curso.totalTemas} {curso.totalTemas === 1 ? "tema" : "temas"}
                </span>
                <Link to={`/cursos/${curso.id}`} className="curso-btn-explorar">
                  Ver Temario →
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}