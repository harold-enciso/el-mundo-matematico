import { useState, useEffect, useContext } from "react";
import { Link } from "react-router-dom";
import { UserContext } from "../../../../context/UserContext";
import "./MiProgreso.css";

export default function MiProgreso() {
  const { user } = useContext(UserContext);
  const apiUrl = import.meta.env.VITE_API_URL;

  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!user?.token) {
      setCargando(false);
      return;
    }

    fetch(`${apiUrl}/progreso/resumen`, {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Error al cargar progreso");
        return res.json();
      })
      .then((data) => {
        setResumen(data);
      })
      .catch((err) => {
        console.error("Error en MiProgreso:", err);
      })
      .finally(() => {
        setCargando(false);
      });
  }, [apiUrl, user?.token]);

  if (cargando) {
    return (
      <section className="tarjeta-progreso">
        <h1 className="titulo-seccion">Mi Progreso</h1>
        <div className="bloque-vacio">
          <p>Cargando tu historial de aprendizaje...</p>
        </div>
      </section>
    );
  }

  const sinActividad =
    !resumen ||
    (resumen.total_temas_completados === 0 &&
      resumen.cursos_iniciados === 0 &&
      !resumen.continuar);

  if (sinActividad) {
    return (
      <section className="tarjeta-progreso">
        <h1 className="titulo-seccion">Mi Progreso</h1>
        <p className="descripcion-seccion">
          Aquí podrás ver los cursos teóricos que has completado y tus temas guardados.
        </p>

        <div className="bloque-vacio">
          <span className="icono-estado">📚</span>
          <h3>Aún no has iniciado ningún curso</h3>
          <p>Explora el catálogo gratuito para comenzar a aprender.</p>
          <Link to="/cursos" className="btn-progreso-primario">
            Explorar Cursos →
          </Link>
        </div>
      </section>
    );
  }

  const {
    total_temas_completados,
    total_temas_plataforma,
    cursos_iniciados,
    cursos_completados,
    continuar,
    cursos,
  } = resumen;

  return (
    <section className="tarjeta-progreso">
      <h1 className="titulo-seccion">Mi Progreso</h1>
      <p className="descripcion-seccion">
        Retoma tu última lección o revisa tu avance por materia.
      </p>

      {/* 1. CONTINUAR DONDE LO DEJASTE */}
      {continuar && (
        <div className="continuar-card">
          <div className="continuar-info">
            <span className="continuar-badge">▶ Continuar donde lo dejaste</span>
            <div className="continuar-curso-linea">
              <span>{continuar.curso_icono}</span>
              <span>{continuar.curso_nombre}</span>
            </div>
            <h2 className="continuar-tema-titulo">{continuar.tema_titulo}</h2>

            <div className="continuar-barra-box">
              <div className="continuar-barra-track">
                <div
                  className="continuar-barra-fill"
                  style={{ width: `${continuar.progreso_curso_porcentaje}%` }}
                />
              </div>
              <span>{continuar.progreso_curso_porcentaje}% del curso</span>
            </div>
          </div>

          <Link
            to={`/cursos/${continuar.curso_id}/${continuar.tema_slug}`}
            className="btn-continuar-leccion"
          >
            Continuar lección →
          </Link>
        </div>
      )}

      {/* 2. MÉTRICAS RÁPIDAS */}
      <div className="progreso-stats-grid">
        <div className="stat-box">
          <span className="stat-valor">
            {total_temas_completados}{" "}
            <small>/ {total_temas_plataforma}</small>
          </span>
          <span className="stat-etiqueta">Temas completados</span>
        </div>

        <div className="stat-box">
          <span className="stat-valor">{cursos_iniciados}</span>
          <span className="stat-etiqueta">Cursos en marcha</span>
        </div>

        <div className="stat-box">
          <span className="stat-valor">{cursos_completados}</span>
          <span className="stat-etiqueta">Cursos completados</span>
        </div>
      </div>

      {/* 3. AVANCE POR CURSO */}
      <div className="progreso-cursos-seccion">
        <h2 className="progreso-subtitulo">Avance por Curso</h2>
        <div className="progreso-cursos-lista">
          {cursos.map((c) => (
            <div key={c.curso_id} className="progreso-curso-item">
              <div className="progreso-curso-header">
                <div className="progreso-curso-nombre">
                  <span className="progreso-curso-icono">{c.icono_url}</span>
                  <div>
                    <h3>{c.nombre}</h3>
                    <small>
                      {c.temas_completados} de {c.total_temas} temas completados
                    </small>
                  </div>
                </div>

                <div className="progreso-curso-acciones">
                  <span className="progreso-porcentaje-tag">{c.porcentaje}%</span>
                  <Link
                    to={`/cursos/${c.curso_id}`}
                    className="btn-ir-temario"
                  >
                    {c.temas_completados > 0 ? "Continuar" : "Empezar"}
                  </Link>
                </div>
              </div>

              <div className="progreso-barra-track">
                <div
                  className="progreso-barra-fill"
                  style={{ width: `${c.porcentaje}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}