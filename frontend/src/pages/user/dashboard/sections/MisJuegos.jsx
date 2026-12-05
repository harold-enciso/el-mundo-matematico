import { useState, useEffect, useContext, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Gamepad2,
  Trophy,
  Clock,
  Grid3X3,
  Divide,
  Shapes,
  Trash2,
  Sparkles,
  Play,
} from "lucide-react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import "./MisJuegos.css";

const CATALOGO_JUEGOS = [
  {
    id: "sudoku",
    nombre: "Sudoku Matemático",
    categoria: "Lógica",
    ruta: "/juegos/sudoku",
    Icono: Grid3X3,
  },
  {
    id: "domino-fracciones",
    nombre: "Dominó de Fracciones",
    categoria: "Aritmética",
    ruta: "/juegos/domino-fracciones",
    Icono: Divide,
  },
  {
    id: "pentomino",
    nombre: "Pentominó",
    categoria: "Geometría",
    ruta: "/juegos/pentomino",
    Icono: Shapes,
  },
];

const NOMBRES_JUEGO_MAP = Object.fromEntries(
  CATALOGO_JUEGOS.map((j) => [j.id, j.nombre])
);

const ETIQUETAS_DIFICULTAD = {
  facil: "Fácil",
  medio: "Medio",
  dificil: "Difícil",
  normal: "Normal",
};

function formatearTiempo(segundosTotales) {
  const total = Math.max(0, Number(segundosTotales) || 0);
  const mins = Math.floor(total / 60);
  const segs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(segs).padStart(2, "0")}`;
}

function formatearFecha(isoString) {
  if (!isoString) return "—";
  try {
    return new Date(isoString).toLocaleString("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function formatearDificultad(clave) {
  if (!clave) return "Estándar";
  return ETIQUETAS_DIFICULTAD[clave.toLowerCase()] || clave;
}

export default function MisJuegos() {
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();
  const apiUrl = import.meta.env.VITE_API_URL;

  const [dashboardData, setDashboardData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [filtroJuego, setFiltroJuego] = useState("todos");

  const cargarDashboardJuegos = useCallback(() => {
    if (!user?.token) {
      setCargando(false);
      return;
    }

    fetch(`${apiUrl}/juegos/dashboard`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Error al cargar estadísticas de juegos");
        return res.json();
      })
      .then((data) => {
        setDashboardData(data);
      })
      .catch(() => {
        showToast("No se pudo cargar tu historial de juegos", "error");
      })
      .finally(() => {
        setCargando(false);
      });
  }, [apiUrl, user?.token, showToast]);

  useEffect(() => {
    cargarDashboardJuegos();
  }, [cargarDashboardJuegos]);

  const eliminarRegistro = useCallback(
    (puntajeId) => {
      if (!user?.token) return;

      fetch(`${apiUrl}/juegos/puntajes/${puntajeId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${user.token}` },
      })
        .then((res) => {
          if (!res.ok) throw new Error("No se pudo eliminar");
          showToast("Marca eliminada de tu historial", "info");
          cargarDashboardJuegos();
        })
        .catch(() => {
          showToast("Error al eliminar la marca", "error");
        });
    },
    [apiUrl, user?.token, showToast, cargarDashboardJuegos]
  );

  const solicitarEliminarRegistro = (item) => {
    const nombreJuego = NOMBRES_JUEGO_MAP[item.juego_id] || item.juego_id;
    showModal({
      title: "Eliminar marca guardada",
      message: `¿Deseas eliminar tu puntaje de ${item.puntaje} pts en ${nombreJuego}? Esta acción liberará un espacio en tu historial.`,
      onConfirm: () => eliminarRegistro(item.id),
    });
  };

  const historialFiltrado = useMemo(() => {
    const lista = dashboardData?.historial || [];
    if (filtroJuego === "todos") return lista;
    return lista.filter((item) => item.juego_id === filtroJuego);
  }, [dashboardData?.historial, filtroJuego]);

  if (cargando) {
    return (
      <section className="tarjeta-mis-juegos">
        <h1 className="titulo-seccion">Mis Juegos</h1>
        <div className="bloque-vacio">
          <p>Cargando tus récords y estadísticas de juego...</p>
        </div>
      </section>
    );
  }

  const totalPartidas = dashboardData?.total_partidas_guardadas || 0;
  const juegosProbados = dashboardData?.juegos_probados || 0;
  const puntajeAcumulado = dashboardData?.puntaje_acumulado_top || 0;
  const mejorMarca = dashboardData?.mejor_marca_global || null;
  const limiteSlots = dashboardData?.limite_slots || 3;
  const statsPorJuego = dashboardData?.por_juego || {};

  return (
    <section className="tarjeta-mis-juegos">
      <div className="mis-juegos-header-top">
        <div>
          <h1 className="titulo-seccion">Mis Juegos</h1>
          <p className="descripcion-seccion">
            Consulta tus récords personales, tiempos más rápidos e historial de partidas guardadas.
          </p>
        </div>

        <Link to="/juegos" className="btn-explorar-juegos">
          <Gamepad2 size={17} />
          <span>Ir al Catálogo</span>
        </Link>
      </div>

      {/* 1. MÉTRICAS GENERALES */}
      <div className="juegos-kpi-grid">
        <div className="juego-kpi-box">
          <span className="juego-kpi-valor">
            {juegosProbados} <small>/ {CATALOGO_JUEGOS.length}</small>
          </span>
          <span className="juego-kpi-etiqueta">Juegos con récord</span>
        </div>

        <div className="juego-kpi-box destacado">
          <span className="juego-kpi-valor">
            {mejorMarca ? `${mejorMarca.puntaje.toLocaleString("es-PE")} pts` : "—"}
          </span>
          <span className="juego-kpi-etiqueta">
            {mejorMarca
              ? `Mejor marca (${NOMBRES_JUEGO_MAP[mejorMarca.juego_id] || mejorMarca.juego_id})`
              : "Mejor marca histórica"}
          </span>
        </div>

        <div className="juego-kpi-box">
          <span className="juego-kpi-valor">
            {puntajeAcumulado.toLocaleString("es-PE")} <small>pts</small>
          </span>
          <span className="juego-kpi-etiqueta">Suma de mejores récords</span>
        </div>

        <div className="juego-kpi-box">
          <span className="juego-kpi-valor">{totalPartidas}</span>
          <span className="juego-kpi-etiqueta">Marcas guardadas</span>
        </div>
      </div>

      {/* 2. RENDIMIENTO POR JUEGO */}
      <div className="mis-juegos-bloque">
        <h2 className="mis-juegos-subtitulo">Rendimiento por Juego</h2>

        <div className="mis-juegos-cards-grid">
          {CATALOGO_JUEGOS.map((juego) => {
            const IconoComponente = juego.Icono;
            const datos = statsPorJuego[juego.id];
            const tieneMarca = Boolean(datos);

            return (
              <article
                key={juego.id}
                className={`juego-resumen-card ${tieneMarca ? "activo" : ""}`}
              >
                <div className="juego-resumen-head">
                  <div className="juego-resumen-titulo-box">
                    <span className="juego-resumen-icono">
                      <IconoComponente size={20} />
                    </span>
                    <div>
                      <h3>{juego.nombre}</h3>
                      <span className="juego-resumen-categoria">
                        {juego.categoria}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`juego-estado-pill ${
                      tieneMarca ? "completado" : "pendiente"
                    }`}
                  >
                    {tieneMarca
                      ? `${datos.partidas_guardadas}/${limiteSlots} slots`
                      : "Sin récord"}
                  </span>
                </div>

                {tieneMarca ? (
                  <div className="juego-resumen-metricas">
                    <div className="juego-metrica-fila">
                      <span>Mejor puntaje</span>
                      <strong className="texto-puntaje">
                        {datos.mejor_puntaje.toLocaleString("es-PE")} pts
                      </strong>
                    </div>
                    <div className="juego-metrica-fila">
                      <span>Tiempo récord</span>
                      <strong>{formatearTiempo(datos.mejor_tiempo_segundos)}</strong>
                    </div>
                    <div className="juego-metrica-fila">
                      <span>Nivel del récord</span>
                      <strong>{formatearDificultad(datos.dificultad_mejor)}</strong>
                    </div>
                    <div className="juego-metrica-fila">
                      <span>Promedio guardado</span>
                      <strong>{datos.promedio_puntaje.toLocaleString("es-PE")} pts</strong>
                    </div>
                  </div>
                ) : (
                  <p className="juego-resumen-vacio-texto">
                    Aún no has guardado puntajes en este desafío. Completa una partida para registrar tu primera marca.
                  </p>
                )}

                <Link to={juego.ruta} className="btn-jugar-tarjeta">
                  <Play size={14} />
                  <span>{tieneMarca ? "Superar récord" : "Jugar ahora"}</span>
                </Link>
              </article>
            );
          })}
        </div>
      </div>

      {/* 3. HISTORIAL DETALLADO DE MARCAS GUARDADAS */}
      <div className="mis-juegos-bloque">
        <div className="historial-juegos-header">
          <h2 className="mis-juegos-subtitulo">
            Historial de Marcas Guardadas ({historialFiltrado.length})
          </h2>

          <div
            className="historial-filtros-grupo"
            role="group"
            aria-label="Filtrar historial por juego"
          >
            <button
              type="button"
              className={`historial-filtro-btn ${
                filtroJuego === "todos" ? "activo" : ""
              }`}
              onClick={() => setFiltroJuego("todos")}
            >
              Todos
            </button>
            {CATALOGO_JUEGOS.map((juego) => (
              <button
                key={juego.id}
                type="button"
                className={`historial-filtro-btn ${
                  filtroJuego === juego.id ? "activo" : ""
                }`}
                onClick={() => setFiltroJuego(juego.id)}
              >
                {juego.nombre.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        {historialFiltrado.length === 0 ? (
          <div className="bloque-vacio">
            <Sparkles size={32} color="#7e22ce" style={{ marginBottom: 8 }} />
            <h3>No hay marcas registradas en esta vista</h3>
            <p>
              Juega una partida y guarda tu resultado al finalizar para verlo aquí.
            </p>
            <Link to="/juegos" className="btn-progreso-primario">
              Explorar Juegos →
            </Link>
          </div>
        ) : (
          <div className="historial-tabla-wrapper">
            <table className="historial-juegos-tabla">
              <thead>
                <tr>
                  <th>Juego</th>
                  <th>Dificultad</th>
                  <th>Puntaje</th>
                  <th>Tiempo</th>
                  <th>Errores / Pistas</th>
                  <th>Fecha</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {historialFiltrado.map((item) => (
                  <tr key={item.id}>
                    <td className="celda-juego-nombre">
                      <Trophy size={15} className="icono-trofeo-tabla" />
                      <span>
                        {NOMBRES_JUEGO_MAP[item.juego_id] || item.juego_id}
                      </span>
                    </td>
                    <td>
                      <span className="badge-dificultad-tabla">
                        {formatearDificultad(item.dificultad)}
                      </span>
                    </td>
                    <td className="celda-puntaje-tabla">
                      {item.puntaje.toLocaleString("es-PE")} pts
                    </td>
                    <td className="celda-tiempo-tabla">
                      <Clock size={13} />
                      <span>{formatearTiempo(item.tiempo_segundos)}</span>
                    </td>
                    <td className="celda-detalles-tabla">
                      {item.errores} err · {item.pistas_usadas} pistas
                    </td>
                    <td className="celda-fecha-tabla">
                      {formatearFecha(item.creado_en)}
                    </td>
                    <td className="celda-accion-tabla">
                      <button
                        type="button"
                        className="btn-eliminar-marca-tabla"
                        onClick={() => solicitarEliminarRegistro(item)}
                        title="Eliminar esta marca"
                        aria-label="Eliminar marca"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}