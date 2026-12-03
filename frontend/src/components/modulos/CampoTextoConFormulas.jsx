import { useEffect, useRef, useState, useCallback } from "react";
import "mathlive";
import "./CampoTextoConFormulas.css";
import {
  limpiarLatexMathLive,
  normalizarLatex,
  segmentarTextoAutoMath,
  tokenizarFormatoInline,
} from "../../utils/textoMatematicoParser";

const SIMBOLOS_RAPIDOS = [
  { etiqueta: "a/b", titulo: "Fracción", latex: "\\frac{#0}{#?}" },
  { etiqueta: "xⁿ", titulo: "Exponente", latex: "^{#0}" },
  { etiqueta: "xₙ", titulo: "Subíndice", latex: "_{#0}" },
  { etiqueta: "√x", titulo: "Raíz cuadrada", latex: "\\sqrt{#0}" },
  { etiqueta: "ⁿ√x", titulo: "Raíz n-ésima", latex: "\\sqrt[#0]{#?}" },
  { etiqueta: "·", titulo: "Multiplicación", latex: "\\cdot " },
  { etiqueta: "×", titulo: "Por", latex: "\\times " },
  { etiqueta: "±", titulo: "Más menos", latex: "\\pm " },
  { etiqueta: "≠", titulo: "Diferente", latex: "\\neq " },
  { etiqueta: "≤", titulo: "Menor o igual", latex: "\\leq " },
  { etiqueta: "≥", titulo: "Mayor o igual", latex: "\\geq " },
  { etiqueta: "π", titulo: "Pi", latex: "\\pi " },
  { etiqueta: "θ", titulo: "Theta", latex: "\\theta " },
];

const REGEX_DELIMITADORES =
  /(\$\$[\s\S]+?\$\$|\$(?!\s)[^$\n]+?(?<!\s)\$|\$[^$\s]\$)/g;

function parsearTextoYMath(texto) {
  if (!texto) return [];
  const partes = String(texto).split(REGEX_DELIMITADORES);

  return partes.flatMap((parte) => {
    if (!parte) return [];
    if (parte.startsWith("$$") && parte.endsWith("$$")) {
      return [{ tipo: "math", valor: normalizarLatex(parte.slice(2, -2).trim()) }];
    }
    if (parte.startsWith("$") && parte.endsWith("$")) {
      return [{ tipo: "math", valor: normalizarLatex(parte.slice(1, -1).trim()) }];
    }
    return segmentarTextoAutoMath(parte);
  });
}

function envolverFormatoSerializado(elemento, textoInterno) {
  if (!textoInterno) return "";
  const tag = elemento.tagName;
  const estilo = elemento.style;

  const esBold =
    tag === "STRONG" ||
    tag === "B" ||
    estilo?.fontWeight === "bold" ||
    Number(estilo?.fontWeight) >= 600;

  const esUnderline =
    tag === "U" || (estilo?.textDecoration || "").includes("underline");

  let resultado = textoInterno;
  if (esUnderline) resultado = `__${resultado}__`;
  if (esBold) resultado = `**${resultado}**`;
  return resultado;
}

function serializarNodo(nodo) {
  if (nodo.nodeType === Node.TEXT_NODE) {
    return (nodo.textContent || "").replaceAll("\u200B", "");
  }
  if (nodo.nodeType !== Node.ELEMENT_NODE) return "";

  if (nodo.tagName === "MATH-FIELD") {
    const latex = limpiarLatexMathLive(nodo.value || "").trim();
    return latex ? `$${latex}$` : "";
  }
  if (nodo.tagName === "BR") {
    return "\n";
  }

  let interno = "";
  nodo.childNodes.forEach((hijo) => {
    interno += serializarNodo(hijo);
  });

  return envolverFormatoSerializado(nodo, interno);
}

function enfocarPosicionTrasEliminar(padre, prev) {
  if (!padre) return;
  padre.focus();
  const sel = window.getSelection();
  if (!sel) return;
  const rango = document.createRange();
  if (prev && prev.nodeType === Node.TEXT_NODE) {
    rango.setStart(prev, prev.textContent.length);
  } else {
    rango.selectNodeContents(padre);
    rango.collapse(false);
  }
  sel.removeAllRanges();
  sel.addRange(rango);
}

export default function CampoTextoConFormulas({
  id,
  valor = "",
  onChange,
  placeholder = "",
  multilinea = false,
}) {
  const editorRef = useRef(null);
  const ultimoValorEmitidoRef = useRef(null);
  const mathFieldActivoRef = useRef(null);
  const [estaEnfocado, setEstaEnfocado] = useState(false);

  const emitirCambio = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;

    let resultado = "";
    el.childNodes.forEach((nodo, idx) => {
      if (
        nodo.nodeType === Node.ELEMENT_NODE &&
        (nodo.tagName === "DIV" || nodo.tagName === "P") &&
        idx > 0 &&
        !resultado.endsWith("\n")
      ) {
        resultado += "\n";
      }
      resultado += serializarNodo(nodo);
    });

    ultimoValorEmitidoRef.current = resultado;
    onChange(resultado);
  }, [onChange]);

  const salirDeMathField = useCallback((mf, direccion = "forward") => {
    const contenedor = editorRef.current;
    if (!contenedor || !mf.parentNode) return;

    contenedor.focus();
    const seleccion = window.getSelection();
    if (!seleccion) return;
    const rango = document.createRange();

    if (direccion === "backward") {
      rango.setStartBefore(mf);
      rango.collapse(true);
    } else {
      let siguiente = mf.nextSibling;
      if (!siguiente || siguiente.nodeType !== Node.TEXT_NODE) {
        siguiente = document.createTextNode("\u200B");
        mf.parentNode.insertBefore(siguiente, mf.nextSibling);
      }
      rango.setStart(siguiente, siguiente.textContent.startsWith("\u200B") ? 1 : 0);
      rango.collapse(true);
    }

    seleccion.removeAllRanges();
    seleccion.addRange(rango);
    mathFieldActivoRef.current = null;
  }, []);

  const crearElementoMathField = useCallback(
    (latexInicial = "") => {
      const mf = document.createElement("math-field");
      mf.className = "math-inline-embed";
      mf.value = normalizarLatex(latexInicial);

      mf.addEventListener("focus", () => {
        mathFieldActivoRef.current = mf;
        setEstaEnfocado(true);
      });

      mf.addEventListener("blur", () => {
        if (mathFieldActivoRef.current === mf) {
          mathFieldActivoRef.current = null;
        }
        emitirCambio();
      });

      mf.addEventListener("input", emitirCambio);

      mf.addEventListener("move-out", (ev) => {
        ev.preventDefault();
        salirDeMathField(mf, ev.detail?.direction || "forward");
      });

      mf.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          salirDeMathField(mf, "forward");
          return;
        }
        if (ev.key === "Backspace" && !mf.value) {
          ev.preventDefault();
          ev.stopPropagation();
          const padre = mf.parentNode;
          const prev = mf.previousSibling;
          mf.remove();
          enfocarPosicionTrasEliminar(padre, prev);
          emitirCambio();
        }
      });

      return mf;
    },
    [emitirCambio, salirDeMathField]
  );

  const poblarNodoConTexto = useCallback(
    (contenedorDestino, textoFuente) => {
      const tokensFormato = tokenizarFormatoInline(textoFuente);

      tokensFormato.forEach((tok) => {
        if (tok.tipo === "negrita") {
          const strong = document.createElement("strong");
          poblarNodoConTexto(strong, tok.contenido);
          contenedorDestino.appendChild(strong);
          return;
        }

        if (tok.tipo === "subrayado") {
          const u = document.createElement("u");
          poblarNodoConTexto(u, tok.contenido);
          contenedorDestino.appendChild(u);
          return;
        }

        const segmentos = parsearTextoYMath(tok.contenido);
        segmentos.forEach((seg) => {
          if (seg.tipo === "math") {
            const mf = crearElementoMathField(seg.valor);
            contenedorDestino.appendChild(mf);
            contenedorDestino.appendChild(document.createTextNode("\u200B"));
            return;
          }

          const lineas = seg.valor.split("\n");
          lineas.forEach((linea, idxLinea) => {
            if (idxLinea > 0) {
              contenedorDestino.appendChild(document.createElement("br"));
            }
            if (linea) {
              contenedorDestino.appendChild(document.createTextNode(linea));
            }
          });
        });
      });
    },
    [crearElementoMathField]
  );

  useEffect(() => {
    const el = editorRef.current;
    if (!el || valor === ultimoValorEmitidoRef.current) return;

    el.innerHTML = "";
    poblarNodoConTexto(el, valor);
    ultimoValorEmitidoRef.current = valor;
  }, [valor, poblarNodoConTexto]);

  const aplicarFormatoTexto = (comando) => {
    const el = editorRef.current;
    if (!el) return;
    if (mathFieldActivoRef.current && el.contains(mathFieldActivoRef.current)) {
      return;
    }
    el.focus();
    document.execCommand(comando, false, null);
    emitirCambio();
  };

  const insertarFormulaEnCursor = (plantillaLatex = "") => {
    const el = editorRef.current;
    if (!el) return;

    if (mathFieldActivoRef.current && el.contains(mathFieldActivoRef.current)) {
      const mfActual = mathFieldActivoRef.current;
      mfActual.focus();
      if (plantillaLatex) {
        mfActual.executeCommand(["insert", plantillaLatex]);
        emitirCambio();
      }
      return;
    }

    el.focus();
    const sel = window.getSelection();
    let rango;

    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      rango = sel.getRangeAt(0);
    } else {
      rango = document.createRange();
      rango.selectNodeContents(el);
      rango.collapse(false);
    }

    rango.deleteContents();
    const mf = crearElementoMathField("");
    const espacioPosterior = document.createTextNode("\u200B");

    rango.insertNode(espacioPosterior);
    rango.insertNode(mf);

    requestAnimationFrame(() => {
      mf.focus();
      if (plantillaLatex) {
        mf.executeCommand(["insert", plantillaLatex]);
      }
      emitirCambio();
    });
  };

  const manejarKeyDownContenedor = (e) => {
    if (e.target && e.target.tagName === "MATH-FIELD") return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      aplicarFormatoTexto("bold");
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "u") {
      e.preventDefault();
      aplicarFormatoTexto("underline");
      return;
    }

    if (e.key === "$" || (e.ctrlKey && e.key.toLowerCase() === "m")) {
      e.preventDefault();
      insertarFormulaEnCursor("");
      return;
    }

    if (!multilinea && e.key === "Enter") {
      e.preventDefault();
    }
  };

  return (
    <div className={`campo-hibrido-wrapper ${estaEnfocado ? "enfocado" : ""}`}>
      <div className="barra-campo-hibrido">
        <div className="grupo-botones-math-inline">
          <button
            type="button"
            className="btn-formato-texto"
            title="Negrita (Ctrl+B)"
            aria-label="Negrita"
            onMouseDown={(e) => {
              e.preventDefault();
              aplicarFormatoTexto("bold");
            }}
          >
            <strong>B</strong>
          </button>

          <button
            type="button"
            className="btn-formato-texto"
            title="Subrayado (Ctrl+U)"
            aria-label="Subrayado"
            onMouseDown={(e) => {
              e.preventDefault();
              aplicarFormatoTexto("underline");
            }}
          >
            <u>U</u>
          </button>

          <span className="separador-barra-hibrida" />

          <button
            type="button"
            className="btn-insertar-math-inline"
            onMouseDown={(e) => {
              e.preventDefault();
              insertarFormulaEnCursor("");
            }}
          >
            + ∑ Fórmula
          </button>

          {SIMBOLOS_RAPIDOS.map((sim) => (
            <button
              key={sim.titulo}
              type="button"
              className="btn-mini-simbolo"
              title={sim.titulo}
              onMouseDown={(e) => {
                e.preventDefault();
                insertarFormulaEnCursor(sim.latex);
              }}
            >
              {sim.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div
        id={id}
        ref={editorRef}
        role="textbox"
        tabIndex={0}
        aria-multiline={multilinea}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        className={`area-editable-hibrida ${multilinea ? "multilinea" : ""}`}
        onFocus={() => setEstaEnfocado(true)}
        onBlur={() => {
          setEstaEnfocado(false);
          emitirCambio();
        }}
        onInput={emitirCambio}
        onKeyDown={manejarKeyDownContenedor}
      />
    </div>
  );
}