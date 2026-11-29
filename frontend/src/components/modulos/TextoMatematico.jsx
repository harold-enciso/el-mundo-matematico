import { InlineMath, BlockMath } from "react-katex";
import "katex/dist/katex.min.css";
import "./TextoMatematico.css";
import {
  normalizarLatex,
  segmentarTextoAutoMath,
} from "../../utils/textoMatematicoParser";

export function TextoMatematico({ contenido, inline = false }) {
  if (!contenido) return null;
  const texto = String(contenido);

  const partesDelimitadas = texto.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);

  const nodos = partesDelimitadas.flatMap((parte, idxParte) => {
    if (!parte) return [];

    if (parte.startsWith("$$") && parte.endsWith("$$")) {
      const formulaBloque = normalizarLatex(parte.slice(2, -2).trim());
      return [
        <span key={`block-${idxParte}`} className="texto-matematico-bloque">
          <BlockMath math={formulaBloque} />
        </span>,
      ];
    }

    if (parte.startsWith("$") && parte.endsWith("$")) {
      const formulaInline = normalizarLatex(parte.slice(1, -1).trim());
      return [
        <span key={`inline-${idxParte}`} className="texto-matematico-inline">
          <InlineMath math={formulaInline} />
        </span>,
      ];
    }

    const segmentos = segmentarTextoAutoMath(parte);
    return segmentos.map((seg, idxSeg) => {
      if (seg.tipo === "math") {
        return (
          <span
            key={`auto-${idxParte}-${idxSeg}`}
            className="texto-matematico-inline"
          >
            <InlineMath math={seg.valor} />
          </span>
        );
      }
      return <span key={`txt-${idxParte}-${idxSeg}`}>{seg.valor}</span>;
    });
  });

  if (inline) {
    return <span className="texto-matematico-contenedor">{nodos}</span>;
  }

  return <div className="texto-matematico-contenedor">{nodos}</div>;
}