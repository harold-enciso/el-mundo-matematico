import { useParams, Link } from "react-router-dom";
import "./CursoTemas.css";
import { useState, useEffect, useContext } from "react";
import "./Cursos.css";
import { UserContext } from "../../context/UserContext";

export default function CursoTemas() {
  const { cursoId } = useParams();
  const { user } = useContext(UserContext);
  const apiUrl = import.meta.env.VITE_API_URL;

  const [curso, setCurso] = useState(null);
  const [temas, setTemas] = useState([]);
  const [completadosIds, setCompletadosIds] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    fetch(`${apiUrl}/cursos/${cursoId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Curso no encontrado");
        return res.json();
      })
      .then((data) => {
        setCurso(data.curso);
        setTemas(data.temas || []);
        setCargando(false);
      })
      .catch((err) => {
        console.error("Error al cargar temario:", err);
        setCargando(false);
      });
  }, [apiUrl, cursoId]);

  useEffect(() => {
    if (!user?.token) {
      setCompletadosIds([]);
      return;
    }

    fetch(`${apiUrl}/progreso/curso/${cursoId}`, {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.temas_completados) {
          setCompletadosIds(data.temas_completados);
        }
      })
      .catch(() => {});
  }, [apiUrl, cursoId, user?.token]);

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

  if (!curso) {
    return (
      <div className="curso-no-encontrado-box">
        <h2>Curso no encontrado</h2>
        <p>El curso especificado en la URL no existe en el sistema.</p>
        <Link to="/cursos" className="btn-volver-catalogo">
          ← Volver al Catálogo
        </Link>
      </div>
    );
  }

  const totalTemas = temas.length;
  const totalCompletados = temas.filter((t) => completadosIds.includes(t.id)).length;
  const porcentajeCurso =
    totalTemas > 0 ? Math.round((totalCompletados / totalTemas) * 100) : 0;

  return (
    <div className="curso-temas-container">
      <div className="breadcrumb">
        <Link to="/cursos" className="breadcrumb-link">
          ← Volver al Catálogo de Cursos
        </Link>
      </div>

      <header className="curso-header-banner">
        <div className="curso-header-main">
          <span className="curso-header-icono">{curso.icono_url}</span>
          <div className="curso-header-info">
            <h1 className="curso-header-titulo">{curso.nombre}</h1>
            <p className="curso-header-descripcion">{curso.descripcion}</p>

            {user?.token && totalTemas > 0 && (
              <div className="curso-progreso-wrapper">
                <div className="curso-progreso-meta">
                  <span>
                    Progreso: {totalCompletados} de {totalTemas} temas
                  </span>
                  <strong>{porcentajeCurso}%</strong>
                </div>
                <div className="curso-progreso-barra">
                  <div
                    className="curso-progreso-relleno"
                    style={{ width: `${porcentajeCurso}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="curso-header-badge">
          {totalTemas} {totalTemas === 1 ? "Tema" : "Temas"} en total
        </div>
      </header>

      <section className="temas-lista-seccion">
        <h2 className="temario-subtitulo">Temas del curso</h2>

        <div className="temas-grid">
          {temas.map((tema, index) => {
            const estaCompletado = completadosIds.includes(tema.id);
            return (
              <div
                key={tema.id}
                className={`tema-item-card ${estaCompletado ? "completado" : ""}`}
              >
                <div className={`tema-numero ${estaCompletado ? "completado" : ""}`}>
                  {estaCompletado ? "✓" : String(index + 1).padStart(2, "0")}
                </div>

                <div className="tema-info-content">
                  <div className="tema-titulo-fila">
                    <h3 className="tema-item-titulo">{tema.titulo}</h3>
                    {estaCompletado && (
                      <span className="tema-check-label">Completado</span>
                    )}
                  </div>
                  <p className="tema-item-descripcion">{tema.descripcion}</p>
                  <span className="tema-duracion-tag">
                    ⏱️ {tema.duracion_estimada}
                  </span>
                </div>

                <div className="tema-accion">
                  <Link
                    to={`/cursos/${curso.id}/${tema.slug}`}
                    className={`btn-iniciar-leccion ${estaCompletado ? "repasar" : ""}`}
                  >
                    {estaCompletado ? "Repasar" : "Estudiar"}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}