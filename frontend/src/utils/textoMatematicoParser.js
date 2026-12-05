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

const PUNTUACION_FIN = new Set([".", ",", ";", ":", "?", "!"]);

const APERTURAS_AGRUPACION = new Set(["(", "[", "{"]);
const CIERRES_AGRUPACION = new Set([")", "]", "}"]);

const STOPWORDS_ESPANOL = new Set([
  "de", "la", "el", "en", "es", "un", "al", "lo", "le", "se", "su", "no",
  "si", "sí", "me", "te", "mi", "tu", "ni", "ya", "con", "por", "sin", "del",
  "los", "las", "una", "uno", "son", "sus", "ese", "esa", "eso", "que", "qué",
  "como", "cómo", "para", "pero", "más", "mas", "muy", "hay", "ser", "ver",
  "vez", "dos", "tres", "cada", "todo", "esta", "este", "esto", "forma",
]);

const REEMPLAZOS_UNICODE_LATEX = [
  ["≠", String.raw`\neq `],
  ["≤", String.raw`\leq `],
  ["≥", String.raw`\geq `],
  ["±", String.raw`\pm `],
  ["×", String.raw`\times `],
  ["÷", String.raw`\div `],
  ["·", String.raw`\cdot `],
  ["∞", String.raw`\infty `],
  ["≈", String.raw`\approx `],
  ["≡", String.raw`\equiv `],
  ["→", String.raw`\to `],
  ["⇒", String.raw`\Rightarrow `],
  ["⇔", String.raw`\Leftrightarrow `],
  ["π", String.raw`\pi `],
  ["θ", String.raw`\theta `],
  ["α", String.raw`\alpha `],
  ["β", String.raw`\beta `],
  ["γ", String.raw`\gamma `],
  ["Δ", String.raw`\Delta `],
  ["∈", String.raw`\in `],
  ["∉", String.raw`\notin `],
  ["∪", String.raw`\cup `],
  ["∩", String.raw`\cap `],
  ["∅", String.raw`\emptyset `],
  ["°", String.raw`^{\circ}`],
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
    .replaceAll(String.raw`\exponentialE`, "e")
    .replaceAll(String.raw`\imaginaryI`, "i")
    .replaceAll(String.raw`\differentialD`, "d")
    .replaceAll(String.raw`\lparen`, "(")
    .replaceAll(String.raw`\rparen`, ")")
    .replaceAll(String.raw`\lbrack`, "[")
    .replaceAll(String.raw`\rbrack`, "]");
}

function convertirRaicesUnicode(expr) {
  return expr
    .replaceAll(/√\(([^()]+)\)/g, String.raw`\sqrt{$1}`)
    .replaceAll(/√([a-zA-Z0-9]+)/g, String.raw`\sqrt{$1}`)
    .replaceAll("√", String.raw`\sqrt{}`);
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

function esAlfanumericoAscii(ch) {
  return /^[a-zA-Z0-9]$/.test(ch);
}

function agruparSuperindicesYSubindices(expr) {
  let salida = "";
  let i = 0;

  while (i < expr.length) {
    const operador = expr[i];
    if (operador !== "^" && operador !== "_") {
      salida += operador;
      i += 1;
      continue;
    }

    let cursor = i + 1;
    const tieneSigno =
      cursor < expr.length && (expr[cursor] === "+" || expr[cursor] === "-");
    if (tieneSigno) cursor += 1;

    const inicioCuerpo = cursor;
    while (cursor < expr.length && esAlfanumericoAscii(expr[cursor])) {
      cursor += 1;
    }

    const largoCuerpo = cursor - inicioCuerpo;
    if (largoCuerpo >= 2 || (tieneSigno && largoCuerpo >= 1)) {
      salida += `${operador}{${expr.slice(i + 1, cursor)}}`;
      i = cursor;
    } else {
      salida += operador;
      i += 1;
    }
  }

  return salida;
}

export function normalizarLatex(expr) {
  if (!expr) return "";
  let resultado = limpiarLatexMathLive(expr);
  resultado = convertirRaicesUnicode(resultado);

  for (const [simbolo, latex] of REEMPLAZOS_UNICODE_LATEX) {
    resultado = resultado.replaceAll(simbolo, latex);
  }

  resultado = resultado.replaceAll(/(^|[^\\])%/g, String.raw`$1\%`);
  resultado = agruparSuperindicesYSubindices(resultado);

  return balancearLlavesLatex(resultado).trim();
}

function buscarCierreMathSimple(texto, inicio) {
  let cursor = inicio;
  while (cursor < texto.length) {
    const ch = texto[cursor];
    if (ch === "\n") return -1;
    if (ch === "\\" && cursor + 1 < texto.length) {
      cursor += 2;
      continue;
    }
    if (ch === "$") return cursor + 1;
    cursor += 1;
  }
  return -1;
}

function avanzarDelimitadorMath(texto, indice) {
  if (texto.startsWith("$$", indice)) {
    const cierre = texto.indexOf("$$", indice + 2);
    return cierre === -1 ? -1 : cierre + 2;
  }
  if (texto[indice] === "$") {
    return buscarCierreMathSimple(texto, indice + 1);
  }
  return -1;
}

function buscarCierreMarcador(texto, desde, marcador) {
  let cursor = desde;
  while (cursor < texto.length) {
    if (texto[cursor] === "\n") return -1;
    if (texto[cursor] === "$") {
      const finMath = avanzarDelimitadorMath(texto, cursor);
      if (finMath !== -1) {
        cursor = finMath;
        continue;
      }
    }
    if (texto.startsWith(marcador, cursor) && cursor > desde) {
      return cursor;
    }
    cursor += 1;
  }
  return -1;
}

function detectarMarcadorInline(src, indice) {
  if (src.startsWith("**", indice)) {
    return { tipo: "negrita", marcador: "**" };
  }
  if (src.startsWith("__", indice)) {
    return { tipo: "subrayado", marcador: "__" };
  }
  return null;
}

export function tokenizarFormatoInline(texto) {
  if (!texto) return [];
  const src = String(texto);
  const tokens = [];
  let bufferTexto = "";
  let i = 0;

  const volcarTexto = () => {
    if (bufferTexto) {
      tokens.push({ tipo: "texto", contenido: bufferTexto });
      bufferTexto = "";
    }
  };

  while (i < src.length) {
    const finMath = avanzarDelimitadorMath(src, i);
    if (finMath !== -1) {
      bufferTexto += src.slice(i, finMath);
      i = finMath;
      continue;
    }

    const infoMarcador = detectarMarcadorInline(src, i);
    const cierre = infoMarcador
      ? buscarCierreMarcador(src, i + 2, infoMarcador.marcador)
      : -1;

    if (infoMarcador && cierre !== -1) {
      volcarTexto();
      tokens.push({
        tipo: infoMarcador.tipo,
        contenido: src.slice(i + 2, cierre),
      });
      i = cierre + 2;
      continue;
    }

    bufferTexto += src[i];
    i += 1;
  }

  volcarTexto();
  return tokens;
}

function limpiarPuntuacionExterna(token) {
  let inicio = 0;
  while (
    inicio < token.length &&
    (token[inicio] === "¿" || token[inicio] === "¡")
  ) {
    inicio += 1;
  }
  const prefijo = token.slice(0, inicio);

  let fin = token.length;
  while (fin > inicio && PUNTUACION_FIN.has(token[fin - 1])) {
    fin -= 1;
  }

  const nucleo = token.slice(inicio, fin);
  const sufijo = token.slice(fin);

  return { prefijo, nucleo, sufijo };
}

function esPalabraCompuestaConGuion(nucleo) {
  if (!nucleo.includes("-")) return false;
  const partes = nucleo.split("-");
  return (
    partes.length >= 2 &&
    partes.every((parte) => /^[a-zA-ZáéíóúÁÉÍÓÚñÑ]{2,}$/.test(parte))
  );
}

function esIdentificadorSnakeCase(nucleo) {
  if (!nucleo.includes("_")) return false;
  const partes = nucleo.split("_");
  return (
    partes.length >= 2 &&
    /^[a-zA-Z]{2,}$/.test(partes[0]) &&
    partes.slice(1).every((parte) => /^[a-zA-Z0-9]{2,}$/.test(parte))
  );
}

function quitarParentesisExteriores(texto) {
  let res = texto;
  if (res.startsWith("(")) res = res.slice(1);
  if (res.endsWith(")")) res = res.slice(0, -1);
  return res;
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

  const sinParens = quitarParentesisExteriores(nucleo);
  return /^[a-zA-Z0-9]+\s?[+-]\s?[a-zA-Z0-9]+$/.test(sinParens);
}

function recortarAgrupadores(texto) {
  let inicio = 0;
  while (inicio < texto.length && APERTURAS_AGRUPACION.has(texto[inicio])) {
    inicio += 1;
  }
  let fin = texto.length;
  while (fin > inicio && CIERRES_AGRUPACION.has(texto[fin - 1])) {
    fin -= 1;
  }
  return texto.slice(inicio, fin);
}

function evaluarTerminoAlgebraico(nucleo) {
  if (!nucleo) return { esTermino: false, esPalabraCorta: false };
  const sinParens = recortarAgrupadores(nucleo);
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

function contarCaracter(texto, objetivo) {
  let total = 0;
  for (const ch of texto) {
    if (ch === objetivo) total += 1;
  }
  return total;
}

function balancearParentesis(expresion) {
  let prefijoExtra = "";
  let sufijoExtra = "";
  let limpia = expresion;

  while (limpia.startsWith("(")) {
    const aperturas = contarCaracter(limpia, "(");
    const cierres = contarCaracter(limpia, ")");
    if (aperturas <= cierres) break;
    prefijoExtra += "(";
    limpia = limpia.slice(1);
  }

  while (limpia.endsWith(")")) {
    const aperturas = contarCaracter(limpia, "(");
    const cierres = contarCaracter(limpia, ")");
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

function debeMarcarTokenComoMath(infoTokens, indice) {
  const actual = infoTokens[indice];
  if (actual.esMath || !actual.nucleo) return false;

  const prev = indice > 0 ? infoTokens[indice - 1] : null;
  const next = indice < infoTokens.length - 1 ? infoTokens[indice + 1] : null;
  const prevEsMath = Boolean(prev?.esMath && !prev.sufijo);
  const nextEsMath = Boolean(
    next && (next.esMath || next.conector) && !actual.sufijo
  );

  if (actual.conector) {
    return prevEsMath || nextEsMath;
  }

  if (!actual.terminoAlg) return false;

  if (actual.palabraEspanolCorta) {
    return (
      Boolean(prev?.conector && !prev.sufijo) ||
      Boolean(next?.conector && !actual.sufijo)
    );
  }

  return prevEsMath || nextEsMath;
}

function propagarContextoMath(infoTokens) {
  for (let i = 0; i < infoTokens.length; i += 1) {
    if (debeMarcarTokenComoMath(infoTokens, i)) {
      infoTokens[i].esMath = true;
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

function consumirSecuenciaMath(infoTokens, inicio) {
  const primero = infoTokens[inicio];
  const partesMath = [primero.nucleo];
  let sufijoFinal = primero.sufijo;
  let cursor = inicio + 1;

  while (cursor < infoTokens.length && infoTokens[cursor].esMath && !sufijoFinal) {
    const sig = infoTokens[cursor];
    if (sig.prefijo) break;
    partesMath.push(sig.nucleo);
    sufijoFinal = sig.sufijo;
    cursor += 1;
  }

  return { partesMath, sufijoFinal, siguienteIndice: cursor };
}

function agregarSegmentoTexto(segmentos, valor) {
  if (valor) {
    segmentos.push({ tipo: "texto", valor });
  }
}

function procesarGrupoMath(segmentos, infoTokens, inicio) {
  const tok = infoTokens[inicio];
  if (segmentos.length > 0) {
    agregarSegmentoTexto(segmentos, " ");
  }
  agregarSegmentoTexto(segmentos, tok.prefijo);

  const { partesMath, sufijoFinal, siguienteIndice } = consumirSecuenciaMath(
    infoTokens,
    inicio
  );
  const { prefijoExtra, limpia, sufijoExtra } = balancearParentesis(
    partesMath.join(" ")
  );

  agregarSegmentoTexto(segmentos, prefijoExtra);
  if (limpia) {
    segmentos.push({ tipo: "math", valor: normalizarLatex(limpia) });
  }
  agregarSegmentoTexto(segmentos, sufijoExtra + sufijoFinal);

  return siguienteIndice;
}

function construirSegmentosLinea(infoTokens) {
  const segmentos = [];
  let i = 0;

  while (i < infoTokens.length) {
    const tok = infoTokens[i];
    if (tok.esMath) {
      i = procesarGrupoMath(segmentos, infoTokens, i);
    } else {
      const separador = segmentos.length > 0 ? " " : "";
      agregarSegmentoTexto(segmentos, separador + tok.original);
      i += 1;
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