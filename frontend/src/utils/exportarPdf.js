import html2pdf from "html2pdf.js";

const MARGEN_SUP_MM = 16;
const MARGEN_DER_MM = 15;
const MARGEN_INF_MM = 16;
const MARGEN_IZQ_MM = 15;
const ANCHO_A4_MM = 210;
const ALTO_A4_MM = 297;
const ESCALA_CANVAS = 2;

const SELECTORES_BLOQUES_ATOMICOS = [
  ".curso-print-portada",
  ".tema-header",
  ".curso-print-tema-header",
  ".texto-titulo",
  ".texto-matematico-parrafo",
  ".texto-matematico-lista > li",
  ".texto-matematico-bloque",
  ".modulo-formula",
  ".modulo-callout",
  ".modulo-ejemplo",
  ".ejemplo-enunciado",
  ".ejemplo-pasos > li",
  ".ejemplo-respuesta-final",
  ".modulo-cuestionario",
  ".modulo-grafico",
].join(", ");

function sanitizarNombreArchivo(nombre) {
  const limpio = String(nombre || "guia-estudio")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");

  return limpio || "guia_estudio";
}

async function esperarFuentesYRender() {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 180);
    });
  });
}

function calcularAltoPaginaCssExacto(anchoContenedor) {
  const anchoUtilMm = ANCHO_A4_MM - MARGEN_IZQ_MM - MARGEN_DER_MM;
  const altoUtilMm = ALTO_A4_MM - MARGEN_SUP_MM - MARGEN_INF_MM;
  const anchoCanvas = Math.round(anchoContenedor * ESCALA_CANVAS);
  const altoPaginaCanvas = Math.floor((anchoCanvas * altoUtilMm) / anchoUtilMm);
  return altoPaginaCanvas / ESCALA_CANVAS;
}

function esEncabezadoProtegido(el) {
  return (
    el.classList.contains("texto-titulo") ||
    el.classList.contains("tema-header") ||
    el.classList.contains("curso-print-tema-header")
  );
}

function obtenerReservaInferior(el) {
  if (
    el.classList.contains("ejemplo-enunciado") ||
    el.classList.contains("ejemplo-respuesta-final") ||
    el.closest(".ejemplo-pasos")
  ) {
    return 24;
  }
  return 10;
}

function debeSaltarAPaginaSiguiente(el, posicionEnPagina, altoElemento, altoPaginaPx) {
  const reservaInferior = obtenerReservaInferior(el);
  const limiteUtil = altoPaginaPx - reservaInferior;

  if (el.classList.contains("con-salto-pagina") && posicionEnPagina > 10) {
    return true;
  }

  if (posicionEnPagina <= 8) {
    return false;
  }

  // Si un ejemplo resuelto completo supera el alto de una hoja, paginar sus ítems internos
  if (el.classList.contains("modulo-ejemplo") && altoElemento > limiteUtil) {
    return false;
  }

  // Evitar que un título quede solo al final de la hoja sin su primer párrafo
  if (esEncabezadoProtegido(el) && posicionEnPagina + altoElemento + 95 > limiteUtil) {
    return true;
  }

  return posicionEnPagina + altoElemento > limiteUtil;
}

function insertarEspaciadorSalto(el, alturaPx) {
  const espaciador = document.createElement("div");
  espaciador.dataset.pdfSpacer = "true";
  espaciador.style.display = "block";
  espaciador.style.width = "100%";
  espaciador.style.height = `${alturaPx}px`;
  espaciador.style.margin = "0";
  espaciador.style.padding = "0";
  espaciador.style.pointerEvents = "none";
  el.parentNode.insertBefore(espaciador, el);
  return espaciador;
}

function aplicarSaltosDePaginaInteligentes(contenedor) {
  const anchoContenedor = contenedor.getBoundingClientRect().width || 680;
  const altoPaginaPx = calcularAltoPaginaCssExacto(anchoContenedor);
  const candidatos = Array.from(contenedor.querySelectorAll(SELECTORES_BLOQUES_ATOMICOS));
  const espaciadoresCreados = [];

  for (const el of candidatos) {
    if (!el.parentNode) continue;

    const rectContenedor = contenedor.getBoundingClientRect();
    const rectEl = el.getBoundingClientRect();
    const altoElemento = rectEl.height;

    if (altoElemento <= 0) continue;

    const topRelativo = rectEl.top - rectContenedor.top;
    const indicePagina = Math.floor(topRelativo / altoPaginaPx);
    const posicionEnPagina = topRelativo - indicePagina * altoPaginaPx;

    if (!debeSaltarAPaginaSiguiente(el, posicionEnPagina, altoElemento, altoPaginaPx)) {
      continue;
    }

    const desplazamiento = Math.ceil(altoPaginaPx - posicionEnPagina + 4);
    espaciadoresCreados.push(insertarEspaciadorSalto(el, desplazamiento));
  }

  return espaciadoresCreados;
}

function limpiarEspaciadores(espaciadores) {
  for (const nodo of espaciadores) {
    nodo.remove();
  }
}

export async function descargarElementoComoPdf(elemento, nombreBase) {
  if (!elemento) {
    throw new Error("No se encontró el contenedor de la guía para exportar.");
  }

  await esperarFuentesYRender();

  const nombreArchivo = `${sanitizarNombreArchivo(nombreBase)}.pdf`;
  const espaciadores = aplicarSaltosDePaginaInteligentes(elemento);

  const opciones = {
    margin: [MARGEN_SUP_MM, MARGEN_DER_MM, MARGEN_INF_MM, MARGEN_IZQ_MM],
    filename: nombreArchivo,
    image: { type: "jpeg", quality: 0.96 },
    html2canvas: {
      scale: ESCALA_CANVAS,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      scrollX: 0,
      scrollY: 0,
    },
    jsPDF: {
      unit: "mm",
      format: "a4",
      orientation: "portrait",
    },
    pagebreak: {
      mode: ["css"],
    },
  };

  try {
    await html2pdf().set(opciones).from(elemento).save();
  } finally {
    limpiarEspaciadores(espaciadores);
  }
}