import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  HelpCircle,
  X,
  Sliders,
  Grid3X3,
  Layers,
  Pencil,
  Keyboard,
  Trophy,
  CheckCircle2,
} from "lucide-react";

const TABS_GUIA = [
  { id: "interfaz", etiqueta: "Cómo usar la interfaz", Icono: Sliders },
  { id: "reglas", etiqueta: "Reglas del Sudoku", Icono: Grid3X3 },
];

const SECCIONES_INTERFAZ = [
  {
    id: "tableros-independientes",
    Icono: Layers,
    titulo: "3 tableros guardados en paralelo",
    descripcion:
      "Fácil, Medio y Difícil conservan su propio tablero, notas y tiempo de forma independiente. Puedes cambiar de dificultad y volver cuando quieras; solo el botón Nuevo reinicia el tablero activo.",
  },
  {
    id: "herramientas-tablero",
    Icono: Pencil,
    titulo: "Notas, Borrar y Pistas",
    descripcion:
      "Activa Notas para apuntar candidatos pequeños dentro de una celda vacía; al acertar un número, sus notas relacionadas se limpian solas. Dispones de hasta 3 pistas por partida.",
  },
  {
    id: "atajos-teclado",
    Icono: Keyboard,
    titulo: "Controles táctiles y teclado (PC)",
    descripcion:
      "Toca una celda y luego un número inferior. En PC puedes usar las flechas para moverte, teclas 1–9 para escribir, N para activar/desactivar Notas y Retroceso para borrar.",
  },
  {
    id: "vidas-pausa-records",
    Icono: Trophy,
    titulo: "Errores, Pausa y Mis Mejores Puntajes",
    descripcion:
      "Tienes un máximo de 3 errores por tablero. Pausar detiene el reloj y oculta los números. Al ganar puedes guardar hasta 3 récords personales (10 para administradores) con fecha y hora.",
  },
];

const REGLAS_SUDOKU = [
  {
    id: "regla-numeros",
    titulo: "Completa la cuadrícula 9×9",
    descripcion:
      "Llena todas las casillas vacías usando únicamente dígitos del 1 al 9.",
  },
  {
    id: "regla-no-repetir",
    titulo: "Sin repetir en fila, columna ni caja",
    descripcion:
      "Cada fila horizontal, cada columna vertical y cada bloque marcado de 3×3 debe contener los números del 1 al 9 sin duplicados.",
  },
  {
    id: "regla-deduccion",
    titulo: "Deducción lógica, sin adivinar",
    descripcion:
      "Cada tablero generado tiene una única solución válida. Si dudas entre varios candidatos en una casilla, apúntalos con el modo Notas antes de decidir.",
  },
];

export default function GuiaSudoku() {
  const [abierta, setAbierta] = useState(false);
  const [tabActiva, setTabActiva] = useState("interfaz");

  const cerrarGuia = useCallback(() => setAbierta(false), []);

  useEffect(() => {
    if (!abierta) return undefined;

    document.body.style.overflow = "hidden";

    const manejarEscape = (e) => {
      if (e.key === "Escape") {
        cerrarGuia();
      }
    };

    document.addEventListener("keydown", manejarEscape);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", manejarEscape);
    };
  }, [abierta, cerrarGuia]);

  return (
    <>
      <button
        type="button"
        className="sudoku-guia-top-btn"
        onClick={() => setAbierta(true)}
        aria-label="Abrir guía de juego e interfaz"
      >
        <HelpCircle size={16} />
        <span>¿Cómo jugar?</span>
      </button>

      {abierta &&
        createPortal(
          <div
            className="sudoku-guia-backdrop"
            onClick={cerrarGuia}
            role="presentation"
          >
            <div
              className="sudoku-guia-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="sudoku-guia-titulo"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sudoku-guia-header">
                <div className="sudoku-guia-titulo-grupo">
                  <span className="sudoku-guia-icono-header">
                    <HelpCircle size={20} />
                  </span>
                  <div>
                    <h2 id="sudoku-guia-titulo" className="sudoku-guia-titulo">
                      Guía rápida de Sudoku
                    </h2>
                    <p className="sudoku-guia-subtitulo">
                      Domina los controles de la pantalla y las reglas básicas
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="sudoku-guia-cerrar"
                  onClick={cerrarGuia}
                  aria-label="Cerrar guía"
                >
                  <X size={20} />
                </button>
              </div>

              <div
                className="sudoku-guia-tabs"
                role="tablist"
                aria-label="Secciones de la guía"
              >
                {TABS_GUIA.map(({ id, etiqueta, Icono }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tabActiva === id}
                    className={`sudoku-guia-tab ${
                      tabActiva === id ? "activa" : ""
                    }`}
                    onClick={() => setTabActiva(id)}
                  >
                    <Icono size={15} />
                    <span>{etiqueta}</span>
                  </button>
                ))}
              </div>

              <div className="sudoku-guia-cuerpo">
                {tabActiva === "interfaz" ? (
                  <div className="sudoku-guia-lista">
                    {SECCIONES_INTERFAZ.map(({ id, Icono, titulo, descripcion }) => (
                      <div key={id} className="sudoku-guia-item">
                        <span className="sudoku-guia-item-icono">
                          <Icono size={16} />
                        </span>
                        <div className="sudoku-guia-item-texto">
                          <h3>{titulo}</h3>
                          <p>{descripcion}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="sudoku-guia-lista">
                    {REGLAS_SUDOKU.map(({ id, titulo, descripcion }) => (
                      <div key={id} className="sudoku-guia-item">
                        <span className="sudoku-guia-item-icono regla">
                          <CheckCircle2 size={16} />
                        </span>
                        <div className="sudoku-guia-item-texto">
                          <h3>{titulo}</h3>
                          <p>{descripcion}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="sudoku-guia-footer">
                <button
                  type="button"
                  className="sudoku-btn-overlay"
                  onClick={cerrarGuia}
                >
                  ¡Entendido, a jugar!
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}