const CONECTORES_MATH = new Set([
  "+",
  "-",
  "*",
  "/",
  "=",
  "·",
  "×",
  "÷",
  "±",
  "≠",
  "≤",
  "≥",
  "<",
  ">",
  "≈",
  "≡",
  "→",
]);

const PALABRAS_ESPANOL_CORTAS = new Set(["a", "y", "o", "e", "u"]);

const STOPWORDS_ESPANOL = new Set([
  "de", "la", "el", "en", "es", "un", "al", "lo", "le", "se", "su", "no",
  "si", "sí", "me", "te", "mi", "tu", "ni", "ya", "con", "por", "sin", "del",
  "los", "las", "una", "uno", "son", "sus", "ese", "esa", "eso", "que", "qué",
  "como", "cómo", "para", "pero", "más", "mas", "muy", "hay", "ser", "ver",
  "vez", "dos", "tres", "cada", "todo", "esta", "este", "esto", "forma",
]);

function limpiarPuntuacionExterna(token) {
  const matchInicio = /^([¿¡]+)/.exec(token);
  const prefijo = matchInicio ? matchInicio[1] : "";
  let nucleo = token.slice(prefijo.length);

  const matchFin = /([.,;:?!]+)$/.exec(nucleo);
  const sufijo = matchFin ? matchFin[1] : "";
  if (sufijo) {
    nucleo = nucleo.slice(0, -sufijo.length);
  }

  return { prefijo, nucleo, sufijo };
}

export function normalizarLatex(expr) {
  return expr
    .replaceAll(/([\^_])([+-]?[a-zA-Z0-9]{2,}|[+-][a-zA-Z0-9]+)/g, "$1{$2}")
    .replaceAll("≠", "\\neq ")
    .replaceAll("≤", "\\leq ")
    .replaceAll("≥", "\\geq ")
    .replaceAll("±", "\\pm ")
    .replaceAll("×", "\\times ")
    .replaceAll("÷", "\\div ")
    .replaceAll("∞", "\\infty ");
}

function esTokenMatematicoFuerte(nucleo) {
  if (!nucleo) return false;
  if (/\\[a-zA-Z]+/.test(nucleo)) return true;
  if (/[\^_]/.test(nucleo)) return true;
  if (/[=≠≤≥±×÷√∞≈≡→]/.test(nucleo)) return true;
  if (/\)\s*\(/.test(nucleo)) return true;
  if (/^[+-]?\d+[a-zA-Z](\b|[)\]}])/.test(nucleo)) return true;
  if (/^\(?[a-zA-Z0-9]+\s*[+-]\s*[a-zA-Z0-9]+\)?/.test(nucleo)) return true;
  return false;
}

function evaluarTerminoAlgebraico(nucleo) {
  if (!nucleo) return { esTermino: false, esPalabraCorta: false };
  const sinParens = nucleo.replaceAll(/^[([{]+|[)\]}]+$/g, "");
  if (!sinParens) return { esTermino: false, esPalabraCorta: false };

  const minuscula = sinParens.toLowerCase();
  if (STOPWORDS_ESPANOL.has(minuscula)) {
    return { esTermino: false, esPalabraCorta: false };
  }

  return {
    esTermino:
      /^[+-]?\d+(\.\d+)?$/.test(sinParens) ||
      /^[+-]?[a-zA-Z]{1,3}$/.test(sinParens),
    esPalabraCorta: PALABRAS_ESPANOL_CORTAS.has(minuscula),
  };
}

function balancearParentesis(expresion) {
  let prefijoExtra = "";
  let sufijoExtra = "";
  let limpia = expresion;

  while (limpia.startsWith("(")) {
    const aperturas = (limpia.match(/\(/g) || []).length;
    const cierres = (limpia.match(/\)/g) || []).length;
    if (aperturas > cierres) {
      prefijoExtra += "(";
      limpia = limpia.slice(1);
    } else {
      break;
    }
  }

  while (limpia.endsWith(")")) {
    const aperturas = (limpia.match(/\(/g) || []).length;
    const cierres = (limpia.match(/\)/g) || []).length;
    if (cierres > aperturas) {
      sufijoExtra = ")" + sufijoExtra;
      limpia = limpia.slice(0, -1);
    } else {
      break;
    }
  }

  return { prefijoExtra, limpia, sufijoExtra };
}

export function segmentarTextoAutoMath(textoPlano) {
  const palabras = textoPlano.split(" ");
  const infoTokens = palabras.map((palabra) => {
    const { prefijo, nucleo, sufijo } = limpiarPuntuacionExterna(palabra);
    const fuerte = esTokenMatematicoFuerte(nucleo);
    const conector = CONECTORES_MATH.has(nucleo);
    const { esTermino, esPalabraCorta } = evaluarTerminoAlgebraico(nucleo);

    return {
      original: palabra,
      prefijo,
      nucleo,
      sufijo,
      conector,
      terminoAlg: esTermino,
      palabraEspanolCorta: esPalabraCorta,
      esMath: fuerte,
    };
  });

  for (let i = 0; i < infoTokens.length; i += 1) {
    const actual = infoTokens[i];
    if (actual.esMath || !actual.nucleo) continue;

    const prev = i > 0 ? infoTokens[i - 1] : null;
    const next = i < infoTokens.length - 1 ? infoTokens[i + 1] : null;

    const prevEsMathSinCorte = prev && prev.esMath && !prev.sufijo;
    const nextEsMathSinCorte =
      next && (next.esMath || next.conector) && !actual.sufijo;

    if (actual.conector && (prevEsMathSinCorte || nextEsMathSinCorte)) {
      actual.esMath = true;
      continue;
    }

    if (actual.terminoAlg) {
      if (actual.palabraEspanolCorta) {
        const tocadaPorOperador =
          (prev && prev.conector && !prev.sufijo) ||
          (next && next.conector && !actual.sufijo);
        if (tocadaPorOperador) {
          actual.esMath = true;
        }
      } else if (prevEsMathSinCorte || nextEsMathSinCorte) {
        actual.esMath = true;
      }
    }
  }

  for (let i = 1; i < infoTokens.length - 1; i += 1) {
    const actual = infoTokens[i];
    if (
      actual.conector &&
      infoTokens[i - 1].esMath &&
      !infoTokens[i - 1].sufijo &&
      infoTokens[i + 1].esMath
    ) {
      actual.esMath = true;
    }
  }

  const segmentos = [];
  let i = 0;

  while (i < infoTokens.length) {
    const tok = infoTokens[i];

    if (!tok.esMath) {
      const separador = segmentos.length > 0 ? " " : "";
      segmentos.push({ tipo: "texto", valor: separador + tok.original });
      i += 1;
      continue;
    }

    if (segmentos.length > 0) {
      segmentos.push({ tipo: "texto", valor: " " });
    }

    if (tok.prefijo) {
      segmentos.push({ tipo: "texto", valor: tok.prefijo });
    }

    const partesMath = [tok.nucleo];
    let sufijoFinal = tok.sufijo;
    i += 1;

    while (i < infoTokens.length && infoTokens[i].esMath && !sufijoFinal) {
      const sig = infoTokens[i];
      if (sig.prefijo) break;
      partesMath.push(sig.nucleo);
      sufijoFinal = sig.sufijo;
      i += 1;
    }

    const { prefijoExtra, limpia, sufijoExtra } = balancearParentesis(
      partesMath.join(" ")
    );

    if (prefijoExtra) {
      segmentos.push({ tipo: "texto", valor: prefijoExtra });
    }
    if (limpia) {
      segmentos.push({ tipo: "math", valor: normalizarLatex(limpia) });
    }
    if (sufijoExtra || sufijoFinal) {
      segmentos.push({ tipo: "texto", valor: sufijoExtra + sufijoFinal });
    }
  }

  return segmentos;
}