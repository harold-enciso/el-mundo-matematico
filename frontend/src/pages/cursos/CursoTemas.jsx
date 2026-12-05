import { useParams, Link } from "react-router-dom";
import { useState, useEffect, useContext, useRef } from "react";
import { FileDown, Loader2, Clock, Check, ArrowLeft } from "lucide-react";
import "./CursoTemas.css";
import "./Cursos.css";
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";
import { RenderizadorBloques } from "../../components/modulos/RenderizadorBloques";
import { IconoCurso } from "../../components/common/IconoCurso";
import { descargarElementoComoPdf } from "../../utils/exportarPdf";

export default function CursoTemas() {
  const { cursoId } = useParams();
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const apiUrl = import.meta.env.VITE_API_URL;
  const pdfCursoRef = useRef(null);

  const [curso, setCurso] = useState(null);
  const [temas, setTemas] = useState([]);
  const [completadosIds, setCompletadosIds] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [preparandoPdf, setPreparandoPdf] = useState(false);
  const [temasConBloques, setTemasConBloques] = useState([]);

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

  useEffect(() => {
    if (temasConBloques.length === 0 || !curso) return;

    let cancelado = false;

    const generar = async () => {
      try {
        await descargarElementoComoPdf(
          pdfCursoRef.current,
          `Curso_${curso.nombre}_El_Mundo_Matematico`
        );
      } catch (err) {
        console.error("Error generando PDF del curso:", err);
        if (!cancelado) {
          showToast("No se pudo descargar el PDF del curso completo", "error");
        }
      } finally {
        if (!cancelado) {
          setTemasConBloques([]);
          setPreparandoPdf(false);
        }
      }
    };

    generar();

    return () => {
      cancelado = true;
    };
  }, [temasConBloques, curso, showToast]);

  const handleExportarCursoPdf = async () => {
    if (!curso || temas.length === 0 || preparandoPdf) return;

    setPreparandoPdf(true);
    try {
      const respuestas = await Promise.all(
        temas.map(async (tema) => {
          const res = await fetch(`${apiUrl}/cursos/${cursoId}/temas/${tema.slug}`);
          if (!res.ok) throw new Error(`Error al cargar el tema ${tema.titulo}`);
          const data = await res.json();
          return {
            ...tema,
            bloques: data.bloques || [],
          };
        })
      );

      setTemasConBloques(respuestas);
    } catch (err) {
      console.error("Error obteniendo temas para el PDF:", err);
      showToast("No se pudieron cargar los temas del curso", "error");
      setPreparandoPdf(false);
    }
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

  if (!curso) {
    return (
      <div className="curso-no-encontrado-box">
        <h2>Curso no encontrado</h2>
        <p>El curso especificado en la URL no existe en el sistema.</p>
        <Link to="/cursos" className="btn-volver-catalogo">
          <ArrowLeft size={15} />
          <span>Volver a los Cursos</span>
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
          <ArrowLeft size={15} />
          <span>Volver a los Cursos</span>
        </Link>
      </div>

      <header className="curso-header-banner">
        <div className="curso-header-main">
          <span className="curso-header-icono">
            <IconoCurso valor={curso.icono_url} size={36} />
          </span>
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

        <div className="curso-header-acciones">
          <div className="curso-header-badge">
            {totalTemas} {totalTemas === 1 ? "tema" : "temas"}
          </div>

          {totalTemas > 0 && (
            <button
              type="button"
              className="btn-exportar-curso-pdf"
              onClick={handleExportarCursoPdf}
              disabled={preparandoPdf}
              title="Descargar todo el curso completo en un solo PDF"
            >
              {preparandoPdf ? (
                <>
                  <Loader2 size={16} className="girando-icono" />
                  <span>Generando PDF...</span>
                </>
              ) : (
                <>
                  <FileDown size={16} />
                  <span>Exportar Curso PDF</span>
                </>
              )}
            </button>
          )}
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
                  {estaCompletado ? (
                    <Check size={18} strokeWidth={2.6} />
                  ) : (
                    String(index + 1).padStart(2, "0")
                  )}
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
                    <Clock size={13} aria-hidden="true" />
                    <span>{tema.duracion_estimada}</span>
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

      {temasConBloques.length > 0 && (
        <div className="pdf-offscreen-host" aria-hidden="true">
          <div ref={pdfCursoRef} className="pdf-guia-hoja">
            <div className="curso-print-portada">
              <div className="curso-print-marca">El Mundo Matemático · Guía de Estudio</div>
              <h1 className="curso-print-titulo">{curso.nombre}</h1>
              {curso.descripcion && (
                <p className="curso-print-descripcion">{curso.descripcion}</p>
              )}
              <div className="curso-print-meta">
                Contenido completo ({temasConBloques.length}{" "}
                {temasConBloques.length === 1 ? "tema" : "temas"})
              </div>
            </div>

            {temasConBloques.map((temaItem, idx) => (
              <article
                key={`print-${temaItem.id}`}
                className={`curso-print-tema-bloque ${idx > 0 ? "con-salto-pagina" : ""}`}
              >
                <div className="curso-print-tema-header">
                  <span className="curso-print-tema-indice">
                    Tema {String(idx + 1).padStart(2, "0")}
                    {temaItem.duracion_estimada ? ` · ${temaItem.duracion_estimada}` : ""}
                  </span>
                  <h2>{temaItem.titulo}</h2>
                  {temaItem.descripcion && <p>{temaItem.descripcion}</p>}
                </div>

                <RenderizadorBloques bloques={temaItem.bloques} />
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}