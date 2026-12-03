import { Fragment } from "react";
import { InlineMath, BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import "./TextoMatematico.css";
import {
  normalizarLatex,
  segmentarTextoAutoMath,
} from "../../utils/textoMatematicoParser";

function renderizarFragmentoInline(texto, prefijoKey) {
  const partesDelimitadas = texto.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);

  return partesDelimitadas.flatMap((parte, idxParte) => {
    if (!parte) return [];

    if (parte.startsWith("$$") && parte.endsWith("$$")) {
      const formulaBloque = normalizarLatex(parte.slice(2, -2).trim());
      return [
        <span
          key={`${prefijoKey}-block-${idxParte}`}
          className="texto-matematico-bloque"
        >
          <BlockMath math={formulaBloque} />
        </span>,
      ];
    }

    if (parte.startsWith("$") && parte.endsWith("$")) {
      const formulaInline = normalizarLatex(parte.slice(1, -1).trim());
      return [
        <span
          key={`${prefijoKey}-inline-${idxParte}`}
          className="texto-matematico-inline"
        >
          <InlineMath math={formulaInline} />
        </span>,
      ];
    }

    const segmentos = segmentarTextoAutoMath(parte);
    return segmentos.map((seg, idxSeg) => {
      if (seg.tipo === "math") {
        return (
          <span
            key={`${prefijoKey}-auto-${idxParte}-${idxSeg}`}
            className="texto-matematico-inline"
          >
            <InlineMath math={seg.valor} />
          </span>
        );
      }
      return (
        <Fragment key={`${prefijoKey}-txt-${idxParte}-${idxSeg}`}>
          {seg.valor}
        </Fragment>
      );
    });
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
  const match = /^([^:]{2,65}):\s+([\s\S]+)$/.exec(textoItem);
  if (!match) return null;

  const prefijo = match[1];
  const cantidadDolares = (prefijo.match(/\$/g) || []).length;
  if (cantidadDolares % 2 !== 0) return null;

  return { termino: prefijo, descripcion: match[2] };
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
      const items = [];
      const inicio = i;
      while (i < lineas.length && esItemVinieta(lineas[i])) {
        items.push(limpiarPrefijoLista(lineas[i]));
        i += 1;
      }
      elementos.push(
        <ul key={`ul-${inicio}`} className="texto-matematico-lista">
          {items.map((item, idxItem) => (
            <li key={`ul-${inicio}-${item.slice(0, 20)}-${idxItem}`}>
              {renderizarContenidoItem(item, `ul-${inicio}-${idxItem}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (esItemNumerado(lineaActual)) {
      const items = [];
      const inicio = i;
      while (i < lineas.length && esItemNumerado(lineas[i])) {
        items.push(limpiarPrefijoLista(lineas[i]));
        i += 1;
      }
      elementos.push(
        <ol key={`ol-${inicio}`} className="texto-matematico-lista ordenada">
          {items.map((item, idxItem) => (
            <li key={`ol-${inicio}-${item.slice(0, 20)}-${idxItem}`}>
              {renderizarContenidoItem(item, `ol-${inicio}-${idxItem}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const lineasParrafo = [];
    const inicio = i;
    while (
      i < lineas.length &&
      lineas[i].trim() &&
      !esItemVinieta(lineas[i]) &&
      !esItemNumerado(lineas[i])
    ) {
      lineasParrafo.push(lineas[i].trim());
      i += 1;
    }

    elementos.push(
      <p key={`p-${inicio}`} className="texto-matematico-parrafo">
        {renderizarFragmentoInline(lineasParrafo.join(" "), `p-${inicio}`)}
      </p>
    );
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