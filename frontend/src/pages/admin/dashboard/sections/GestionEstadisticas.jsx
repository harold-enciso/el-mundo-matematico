import { useState, useEffect, useContext, useCallback } from "react";
import {
  Users,
  UserCheck,
  Activity,
  BookOpenCheck,
  Globe,
  Clock,
  RefreshCw,
  TrendingUp,
  Layers,
  Gamepad2,
  Trophy,
} from "lucide-react";
import { UserContext } from "../../../../context/UserContext";
import { IconoCurso } from "../../../../components/common/IconoCurso";
import "./GestionEstadisticas.css";

const ZONA_HORARIA_APP = "America/Lima";

const NOMBRES_JUEGOS = {
  sudoku: "Sudoku Matemático",
  "domino-fracciones": "Dominó de Fracciones",
  pentomino: "Pentominó",
};

function parsearFechaUtc(fechaIso) {
  if (!fechaIso) return null;
  const texto = String(fechaIso).trim().replace(" ", "T");
  const tieneZona = /([zZ]|[+-]\d{2}:?\d{2})$/.test(texto);
  const isoNormalizado = tieneZona ? texto : `${texto}Z`;
  const fecha = new Date(isoNormalizado);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function formatearTiempoRelativo(fechaIso, textoVacio = "Sin registro") {
  const fecha = parsearFechaUtc(fechaIso);
  if (!fecha) return textoVacio;

  const diffSeg = Math.max(0, Math.floor((Date.now() - fecha.getTime()) / 1000));
  if (diffSeg < 60) return "Hace unos segundos";

  const diffMin = Math.floor(diffSeg / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;

  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return `Hace ${diffHoras} h`;

  const diffDias = Math.floor(diffHoras / 24);
  if (diffDias < 30) return `Hace ${diffDias} d`;

  return fecha.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: ZONA_HORARIA_APP,
  });
}

function formatearFechaExacta(fechaIso) {
  const fecha = parsearFechaUtc(fechaIso);
  if (!fecha) return "—";
  return fecha.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: ZONA_HORARIA_APP,
  });
}

function formatearDuracion(segundos) {
  const total = Math.max(0, Math.round(Number(segundos) || 0));
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  return `${minutos}:${String(resto).padStart(2, "0")}`;
}

function obtenerNombreJuego(juegoId) {
  if (!juegoId) return "Juego";
  return NOMBRES_JUEGOS[juegoId] || juegoId;
}

function obtenerClaseTasa(tasa) {
  if (tasa >= 60) return "alta";
  if (tasa >= 30) return "media";
  return "baja";
}

function obtenerNombreUsuario(usuario) {
  const nombreCompleto = [usuario?.first_name, usuario?.last_name]
    .filter(Boolean)
    .join(" ");
  if (nombreCompleto) return nombreCompleto;
  if (usuario?.username) return usuario.username;
  return usuario?.email?.split("@")[0] || "Usuario";
}

function SeccionEstadisticasJuegos({ juegos }) {
  const resumen = juegos?.resumen ?? {
    total_partidas: 0,
    jugadores_unicos: 0,
    juegos_activos: 0,
    partidas_7d: 0,
  };
  const porJuego = Array.isArray(juegos?.por_juego) ? juegos.por_juego : [];
  const topPuntajes = Array.isArray(juegos?.top_puntajes)
    ? juegos.top_puntajes
    : [];
  const maxPartidas = Math.max(...porJuego.map((item) => item.partidas), 1);

  return (
    <>
      <section className="stats-dos-columnas">
        <article className="stats-panel-card">
          <div className="panel-card-header">
            <Gamepad2 size={18} className="icono-morado" />
            <h2>Actividad por Juego</h2>
          </div>

          <div className="juegos-mini-kpi-grid">
            <div className="juegos-mini-kpi">
              <span>Partidas guardadas</span>
              <strong>{resumen.total_partidas}</strong>
            </div>
            <div className="juegos-mini-kpi">
              <span>Jugadores únicos</span>
              <strong>{resumen.jugadores_unicos}</strong>
            </div>
            <div className="juegos-mini-kpi">
              <span>Últimos 7 días</span>
              <strong>{resumen.partidas_7d}</strong>
            </div>
            <div className="juegos-mini-kpi">
              <span>Juegos activos</span>
              <strong>{resumen.juegos_activos}</strong>
            </div>
          </div>

          {porJuego.length === 0 ? (
            <p className="stats-vacio">
              Aún no hay partidas guardadas en la base de datos.
            </p>
          ) : (
            <div className="lista-barras">
              {porJuego.map((item) => {
                const ancho = Math.round((item.partidas / maxPartidas) * 100);
                return (
                  <div key={item.juego_id} className="barra-item">
                    <div className="barra-top">
                      <span className="barra-nombre">
                        {obtenerNombreJuego(item.juego_id)}
                      </span>
                      <span className="barra-numeros">
                        <strong>{item.partidas}</strong>{" "}
                        {item.partidas === 1 ? "partida" : "partidas"} ·{" "}
                        {item.jugadores_unicos}{" "}
                        {item.jugadores_unicos === 1 ? "jugador" : "jugadores"} ·{" "}
                        prom. {item.promedio_puntaje.toLocaleString("es-PE")} pts
                        · {formatearDuracion(item.promedio_tiempo_segundos)}
                      </span>
                    </div>
                    <div className="barra-track">
                      <div
                        className="barra-fill juegos"
                        style={{ width: `${ancho}%` }}
                        title={`Mejor puntaje: ${item.mejor_puntaje.toLocaleString("es-PE")} pts`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="stats-panel-card">
          <div className="panel-card-header">
            <Trophy size={18} className="icono-morado" />
            <h2>Mejores Marcas Globales</h2>
          </div>

          {topPuntajes.length === 0 ? (
            <p className="stats-vacio">Sin récords registrados todavía.</p>
          ) : (
            <div className="stats-tabla-wrap">
              <table className="stats-tabla">
                <thead>
                  <tr>
                    <th>Jugador</th>
                    <th>Juego</th>
                    <th>Puntaje</th>
                    <th>Tiempo</th>
                  </tr>
                </thead>
                <tbody>
                  {topPuntajes.map((marca) => (
                    <tr key={marca.id}>
                      <td>
                        <div className="usuario-celda">
                          <strong>{obtenerNombreUsuario(marca.usuario)}</strong>
                          <span>{marca.dificultad}</span>
                        </div>
                      </td>
                      <td>
                        <span className="badge-juego">
                          {obtenerNombreJuego(marca.juego_id)}
                        </span>
                      </td>
                      <td className="td-principal">
                        {marca.puntaje.toLocaleString("es-PE")} pts
                      </td>
                      <td className="td-secundario">
                        {formatearDuracion(marca.tiempo_segundos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>
    </>
  );
}

export default function GestionEstadisticas() {
  const { user } = useContext(UserContext);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargarMetricas = useCallback(() => {
    if (!user?.token) return;
    setCargando(true);
    setError("");

    const apiUrl = import.meta.env.VITE_API_URL;
    fetch(`${apiUrl}/stats/resumen`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudieron obtener las métricas");
        return res.json();
      })
      .then((data) => {
        setDatos(data);
        setCargando(false);
      })
      .catch((err) => {
        console.error(err);
        setError("Ocurrió un error al cargar las métricas de la plataforma.");
        setCargando(false);
      });
  }, [user?.token]);

  useEffect(() => {
    cargarMetricas();
  }, [cargarMetricas]);

  if (cargando && !datos) {
    return (
      <div className="stats-admin-contenedor">
        <div className="stats-loading">Cargando analítica de la plataforma...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="stats-admin-contenedor">
        <div className="stats-error-box">
          <p>{error}</p>
          <button
            type="button"
            className="btn-refrescar-stats"
            onClick={cargarMetricas}
          >
            <RefreshCw size={15} />
            <span>Reintentar</span>
          </button>
        </div>
      </div>
    );
  }

  if (!datos) return null;

  const {
    usuarios,
    estudio,
    cursos,
    temas_populares,
    paises,
    ultimas_conexiones,
    juegos,
  } = datos;
  const pctVerificados =
    usuarios.total > 0
      ? Math.round((usuarios.verificados / usuarios.total) * 100)
      : 0;
  const maxVisitasCurso = Math.max(...cursos.map((c) => c.visitas), 1);
  const maxUsuariosPais = Math.max(...paises.map((p) => p.cantidad), 1);

  return (
    <div className="stats-admin-contenedor">
      {/* CABECERA */}
      <header className="stats-admin-header">
        <div>
          <h1 className="stats-admin-titulo">Analítica y Métricas</h1>
          <p className="stats-admin-subtitulo">
            Actividad de estudiantes, juegos interactivos, últimas conexiones y
            rendimiento del contenido educativo.
          </p>
        </div>
        <button
          type="button"
          className="btn-refrescar-stats"
          onClick={cargarMetricas}
          disabled={cargando}
        >
          <RefreshCw size={15} className={cargando ? "girando" : ""} />
          <span>Actualizar</span>
        </button>
      </header>

      {/* TARJETAS KPI PRINCIPALES */}
      <section className="stats-kpi-grid">
        <article className="stats-kpi-card">
          <div className="kpi-icon-wrap morado">
            <Users size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Usuarios Registrados</span>
            <strong className="kpi-valor">{usuarios.total}</strong>
            <span className="kpi-detalle">
              +{usuarios.nuevos_30d} en los últimos 30 días
            </span>
          </div>
        </article>

        <article className="stats-kpi-card">
          <div className="kpi-icon-wrap verde">
            <UserCheck size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Cuentas Verificadas</span>
            <strong className="kpi-valor">
              {usuarios.verificados}{" "}
              <small className="kpi-porcentaje">({pctVerificados}%)</small>
            </strong>
            <span className="kpi-detalle">
              {usuarios.no_verificados} pendientes de verificar
            </span>
          </div>
        </article>

        <article className="stats-kpi-card">
          <div className="kpi-icon-wrap azul">
            <Activity size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Activos (Últimos 7 días)</span>
            <strong className="kpi-valor">{usuarios.activos_7d}</strong>
            <span className="kpi-detalle">
              {usuarios.activos_24h} hoy · {usuarios.activos_30d} este mes
            </span>
          </div>
        </article>

        <article className="stats-kpi-card">
          <div className="kpi-icon-wrap ambar">
            <BookOpenCheck size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Temas Completados</span>
            <strong className="kpi-valor">{estudio.total_temas_completados}</strong>
            <span className="kpi-detalle">
              de {estudio.total_visitas_temas} lecturas abiertas
            </span>
          </div>
        </article>
      </section>

      {/* ESTADÍSTICAS DE JUEGOS */}
      <SeccionEstadisticasJuegos juegos={juegos} />

      {/* FILA MEDIA: CURSOS + PAÍSES */}
      <section className="stats-dos-columnas">
        <article className="stats-panel-card">
          <div className="panel-card-header">
            <Layers size={18} className="icono-morado" />
            <h2>Actividad por Curso</h2>
          </div>

          {cursos.length === 0 ? (
            <p className="stats-vacio">Aún no hay cursos registrados.</p>
          ) : (
            <div className="lista-barras">
              {cursos.map((curso) => {
                const anchoVisitas = Math.round(
                  (curso.visitas / maxVisitasCurso) * 100
                );
                const anchoCompletados = Math.round(
                  (curso.completados / maxVisitasCurso) * 100
                );
                return (
                  <div key={curso.curso_id} className="barra-item">
                    <div className="barra-top">
                      <span className="barra-nombre">
                        <span className="barra-curso-icono">
                          <IconoCurso valor={curso.icono_url} size={14} />
                        </span>
                        <span>{curso.nombre}</span>
                      </span>
                      <span className="barra-numeros">
                        <strong>{curso.completados}</strong> completados /{" "}
                        {curso.visitas} visitas
                      </span>
                    </div>
                    <div className="barra-track">
                      <div
                        className="barra-fill visitas"
                        style={{ width: `${anchoVisitas}%` }}
                        title={`Visitas: ${curso.visitas}`}
                      />
                      <div
                        className="barra-fill completados"
                        style={{ width: `${anchoCompletados}%` }}
                        title={`Completados: ${curso.completados}`}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="leyenda-barras">
                <span>
                  <i className="punto morado" /> Temas abiertos
                </span>
                <span>
                  <i className="punto verde" /> Temas completados
                </span>
              </div>
            </div>
          )}
        </article>

        <article className="stats-panel-card">
          <div className="panel-card-header">
            <Globe size={18} className="icono-morado" />
            <h2>Estudiantes por País</h2>
          </div>

          {paises.length === 0 ? (
            <p className="stats-vacio">Sin datos de ubicación todavía.</p>
          ) : (
            <div className="lista-barras">
              {paises.map((item) => {
                const ancho = Math.round((item.cantidad / maxUsuariosPais) * 100);
                return (
                  <div key={item.pais} className="barra-item">
                    <div className="barra-top">
                      <span className="barra-nombre">{item.pais}</span>
                      <span className="barra-numeros">
                        <strong>{item.cantidad}</strong>{" "}
                        {item.cantidad === 1 ? "usuario" : "usuarios"}
                      </span>
                    </div>
                    <div className="barra-track">
                      <div
                        className="barra-fill visitas"
                        style={{ width: `${ancho}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>

      {/* TEMAS MÁS VISITADOS */}
      <section className="stats-panel-card">
        <div className="panel-card-header">
          <TrendingUp size={18} className="icono-morado" />
          <h2>Temas más Visitados y Tasa de Finalización</h2>
        </div>

        <div className="stats-tabla-wrap">
          <table className="stats-tabla">
            <thead>
              <tr>
                <th>Tema</th>
                <th>Curso</th>
                <th>Lecturas</th>
                <th>Completados</th>
                <th>Finalización</th>
              </tr>
            </thead>
            <tbody>
              {temas_populares.map((tema) => (
                <tr key={tema.tema_id}>
                  <td className="td-principal">{tema.titulo}</td>
                  <td>{tema.curso_nombre}</td>
                  <td>{tema.visitas}</td>
                  <td>{tema.completados}</td>
                  <td>
                    <span
                      className={`badge-tasa ${obtenerClaseTasa(
                        tema.tasa_completado
                      )}`}
                    >
                      {tema.tasa_completado}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ÚLTIMAS CONEXIONES */}
      <section className="stats-panel-card">
        <div className="panel-card-header">
          <Clock size={18} className="icono-morado" />
          <h2>Últimas Conexiones de Usuarios</h2>
        </div>

        <div className="stats-tabla-wrap">
          <table className="stats-tabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>País</th>
                <th>Estado</th>
                <th>Registro</th>
                <th>Última conexión</th>
                <th>Última actividad</th>
              </tr>
            </thead>
            <tbody>
              {ultimas_conexiones.map((u) => {
                const actividad = u.ultima_actividad;
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="usuario-celda">
                        <strong>{obtenerNombreUsuario(u)}</strong>
                        <span>{u.email}</span>
                      </div>
                    </td>
                    <td>{u.country || "—"}</td>
                    <td>
                      <span
                        className={`badge-estado-user ${
                          u.verified ? "verificado" : "pendiente"
                        }`}
                      >
                        {u.verified ? "Verificado" : "Sin verificar"}
                      </span>
                    </td>
                    <td className="td-secundario">
                      {formatearFechaExacta(u.created_at)}
                    </td>
                    <td>
                      <div className="conexion-celda">
                        <strong
                          className={u.last_login ? "activo" : "sin-registro"}
                        >
                          {formatearTiempoRelativo(u.last_login)}
                        </strong>
                        {u.last_login && (
                          <span>{formatearFechaExacta(u.last_login)}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="conexion-celda">
                        <strong
                          className={
                            actividad?.fecha ? "estudio" : "sin-registro"
                          }
                        >
                          {formatearTiempoRelativo(
                            actividad?.fecha,
                            "Sin actividad"
                          )}
                        </strong>
                        {actividad && (
                          <span
                            className="actividad-detalle"
                            title={`${actividad.tema_titulo} (${actividad.curso_nombre})`}
                          >
                            {actividad.tema_titulo} · {actividad.curso_nombre}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}