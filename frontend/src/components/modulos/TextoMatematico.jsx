import { Fragment } from "react";
import { InlineMath, BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import "./TextoMatematico.css";
import {
  normalizarLatex,
  segmentarTextoAutoMath,
  tokenizarFormatoInline,
} from "../../utils/textoMatematicoParser";

const REGEX_DELIMITADORES_MATH =
  /(\$\$[\s\S]+?\$\$|\$(?!\s)[^$\n]+?(?<!\s)\$|\$[^$\s]\$)/g;

function renderizarFallbackKatex(formulaOriginal) {
  return (
    <span className="texto-matematico-fallback" title="Fórmula en edición">
      {formulaOriginal}
    </span>
  );
}

function renderizarFormulaBloque(contenidoCrudo, key) {
  const formulaBloque = normalizarLatex(contenidoCrudo.trim());
  if (!formulaBloque) return [];
  return [
    <span key={key} className="texto-matematico-bloque">
      <BlockMath
        math={formulaBloque}
        renderError={() => renderizarFallbackKatex(formulaBloque)}
      />
    </span>,
  ];
}

function renderizarFormulaInline(contenidoCrudo, key) {
  const formulaInline = normalizarLatex(contenidoCrudo.trim());
  if (!formulaInline) return [];
  return [
    <span key={key} className="texto-matematico-inline">
      <InlineMath
        math={formulaInline}
        renderError={() => renderizarFallbackKatex(formulaInline)}
      />
    </span>,
  ];
}

function renderizarSegmentosAutoMath(parte, prefijoKey, idxParte) {
  return segmentarTextoAutoMath(parte).map((seg, idxSeg) => {
    if (seg.tipo === "math") {
      return (
        <span
          key={`${prefijoKey}-auto-${idxParte}-${idxSeg}`}
          className="texto-matematico-inline"
        >
          <InlineMath
            math={seg.valor}
            renderError={() => renderizarFallbackKatex(seg.valor)}
          />
        </span>
      );
    }
    return (
      <Fragment key={`${prefijoKey}-txt-${idxParte}-${idxSeg}`}>
        {seg.valor}
      </Fragment>
    );
  });
}

function renderizarParteDelimitada(parte, prefijoKey, idxParte) {
  if (parte.startsWith("$$") && parte.endsWith("$$")) {
    return renderizarFormulaBloque(
      parte.slice(2, -2),
      `${prefijoKey}-block-${idxParte}`
    );
  }

  if (parte.startsWith("$") && parte.endsWith("$")) {
    return renderizarFormulaInline(
      parte.slice(1, -1),
      `${prefijoKey}-inline-${idxParte}`
    );
  }

  return renderizarSegmentosAutoMath(parte, prefijoKey, idxParte);
}

function renderizarTextoYMath(texto, prefijoKey) {
  const partesDelimitadas = texto.split(REGEX_DELIMITADORES_MATH);
  return partesDelimitadas.flatMap((parte, idxParte) => {
    if (!parte) return [];
    return renderizarParteDelimitada(parte, prefijoKey, idxParte);
  });
}

function renderizarFragmentoInline(texto, prefijoKey) {
  const tokensFormato = tokenizarFormatoInline(texto);

  return tokensFormato.map((tok, idxTok) => {
    const keyActual = `${prefijoKey}-fmt-${idxTok}`;
    if (tok.tipo === "negrita") {
      return (
        <strong key={keyActual} className="texto-matematico-negrita">
          {renderizarFragmentoInline(tok.contenido, keyActual)}
        </strong>
      );
    }
    if (tok.tipo === "subrayado") {
      return (
        <u key={keyActual} className="texto-matematico-subrayado">
          {renderizarFragmentoInline(tok.contenido, keyActual)}
        </u>
      );
    }
    return (
      <Fragment key={keyActual}>
        {renderizarTextoYMath(tok.contenido, keyActual)}
      </Fragment>
    );
  });
}

function esItemVinieta(linea) {
  return /^[-•]\s+/.test(linea.trim());
}

function esItemNumerado(linea) {
  return /^\d+[.)]\s+/.test(linea.trim());
}

function limpiarPrefijoLista(linea) {
  return linea.trim().replace(/^([-•]|\d+[.)])\s+/, "");
}

function dividirTerminoClave(textoItem) {
  const idxDosPuntos = textoItem.indexOf(":");
  if (idxDosPuntos < 2 || idxDosPuntos > 65) return null;

  const resto = textoItem.slice(idxDosPuntos + 1);
  const descripcion = resto.trimStart();
  if (descripcion.length === resto.length || !descripcion) return null;

  const prefijo = textoItem.slice(0, idxDosPuntos);
  let cantidadDolares = 0;
  for (const ch of prefijo) {
    if (ch === "$") cantidadDolares += 1;
  }
  if (cantidadDolares % 2 !== 0) return null;

  return { termino: prefijo, descripcion };
}

function renderizarContenidoItem(item, prefijoKey) {
  const partesClave = dividirTerminoClave(item);
  if (!partesClave) {
    return renderizarFragmentoInline(item, prefijoKey);
  }

  return (
    <>
      <strong className="texto-matematico-termino">
        {renderizarFragmentoInline(`${partesClave.termino}:`, `${prefijoKey}-key`)}
      </strong>{" "}
      {renderizarFragmentoInline(partesClave.descripcion, `${prefijoKey}-val`)}
    </>
  );
}

function consumirLista(lineas, inicio, predicado) {
  const items = [];
  let i = inicio;
  while (i < lineas.length && predicado(lineas[i])) {
    items.push(limpiarPrefijoLista(lineas[i]));
    i += 1;
  }
  return { items, siguienteIndice: i };
}

function consumirParrafo(lineas, inicio) {
  const lineasParrafo = [];
  let i = inicio;
  while (
    i < lineas.length &&
    lineas[i].trim() &&
    !esItemVinieta(lineas[i]) &&
    !esItemNumerado(lineas[i])
  ) {
    lineasParrafo.push(lineas[i].trim());
    i += 1;
  }
  return { textoParrafo: lineasParrafo.join(" "), siguienteIndice: i };
}

function renderizarListaItems(items, prefijo, ordenada) {
  const ListaTag = ordenada ? "ol" : "ul";
  const clase = ordenada
    ? "texto-matematico-lista ordenada"
    : "texto-matematico-lista";

  return (
    <ListaTag key={prefijo} className={clase}>
      {items.map((item, idxItem) => (
        <li key={`${prefijo}-${item.slice(0, 20)}-${idxItem}`}>
          {renderizarContenidoItem(item, `${prefijo}-${idxItem}`)}
        </li>
      ))}
    </ListaTag>
  );
}

function renderizarBloqueEstructurado(texto) {
  const lineas = texto.split(/\r?\n/);
  const elementos = [];
  let i = 0;

  while (i < lineas.length) {
    const lineaActual = lineas[i];

    if (!lineaActual.trim()) {
      i += 1;
      continue;
    }

    if (esItemVinieta(lineaActual)) {
      const { items, siguienteIndice } = consumirLista(lineas, i, esItemVinieta);
      elementos.push(renderizarListaItems(items, `ul-${i}`, false));
      i = siguienteIndice;
      continue;
    }

    if (esItemNumerado(lineaActual)) {
      const { items, siguienteIndice } = consumirLista(lineas, i, esItemNumerado);
      elementos.push(renderizarListaItems(items, `ol-${i}`, true));
      i = siguienteIndice;
      continue;
    }

    const { textoParrafo, siguienteIndice } = consumirParrafo(lineas, i);
    elementos.push(
      <p key={`p-${i}`} className="texto-matematico-parrafo">
        {renderizarFragmentoInline(textoParrafo, `p-${i}`)}
      </p>
    );
    i = siguienteIndice;
  }

  return elementos;
}

export function TextoMatematico({ contenido, inline = false }) {
  if (!contenido) return null;
  const texto = String(contenido);

  if (inline) {
    return (
      <span className="texto-matematico-contenedor inline">
        {renderizarFragmentoInline(texto, "inline-root")}
      </span>
    );
  }

  return (
    <div className="texto-matematico-contenedor">
      {renderizarBloqueEstructurado(texto)}
    </div>
  );
}