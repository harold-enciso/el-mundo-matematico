import { useParams, Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useContext, useRef } from "react";
import { FileDown, Loader2, Lock } from "lucide-react";
import "./TemaContenido.css";
import "./Cursos.css";
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";
import { useModal } from "../../context/useModal";
import { RenderizadorBloques } from "../../components/modulos/RenderizadorBloques";
import { descargarElementoComoPdf } from "../../utils/exportarPdf";

function renderEtiquetaBotonCompletar(guardandoProgreso, completado) {
  if (guardandoProgreso) {
    return <span>Guardando...</span>;
  }
  if (completado) {
    return (
      <>
        <span className="texto-estado-normal">✓ Tema completado</span>
        <span className="texto-estado-hover">✕ Desmarcar</span>
      </>
    );
  }
  return <span>✓ Marcar como completado</span>;
}

function CajaCierreLeccion({
  esUsuarioAutenticado,
  completado,
  guardandoProgreso,
  rutaActualEncoded,
  onToggleCompletado,
}) {
  if (!esUsuarioAutenticado) {
    return (
      <div className="leccion-completar-box invitado">
        <div className="leccion-completar-texto">
          <h3>¿Quieres guardar tu avance y descargar guías en PDF?</h3>
          <p>
            Crea una cuenta gratuita o inicia sesión para marcar temas
            completados, retomar donde lo dejaste y descargar las lecciones en
            PDF.
          </p>
        </div>

        <div className="leccion-auth-btns">
          <Link
            to={`/register?redirect=${rutaActualEncoded}`}
            className="btn-leccion-register"
          >
            Regístrate gratis
          </Link>
          <Link
            to={`/login?redirect=${rutaActualEncoded}`}
            className="btn-leccion-login"
          >
            Inicia sesión
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="leccion-completar-box">
      <div className="leccion-completar-texto">
        <h3>
          {completado ? "¡Lección completada!" : "¿Terminaste este tema?"}
        </h3>
        <p>
          {completado
            ? "Tu avance quedó registrado en tu historial de estudio."
            : "Márcalo como completado para actualizar el progreso de tu curso."}
        </p>
      </div>

      <button
        type="button"
        disabled={guardandoProgreso}
        onClick={() => {
          void onToggleCompletado();
        }}
        className={`btn-completar-tema ${completado ? "completado" : ""}`}
      >
        {renderEtiquetaBotonCompletar(guardandoProgreso, completado)}
      </button>
    </div>
  );
}

function NavegacionTemas({ cursoId, temaAnterior, temaSiguiente }) {
  return (
    <div className="leccion-navegacion-btns">
      {temaAnterior ? (
        <Link
          to={`/cursos/${cursoId}/${temaAnterior.slug}`}
          className="btn-nav-tema anterior"
        >
          <span className="nav-tema-dir">← Tema anterior</span>
          <span className="nav-tema-nombre">{temaAnterior.titulo}</span>
        </Link>
      ) : (
        <div />
      )}

      {temaSiguiente ? (
        <Link
          to={`/cursos/${cursoId}/${temaSiguiente.slug}`}
          className="btn-nav-tema siguiente"
        >
          <span className="nav-tema-dir">Siguiente tema →</span>
          <span className="nav-tema-nombre">{temaSiguiente.titulo}</span>
        </Link>
      ) : (
        <Link to={`/cursos/${cursoId}`} className="btn-nav-tema siguiente">
          <span className="nav-tema-dir">Fin del curso 🎉</span>
          <span className="nav-tema-nombre">Volver al temario</span>
        </Link>
      )}
    </div>
  );
}

export default function TemaContenido() {
  const { cursoId, temaSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();
  const apiUrl = import.meta.env.VITE_API_URL;
  const pdfHojaRef = useRef(null);

  const [tema, setTema] = useState(null);
  const [bloques, setBloques] = useState([]);
  const [temaAnterior, setTemaAnterior] = useState(null);
  const [temaSiguiente, setTemaSiguiente] = useState(null);
  const [completado, setCompletado] = useState(false);
  const [guardandoProgreso, setGuardandoProgreso] = useState(false);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [cargando, setCargando] = useState(true);

  const rutaActual = `/cursos/${cursoId}/${temaSlug}`;
  const rutaActualEncoded = encodeURIComponent(rutaActual);
  const esUsuarioAutenticado = Boolean(user?.token);

  useEffect(() => {
    if (!apiUrl || !cursoId || !temaSlug) {
      setCargando(false);
      return undefined;
    }

    const controller = new AbortController();
    setCargando(true);
    setCompletado(false);
    window.scrollTo({ top: 0, behavior: "smooth" });

    const cargarLeccion = async () => {
      try {
        const res = await fetch(`${apiUrl}/cursos/${cursoId}/temas/${temaSlug}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("Tema no encontrado");
        }
        const data = await res.json();
        setTema(data.tema);
        setBloques(data.bloques || []);
        setTemaAnterior(data.tema_anterior || null);
        setTemaSiguiente(data.tema_siguiente || null);
      } catch (err) {
        if (err?.name !== "AbortError") {
          console.error("Error al cargar la lección:", err);
          setTema(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      }
    };

    void cargarLeccion();

    return () => {
      controller.abort();
    };
  }, [apiUrl, cursoId, temaSlug]);

  useEffect(() => {
    if (!apiUrl || !cursoId || !tema?.id || !user?.token) {
      setCompletado(false);
      return undefined;
    }

    const controller = new AbortController();

    const registrarVisita = async () => {
      try {
        const res = await fetch(
          `${apiUrl}/progreso/visitar/${cursoId}/${tema.id}`,
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        setCompletado(Boolean(data?.completado));
      } catch (err) {
        if (err?.name !== "AbortError") {
          // Ignorar fallo silencioso al registrar visita
        }
      }
    };

    void registrarVisita();

    return () => {
      controller.abort();
    };
  }, [apiUrl, cursoId, tema?.id, user?.token]);

  useEffect(() => {
    if (!exportandoPdf || !tema) return undefined;

    let cancelado = false;

    const generar = async () => {
      try {
        await descargarElementoComoPdf(
          pdfHojaRef.current,
          `${tema.titulo}_El_Mundo_Matematico`
        );
      } catch (err) {
        console.error("Error generando PDF del tema:", err);
        if (!cancelado) {
          showToast("No se pudo descargar el PDF de la lección", "error");
        }
      } finally {
        if (!cancelado) {
          setExportandoPdf(false);
        }
      }
    };

    void generar();

    return () => {
      cancelado = true;
    };
  }, [exportandoPdf, tema, showToast]);

  const handleToggleCompletado = async () => {
    if (!apiUrl || !tema?.id || !user?.token || guardandoProgreso) return;

    setGuardandoProgreso(true);
    try {
      const res = await fetch(
        `${apiUrl}/progreso/completar/${cursoId}/${tema.id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        }
      );
      if (!res.ok) {
        throw new Error("No se pudo actualizar el progreso");
      }
      const data = await res.json();
      setCompletado(Boolean(data.completado));
    } catch {
      showToast("Error al guardar tu progreso", "error");
    } finally {
      setGuardandoProgreso(false);
    }
  };

  const handleExportarPdf = () => {
    if (!tema || exportandoPdf) return;

    if (!esUsuarioAutenticado) {
      showModal({
        title: "Función exclusiva para usuarios registrados",
        message:
          "Crea una cuenta gratuita o inicia sesión para descargar esta lección en PDF y guardar tu progreso de estudio.",
        onConfirm: () => {
          void navigate(`/register?redirect=${rutaActualEncoded}`);
        },
      });
      return;
    }

    setExportandoPdf(true);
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

  if (!tema) {
    return (
      <div className="tema-no-encontrado">
        <p>El tema solicitado no existe.</p>
        <Link to={`/cursos/${cursoId}`} className="btn-volver-curso">
          ← Volver al curso
        </Link>
      </div>
    );
  }

  return (
    <div className="tema-pagina-container">
      <nav className="breadcrumb-leccion">
        <Link to={`/cursos/${cursoId}`} className="btn-volver-curso">
          ← Volver al curso
        </Link>

        <div className="breadcrumb-leccion-acciones">
          {esUsuarioAutenticado && completado && (
            <span className="badge-tema-completado">✓ Completado</span>
          )}
          <button
            type="button"
            className={`btn-exportar-pdf ${
              esUsuarioAutenticado ? "" : "restringido"
            }`}
            onClick={handleExportarPdf}
            disabled={exportandoPdf}
            title={
              esUsuarioAutenticado
                ? "Descargar esta lección en PDF"
                : "Inicia sesión o regístrate gratis para descargar en PDF"
            }
          >
            {exportandoPdf ? (
              <>
                <Loader2 size={16} className="girando-pdf" />
                <span>Generando PDF...</span>
              </>
            ) : (
              <>
                {esUsuarioAutenticado ? (
                  <FileDown size={16} />
                ) : (
                  <Lock size={15} />
                )}
                <span>Exportar PDF</span>
              </>
            )}
          </button>
        </div>
      </nav>

      <header className="tema-header">
        <h1 className="tema-titulo">{tema.titulo}</h1>
        <p className="tema-descripcion">{tema.descripcion}</p>
      </header>

      <main>
        <RenderizadorBloques bloques={bloques} />
      </main>

      <footer className="leccion-footer-acciones">
        <CajaCierreLeccion
          esUsuarioAutenticado={esUsuarioAutenticado}
          completado={completado}
          guardandoProgreso={guardandoProgreso}
          rutaActualEncoded={rutaActualEncoded}
          onToggleCompletado={handleToggleCompletado}
        />

        <NavegacionTemas
          cursoId={cursoId}
          temaAnterior={temaAnterior}
          temaSiguiente={temaSiguiente}
        />
      </footer>

      {exportandoPdf && (
        <div className="pdf-offscreen-host" aria-hidden="true">
          <div ref={pdfHojaRef} className="pdf-guia-hoja">
            <div className="tema-print-membrete">
              <span>El Mundo Matemático</span>
              <span>Guía de Estudio</span>
            </div>

            <div className="tema-header">
              <h1 className="tema-titulo">{tema.titulo}</h1>
              {tema.descripcion && (
                <p className="tema-descripcion">{tema.descripcion}</p>
              )}
            </div>

            <RenderizadorBloques bloques={bloques} />
          </div>
        </div>
      )}
    </div>
  );
}