import { useState, useMemo, useEffect, useContext } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  X,
  Gamepad2,
  Grid3X3,
  Divide,
  Shapes,
  Trophy,
} from "lucide-react";
import { UserContext } from "../../context/UserContext";
import "./Juegos.css";

const LOCAL_RECORDS_KEY = "emm_juegos_records_locales_v1";

const CATALOGO_JUEGOS = [
  {
    id: "sudoku",
    titulo: "Sudoku Matemático",
    categoria: "Lógica",
    ruta: "/juegos/sudoku",
    Icono: Grid3X3,
    descripcion:
      "Completa la cuadrícula de 9×9 aplicando deducción pura, sin repetir números en ninguna fila, columna ni subcuadrícula.",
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
      "Encaja las 12 piezas geométricas formadas por cinco cuadrados unitarios desarrollando tu visión espacial y simetría.",
  },
];

const CATEGORIAS_FILTRO = ["Todos", "Lógica", "Aritmética", "Geometría"];

function normalizarTexto(texto = "") {
  return String(texto)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function leerRecordsLocales() {
  try {
    const crudo = localStorage.getItem(LOCAL_RECORDS_KEY);
    if (!crudo) return {};
    const parsed = JSON.parse(crudo);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function obtenerTextoRecord(resumenJuego) {
  const mejorPuntaje = Number(resumenJuego?.mejor_puntaje);
  if (!Number.isFinite(mejorPuntaje) || mejorPuntaje <= 0) {
    return "Sin récord aún";
  }
  return `Tu récord: ${mejorPuntaje.toLocaleString("es-PE")} pts`;
}

export default function Juegos() {
  const { user } = useContext(UserContext);
  const apiUrl = import.meta.env.VITE_API_URL;

  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState("Todos");
  const [resumenJuegos, setResumenJuegos] = useState(() =>
    user?.token ? {} : leerRecordsLocales()
  );

  useEffect(() => {
    if (!user?.token) {
      setResumenJuegos(leerRecordsLocales());
      return undefined;
    }

    let cancelado = false;
    fetch(`${apiUrl}/juegos/resumen`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelado && data?.resumen) {
          setResumenJuegos(data.resumen);
        }
      })
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, [apiUrl, user?.token]);

  const juegosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda.trim());

    return CATALOGO_JUEGOS.filter((juego) => {
      if (categoriaActiva !== "Todos" && juego.categoria !== categoriaActiva) {
        return false;
      }

      if (!termino) return true;

      return (
        normalizarTexto(juego.titulo).includes(termino) ||
        normalizarTexto(juego.descripcion).includes(termino) ||
        normalizarTexto(juego.categoria).includes(termino)
      );
    });
  }, [busqueda, categoriaActiva]);

  const hayFiltrosActivos =
    busqueda.trim() !== "" || categoriaActiva !== "Todos";

  const limpiarFiltros = () => {
    setBusqueda("");
    setCategoriaActiva("Todos");
  };

  return (
    <div className="juegos-catalogo-container">
      <header className="juegos-catalogo-header">
        <h1 className="juegos-catalogo-titulo">Explora los Juegos</h1>
        <p className="juegos-catalogo-subtitulo">
          Entrena tu mente jugando. Elige un desafío interactivo para poner a prueba tu ingenio.
        </p>
      </header>

      <section className="juegos-controles" aria-label="Filtrar juegos">
        <div className="juegos-buscador-box">
          <Search size={18} className="juegos-buscador-icono" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="¿Qué deseas jugar hoy?"
            className="juegos-buscador-input"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda("")}
              className="juegos-buscador-limpiar"
              aria-label="Limpiar búsqueda"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div
          className="juegos-filtros-categoria"
          role="group"
          aria-label="Filtrar por categoría"
        >
          {CATEGORIAS_FILTRO.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`juego-filtro-pill ${
                categoriaActiva === cat ? "activo" : ""
              }`}
              onClick={() => setCategoriaActiva(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {hayFiltrosActivos && (
        <div className="juegos-resultados-meta">
          <span>
            Mostrando <strong>{juegosFiltrados.length}</strong> de{" "}
            {CATALOGO_JUEGOS.length}{" "}
            {CATALOGO_JUEGOS.length === 1 ? "juego" : "juegos"}
          </span>
          <button
            type="button"
            onClick={limpiarFiltros}
            className="juegos-reset-link"
          >
            Restablecer filtros
          </button>
        </div>
      )}

      {juegosFiltrados.length === 0 ? (
        <div className="juegos-vacio">
          <Gamepad2 size={36} className="juegos-vacio-icono" />
          <h3>No encontramos juegos con ese criterio</h3>
          <p>Prueba con otra palabra clave o quita los filtros activos.</p>
          {hayFiltrosActivos && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="juego-btn-jugar"
            >
              Ver todos los juegos
            </button>
          )}
        </div>
      ) : (
        <div className="juegos-grid">
          {juegosFiltrados.map((juego) => {
            const IconoComponente = juego.Icono;
            const resumen = resumenJuegos[juego.id];
            const tieneRecord = Number(resumen?.mejor_puntaje) > 0;

            return (
              <article key={juego.id} className="juego-card">
                <div>
                  <div className="juego-card-top">
                    <span className="juego-icono">
                      <IconoComponente size={26} aria-hidden="true" />
                    </span>
                    <h2 className="juego-nombre">{juego.titulo}</h2>
                    <span className="juego-badge-categoria">
                      {juego.categoria}
                    </span>
                  </div>

                  <p className="juego-descripcion">{juego.descripcion}</p>
                </div>

                <div className="juego-card-bottom">
                  <span
                    className={`juego-meta-tag ${
                      tieneRecord ? "con-record" : ""
                    }`}
                  >
                    <Trophy size={15} aria-hidden="true" />
                    <span>{obtenerTextoRecord(resumen)}</span>
                  </span>
                  <Link to={juego.ruta} className="juego-btn-jugar">
                    <span>Jugar Ahora</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}