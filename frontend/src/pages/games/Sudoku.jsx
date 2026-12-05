import { useState, useEffect, useContext, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Grid3X3,
  Clock,
  AlertCircle,
  Lightbulb,
  Pencil,
  Eraser,
  RotateCcw,
  Pause,
  Play,
  Trophy,
  Trash2,
  Sparkles,
  LogOut,
} from "lucide-react";
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";
import { useModal } from "../../context/useModal";
import {
  DIFICULTADES_SUDOKU,
  generarPartidaSudoku,
  calcularPuntajeSudoku,
  formatearTiempo,
  evaluarMensajeGuardado,
} from "../../utils/sudokuEngine";
import GuiaSudoku from "./GuiaSudoku";
import "./Sudoku.css";

const JUEGO_ID = "sudoku";
const STORAGE_KEY = "emm_sudoku_partidas_v2";
const LOCAL_RECORDS_KEY = "emm_juegos_records_locales_v1";
const MAX_ERRORES = 3;
const MAX_PISTAS = 3;
const EXPIRACION_PARTIDA_MS = 24 * 60 * 60 * 1000;
const CLAVES_DIFICULTAD = Object.keys(DIFICULTADES_SUDOKU);
const DIGITOS_SUDOKU = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const DESCRIPCIONES_DIFICULTAD = {
  facil: {
    etiqueta: "Más pistas iniciales",
    detalle:
      "Tablero con abundantes números revelados. Ideal para calentar o practicar descarte directo por fila, columna y caja 3×3.",
  },
  medio: {
    etiqueta: "Equilibrio lógico",
    detalle:
      "Menos casillas resueltas de inicio. Requerirá combinar varias regiones y apoyarte en Notas para deducir candidatos.",
  },
  dificil: {
    etiqueta: "Pocos datos iniciales",
    detalle:
      "Pistas mínimas en el tablero. Exige cadenas de deducción profunda, análisis de pares ocultos y máxima precisión.",
  },
};

function actualizarRecordLocalJuego(juegoId, datosVictoria) {
  try {
    const crudo = localStorage.getItem(LOCAL_RECORDS_KEY);
    const actual = crudo ? JSON.parse(crudo) : {};
    const previo = actual?.[juegoId];
    const esMejor =
      !previo ||
      datosVictoria.puntaje > (previo.mejor_puntaje || 0) ||
      (datosVictoria.puntaje === previo.mejor_puntaje &&
        datosVictoria.tiempoSegundos <
          (previo.mejor_tiempo_segundos ?? Number.POSITIVE_INFINITY));

    if (esMejor) {
      actual[juegoId] = {
        mejor_puntaje: datosVictoria.puntaje,
        mejor_tiempo_segundos: datosVictoria.tiempoSegundos,
        dificultad: datosVictoria.dificultad,
        actualizado_en: new Date().toISOString(),
      };
      localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(actual));
    }
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

function crearSlotPartida(dificultadClave) {
  const generada = generarPartidaSudoku(dificultadClave);
  return {
    solucion: generada.solucion,
    inicial: generada.inicial,
    tablero: generada.tablero,
    notas: generada.notas,
    errores: 0,
    pistasUsadas: 0,
    tiempoSegundos: 0,
  };
}

function crearMapaPartidasLimpias() {
  const partidas = {};
  for (const clave of CLAVES_DIFICULTAD) {
    partidas[clave] = crearSlotPartida(clave);
  }
  return partidas;
}

function esSlotValido(slot) {
  return (
    Array.isArray(slot?.tablero) &&
    slot.tablero.length === 9 &&
    Array.isArray(slot?.solucion) &&
    slot.solucion.length === 9 &&
    Array.isArray(slot?.inicial) &&
    slot.inicial.length === 9
  );
}

function esTableroResuelto(tablero, solucion) {
  for (let f = 0; f < 9; f += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (tablero[f][c] !== solucion[f][c]) {
        return false;
      }
    }
  }
  return true;
}

function tieneProgresoEnSlot(slot) {
  if (!slot) return false;
  if (slot.errores > 0 || slot.pistasUsadas > 0) return true;

  for (let f = 0; f < 9; f += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (slot.tablero[f][c] !== slot.inicial[f][c]) {
        return true;
      }
      if (Array.isArray(slot.notas?.[f]?.[c]) && slot.notas[f][c].length > 0) {
        return true;
      }
    }
  }
  return false;
}

function reconstruirSlotGuardado(candidato, clave) {
  const valido =
    esSlotValido(candidato) &&
    (candidato.errores || 0) < MAX_ERRORES &&
    !esTableroResuelto(candidato.tablero, candidato.solucion);

  if (!valido) {
    return crearSlotPartida(clave);
  }

  return {
    solucion: candidato.solucion,
    inicial: candidato.inicial,
    tablero: candidato.tablero,
    notas:
      candidato.notas ||
      Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => [])),
    errores: candidato.errores || 0,
    pistasUsadas: candidato.pistasUsadas || 0,
    tiempoSegundos: candidato.tiempoSegundos || 0,
  };
}

function estaSesionExpirada(guardado) {
  if (!guardado) return true;
  const ultimaActividad = Number(guardado.ultimaActividad);
  if (!Number.isFinite(ultimaActividad) || ultimaActividad <= 0) {
    return true;
  }
  return Date.now() - ultimaActividad > EXPIRACION_PARTIDA_MS;
}

function cargarEstadoInicialSudoku() {
  let guardado = null;
  try {
    const crudo = localStorage.getItem(STORAGE_KEY);
    if (crudo) {
      guardado = JSON.parse(crudo);
    }
  } catch {
    guardado = null;
  }

  if (estaSesionExpirada(guardado)) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorar error de almacenamiento
    }
    return {
      dificultadActiva: "medio",
      partidas: crearMapaPartidasLimpias(),
      requiereSeleccionInicial: true,
    };
  }

  const dificultadActiva = DIFICULTADES_SUDOKU[guardado?.dificultadActiva]
    ? guardado.dificultadActiva
    : "medio";

  const partidas = {};
  for (const clave of CLAVES_DIFICULTAD) {
    partidas[clave] = reconstruirSlotGuardado(
      guardado?.partidas?.[clave],
      clave
    );
  }

  const yaEligioAntes =
    Boolean(guardado?.dificultadElegidaInicial) ||
    CLAVES_DIFICULTAD.some((clave) => tieneProgresoEnSlot(partidas[clave]));

  return {
    dificultadActiva,
    partidas,
    requiereSeleccionInicial: !yaEligioAntes,
  };
}

function guardarProgresoEnStorage({
  dificultad,
  partidasPorDificultad,
  partidaFinalizada,
}) {
  try {
    const partidasParaGuardar = {};
    for (const clave of CLAVES_DIFICULTAD) {
      const slot = partidasPorDificultad[clave];
      const reiniciarEsta = clave === dificultad && partidaFinalizada;
      partidasParaGuardar[clave] = reiniciarEsta
        ? crearSlotPartida(clave)
        : slot;
    }

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        dificultadElegidaInicial: true,
        dificultadActiva: dificultad,
        ultimaActividad: Date.now(),
        partidas: partidasParaGuardar,
      })
    );
  } catch {
    // Ignorar si el almacenamiento local está lleno
  }
}

function formatearFechaRegistro(isoString) {
  if (!isoString) return "";
  try {
    const fecha = new Date(isoString);
    return fecha.toLocaleString("es-PE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function encontrarSiguienteCeldaPendiente(tablero, solucion) {
  for (let f = 0; f < 9; f += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (tablero[f][c] !== solucion[f][c]) {
        return [f, c];
      }
    }
  }
  return null;
}

function calcularRestantesPorNumero(tablero, solucion) {
  const conteo = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 };
  for (let f = 0; f < 9; f += 1) {
    for (let c = 0; c < 9; c += 1) {
      const val = tablero[f][c];
      if (val >= 1 && val <= 9 && val === solucion[f][c]) {
        conteo[val] = Math.max(0, conteo[val] - 1);
      }
    }
  }
  return conteo;
}

function alternarNotaEnCelda(lista, numero) {
  if (lista.includes(numero)) {
    return lista.filter((n) => n !== numero);
  }
  return [...lista, numero].sort((a, b) => a - b);
}

function alternarNotaEnTablero(notasPrevias, fila, col, numero) {
  return notasPrevias.map((filaNotas, fIdx) =>
    filaNotas.map((lista, cIdx) =>
      fIdx === fila && cIdx === col ? alternarNotaEnCelda(lista, numero) : lista
    )
  );
}

function limpiarNotasRelacionadas(notasPrevias, fila, col, numero) {
  const inicioFila = Math.floor(fila / 3) * 3;
  const inicioCol = Math.floor(col / 3) * 3;

  return notasPrevias.map((filaNotas, fIdx) =>
    filaNotas.map((celdaNotas, cIdx) => {
      if (fIdx === fila && cIdx === col) return [];
      const mismaFila = fIdx === fila;
      const mismaCol = cIdx === col;
      const mismaCaja =
        fIdx >= inicioFila &&
        fIdx < inicioFila + 3 &&
        cIdx >= inicioCol &&
        cIdx < inicioCol + 3;

      if (mismaFila || mismaCol || mismaCaja) {
        return celdaNotas.filter((n) => n !== numero);
      }
      return celdaNotas;
    })
  );
}

function obtenerDestinoFlecha(claveTecla, [f, c]) {
  switch (claveTecla) {
    case "ArrowUp":
      return [Math.max(0, f - 1), c];
    case "ArrowDown":
      return [Math.min(8, f + 1), c];
    case "ArrowLeft":
      return [f, Math.max(0, c - 1)];
    case "ArrowRight":
      return [f, Math.min(8, c + 1)];
    default:
      return null;
  }
}

function obtenerClasesCelda({
  fIdx,
  cIdx,
  valor,
  valorSolucion,
  esFija,
  ocultarNumerosTablero,
  celdaActiva,
  valorCeldaActiva,
}) {
  const esError = valor !== 0 && valor !== valorSolucion;
  const esSeleccionada =
    !ocultarNumerosTablero &&
    Boolean(celdaActiva) &&
    celdaActiva[0] === fIdx &&
    celdaActiva[1] === cIdx;

  const esRelacionada =
    !ocultarNumerosTablero &&
    Boolean(celdaActiva) &&
    !esSeleccionada &&
    (celdaActiva[0] === fIdx ||
      celdaActiva[1] === cIdx ||
      (Math.floor(celdaActiva[0] / 3) === Math.floor(fIdx / 3) &&
        Math.floor(celdaActiva[1] / 3) === Math.floor(cIdx / 3)));

  const esMismoNumero =
    valor !== 0 &&
    valorCeldaActiva !== 0 &&
    valor === valorCeldaActiva &&
    !esSeleccionada;

  return [
    "sudoku-celda",
    esFija ? "fija" : "usuario",
    esError ? "error" : "",
    esSeleccionada ? "seleccionada" : "",
    esRelacionada ? "relacionada" : "",
    esMismoNumero ? "mismo-numero" : "",
    cIdx === 2 || cIdx === 5 ? "borde-derecho-fuerte" : "",
    fIdx === 2 || fIdx === 5 ? "borde-inferior-fuerte" : "",
    cIdx === 8 ? "sin-borde-derecho" : "",
    fIdx === 8 ? "sin-borde-inferior" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function CeldaSudoku({
  fIdx,
  cIdx,
  valor,
  valorSolucion,
  esFija,
  listaNotas,
  ocultarNumerosTablero,
  celdaActiva,
  valorCeldaActiva,
  onSeleccionar,
}) {
  const clases = obtenerClasesCelda({
    fIdx,
    cIdx,
    valor,
    valorSolucion,
    esFija,
    ocultarNumerosTablero,
    celdaActiva,
    valorCeldaActiva,
  });

  const mostrarNotas =
    !ocultarNumerosTablero && valor === 0 && listaNotas.length > 0;

  return (
    <button
      type="button"
      className={clases}
      onClick={() => onSeleccionar([fIdx, cIdx])}
      disabled={ocultarNumerosTablero}
      aria-label={`Fila ${fIdx + 1}, Columna ${cIdx + 1}`}
    >
      {!ocultarNumerosTablero && valor !== 0 && valor}
      {mostrarNotas && (
        <span className="sudoku-notas-grid">
          {DIGITOS_SUDOKU.map((n) => (
            <span key={n} className="sudoku-nota-num">
              {listaNotas.includes(n) ? n : ""}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

function SelectorDificultadInicial({
  dificultadSeleccionada,
  onSeleccionar,
  onConfirmar,
}) {
  return (
    <section
      className="sudoku-inicio-overlay"
      aria-label="Elegir dificultad inicial"
    >
      <div className="sudoku-inicio-header">
        <span className="sudoku-inicio-badge">
          <Sparkles size={13} />
          <span>Nueva sesión</span>
        </span>
        <h3>Elige tu nivel para comenzar</h3>
        <p>
          El reloj empezará en 00:00 al iniciar. Luego podrás cambiar de
          dificultad cuando quieras.
        </p>
      </div>

      <div className="sudoku-inicio-opciones">
        {Object.values(DIFICULTADES_SUDOKU).map((dif) => {
          const info = DESCRIPCIONES_DIFICULTAD[dif.clave] || {
            etiqueta: "",
            detalle: "",
          };
          const seleccionada = dificultadSeleccionada === dif.clave;

          return (
            <button
              key={dif.clave}
              type="button"
              className={`sudoku-inicio-opcion ${
                seleccionada ? "seleccionada" : ""
              }`}
              onClick={() => onSeleccionar(dif.clave)}
              aria-pressed={seleccionada}
            >
              <div className="sudoku-inicio-opcion-top">
                <strong>{dif.nombre}</strong>
                {info.etiqueta && <span>{info.etiqueta}</span>}
              </div>
              <p>{info.detalle}</p>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="sudoku-btn-overlay sudoku-inicio-confirmar"
        onClick={onConfirmar}
      >
        Comenzar en {DIFICULTADES_SUDOKU[dificultadSeleccionada]?.nombre}
      </button>
    </section>
  );
}

function PanelRecordsSudoku({
  autenticado,
  cargandoRecords,
  puntajesGuardados,
  limiteSlots,
  onEliminarPuntaje,
}) {
  const renderContenido = () => {
    if (!autenticado) {
      return (
        <div className="sudoku-records-vacio">
          Tu mejor marca local se guarda en este navegador. Inicia sesión o
          regístrate gratis para sincronizar hasta 3 récords en tu cuenta.
        </div>
      );
    }

    if (cargandoRecords) {
      return <div className="sudoku-records-vacio">Cargando historial...</div>;
    }

    if (puntajesGuardados.length === 0) {
      return (
        <div className="sudoku-records-vacio">
          Aún no tienes puntajes guardados en Sudoku. Completa tu primer
          tablero para registrar tu marca.
        </div>
      );
    }

    return (
      <div className="sudoku-records-lista">
        {puntajesGuardados.map((item, idx) => (
          <div
            key={item.id}
            className={`sudoku-record-item ${idx === 0 ? "top-uno" : ""}`}
          >
            <div className="sudoku-record-izq">
              <span className="sudoku-record-pos">#{idx + 1}</span>
              <div className="sudoku-record-datos">
                <div className="sudoku-record-puntos-fila">
                  <span className="sudoku-record-puntos">
                    {item.puntaje} pts
                  </span>
                  <span className="sudoku-record-dif">{item.dificultad}</span>
                </div>
                <span className="sudoku-record-meta">
                  ⏱ {formatearTiempo(item.tiempo_segundos)} ·{" "}
                  {formatearFechaRegistro(item.creado_en)}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="sudoku-record-eliminar"
              onClick={() => {
                void onEliminarPuntaje(item.id);
              }}
              title="Eliminar este puntaje"
              aria-label="Eliminar puntaje"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
    );
  };

  return (
    <aside className="sudoku-panel-records" aria-label="Mis récords en Sudoku">
      <div className="sudoku-records-header">
        <h2 className="sudoku-records-titulo">
          <Trophy size={19} color="#facc15" />
          <span>Mis Mejores Puntajes</span>
        </h2>
        {autenticado && (
          <span className="sudoku-slots-badge">
            {puntajesGuardados.length}/{limiteSlots} guardados
          </span>
        )}
      </div>

      {renderContenido()}
    </aside>
  );
}

function ModalVictoriaSudoku({
  victoriaData,
  evaluacionModal,
  autenticado,
  guardandoRecord,
  dificultadActual,
  onGuardarPuntaje,
  onReiniciarTablero,
  onFinalizarSesion,
}) {
  const renderAccionesModal = () => {
    if (!autenticado) {
      return (
        <>
          <p className="sudoku-modal-mensaje">
            Tu récord quedó guardado en este navegador. Inicia sesión si
            quieres sincronizar hasta 3 récords en tu cuenta.
          </p>
          <div className="sudoku-modal-acciones">
            <Link
              to="/login?redirect=%2Fjuegos%2Fsudoku"
              className="sudoku-btn-guardar-record"
            >
              Iniciar sesión
            </Link>
            <button
              type="button"
              className="sudoku-btn-descartar"
              onClick={() => onReiniciarTablero(dificultadActual)}
            >
              Jugar de nuevo
            </button>
          </div>
        </>
      );
    }

    if (victoriaData.guardado) {
      return (
        <>
          <p className="sudoku-modal-mensaje">
            Tu puntaje quedó registrado con la fecha y hora actual en tu
            historial.
          </p>
          <div className="sudoku-modal-acciones">
            <button
              type="button"
              className="sudoku-btn-guardar-record"
              onClick={() => onReiniciarTablero(dificultadActual)}
            >
              Jugar otra partida
            </button>
            <button
              type="button"
              className="sudoku-btn-descartar"
              onClick={onFinalizarSesion}
            >
              Finalizar sesión
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <p className="sudoku-modal-mensaje">
          {evaluacionModal.mensajePrincipal}
        </p>
        <small className="sudoku-modal-nota-pequena">
          {evaluacionModal.notaPequena}
        </small>

        <div className="sudoku-modal-acciones">
          <button
            type="button"
            className="sudoku-btn-guardar-record"
            onClick={() => {
              void onGuardarPuntaje();
            }}
            disabled={guardandoRecord}
          >
            {guardandoRecord ? "Guardando..." : "Guardar puntaje"}
          </button>
          <button
            type="button"
            className="sudoku-btn-descartar"
            onClick={() => onReiniciarTablero(dificultadActual)}
          >
            No guardar y jugar otro
          </button>
        </div>
      </>
    );
  };

  return (
    <div className="sudoku-modal-backdrop">
      <dialog
        open
        className="sudoku-modal-card"
        aria-labelledby="sudoku-modal-victoria-titulo"
      >
        <div className="sudoku-modal-icono">
          <Trophy size={28} />
        </div>

        <h2 id="sudoku-modal-victoria-titulo" className="sudoku-modal-titulo">
          {evaluacionModal.titulo}
        </h2>

        <div className="sudoku-modal-resumen">
          <div className="sudoku-resumen-dato">
            <span>Puntaje</span>
            <strong>{victoriaData.puntaje} pts</strong>
          </div>
          <div className="sudoku-resumen-dato">
            <span>Tiempo</span>
            <strong>{formatearTiempo(victoriaData.tiempoSegundos)}</strong>
          </div>
          <div className="sudoku-resumen-dato">
            <span>Dificultad</span>
            <strong>
              {DIFICULTADES_SUDOKU[victoriaData.dificultad]?.nombre ||
                victoriaData.dificultad}
            </strong>
          </div>
        </div>

        {renderAccionesModal()}
      </dialog>
    </div>
  );
}

export default function Sudoku() {
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();
  const apiUrl = import.meta.env.VITE_API_URL;

  const estadoInicial = useMemo(() => cargarEstadoInicialSudoku(), []);

  const [dificultad, setDificultad] = useState(estadoInicial.dificultadActiva);
  const [partidasPorDificultad, setPartidasPorDificultad] = useState(
    estadoInicial.partidas
  );
  const [seleccionInicialPendiente, setSeleccionInicialPendiente] = useState(
    estadoInicial.requiereSeleccionInicial
  );
  const [dificultadPreseleccionada, setDificultadPreseleccionada] = useState(
    estadoInicial.dificultadActiva
  );

  const [celdaActiva, setCeldaActiva] = useState(null);
  const [modoNotas, setModoNotas] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [juegoTerminado, setJuegoTerminado] = useState(false);
  const [victoriaData, setVictoriaData] = useState(null);

  const [puntajesGuardados, setPuntajesGuardados] = useState([]);
  const [limiteSlots, setLimiteSlots] = useState(
    (user?.role || "").toLowerCase() === "admin" ? 10 : 3
  );
  const [cargandoRecords, setCargandoRecords] = useState(false);
  const [guardandoRecord, setGuardandoRecord] = useState(false);

  const partidaActual = partidasPorDificultad[dificultad];
  const {
    solucion,
    inicial,
    tablero,
    notas,
    errores,
    pistasUsadas,
    tiempoSegundos,
  } = partidaActual;

  const partidaFinalizada = juegoTerminado || Boolean(victoriaData);
  const controlesBloqueados =
    seleccionInicialPendiente || pausado || partidaFinalizada;

  const actualizarSlotActual = useCallback(
    (actualizador) => {
      setPartidasPorDificultad((prev) => ({
        ...prev,
        [dificultad]: actualizador(prev[dificultad]),
      }));
    },
    [dificultad]
  );

  useEffect(() => {
    if (!apiUrl || !user?.token) {
      setPuntajesGuardados([]);
      return undefined;
    }

    const controller = new AbortController();
    setCargandoRecords(true);

    fetch(`${apiUrl}/juegos/puntajes/${JUEGO_ID}`, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setPuntajesGuardados(data.puntajes || []);
        setLimiteSlots(data.limite_slots || 3);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoRecords(false);
        }
      });

    return () => controller.abort();
  }, [apiUrl, user?.token]);

  useEffect(() => {
    if (controlesBloqueados) return undefined;

    const intervalo = setInterval(() => {
      actualizarSlotActual((slot) => ({
        ...slot,
        tiempoSegundos: slot.tiempoSegundos + 1,
      }));
    }, 1000);

    return () => clearInterval(intervalo);
  }, [controlesBloqueados, actualizarSlotActual]);

  useEffect(() => {
    if (seleccionInicialPendiente) return;
    guardarProgresoEnStorage({
      dificultad,
      partidasPorDificultad,
      partidaFinalizada,
    });
  }, [
    seleccionInicialPendiente,
    dificultad,
    partidasPorDificultad,
    partidaFinalizada,
  ]);

  const handleConfirmarSeleccionInicial = () => {
    const elegida = DIFICULTADES_SUDOKU[dificultadPreseleccionada]
      ? dificultadPreseleccionada
      : "medio";

    setPartidasPorDificultad((prev) => ({
      ...prev,
      [elegida]: { ...prev[elegida], tiempoSegundos: 0 },
    }));
    setDificultad(elegida);
    setSeleccionInicialPendiente(false);
    setCeldaActiva(null);
  };

  const finalizarSesionPartida = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorar error de almacenamiento
    }

    setPartidasPorDificultad(crearMapaPartidasLimpias());
    setDificultadPreseleccionada(dificultad);
    setSeleccionInicialPendiente(true);
    setCeldaActiva(null);
    setModoNotas(false);
    setPausado(false);
    setJuegoTerminado(false);
    setVictoriaData(null);
  }, [dificultad]);

  const handleSolicitarSalirPartida = () => {
    const hayAvance = CLAVES_DIFICULTAD.some((clave) =>
      tieneProgresoEnSlot(partidasPorDificultad[clave])
    );

    if (!hayAvance) {
      finalizarSesionPartida();
      return;
    }

    showModal({
      title: "Finalizar partida",
      message:
        "Se borrará el progreso actual de los tableros en curso y volverás a la pantalla de inicio para elegir dificultad. ¿Deseas continuar?",
      onConfirm: finalizarSesionPartida,
    });
  };

  const reiniciarTableroEnDificultad = useCallback((dificultadObjetivo = "medio") => {
    setPartidasPorDificultad((prev) => ({
      ...prev,
      [dificultadObjetivo]: crearSlotPartida(dificultadObjetivo),
    }));
    setDificultad(dificultadObjetivo);
    setCeldaActiva(null);
    setPausado(false);
    setJuegoTerminado(false);
    setVictoriaData(null);
  }, []);

  const handleCambiarDificultad = (nuevaDificultad) => {
    if (seleccionInicialPendiente) {
      setDificultadPreseleccionada(nuevaDificultad);
      return;
    }

    if (nuevaDificultad === dificultad) return;

    if (partidaFinalizada) {
      setPartidasPorDificultad((prev) => ({
        ...prev,
        [dificultad]: crearSlotPartida(dificultad),
      }));
    }

    setDificultad(nuevaDificultad);
    setCeldaActiva(null);
    setPausado(false);
    setJuegoTerminado(false);
    setVictoriaData(null);
  };

  const handleSolicitarNuevoTablero = () => {
    if (!tieneProgresoEnSlot(partidaActual)) {
      reiniciarTableroEnDificultad(dificultad);
      return;
    }

    showModal({
      title: "Generar nuevo tablero",
      message:
        "Ya tienes avances en este tablero. ¿Estás seguro de que deseas iniciar uno nuevo? Se perderá el progreso actual de esta dificultad.",
      onConfirm: () => reiniciarTableroEnDificultad(dificultad),
    });
  };

  const verificarVictoria = useCallback(
    (tableroActual, erroresActuales, pistasActuales, tiempoActual) => {
      if (!esTableroResuelto(tableroActual, solucion)) return;

      const puntajeFinal = calcularPuntajeSudoku({
        dificultad,
        tiempoSegundos: tiempoActual,
        errores: erroresActuales,
        pistasUsadas: pistasActuales,
      });

      const resultado = {
        puntaje: puntajeFinal,
        tiempoSegundos: tiempoActual,
        errores: erroresActuales,
        pistasUsadas: pistasActuales,
        dificultad,
        guardado: false,
      };

      if (!user?.token) {
        actualizarRecordLocalJuego(JUEGO_ID, resultado);
      }

      setVictoriaData(resultado);
    },
    [dificultad, solucion, user?.token]
  );

  const ingresarNumero = useCallback(
    (numero) => {
      if (!celdaActiva || controlesBloqueados) return;
      const [fila, col] = celdaActiva;

      if (inicial[fila][col] !== 0) return;
      if (tablero[fila][col] === solucion[fila][col]) return;

      if (modoNotas) {
        if (tablero[fila][col] !== 0) return;
        actualizarSlotActual((slot) => ({
          ...slot,
          notas: alternarNotaEnTablero(slot.notas, fila, col, numero),
        }));
        return;
      }

      const nuevoTablero = tablero.map((f) => [...f]);
      nuevoTablero[fila][col] = numero;

      if (numero === solucion[fila][col]) {
        actualizarSlotActual((slot) => ({
          ...slot,
          tablero: nuevoTablero,
          notas: limpiarNotasRelacionadas(slot.notas, fila, col, numero),
        }));
        verificarVictoria(nuevoTablero, errores, pistasUsadas, tiempoSegundos);
        return;
      }

      const nuevosErrores = errores + 1;
      actualizarSlotActual((slot) => ({
        ...slot,
        tablero: nuevoTablero,
        errores: nuevosErrores,
      }));
      if (nuevosErrores >= MAX_ERRORES) {
        setJuegoTerminado(true);
      }
    },
    [
      celdaActiva,
      controlesBloqueados,
      inicial,
      tablero,
      solucion,
      modoNotas,
      errores,
      pistasUsadas,
      tiempoSegundos,
      actualizarSlotActual,
      verificarVictoria,
    ]
  );

  const borrarCeldaActiva = useCallback(() => {
    if (!celdaActiva || controlesBloqueados) return;
    const [fila, col] = celdaActiva;

    if (inicial[fila][col] !== 0) return;
    if (tablero[fila][col] === solucion[fila][col]) return;

    actualizarSlotActual((slot) => ({
      ...slot,
      tablero: slot.tablero.map((f, fIdx) =>
        f.map((val, cIdx) => (fIdx === fila && cIdx === col ? 0 : val))
      ),
      notas: slot.notas.map((f, fIdx) =>
        f.map((lista, cIdx) => (fIdx === fila && cIdx === col ? [] : lista))
      ),
    }));
  }, [
    celdaActiva,
    controlesBloqueados,
    inicial,
    tablero,
    solucion,
    actualizarSlotActual,
  ]);

  const usarPista = () => {
    if (controlesBloqueados || pistasUsadas >= MAX_PISTAS) return;

    const celdaActivaPendiente =
      celdaActiva &&
      tablero[celdaActiva[0]][celdaActiva[1]] !==
        solucion[celdaActiva[0]][celdaActiva[1]];

    const objetivo = celdaActivaPendiente
      ? celdaActiva
      : encontrarSiguienteCeldaPendiente(tablero, solucion);

    if (!objetivo) return;
    const [fila, col] = objetivo;
    const valorCorrecto = solucion[fila][col];

    const nuevoTablero = tablero.map((f) => [...f]);
    nuevoTablero[fila][col] = valorCorrecto;
    const nuevasPistas = pistasUsadas + 1;

    setCeldaActiva([fila, col]);
    actualizarSlotActual((slot) => ({
      ...slot,
      tablero: nuevoTablero,
      pistasUsadas: nuevasPistas,
      notas: limpiarNotasRelacionadas(slot.notas, fila, col, valorCorrecto),
    }));
    verificarVictoria(nuevoTablero, errores, nuevasPistas, tiempoSegundos);
  };

  useEffect(() => {
    const manejarTecla = (e) => {
      if (controlesBloqueados) return;

      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        ingresarNumero(Number(e.key));
        return;
      }

      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        borrarCeldaActiva();
        return;
      }

      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setModoNotas((prev) => !prev);
        return;
      }

      if (!celdaActiva) return;
      const destino = obtenerDestinoFlecha(e.key, celdaActiva);
      if (destino) {
        e.preventDefault();
        setCeldaActiva(destino);
      }
    };

    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [celdaActiva, controlesBloqueados, ingresarNumero, borrarCeldaActiva]);

  const handleGuardarPuntaje = async () => {
    if (!apiUrl || !user?.token || !victoriaData || guardandoRecord) return;

    setGuardandoRecord(true);
    try {
      const res = await fetch(`${apiUrl}/juegos/puntajes`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${user.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          juego_id: JUEGO_ID,
          dificultad: victoriaData.dificultad,
          puntaje: victoriaData.puntaje,
          tiempo_segundos: victoriaData.tiempoSegundos,
          errores: victoriaData.errores,
          pistas_usadas: victoriaData.pistasUsadas,
          detalles: { tablero: "9x9" },
        }),
      });

      if (!res.ok) {
        throw new Error("No se pudo guardar el puntaje");
      }

      const data = await res.json();
      setPuntajesGuardados(data.puntajes || []);
      setLimiteSlots(data.limite_slots || limiteSlots);
      setVictoriaData((prev) => (prev ? { ...prev, guardado: true } : null));
      showToast("Puntaje guardado en tu historial", "success");
    } catch {
      showToast("Error al guardar tu puntaje", "error");
    } finally {
      setGuardandoRecord(false);
    }
  };

  const handleEliminarPuntaje = async (puntajeId) => {
    if (!apiUrl || !user?.token) return;

    try {
      const res = await fetch(`${apiUrl}/juegos/puntajes/${puntajeId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (!res.ok) {
        throw new Error("No se pudo eliminar");
      }
      setPuntajesGuardados((prev) => prev.filter((p) => p.id !== puntajeId));
      showToast("Puntaje eliminado de tu historial", "info");
    } catch {
      showToast("Error al eliminar el puntaje", "error");
    }
  };

  const restantesPorNumero = useMemo(
    () => calcularRestantesPorNumero(tablero, solucion),
    [tablero, solucion]
  );

  const evaluacionModal = useMemo(() => {
    if (!victoriaData) return null;
    return evaluarMensajeGuardado({
      nuevoPuntaje: victoriaData.puntaje,
      nuevoTiempo: victoriaData.tiempoSegundos,
      puntajesGuardados,
      limiteSlots,
    });
  }, [victoriaData, puntajesGuardados, limiteSlots]);

  const ocultarNumerosTablero = pausado || seleccionInicialPendiente;
  const valorCeldaActiva =
    celdaActiva && !ocultarNumerosTablero
      ? tablero[celdaActiva[0]][celdaActiva[1]]
      : 0;
  const dificultadEnSelector = seleccionInicialPendiente
    ? dificultadPreseleccionada
    : dificultad;

  const renderOverlayTablero = () => {
    if (seleccionInicialPendiente) {
      return (
        <SelectorDificultadInicial
          dificultadSeleccionada={dificultadPreseleccionada}
          onSeleccionar={setDificultadPreseleccionada}
          onConfirmar={handleConfirmarSeleccionInicial}
        />
      );
    }

    if (pausado && !partidaFinalizada) {
      return (
        <div className="sudoku-overlay-estado">
          <h3>Juego en pausa</h3>
          <p>El tiempo está detenido y el tablero oculto.</p>
          <div className="sudoku-overlay-acciones">
            <button
              type="button"
              className="sudoku-btn-overlay"
              onClick={() => setPausado(false)}
            >
              Continuar partida
            </button>
            <button
              type="button"
              className="sudoku-btn-overlay-secundario"
              onClick={handleSolicitarSalirPartida}
            >
              Finalizar partida
            </button>
          </div>
        </div>
      );
    }

    if (juegoTerminado) {
      return (
        <div className="sudoku-overlay-estado">
          <h3>Has alcanzado {MAX_ERRORES} errores</h3>
          <p>No te preocupes, cada intento mejora tu deducción lógica.</p>
          <div className="sudoku-overlay-acciones">
            <button
              type="button"
              className="sudoku-btn-overlay"
              onClick={() => reiniciarTableroEnDificultad(dificultad)}
            >
              Intentar nuevo tablero
            </button>
            <button
              type="button"
              className="sudoku-btn-overlay-secundario"
              onClick={finalizarSesionPartida}
            >
              Cambiar nivel al inicio
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="sudoku-page-container">
      <div className="sudoku-top-nav">
        <Link to="/juegos" className="sudoku-volver-link">
          <ArrowLeft size={16} />
          <span>Volver a Juegos</span>
        </Link>

        <GuiaSudoku />
      </div>

      <div className="sudoku-layout-grid">
        <section className="sudoku-panel-juego" aria-label="Tablero de Sudoku">
          <div className="sudoku-header-fila">
            <div className="sudoku-titulo-grupo">
              <span className="sudoku-icono-caja">
                <Grid3X3 size={24} />
              </span>
              <div>
                <h1 className="sudoku-titulo">Sudoku Matemático</h1>
                <p className="sudoku-subtitulo">
                  Completa el tablero 9×9 sin repetir dígitos
                </p>
              </div>
            </div>

            <div className="sudoku-dificultades" aria-label="Dificultad">
              {Object.values(DIFICULTADES_SUDOKU).map((dif) => (
                <button
                  key={dif.clave}
                  type="button"
                  className={`sudoku-dif-btn ${
                    dificultadEnSelector === dif.clave ? "activo" : ""
                  }`}
                  onClick={() => handleCambiarDificultad(dif.clave)}
                >
                  {dif.nombre}
                </button>
              ))}
            </div>
          </div>

          <div className="sudoku-stats-barra">
            <span
              className={`sudoku-stat-item ${
                errores >= MAX_ERRORES - 1 ? "peligro" : ""
              }`}
            >
              <AlertCircle size={15} />
              <span>
                Errores:{" "}
                <strong>
                  {errores}/{MAX_ERRORES}
                </strong>
              </span>
            </span>

            <span className="sudoku-stat-item">
              <Lightbulb size={15} />
              <span>
                Pistas: <strong>{MAX_PISTAS - pistasUsadas}</strong>
              </span>
            </span>

            <span className="sudoku-stat-item">
              <Clock size={15} />
              <strong>{formatearTiempo(tiempoSegundos)}</strong>
            </span>

            <button
              type="button"
              className="sudoku-btn-pausa"
              onClick={() => setPausado((prev) => !prev)}
              disabled={seleccionInicialPendiente || partidaFinalizada}
            >
              {pausado ? <Play size={14} /> : <Pause size={14} />}
              <span>{pausado ? "Reanudar" : "Pausar"}</span>
            </button>
          </div>

          <div className="sudoku-tablero-wrapper">
            <div className="sudoku-grid" aria-label="Cuadrícula Sudoku">
              {tablero.map((filaValores, fIdx) =>
                filaValores.map((valor, cIdx) => (
                  <CeldaSudoku
                    key={`celda-${fIdx}-${cIdx}`}
                    fIdx={fIdx}
                    cIdx={cIdx}
                    valor={valor}
                    valorSolucion={solucion[fIdx][cIdx]}
                    esFija={inicial[fIdx][cIdx] !== 0}
                    listaNotas={notas[fIdx]?.[cIdx] || []}
                    ocultarNumerosTablero={ocultarNumerosTablero}
                    celdaActiva={celdaActiva}
                    valorCeldaActiva={valorCeldaActiva}
                    onSeleccionar={setCeldaActiva}
                  />
                ))
              )}
            </div>

            {renderOverlayTablero()}
          </div>

          <div
            className={`sudoku-controles-inferiores ${
              controlesBloqueados ? "deshabilitado" : ""
            }`}
          >
            <div className="sudoku-herramientas-fila">
              <button
                type="button"
                className={`sudoku-tool-btn ${modoNotas ? "activo" : ""}`}
                onClick={() => setModoNotas((prev) => !prev)}
                disabled={controlesBloqueados}
              >
                <Pencil size={15} />
                <span>Notas: {modoNotas ? "Sí" : "No"}</span>
              </button>

              <button
                type="button"
                className="sudoku-tool-btn"
                onClick={borrarCeldaActiva}
                disabled={controlesBloqueados || !celdaActiva}
              >
                <Eraser size={15} />
                <span>Borrar</span>
              </button>

              <button
                type="button"
                className="sudoku-tool-btn"
                onClick={usarPista}
                disabled={controlesBloqueados || pistasUsadas >= MAX_PISTAS}
              >
                <Lightbulb size={15} />
                <span>Usar pista</span>
              </button>

              <button
                type="button"
                className="sudoku-tool-btn"
                onClick={handleSolicitarNuevoTablero}
                disabled={controlesBloqueados}
              >
                <RotateCcw size={15} />
                <span>Nuevo</span>
              </button>

              <button
                type="button"
                className="sudoku-tool-btn peligro"
                onClick={handleSolicitarSalirPartida}
                disabled={controlesBloqueados}
                title="Finalizar partida y volver a elegir dificultad"
              >
                <LogOut size={15} />
                <span>Salir</span>
              </button>
            </div>

            <div className="sudoku-teclado-numeros">
              {DIGITOS_SUDOKU.map((num) => (
                <button
                  key={num}
                  type="button"
                  className="sudoku-num-btn"
                  onClick={() => ingresarNumero(num)}
                  disabled={
                    controlesBloqueados || restantesPorNumero[num] === 0
                  }
                >
                  <span className="sudoku-num-principal">{num}</span>
                  <span className="sudoku-num-restante">
                    {restantesPorNumero[num]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <PanelRecordsSudoku
          autenticado={Boolean(user?.token)}
          cargandoRecords={cargandoRecords}
          puntajesGuardados={puntajesGuardados}
          limiteSlots={limiteSlots}
          onEliminarPuntaje={handleEliminarPuntaje}
        />
      </div>

      {victoriaData && evaluacionModal && (
        <ModalVictoriaSudoku
          victoriaData={victoriaData}
          evaluacionModal={evaluacionModal}
          autenticado={Boolean(user?.token)}
          guardandoRecord={guardandoRecord}
          dificultadActual={dificultad}
          onGuardarPuntaje={handleGuardarPuntaje}
          onReiniciarTablero={reiniciarTableroEnDificultad}
          onFinalizarSesion={finalizarSesionPartida}
        />
      )}
    </div>
  );
}