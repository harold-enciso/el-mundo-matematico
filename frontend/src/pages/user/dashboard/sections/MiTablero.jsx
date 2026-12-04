import { useState, useEffect, useContext, useCallback, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Calendar,
  GripVertical,
  X,
  Check,
  Info,
  CheckSquare,
  Square,
  ListChecks,
} from "lucide-react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import "./MiTablero.css";

const PASO_POSICION = 1024;

const COLORES_DISPONIBLES = [
  { nombre: "Morado", hex: "#a855f7" },
  { nombre: "Celeste", hex: "#38bdf8" },
  { nombre: "Verde", hex: "#22c55e" },
  { nombre: "Ámbar", hex: "#f59e0b" },
  { nombre: "Rosa", hex: "#ec4899" },
  { nombre: "Coral", hex: "#f97316" },
];

const ETIQUETAS_SUGERIDAS = [
  "Teoría",
  "Práctica",
  "Simulacro",
  "Repaso",
  "Urgente",
  "Examen",
];

function generarIdPaso() {
  return `paso_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function calcularNuevaPosicion(elementosOrdenados, indiceInsercion) {
  if (elementosOrdenados.length === 0) {
    return PASO_POSICION;
  }
  if (indiceInsercion <= 0) {
    return elementosOrdenados[0].posicion / 2;
  }
  if (indiceInsercion >= elementosOrdenados.length) {
    return elementosOrdenados[elementosOrdenados.length - 1].posicion + PASO_POSICION;
  }
  const anterior = elementosOrdenados[indiceInsercion - 1].posicion;
  const siguiente = elementosOrdenados[indiceInsercion].posicion;
  return (anterior + siguiente) / 2;
}

function formatearFechaCorta(fechaIso) {
  if (!fechaIso) return "";
  const partes = String(fechaIso).split("-");
  if (partes.length !== 3) return fechaIso;
  const meses = [
    "ene", "feb", "mar", "abr", "may", "jun",
    "jul", "ago", "sep", "oct", "nov", "dic",
  ];
  const mesIdx = Number(partes[1]) - 1;
  const mesTexto = meses[mesIdx] || partes[1];
  return `${Number(partes[2])} ${mesTexto}`;
}

function esFechaVencida(fechaIso) {
  if (!fechaIso) return false;
  const hoy = new Date();
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(
    hoy.getDate()
  ).padStart(2, "0")}`;
  return fechaIso < hoyIso;
}

function resumenChecklist(checklist) {
  const lista = Array.isArray(checklist) ? checklist : [];
  const total = lista.length;
  const completados = lista.filter((item) => item.completado).length;
  const porcentaje = total > 0 ? Math.round((completados / total) * 100) : 0;
  return { total, completados, porcentaje, completo: total > 0 && completados === total };
}

function TarjetaKanban({
  tarjeta,
  estaArrastrando,
  indicadorAntes,
  indicadorDespues,
  onDragStart,
  onDragEnd,
  onDragOverTarjeta,
  onDropEnTarjeta,
  onAbrirDetalle,
  onEliminar,
}) {
  const vencida = esFechaVencida(tarjeta.fecha_limite);
  const progresoChecklist = resumenChecklist(tarjeta.checklist);

  return (
    <div
      className={`kanban-tarjeta-wrapper ${indicadorAntes ? "drop-antes" : ""} ${
        indicadorDespues ? "drop-despues" : ""
      }`}
      onDragOver={(e) => onDragOverTarjeta(e, tarjeta)}
      onDrop={(e) => onDropEnTarjeta(e, tarjeta)}
    >
      <article
        draggable
        className={`kanban-tarjeta ${estaArrastrando ? "arrastrando" : ""}`}
        onDragStart={(e) => onDragStart(e, tarjeta)}
        onDragEnd={onDragEnd}
      >
        <div className="kanban-tarjeta-top">
          {tarjeta.etiqueta ? (
            <span
              className="kanban-etiqueta"
              style={{
                backgroundColor: `${tarjeta.color_etiqueta}24`,
                borderColor: `${tarjeta.color_etiqueta}66`,
                color: tarjeta.color_etiqueta,
              }}
            >
              {tarjeta.etiqueta}
            </span>
          ) : (
            <span
              className="kanban-barra-color"
              style={{ backgroundColor: tarjeta.color_etiqueta }}
            />
          )}

          <div className="kanban-tarjeta-acciones">
            <button
              type="button"
              className="btn-icono-tarjeta peligro"
              onClick={() => onEliminar(tarjeta)}
              title="Eliminar actividad"
              aria-label={`Eliminar ${tarjeta.titulo}`}
            >
              <Trash2 size={13} />
            </button>
            <span className="kanban-grip" title="Arrastrar tarjeta" aria-hidden="true">
              <GripVertical size={14} />
            </span>
          </div>
        </div>

        <button
          type="button"
          className="kanban-tarjeta-cuerpo-btn"
          onClick={() => onAbrirDetalle(tarjeta)}
          aria-label={`Abrir detalles de ${tarjeta.titulo}`}
        >
          <h4 className="kanban-tarjeta-titulo">{tarjeta.titulo}</h4>

          {tarjeta.descripcion && (
            <p className="kanban-tarjeta-descripcion">{tarjeta.descripcion}</p>
          )}

          {progresoChecklist.total > 0 && (
            <div className="kanban-checklist-preview">
              <div
                className={`kanban-checklist-badge ${
                  progresoChecklist.completo ? "completo" : ""
                }`}
              >
                <CheckSquare size={12} />
                <span>
                  {progresoChecklist.completados}/{progresoChecklist.total}
                </span>
              </div>
              <div className="kanban-checklist-barra-fondo">
                <div
                  className={`kanban-checklist-barra-relleno ${
                    progresoChecklist.completo ? "completo" : ""
                  }`}
                  style={{ width: `${progresoChecklist.porcentaje}%` }}
                />
              </div>
            </div>
          )}
        </button>

        {tarjeta.fecha_limite && (
          <div className="kanban-tarjeta-footer">
            <span className={`kanban-fecha ${vencida ? "vencida" : ""}`}>
              <Calendar size={12} />
              <span>{formatearFechaCorta(tarjeta.fecha_limite)}</span>
            </span>
          </div>
        )}
      </article>
    </div>
  );
}

function ModalEditorTarjeta({
  abierto,
  tarjetaEditando,
  guardando,
  onCerrar,
  onGuardar,
}) {
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [etiqueta, setEtiqueta] = useState("");
  const [colorEtiqueta, setColorEtiqueta] = useState("#a855f7");
  const [fechaLimite, setFechaLimite] = useState("");
  const [checklist, setChecklist] = useState([]);
  const [nuevoPasoTexto, setNuevoPasoTexto] = useState("");

  useEffect(() => {
    if (!abierto || !tarjetaEditando) return;
    setTitulo(tarjetaEditando.titulo || "");
    setDescripcion(tarjetaEditando.descripcion || "");
    setEtiqueta(tarjetaEditando.etiqueta || "");
    setColorEtiqueta(tarjetaEditando.color_etiqueta || "#a855f7");
    setFechaLimite(tarjetaEditando.fecha_limite || "");
    setChecklist(Array.isArray(tarjetaEditando.checklist) ? tarjetaEditando.checklist : []);
    setNuevoPasoTexto("");
  }, [abierto, tarjetaEditando]);

  if (!abierto || !tarjetaEditando) return null;

  const progreso = resumenChecklist(checklist);

  const handleAgregarPaso = () => {
    const limpio = nuevoPasoTexto.trim();
    if (!limpio || checklist.length >= 30) return;
    setChecklist((prev) => [
      ...prev,
      { id: generarIdPaso(), texto: limpio, completado: false },
    ]);
    setNuevoPasoTexto("");
  };

  const handleTogglePaso = (pasoId) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === pasoId ? { ...item, completado: !item.completado } : item
      )
    );
  };

  const handleEliminarPaso = (pasoId) => {
    setChecklist((prev) => prev.filter((item) => item.id !== pasoId));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!titulo.trim()) return;

    const checklistFinal = [...checklist];
    if (nuevoPasoTexto.trim() && checklistFinal.length < 30) {
      checklistFinal.push({
        id: generarIdPaso(),
        texto: nuevoPasoTexto.trim(),
        completado: false,
      });
    }

    onGuardar({
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      etiqueta: etiqueta.trim(),
      color_etiqueta: colorEtiqueta,
      fecha_limite: fechaLimite || null,
      limpiar_fecha_limite: Boolean(tarjetaEditando.fecha_limite && !fechaLimite),
      checklist: checklistFinal,
    });
  };

  return (
    <div className="kanban-modal-backdrop" role="presentation">
      <div
        className="kanban-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-tarjeta-titulo"
      >
        <div className="kanban-modal-header">
          <h3 id="modal-tarjeta-titulo">Detalle de la actividad</h3>
          <button
            type="button"
            className="btn-cerrar-modal-kanban"
            onClick={onCerrar}
            aria-label="Cerrar ventana"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="kanban-modal-form">
          <div className="kanban-campo">
            <label htmlFor="kanban-input-titulo">Título de la actividad *</label>
            <input
              id="kanban-input-titulo"
              type="text"
              maxLength={150}
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>

          <div className="kanban-campo">
            <label htmlFor="kanban-input-desc">Notas o detalles</label>
            <textarea
              id="kanban-input-desc"
              rows={3}
              maxLength={2000}
              placeholder="Anota fórmulas, páginas de guía o recordatorios..."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </div>

          <div className="kanban-campo">
            <div className="kanban-checklist-header">
              <label htmlFor="kanban-input-nuevo-paso" className="kanban-checklist-titulo">
                <ListChecks size={15} />
                <span>Lista de pasos (Checklist)</span>
              </label>
              {progreso.total > 0 && (
                <span className="kanban-checklist-porcentaje">{progreso.porcentaje}%</span>
              )}
            </div>

            {progreso.total > 0 && (
              <div className="kanban-modal-barra-fondo">
                <div
                  className={`kanban-modal-barra-relleno ${
                    progreso.completo ? "completo" : ""
                  }`}
                  style={{ width: `${progreso.porcentaje}%` }}
                />
              </div>
            )}

            {checklist.length > 0 && (
              <ul className="kanban-checklist-items">
                {checklist.map((item) => (
                  <li key={item.id} className="kanban-checklist-item">
                    <button
                      type="button"
                      className="btn-toggle-paso"
                      onClick={() => handleTogglePaso(item.id)}
                      aria-label={
                        item.completado
                          ? `Marcar "${item.texto}" como pendiente`
                          : `Marcar "${item.texto}" como completado`
                      }
                    >
                      {item.completado ? (
                        <CheckSquare size={16} className="icono-check-activo" />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                    <span
                      className={`kanban-paso-texto ${
                        item.completado ? "completado" : ""
                      }`}
                    >
                      {item.texto}
                    </span>
                    <button
                      type="button"
                      className="btn-quitar-paso"
                      onClick={() => handleEliminarPaso(item.id)}
                      aria-label={`Quitar paso "${item.texto}"`}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="kanban-agregar-paso-row">
              <input
                id="kanban-input-nuevo-paso"
                type="text"
                maxLength={200}
                placeholder="Añadir un paso (ej. 1. Leer teoría)..."
                value={nuevoPasoTexto}
                onChange={(e) => setNuevoPasoTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAgregarPaso();
                  }
                }}
              />
              <button
                type="button"
                className="btn-agregar-paso"
                onClick={handleAgregarPaso}
                disabled={!nuevoPasoTexto.trim() || checklist.length >= 30}
              >
                Añadir
              </button>
            </div>
          </div>

          <div className="kanban-fila-doble">
            <div className="kanban-campo">
              <label htmlFor="kanban-input-etiqueta">Etiqueta</label>
              <input
                id="kanban-input-etiqueta"
                type="text"
                maxLength={40}
                placeholder="Ej. Práctica, Examen..."
                value={etiqueta}
                onChange={(e) => setEtiqueta(e.target.value)}
              />
              <div className="kanban-chips-sugeridos">
                {ETIQUETAS_SUGERIDAS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    className={`kanban-chip ${etiqueta === sug ? "activo" : ""}`}
                    onClick={() => setEtiqueta(etiqueta === sug ? "" : sug)}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            <div className="kanban-campo">
              <label htmlFor="kanban-input-fecha">Fecha objetivo</label>
              <input
                id="kanban-input-fecha"
                type="date"
                value={fechaLimite}
                onChange={(e) => setFechaLimite(e.target.value)}
              />
            </div>
          </div>

          <div className="kanban-campo">
            <span className="kanban-label-texto">Color de acento</span>
            <div className="kanban-colores-grid">
              {COLORES_DISPONIBLES.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  className={`kanban-color-btn ${colorEtiqueta === c.hex ? "seleccionado" : ""}`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setColorEtiqueta(c.hex)}
                  title={c.nombre}
                  aria-label={`Color ${c.nombre}`}
                >
                  {colorEtiqueta === c.hex && <Check size={14} color="#0f172a" />}
                </button>
              ))}
            </div>
          </div>

          <div className="kanban-modal-footer">
            <button
              type="button"
              className="btn-kanban-secundario"
              onClick={onCerrar}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-kanban-primario"
              disabled={guardando || !titulo.trim()}
            >
              {guardando ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MiTablero() {
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();
  const apiUrl = import.meta.env.VITE_API_URL;

  const [columnas, setColumnas] = useState([]);
  const [tarjetas, setTarjetas] = useState([]);
  const [limites, setLimites] = useState({
    ilimitado: false,
    max_columnas: 3,
    max_tarjetas: 12,
    columnas_actuales: 0,
    tarjetas_actuales: 0,
  });
  const [cargando, setCargando] = useState(true);

  const [tarjetaArrastrada, setTarjetaArrastrada] = useState(null);
  const [objetivoDrop, setObjetivoDrop] = useState(null);

  const [columnaArrastrada, setColumnaArrastrada] = useState(null);
  const [objetivoDropColumna, setObjetivoDropColumna] = useState(null);

  const [columnaInlineId, setColumnaInlineId] = useState(null);
  const [tituloTarjetaInline, setTituloTarjetaInline] = useState("");
  const [creandoInline, setCreandoInline] = useState(false);

  const [creandoColumna, setCreandoColumna] = useState(false);
  const [nuevoTituloColumna, setNuevoTituloColumna] = useState("");
  const [nuevoColorColumna, setNuevoColorColumna] = useState("#a855f7");
  const [guardandoColumna, setGuardandoColumna] = useState(false);

  const [columnaEditandoId, setColumnaEditandoId] = useState(null);
  const [tituloColumnaEditado, setTituloColumnaEditado] = useState("");

  const [tarjetaEditando, setTarjetaEditando] = useState(null);
  const [guardandoTarjeta, setGuardandoTarjeta] = useState(false);

  const headersAuth = useMemo(
    () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${user?.token}`,
    }),
    [user?.token]
  );

  const cargarTablero = useCallback(() => {
    if (!user?.token) return;
    setCargando(true);

    fetch(`${apiUrl}/kanban`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo cargar el tablero");
        return res.json();
      })
      .then((data) => {
        setColumnas(data.columnas || []);
        setTarjetas(data.tarjetas || []);
        if (data.limites) {
          setLimites(data.limites);
        }
        setCargando(false);
      })
      .catch(() => {
        showToast("Error al cargar tu tablero", "error");
        setCargando(false);
      });
  }, [apiUrl, user?.token, showToast]);

  useEffect(() => {
    cargarTablero();
  }, [cargarTablero]);

  const tarjetasPorColumna = useMemo(() => {
    const mapa = new Map();
    for (const col of columnas) {
      mapa.set(col.id, []);
    }
    const ordenadas = [...tarjetas].sort((a, b) => a.posicion - b.posicion || a.id - b.id);
    for (const t of ordenadas) {
      if (mapa.has(t.columna_id)) {
        mapa.get(t.columna_id).push(t);
      }
    }
    return mapa;
  }, [columnas, tarjetas]);

  const limiteColumnasAlcanzado =
    !limites.ilimitado &&
    limites.max_columnas !== null &&
    columnas.length >= limites.max_columnas;

  const limiteTarjetasAlcanzado =
    !limites.ilimitado &&
    limites.max_tarjetas !== null &&
    tarjetas.length >= limites.max_tarjetas;

  const mostrarAvisoLimite = (tipo) => {
    const esLista = tipo === "columnas";
    const maximo = esLista ? limites.max_columnas : limites.max_tarjetas;
    const elementoTexto = esLista ? "listas" : "tarjetas activas";
    const sugerencia = esLista
      ? "Puedes renombrar o eliminar una lista existente para reorganizar tu espacio."
      : "Puedes eliminar tarjetas que ya completaste para liberar espacio.";

    showModal({
      title: "Capacidad máxima alcanzada",
      message: `Actualmente tienes un límite de ${maximo} ${elementoTexto} en tu tablero. ${sugerencia}`,
      onConfirm: () => {},
    });
  };

  const handleIntentarNuevaColumna = () => {
    if (limiteColumnasAlcanzado) {
      mostrarAvisoLimite("columnas");
      return;
    }
    setCreandoColumna(true);
    setNuevoTituloColumna("");
    setNuevoColorColumna("#a855f7");
  };

  const handleGuardarNuevaColumna = (e) => {
    e.preventDefault();
    const titulo = nuevoTituloColumna.trim();
    if (!titulo || guardandoColumna) return;

    setGuardandoColumna(true);
    fetch(`${apiUrl}/kanban/columnas`, {
      method: "POST",
      headers: headersAuth,
      body: JSON.stringify({ titulo, color: nuevoColorColumna }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "No se pudo crear la lista");
        return data;
      })
      .then((nuevaCol) => {
        setColumnas((prev) => [...prev, nuevaCol]);
        setCreandoColumna(false);
        setNuevoTituloColumna("");
        showToast("Lista creada", "success");
      })
      .catch((err) => {
        showToast(err.message, "error");
      })
      .finally(() => setGuardandoColumna(false));
  };

  const handleGuardarRenombreColumna = (columnaId) => {
    const titulo = tituloColumnaEditado.trim();
    setColumnaEditandoId(null);
    if (!titulo) return;

    const prevColumnas = columnas;
    setColumnas((prev) =>
      prev.map((c) => (c.id === columnaId ? { ...c, titulo } : c))
    );

    fetch(`${apiUrl}/kanban/columnas/${columnaId}`, {
      method: "PATCH",
      headers: headersAuth,
      body: JSON.stringify({ titulo }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo actualizar la lista");
      })
      .catch(() => {
        setColumnas(prevColumnas);
        showToast("No se pudo renombrar la lista", "error");
      });
  };

  const handleEliminarColumna = (columna) => {
    const cantidadTarjetas = (tarjetasPorColumna.get(columna.id) || []).length;
    const detalleExtra =
      cantidadTarjetas > 0
        ? ` Se eliminarán también sus ${cantidadTarjetas} tarjeta(s).`
        : "";

    showModal({
      title: `¿Eliminar la lista "${columna.titulo}"?`,
      message: `Esta acción no se puede deshacer.${detalleExtra}`,
      onConfirm: () => {
        const prevColumnas = columnas;
        const prevTarjetas = tarjetas;
        setColumnas((prev) => prev.filter((c) => c.id !== columna.id));
        setTarjetas((prev) => prev.filter((t) => t.columna_id !== columna.id));

        fetch(`${apiUrl}/kanban/columnas/${columna.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${user.token}` },
        })
          .then((res) => {
            if (!res.ok) throw new Error("Error al eliminar la lista");
            showToast("Lista eliminada", "success");
          })
          .catch(() => {
            setColumnas(prevColumnas);
            setTarjetas(prevTarjetas);
            showToast("No se pudo eliminar la lista", "error");
          });
      },
    });
  };

  /* Creación rápida inline de tarjeta */
  const handleAbrirCreacionInline = (columnaId) => {
    if (limiteTarjetasAlcanzado) {
      mostrarAvisoLimite("tarjetas");
      return;
    }
    setColumnaInlineId(columnaId);
    setTituloTarjetaInline("");
  };

  const handleCrearTarjetaInline = (columnaId) => {
    const titulo = tituloTarjetaInline.trim();
    if (!titulo || creandoInline) return;

    if (limiteTarjetasAlcanzado) {
      setColumnaInlineId(null);
      mostrarAvisoLimite("tarjetas");
      return;
    }

    const columna = columnas.find((c) => c.id === columnaId);
    const colorPorDefecto = columna?.color || "#a855f7";

    setCreandoInline(true);
    fetch(`${apiUrl}/kanban/tarjetas`, {
      method: "POST",
      headers: headersAuth,
      body: JSON.stringify({
        columna_id: columnaId,
        titulo,
        color_etiqueta: colorPorDefecto,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "No se pudo crear la tarjeta");
        return data;
      })
      .then((tarjetaCreada) => {
        const totalSiguiente = tarjetas.length + 1;
        setTarjetas((prev) => [...prev, tarjetaCreada]);
        setTituloTarjetaInline("");
        if (
          !limites.ilimitado &&
          limites.max_tarjetas !== null &&
          totalSiguiente >= limites.max_tarjetas
        ) {
          setColumnaInlineId(null);
        }
        showToast("Tarjeta añadida", "success");
      })
      .catch((err) => {
        showToast(err.message, "error");
      })
      .finally(() => setCreandoInline(false));
  };

  const handleGuardarDetalleTarjeta = (payload) => {
    if (!tarjetaEditando || guardandoTarjeta) return;
    setGuardandoTarjeta(true);

    fetch(`${apiUrl}/kanban/tarjetas/${tarjetaEditando.id}`, {
      method: "PATCH",
      headers: headersAuth,
      body: JSON.stringify(payload),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "No se pudo guardar la tarjeta");
        return data;
      })
      .then((tarjetaGuardada) => {
        setTarjetas((prev) =>
          prev.map((t) => (t.id === tarjetaGuardada.id ? tarjetaGuardada : t))
        );
        setTarjetaEditando(null);
        showToast("Actividad actualizada", "success");
      })
      .catch((err) => {
        showToast(err.message, "error");
      })
      .finally(() => setGuardandoTarjeta(false));
  };

  const handleEliminarTarjeta = (tarjeta) => {
    showModal({
      title: "¿Eliminar esta tarjeta?",
      message: `Se quitará "${tarjeta.titulo}" de tu tablero.`,
      onConfirm: () => {
        const prevTarjetas = tarjetas;
        setTarjetas((prev) => prev.filter((t) => t.id !== tarjeta.id));

        fetch(`${apiUrl}/kanban/tarjetas/${tarjeta.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${user.token}` },
        })
          .then((res) => {
            if (!res.ok) throw new Error("Error al eliminar tarjeta");
            showToast("Tarjeta eliminada", "success");
          })
          .catch(() => {
            setTarjetas(prevTarjetas);
            showToast("No se pudo eliminar la tarjeta", "error");
          });
      },
    });
  };

  const ejecutarMovimientoTarjeta = (tarjeta, columnaDestinoId, indiceInsercion) => {
    const listaDestinoSinActual = (tarjetasPorColumna.get(columnaDestinoId) || []).filter(
      (t) => t.id !== tarjeta.id
    );
    const nuevaPosicion = calcularNuevaPosicion(listaDestinoSinActual, indiceInsercion);

    if (
      tarjeta.columna_id === columnaDestinoId &&
      Math.abs(tarjeta.posicion - nuevaPosicion) < 0.0001
    ) {
      return;
    }

    const prevTarjetas = tarjetas;
    setTarjetas((prev) =>
      prev.map((t) =>
        t.id === tarjeta.id
          ? { ...t, columna_id: columnaDestinoId, posicion: nuevaPosicion }
          : t
      )
    );

    fetch(`${apiUrl}/kanban/tarjetas/${tarjeta.id}/mover`, {
      method: "PATCH",
      headers: headersAuth,
      body: JSON.stringify({
        columna_id: columnaDestinoId,
        posicion: nuevaPosicion,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Error al mover tarjeta");
        return res.json();
      })
      .then((tarjetaActualizada) => {
        setTarjetas((prev) =>
          prev.map((t) => (t.id === tarjetaActualizada.id ? tarjetaActualizada : t))
        );
      })
      .catch(() => {
        setTarjetas(prevTarjetas);
        showToast("No se pudo guardar la nueva posición", "error");
      });
  };

  /* Drag & Drop de Tarjetas */
  const handleDragStartTarjeta = (e, tarjeta) => {
    e.stopPropagation();
    setTarjetaArrastrada(tarjeta);
    setColumnaArrastrada(null);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `tarjeta:${tarjeta.id}`);
  };

  const handleDragEndTarjeta = () => {
    setTarjetaArrastrada(null);
    setObjetivoDrop(null);
  };

  const handleDragOverTarjeta = (e, tarjetaDestino) => {
    if (!tarjetaArrastrada) return;
    e.preventDefault();
    e.stopPropagation();
    if (tarjetaArrastrada.id === tarjetaDestino.id) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const mitad = rect.top + rect.height / 2;
    const posicion = e.clientY < mitad ? "antes" : "despues";

    setObjetivoDrop({
      columnaId: tarjetaDestino.columna_id,
      tarjetaId: tarjetaDestino.id,
      posicion,
    });
  };

  const handleDropEnTarjeta = (e, tarjetaDestino) => {
    if (!tarjetaArrastrada) return;
    e.preventDefault();
    e.stopPropagation();

    const listaDestino = (tarjetasPorColumna.get(tarjetaDestino.columna_id) || []).filter(
      (t) => t.id !== tarjetaArrastrada.id
    );
    const idxBase = listaDestino.findIndex((t) => t.id === tarjetaDestino.id);
    const desplazar = objetivoDrop?.posicion === "despues" ? 1 : 0;
    const indiceFinal = idxBase === -1 ? listaDestino.length : idxBase + desplazar;

    ejecutarMovimientoTarjeta(tarjetaArrastrada, tarjetaDestino.columna_id, indiceFinal);
    setTarjetaArrastrada(null);
    setObjetivoDrop(null);
  };

  /* Drag & Drop de Columnas + caída de tarjeta en columna */
  const handleDragStartColumna = (e, columna) => {
    setColumnaArrastrada(columna);
    setTarjetaArrastrada(null);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `columna:${columna.id}`);
  };

  const handleDragEndColumna = () => {
    setColumnaArrastrada(null);
    setObjetivoDropColumna(null);
  };

  const ejecutarMovimientoColumna = (columnaMover, indiceInsercion) => {
    const otrasColumnas = columnas.filter((c) => c.id !== columnaMover.id);
    const nuevaPosicion = calcularNuevaPosicion(otrasColumnas, indiceInsercion);

    if (Math.abs(columnaMover.posicion - nuevaPosicion) < 0.0001) {
      return;
    }

    const prevColumnas = columnas;
    const actualizadas = columnas
      .map((c) => (c.id === columnaMover.id ? { ...c, posicion: nuevaPosicion } : c))
      .sort((a, b) => a.posicion - b.posicion || a.id - b.id);

    setColumnas(actualizadas);

    fetch(`${apiUrl}/kanban/columnas/${columnaMover.id}/mover`, {
      method: "PATCH",
      headers: headersAuth,
      body: JSON.stringify({ posicion: nuevaPosicion }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Error al mover lista");
        return res.json();
      })
      .then((colActualizada) => {
        setColumnas((prev) =>
          prev
            .map((c) => (c.id === colActualizada.id ? colActualizada : c))
            .sort((a, b) => a.posicion - b.posicion || a.id - b.id)
        );
      })
      .catch(() => {
        setColumnas(prevColumnas);
        showToast("No se pudo reordenar la lista", "error");
      });
  };

  const handleDragOverColumna = (e, columnaDestino) => {
    if (tarjetaArrastrada) {
      e.preventDefault();
      setObjetivoDrop({
        columnaId: columnaDestino.id,
        tarjetaId: null,
        posicion: "fin",
      });
      return;
    }

    if (columnaArrastrada && columnaArrastrada.id !== columnaDestino.id) {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const mitadHorizontal = rect.left + rect.width / 2;
      const lado = e.clientX < mitadHorizontal ? "antes" : "despues";
      setObjetivoDropColumna({ columnaId: columnaDestino.id, lado });
    }
  };

  const handleDropEnColumna = (e, columnaDestino) => {
    e.preventDefault();

    if (tarjetaArrastrada) {
      const listaDestino = (tarjetasPorColumna.get(columnaDestino.id) || []).filter(
        (t) => t.id !== tarjetaArrastrada.id
      );
      ejecutarMovimientoTarjeta(tarjetaArrastrada, columnaDestino.id, listaDestino.length);
      setTarjetaArrastrada(null);
      setObjetivoDrop(null);
      return;
    }

    if (columnaArrastrada && columnaArrastrada.id !== columnaDestino.id) {
      const otras = columnas.filter((c) => c.id !== columnaArrastrada.id);
      const idxBase = otras.findIndex((c) => c.id === columnaDestino.id);
      const desplazar = objetivoDropColumna?.lado === "despues" ? 1 : 0;
      const indiceFinal = idxBase === -1 ? otras.length : idxBase + desplazar;
      ejecutarMovimientoColumna(columnaArrastrada, indiceFinal);
    }

    setColumnaArrastrada(null);
    setObjetivoDropColumna(null);
  };

  if (cargando) {
    return (
      <div className="tablero-container">
        <div className="tablero-skeleton-header" />
        <div className="tablero-skeleton-grid">
          <div className="tablero-skeleton-col" />
          <div className="tablero-skeleton-col" />
          <div className="tablero-skeleton-col" />
        </div>
      </div>
    );
  }

  return (
    <section className="tablero-container">
      <header className="tablero-header">
        <div>
          <h1 className="tablero-titulo">Mi Tablero de Estudio</h1>
          <p className="tablero-subtitulo">
            Organiza tus temas, ejercicios y metas arrastrando tarjetas o listas.
          </p>
        </div>

        <div className="tablero-controles-header">
          {!limites.ilimitado && (
            <div
              className={`tablero-cupo-badge ${
                limiteTarjetasAlcanzado || limiteColumnasAlcanzado ? "lleno" : ""
              }`}
              title="Capacidad actual de tu tablero"
            >
              <Info size={14} />
              <span>
                {tarjetas.length}/{limites.max_tarjetas} tarjetas · {columnas.length}/
                {limites.max_columnas} listas
              </span>
            </div>
          )}

          <button
            type="button"
            className={`btn-nueva-lista-header ${
              limiteColumnasAlcanzado ? "cupo-completo" : ""
            }`}
            onClick={handleIntentarNuevaColumna}
          >
            <Plus size={16} />
            <span>Nueva lista</span>
          </button>
        </div>
      </header>

      <div className="tablero-pizarra">
        {columnas.map((col) => {
          const listaTarjetas = tarjetasPorColumna.get(col.id) || [];
          const esColumnaDestinoTarjeta = objetivoDrop?.columnaId === col.id;
          const esColumnaArrastrada = columnaArrastrada?.id === col.id;
          const dropColAntes =
            objetivoDropColumna?.columnaId === col.id &&
            objetivoDropColumna?.lado === "antes";
          const dropColDespues =
            objetivoDropColumna?.columnaId === col.id &&
            objetivoDropColumna?.lado === "despues";

          return (
            <section
              key={col.id}
              className={[
                "kanban-columna",
                esColumnaDestinoTarjeta ? "columna-activa-drop" : "",
                esColumnaArrastrada ? "columna-arrastrando" : "",
                dropColAntes ? "drop-col-antes" : "",
                dropColDespues ? "drop-col-despues" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onDragOver={(e) => handleDragOverColumna(e, col)}
              onDrop={(e) => handleDropEnColumna(e, col)}
            >
              <div
                draggable={columnaEditandoId !== col.id}
                className="kanban-columna-header"
                style={{ borderTopColor: col.color }}
                onDragStart={(e) => handleDragStartColumna(e, col)}
                onDragEnd={handleDragEndColumna}
                title="Arrastra el encabezado para reordenar esta lista"
              >
                {columnaEditandoId === col.id ? (
                  <input
                    type="text"
                    className="input-renombrar-columna"
                    maxLength={80}
                    value={tituloColumnaEditado}
                    autoFocus
                    aria-label="Nuevo nombre de lista"
                    onChange={(e) => setTituloColumnaEditado(e.target.value)}
                    onBlur={() => handleGuardarRenombreColumna(col.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleGuardarRenombreColumna(col.id);
                      if (e.key === "Escape") setColumnaEditandoId(null);
                    }}
                  />
                ) : (
                  <div className="kanban-columna-titulo-wrap">
                    <span
                      className="kanban-columna-punto"
                      style={{ backgroundColor: col.color }}
                    />
                    <h2 className="kanban-columna-titulo">{col.titulo}</h2>
                    <span className="kanban-columna-contador">{listaTarjetas.length}</span>
                  </div>
                )}

                <div className="kanban-columna-acciones">
                  <button
                    type="button"
                    className="btn-icono-columna"
                    onClick={() => {
                      setColumnaEditandoId(col.id);
                      setTituloColumnaEditado(col.titulo);
                    }}
                    title="Renombrar lista"
                    aria-label={`Renombrar lista ${col.titulo}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icono-columna peligro"
                    onClick={() => handleEliminarColumna(col)}
                    title="Eliminar lista"
                    aria-label={`Eliminar lista ${col.titulo}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="kanban-tarjetas-lista">
                {listaTarjetas.length === 0 && columnaInlineId !== col.id ? (
                  <div className="kanban-columna-vacia">
                    Arrastra una tarjeta aquí o crea una nueva actividad.
                  </div>
                ) : (
                  listaTarjetas.map((tarjeta) => (
                    <TarjetaKanban
                      key={tarjeta.id}
                      tarjeta={tarjeta}
                      estaArrastrando={tarjetaArrastrada?.id === tarjeta.id}
                      indicadorAntes={
                        objetivoDrop?.tarjetaId === tarjeta.id &&
                        objetivoDrop?.posicion === "antes"
                      }
                      indicadorDespues={
                        objetivoDrop?.tarjetaId === tarjeta.id &&
                        objetivoDrop?.posicion === "despues"
                      }
                      onDragStart={handleDragStartTarjeta}
                      onDragEnd={handleDragEndTarjeta}
                      onDragOverTarjeta={handleDragOverTarjeta}
                      onDropEnTarjeta={handleDropEnTarjeta}
                      onAbrirDetalle={(t) => setTarjetaEditando(t)}
                      onEliminar={handleEliminarTarjeta}
                    />
                  ))
                )}

                {columnaInlineId === col.id && (
                  <div className="kanban-inline-creator">
                    <textarea
                      rows={2}
                      maxLength={150}
                      autoFocus
                      aria-label="Título de la nueva tarjeta"
                      placeholder="Escribe un título y presiona Enter..."
                      value={tituloTarjetaInline}
                      onChange={(e) => setTituloTarjetaInline(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleCrearTarjetaInline(col.id);
                        }
                        if (e.key === "Escape") {
                          setColumnaInlineId(null);
                          setTituloTarjetaInline("");
                        }
                      }}
                    />
                    <div className="kanban-inline-acciones">
                      <button
                        type="button"
                        className="btn-kanban-primario compacto"
                        disabled={creandoInline || !tituloTarjetaInline.trim()}
                        onClick={() => handleCrearTarjetaInline(col.id)}
                      >
                        {creandoInline ? "Añadiendo..." : "Añadir tarjeta"}
                      </button>
                      <button
                        type="button"
                        className="btn-cerrar-inline"
                        onClick={() => {
                          setColumnaInlineId(null);
                          setTituloTarjetaInline("");
                        }}
                        aria-label="Cancelar creación de tarjeta"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {columnaInlineId !== col.id && (
                <button
                  type="button"
                  className={`btn-agregar-tarjeta ${
                    limiteTarjetasAlcanzado ? "cupo-completo" : ""
                  }`}
                  onClick={() => handleAbrirCreacionInline(col.id)}
                >
                  <Plus size={15} />
                  <span>Añadir tarjeta</span>
                </button>
              )}
            </section>
          );
        })}

        {creandoColumna && (
          <form
            className="kanban-columna form-nueva-columna"
            onSubmit={handleGuardarNuevaColumna}
          >
            <label htmlFor="input-nueva-lista" className="kanban-label-texto">
              Nombre de la lista
            </label>
            <input
              id="input-nueva-lista"
              type="text"
              maxLength={80}
              required
              autoFocus
              placeholder="Ej. Simulacros, Dudas..."
              value={nuevoTituloColumna}
              onChange={(e) => setNuevoTituloColumna(e.target.value)}
            />

            <div className="kanban-colores-grid compacto">
              {COLORES_DISPONIBLES.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  className={`kanban-color-btn ${
                    nuevoColorColumna === c.hex ? "seleccionado" : ""
                  }`}
                  style={{ backgroundColor: c.hex }}
                  onClick={() => setNuevoColorColumna(c.hex)}
                  aria-label={`Color ${c.nombre}`}
                />
              ))}
            </div>

            <div className="form-nueva-columna-btns">
              <button
                type="submit"
                className="btn-kanban-primario"
                disabled={guardandoColumna || !nuevoTituloColumna.trim()}
              >
                {guardandoColumna ? "Creando..." : "Crear lista"}
              </button>
              <button
                type="button"
                className="btn-kanban-secundario"
                onClick={() => setCreandoColumna(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>

      <ModalEditorTarjeta
        abierto={Boolean(tarjetaEditando)}
        tarjetaEditando={tarjetaEditando}
        guardando={guardandoTarjeta}
        onCerrar={() => setTarjetaEditando(null)}
        onGuardar={handleGuardarDetalleTarjeta}
      />
    </section>
  );
}