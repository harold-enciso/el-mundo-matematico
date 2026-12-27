import { useState, useEffect, useContext } from "react";
import { Link } from "react-router-dom";
import {
  Rocket,
  BookOpen,
  Gamepad2,
  FileDown,
  Kanban,
  CheckCircle2,
  Grid3X3,
  Divide,
  Shapes,
  ArrowRight,
  Sparkles,
  Trophy,
  ChevronDown,
  Hammer,
} from "lucide-react";
import { UserContext } from "../context/UserContext";
import { IconoCurso } from "../components/common/IconoCurso";
import Seo from "../components/common/Seo";
import "./Home.css";

const JUEGOS_DESTACADOS = [
  {
    id: "sudoku",
    titulo: "Sudoku Matemático",
    categoria: "Lógica",
    ruta: "/juegos/sudoku",
    Icono: Grid3X3,
    descripcion:
      "Resuelve cuadrículas 9×9 por deducción pura con niveles de dificultad, modo notas, pistas y ranking de mejores tiempos.",
  },
  {
    id: "domino-fracciones",
    titulo: "Dominó de Fracciones",
    categoria: "Aritmética",
    ruta: "/juegos/domino-fracciones",
    Icono: Divide,
    descripcion:
      "Conecta fichas equivalentes emparejando representaciones gráficas y numéricas de fracciones para dominar su equivalencia.",
  },
  {
    id: "pentomino",
    titulo: "Pentominó",
    categoria: "Geometría",
    ruta: "/juegos/pentomino",
    Icono: Shapes,
    descripcion:
      "Encaja las 12 piezas geométricas de cinco cuadrados unitarios desarrollando tu visión espacial y razonamiento de simetría.",
  },
];

const CARACTERISTICAS_PLATAFORMA = [
  {
    Icono: BookOpen,
    titulo: "Lecciones Interactivas Paso a Paso",
    descripcion:
      "Teoría estructurada con notación matemática clara, ejemplos resueltos desplegables, gráficos y cuestionarios de práctica inmediata.",
  },
  {
    Icono: Gamepad2,
    titulo: "Entrenamiento con Juegos de Ingenio",
    descripcion:
      "Refuerza lógica, fracciones y geometría espacial con desafíos interactivos que registran tus mejores puntajes.",
  },
  {
    Icono: FileDown,
    titulo: "Guías de Estudio Exportables en PDF",
    descripcion:
      "Con tu cuenta gratuita descarga cualquier lección individual o el temario completo de un curso en formato PDF limpio.",
  },
  {
    Icono: Kanban,
    titulo: "Tablero Kanban y Seguimiento",
    descripcion:
      "Marca temas completados, visualiza tu avance porcentual por curso y organiza tus pendientes de estudio en tu tablero personal.",
  },
];

const PREGUNTAS_FRECUENTES = [
  {
    id: "faq-gratuito",
    pregunta: "¿El contenido de El Mundo Matemático es realmente gratuito?",
    respuesta:
      "Sí. Todas las lecciones teóricas, ejemplos resueltos, cuestionarios de práctica y juegos interactivos son 100 % gratuitos y accesibles desde cualquier navegador.",
  },
  {
    id: "faq-cuenta",
    pregunta: "¿Qué beneficios obtengo al crear una cuenta gratuita?",
    respuesta:
      "Al registrarte gratis desbloqueas la descarga en PDF de lecciones y cursos completos, el guardado automático de temas completados, tu tablero Kanban de estudio y el registro en la nube de tus récords en los juegos.",
  },
  {
    id: "faq-invitado",
    pregunta: "¿Puedo estudiar o jugar sin iniciar sesión?",
    respuesta:
      "Por supuesto. Como visitante puedes leer toda la teoría de los cursos, practicar con los cuestionarios de cada tema y jugar Sudoku, Dominó de Fracciones y Pentominó sin necesidad de registrarte.",
  },
  {
    id: "faq-contenido",
    pregunta: "¿Qué materias y juegos encuentro en la plataforma?",
    respuesta:
      "Contamos con cursos organizados por temas con bloques teóricos, fórmulas, gráficos y ejercicios, además de juegos de lógica, aritmética de fracciones y geometría espacial.",
  },
];

function obtenerTextoConteoTemas(totalTemas) {
  const cantidad = Number(totalTemas) || 0;
  return cantidad === 1 ? "1 tema" : `${cantidad} temas`;
}

function SeccionCursosHome({ cursos, cargandoCursos }) {
  if (cargandoCursos) {
    return (
      <div className="home-grid-cursos">
        {[1, 2, 3].map((item) => (
          <div key={item} className="home-curso-skeleton" />
        ))}
      </div>
    );
  }

  if (cursos.length === 0) {
    return (
      <div className="home-cursos-vacio">
        <p>Explora nuestro catálogo completo de cursos y lecciones interactivas.</p>
        <Link to="/cursos" className="home-btn-secundario">
          Ir al Catálogo de Cursos
        </Link>
      </div>
    );
  }

  return (
    <div className="home-grid-cursos">
      {cursos.map((curso) => (
        <article key={curso.id} className="home-card-curso">
          <div>
            <div className="home-card-curso-top">
              <span className="home-curso-icono">
                <IconoCurso valor={curso.icono_url} size={24} />
              </span>
              <h3>{curso.nombre}</h3>
            </div>
            <p className="home-card-curso-desc">{curso.descripcion}</p>
          </div>

          <div className="home-card-curso-footer">
            <span className="home-curso-meta">
              <BookOpen size={15} aria-hidden="true" />
              <span>{obtenerTextoConteoTemas(curso.total_temas)}</span>
            </span>
            <Link to={`/cursos/${curso.id}`} className="home-link-detalle">
              <span>Ver temario</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

function AcordeonPreguntasFrecuentes({ items }) {
  const [preguntaAbiertaId, setPreguntaAbiertaId] = useState(null);

  const alternarPregunta = (id) => {
    setPreguntaAbiertaId((actual) => (actual === id ? null : id));
  };

  return (
    <div className="home-faq-lista">
      {items.map((faq) => {
        const estaAbierta = preguntaAbiertaId === faq.id;
        return (
          <article
            key={faq.id}
            className={`home-faq-item ${estaAbierta ? "abierta" : ""}`}
          >
            <button
              type="button"
              className="home-faq-boton"
              aria-expanded={estaAbierta}
              onClick={() => alternarPregunta(faq.id)}
            >
              <span className="home-faq-cabecera">
                <span className="home-faq-pregunta">{faq.pregunta}</span>
                <ChevronDown
                  size={20}
                  className="home-faq-chevron"
                  aria-hidden="true"
                />
              </span>

              <span className="home-faq-panel">
                <span className="home-faq-panel-contenido">
                  {faq.respuesta}
                </span>
              </span>
            </button>
          </article>
        );
      })}
    </div>
  );
}

export default function Home() {
  const { user } = useContext(UserContext);
  const apiUrl = import.meta.env.VITE_API_URL;
  const autenticado = Boolean(user?.token);

  const [cursosDestacados, setCursosDestacados] = useState([]);
  const [cargandoCursos, setCargandoCursos] = useState(true);

  useEffect(() => {
    if (!apiUrl) {
      setCargandoCursos(false);
      return undefined;
    }

    const controller = new AbortController();

    const cargarCursos = async () => {
      try {
        const res = await fetch(`${apiUrl}/cursos/listar`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("No se pudieron cargar los cursos");
        }
        const data = await res.json();
        const lista = Array.isArray(data) ? data : [];
        setCursosDestacados(lista.slice(0, 6));
      } catch (err) {
        if (err?.name !== "AbortError") {
          setCursosDestacados([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCargandoCursos(false);
        }
      }
    };

    void cargarCursos();

    return () => {
      controller.abort();
    };
  }, [apiUrl]);

  return (
    <div className="landing-container">
      <Seo
        title="El Mundo Matemático | Cursos Interactivos y Juegos de Lógica"
        description="Aprende matemáticas gratis a tu ritmo con cursos estructurados, ejemplos paso a paso, cuestionarios interactivos, guías en PDF y juegos mentales."
      />

      {/* HERO SECTION */}
      <section className="hero-section">
        <div className="hero-contenido">
          <div className="hero-badges-row">
            <div className="hero-badge">
              <Rocket size={16} aria-hidden="true" />
              <span>Plataforma EdTech 100 % gratuita</span>
            </div>

            <div className="hero-badge-beta">
              <span className="hero-beta-dot" aria-hidden="true" />
              <Hammer size={13} aria-hidden="true" />
              <span>En construcción · Beta</span>
            </div>
          </div>

          <h1>Aprende matemáticas con teoría clara, práctica y juegos.</h1>

          <p className="hero-descripcion">
            Domina cada tema paso a paso con lecciones interactivas, ejemplos
            resueltos, cuestionarios con retroalimentación al instante, guías
            exportables en PDF y desafíos mentales.
          </p>

          <div className="hero-acciones">
            {autenticado ? (
              <>
                <Link to="/dashboard/progreso" className="home-btn-primario">
                  <Sparkles size={18} aria-hidden="true" />
                  <span>Ir a Mi Panel</span>
                </Link>
                <Link to="/cursos" className="home-btn-secundario">
                  <BookOpen size={18} aria-hidden="true" />
                  <span>Explorar Cursos</span>
                </Link>
              </>
            ) : (
              <>
                <Link to="/cursos" className="home-btn-primario">
                  <BookOpen size={18} aria-hidden="true" />
                  <span>Explorar Cursos Gratis</span>
                </Link>
                <Link to="/register" className="home-btn-secundario">
                  <Rocket size={18} aria-hidden="true" />
                  <span>Crear Cuenta Gratuita</span>
                </Link>
              </>
            )}
          </div>

          <div className="hero-checks">
            <span>
              <CheckCircle2 size={15} aria-hidden="true" />
              Teoría y juegos libres sin registro
            </span>
            <span>
              <CheckCircle2 size={15} aria-hidden="true" />
              Guías PDF y seguimiento con cuenta gratis
            </span>
          </div>
        </div>

        <div className="hero-visual" aria-label="Vista previa de la plataforma">
          <article className="hero-preview-card">
            <div className="preview-card-header">
              <span className="preview-pill morado">Lección Interactiva</span>
              <span className="preview-meta">Teoría + Práctica</span>
            </div>
            <p className="preview-titulo">
              Ecuaciones lineales: despeje paso a paso
            </p>
            <div className="preview-formula-box">
              <span>2x + 5 = 11</span>
              <span className="preview-resultado">x = 3</span>
            </div>
          </article>

          <div className="hero-preview-row">
            <article className="hero-preview-card compacto">
              <div className="preview-mini-icon verde">
                <FileDown size={18} aria-hidden="true" />
              </div>
              <div>
                <p className="preview-mini-titulo">Exportación PDF</p>
                <span className="preview-mini-sub">
                  Lecciones y temarios listos para imprimir
                </span>
              </div>
            </article>

            <article className="hero-preview-card compacto">
              <div className="preview-mini-icon dorado">
                <Trophy size={18} aria-hidden="true" />
              </div>
              <div>
                <p className="preview-mini-titulo">Juegos de Ingenio</p>
                <span className="preview-mini-sub">
                  Sudoku, Fracciones y Pentominó
                </span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* CURSOS REALES DE LA PLATAFORMA */}
      <section className="home-seccion">
        <div className="home-seccion-header">
          <div>
            <span className="home-seccion-kicker">Temarios Estructurados</span>
            <h2>Explora Nuestros Cursos</h2>
            <p className="home-subtitulo">
              Cada curso está organizado en temas con explicaciones, fórmulas,
              ejemplos resueltos y cuestionarios de práctica.
            </p>
          </div>
          <Link to="/cursos" className="home-btn-ver-todo">
            <span>Ver todos los cursos</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <SeccionCursosHome
          cursos={cursosDestacados}
          cargandoCursos={cargandoCursos}
        />
      </section>

      {/* JUEGOS INTERACTIVOS */}
      <section className="home-seccion">
        <div className="home-seccion-header">
          <div>
            <span className="home-seccion-kicker">Aprendizaje Lúdico</span>
            <h2>Entrena tu Mente Jugando</h2>
            <p className="home-subtitulo">
              Pon a prueba tu lógica, agilidad numérica y visión espacial con
              nuestros juegos matemáticos interactivos.
            </p>
          </div>
          <Link to="/juegos" className="home-btn-ver-todo">
            <span>Ir a la sala de juegos</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="home-grid-juegos">
          {JUEGOS_DESTACADOS.map((juego) => {
            const IconoJuego = juego.Icono;
            return (
              <article key={juego.id} className="home-card-juego">
                <div>
                  <div className="home-card-juego-top">
                    <span className="home-juego-icono">
                      <IconoJuego size={24} aria-hidden="true" />
                    </span>
                    <span className="home-juego-categoria">
                      {juego.categoria}
                    </span>
                  </div>
                  <h3>{juego.titulo}</h3>
                  <p>{juego.descripcion}</p>
                </div>

                <Link to={juego.ruta} className="home-btn-jugar">
                  <Gamepad2 size={16} aria-hidden="true" />
                  <span>Jugar ahora</span>
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* CARACTERÍSTICAS REALES */}
      <section className="home-seccion">
        <div className="home-seccion-centro">
          <span className="home-seccion-kicker">Herramientas de Estudio</span>
          <h2>Todo lo que necesitas para dominar cada tema</h2>
        </div>

        <div className="home-grid-features">
          {CARACTERISTICAS_PLATAFORMA.map((item) => {
            const IconoFeature = item.Icono;
            return (
              <article key={item.titulo} className="home-card-feature">
                <span className="home-feature-icono">
                  <IconoFeature size={22} aria-hidden="true" />
                </span>
                <h3>{item.titulo}</h3>
                <p>{item.descripcion}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* COMPARATIVA VISITANTE VS CUENTA GRATUITA */}
      <section className="home-seccion">
        <div className="home-seccion-centro">
          <span className="home-seccion-kicker">Acceso Abierto</span>
          <h2>Estudia libremente o crea tu cuenta gratis para guardar todo</h2>
        </div>

        <div className="home-comparativa-grid">
          <div className="home-columna-plan">
            <div>
              <span className="home-plan-tag">Sin registro</span>
              <h3>Acceso Visitante</h3>
              <ul className="home-plan-lista">
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Lectura completa de toda la teoría y ejemplos</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Cuestionarios interactivos en cada lección</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Acceso libre a Sudoku, Dominó y Pentominó</span>
                </li>
                <li className="inactivo">
                  <span>Exportación de lecciones y cursos en PDF</span>
                </li>
                <li className="inactivo">
                  <span>Progreso sincronizado y tablero Kanban</span>
                </li>
              </ul>
            </div>

            <Link to="/cursos" className="home-btn-secundario completo">
              Explorar como Visitante
            </Link>
          </div>

          <div className="home-columna-plan destacada">
            <div>
              <span className="home-plan-tag verde">100 % Gratis</span>
              <h3>Con Cuenta Gratuita</h3>
              <ul className="home-plan-lista">
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Todo el contenido y juegos del acceso visitante</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Descarga en PDF de lecciones y cursos completos</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Seguimiento de temas completados y avance por curso</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Tablero Kanban personal para organizar tus metas</span>
                </li>
                <li>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Récords de juegos guardados en tu perfil</span>
                </li>
              </ul>
            </div>

            <Link
              to={autenticado ? "/dashboard/progreso" : "/register"}
              className="home-btn-primario completo"
            >
              {autenticado ? "Ir a Mi Panel" : "Crear Cuenta Gratuita"}
            </Link>
          </div>
        </div>
      </section>

      {/* PREGUNTAS FRECUENTES */}
      <section className="home-seccion">
        <div className="home-seccion-centro">
          <span className="home-seccion-kicker">Dudas Comunes</span>
          <h2>Preguntas Frecuentes</h2>
        </div>

        <AcordeonPreguntasFrecuentes items={PREGUNTAS_FRECUENTES} />
      </section>

      {/* CTA FINAL */}
      <section className="home-cta-banner">
        <h2>¿Listo para empezar tu siguiente lección?</h2>
        <p>
          Explora los cursos disponibles o crea tu cuenta gratuita para llevar
          el control de tu progreso y descargar tus guías en PDF.
        </p>
        <div className="home-cta-acciones">
          <Link to="/cursos" className="home-btn-primario grande">
            <BookOpen size={19} aria-hidden="true" />
            <span>Ver Catálogo de Cursos</span>
          </Link>
          {!autenticado && (
            <Link to="/register" className="home-btn-secundario grande">
              <span>Registrarme Gratis</span>
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}