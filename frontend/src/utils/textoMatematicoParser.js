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

const REEMPLAZOS_UNICODE_LATEX = [
  ["≠", "\\neq "],
  ["≤", "\\leq "],
  ["≥", "\\geq "],
  ["±", "\\pm "],
  ["×", "\\times "],
  ["÷", "\\div "],
  ["·", "\\cdot "],
  ["∞", "\\infty "],
  ["≈", "\\approx "],
  ["≡", "\\equiv "],
  ["→", "\\to "],
  ["⇒", "\\Rightarrow "],
  ["⇔", "\\Leftrightarrow "],
  ["π", "\\pi "],
  ["θ", "\\theta "],
  ["α", "\\alpha "],
  ["β", "\\beta "],
  ["γ", "\\gamma "],
  ["Δ", "\\Delta "],
  ["∈", "\\in "],
  ["∉", "\\notin "],
  ["∪", "\\cup "],
  ["∩", "\\cap "],
  ["∅", "\\emptyset "],
  ["°", "^{\\circ}"],
  ["⁻¹", "^{-1}"],
  ["⁰", "^0"],
  ["¹", "^1"],
  ["²", "^2"],
  ["³", "^3"],
  ["ⁿ", "^n"],
];

export function limpiarLatexMathLive(raw) {
  if (!raw) return "";
  return String(raw)
    .replaceAll(/\\placeholder(?:\[[^\]]*\])?\{[^}]*\}/g, "")
    .replaceAll("#0", "")
    .replaceAll("#?", "")
    .replaceAll("\\exponentialE", "e")
    .replaceAll("\\imaginaryI", "i")
    .replaceAll("\\differentialD", "d")
    .replaceAll("\\lparen", "(")
    .replaceAll("\\rparen", ")")
    .replaceAll("\\lbrack", "[")
    .replaceAll("\\rbrack", "]");
}

function convertirRaicesUnicode(expr) {
  return expr
    .replaceAll(/√\(([^()]+)\)/g, "\\sqrt{$1}")
    .replaceAll(/√([a-zA-Z0-9]+)/g, "\\sqrt{$1}")
    .replaceAll("√", "\\sqrt{}");
}

function balancearLlavesLatex(expr) {
  let balance = 0;
  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i];
    if (ch === "\\" && i + 1 < expr.length) {
      i += 1;
      continue;
    }
    if (ch === "{") balance += 1;
    else if (ch === "}" && balance > 0) balance -= 1;
  }
  return balance > 0 ? expr + "}".repeat(balance) : expr;
}

export function normalizarLatex(expr) {
  if (!expr) return "";
  let resultado = limpiarLatexMathLive(expr);
  resultado = convertirRaicesUnicode(resultado);

  for (const [simbolo, latex] of REEMPLAZOS_UNICODE_LATEX) {
    resultado = resultado.replaceAll(simbolo, latex);
  }

  resultado = resultado
    .replaceAll(/(^|[^\\])%/g, "$1\\%")
    .replaceAll(/([\^_])([+-]?[a-zA-Z0-9]{2,}|[+-][a-zA-Z0-9]+)/g, "$1{$2}");

  return balancearLlavesLatex(resultado).trim();
}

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

function esPalabraCompuestaConGuion(nucleo) {
  return /^[a-zA-ZáéíóúÁÉÍÓÚñÑ]{2,}-[a-zA-ZáéíóúÁÉÍÓÚñÑ]{2,}(-[a-zA-ZáéíóúÁÉÍÓÚñÑ]+)*$/.test(
    nucleo
  );
}

function esIdentificadorSnakeCase(nucleo) {
  return /^[a-zA-Z]{2,}(_[a-zA-Z0-9]{2,})+$/.test(nucleo);
}

function esTokenMatematicoFuerte(nucleo) {
  if (!nucleo) return false;
  if (esPalabraCompuestaConGuion(nucleo) || esIdentificadorSnakeCase(nucleo)) {
    return false;
  }
  if (/\\[a-zA-Z]+/.test(nucleo)) return true;
  if (/[a-zA-Z0-9)][\^_][a-zA-Z0-9({+-]/.test(nucleo)) return true;
  if (/[=≠≤≥±×÷√∞≈≡→²³¹⁰ⁿ]/.test(nucleo)) return true;
  if (/\)\s*\(/.test(nucleo)) return true;
  if (/^[+-]?\d+[a-zA-Z](\b|[)\]}])/.test(nucleo)) return true;
  if (/^\(?[a-zA-Z0-9]+\s*\+\s*[a-zA-Z0-9]+\)?$/.test(nucleo)) return true;
  if (/^\(?([a-zA-Z]|\d+)\s*-\s*([a-zA-Z]|\d+)\)?$/.test(nucleo)) return true;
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
    if (aperturas <= cierres) break;
    prefijoExtra += "(";
    limpia = limpia.slice(1);
  }

  while (limpia.endsWith(")")) {
    const aperturas = (limpia.match(/\(/g) || []).length;
    const cierres = (limpia.match(/\)/g) || []).length;
    if (cierres <= aperturas) break;
    sufijoExtra = ")" + sufijoExtra;
    limpia = limpia.slice(0, -1);
  }

  return { prefijoExtra, limpia, sufijoExtra };
}

function clasificarTokensLinea(linea) {
  return linea.split(" ").map((palabra) => {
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
}

function propagarContextoMath(infoTokens) {
  for (let i = 0; i < infoTokens.length; i += 1) {
    const actual = infoTokens[i];
    if (actual.esMath || !actual.nucleo) continue;

    const prev = i > 0 ? infoTokens[i - 1] : null;
    const next = i < infoTokens.length - 1 ? infoTokens[i + 1] : null;
    const prevEsMath = Boolean(prev && prev.esMath && !prev.sufijo);
    const nextEsMath = Boolean(
      next && (next.esMath || next.conector) && !actual.sufijo
    );

    if (actual.conector && (prevEsMath || nextEsMath)) {
      actual.esMath = true;
      continue;
    }

    if (!actual.terminoAlg) continue;

    if (actual.palabraEspanolCorta) {
      const tocadaPorOperador =
        Boolean(prev && prev.conector && !prev.sufijo) ||
        Boolean(next && next.conector && !actual.sufijo);
      if (tocadaPorOperador) actual.esMath = true;
    } else if (prevEsMath || nextEsMath) {
      actual.esMath = true;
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
}

function construirSegmentosLinea(infoTokens) {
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

function segmentarLineaAutoMath(linea) {
  if (!linea) return [];
  const infoTokens = clasificarTokensLinea(linea);
  propagarContextoMath(infoTokens);
  return construirSegmentosLinea(infoTokens);
}

export function segmentarTextoAutoMath(textoPlano) {
  if (!textoPlano) return [];
  const lineas = String(textoPlano).split("\n");
  const resultado = [];

  lineas.forEach((linea, idx) => {
    if (idx > 0) {
      resultado.push({ tipo: "texto", valor: "\n" });
    }
    if (linea) {
      resultado.push(...segmentarLineaAutoMath(linea));
    }
  });

  return resultado;
}