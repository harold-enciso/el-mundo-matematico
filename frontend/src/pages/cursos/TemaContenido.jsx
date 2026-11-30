import { useParams, Link } from "react-router-dom";
import { useState, useEffect, useContext } from "react";
import "./TemaContenido.css";
import "./Cursos.css";
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";

// Importación de componentes reutilizables
import { TextoModulo } from "../../components/modulos/TextoModulo";
import { CalloutModulo } from "../../components/modulos/CalloutModulo";
import { FormulaModulo } from "../../components/modulos/FormulaModulo";
import { EjemploResueltoModulo } from "../../components/modulos/EjemploResueltoModulo";
import { CuestionarioModulo } from "../../components/modulos/CuestionarioModulo";
import { GraficoModulo } from "../../components/modulos/GraficoModulo";

export default function TemaContenido() {
  const { cursoId, temaSlug } = useParams();
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const apiUrl = import.meta.env.VITE_API_URL;

  const [tema, setTema] = useState(null);
  const [bloques, setBloques] = useState([]);
  const [temaAnterior, setTemaAnterior] = useState(null);
  const [temaSiguiente, setTemaSiguiente] = useState(null);
  const [completado, setCompletado] = useState(false);
  const [guardandoProgreso, setGuardandoProgreso] = useState(false);
  const [cargando, setCargando] = useState(true);

  const rutaActualEncoded = encodeURIComponent(`/cursos/${cursoId}/${temaSlug}`);

  // 1. Cargar contenido del tema + enlaces anterior/siguiente
  useEffect(() => {
    setCargando(true);
    setCompletado(false);
    window.scrollTo({ top: 0, behavior: "smooth" });

    fetch(`${apiUrl}/cursos/${cursoId}/temas/${temaSlug}`)
      .then((res) => {
        if (!res.ok) throw new Error("Tema no encontrado");
        return res.json();
      })
      .then((data) => {
        setTema(data.tema);
        setBloques(data.bloques || []);
        setTemaAnterior(data.tema_anterior || null);
        setTemaSiguiente(data.tema_siguiente || null);
        setCargando(false);
      })
      .catch((err) => {
        console.error("Error al cargar la lección:", err);
        setTema(null);
        setCargando(false);
      });
  }, [apiUrl, cursoId, temaSlug]);

  // 2. Registrar visita en BD únicamente si hay sesión iniciada
  useEffect(() => {
    if (!tema?.id || !user?.token) {
      setCompletado(false);
      return;
    }

    fetch(`${apiUrl}/progreso/visitar/${cursoId}/${tema.id}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setCompletado(Boolean(data.completado));
      })
      .catch(() => {});
  }, [apiUrl, cursoId, tema?.id, user?.token]);

  // 3. Marcar o desmarcar tema como completado (solo usuarios autenticados)
  const handleToggleCompletado = () => {
    if (!tema?.id || !user?.token || guardandoProgreso) return;

    setGuardandoProgreso(true);
    fetch(`${apiUrl}/progreso/completar/${cursoId}/${tema.id}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo actualizar el progreso");
        return res.json();
      })
      .then((data) => {
        setCompletado(Boolean(data.completado));
      })
      .catch(() => {
        showToast("Error al guardar tu progreso", "error");
      })
      .finally(() => setGuardandoProgreso(false));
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
        {user?.token && completado && (
          <span className="badge-tema-completado">✓ Completado</span>
        )}
      </nav>

      <header className="tema-header">
        <h1 className="tema-titulo">{tema.titulo}</h1>
        <p className="tema-descripcion">{tema.descripcion}</p>
      </header>

      <main className="tema-bloques-lista">
        {bloques.map((bloque) => {
          const propsModulo = { id: bloque.id, ...bloque.contenido };
          switch (bloque.tipo) {
            case "texto":
              return <TextoModulo key={bloque.id} {...propsModulo} />;
            case "callout":
              return <CalloutModulo key={bloque.id} {...propsModulo} />;
            case "formula":
              return <FormulaModulo key={bloque.id} {...propsModulo} />;
            case "ejemplo_resuelto":
              return <EjemploResueltoModulo key={bloque.id} {...propsModulo} />;
            case "cuestionario":
              return <CuestionarioModulo key={bloque.id} {...propsModulo} />;
            case "grafico":
              return <GraficoModulo key={bloque.id} {...propsModulo} />;
            default:
              return null;
          }
        })}
      </main>

      {/* Cierre de lección: Progreso (o invitación a registro) + Navegación */}
      <footer className="leccion-footer-acciones">
        {user?.token ? (
          <div className="leccion-completar-box">
            <div className="leccion-completar-texto">
              <h3>{completado ? "¡Lección completada!" : "¿Terminaste este tema?"}</h3>
              <p>
                {completado
                  ? "Tu avance quedó registrado en tu historial de estudio."
                  : "Márcalo como completado para actualizar el progreso de tu curso."}
              </p>
            </div>

            <button
              type="button"
              disabled={guardandoProgreso}
              onClick={handleToggleCompletado}
              className={`btn-completar-tema ${completado ? "completado" : ""}`}
            >
              {guardandoProgreso ? (
                "Guardando..."
              ) : completado ? (
                <>
                  <span className="texto-estado-normal">✓ Tema completado</span>
                  <span className="texto-estado-hover">✕ Desmarcar</span>
                </>
              ) : (
                "✓ Marcar como completado"
              )}
            </button>
          </div>
        ) : (
          <div className="leccion-completar-box invitado">
            <div className="leccion-completar-texto">
              <h3>¿Quieres guardar tu avance?</h3>
              <p>
                Crea una cuenta gratuita o inicia sesión para marcar temas completados y retomar donde lo dejaste.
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
        )}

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
      </footer>
    </div>
  );
}