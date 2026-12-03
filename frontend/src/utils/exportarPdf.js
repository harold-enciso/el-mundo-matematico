import html2pdf from "html2pdf.js";

const MARGEN_SUP_MM = 16;
const MARGEN_DER_MM = 15;
const MARGEN_INF_MM = 16;
const MARGEN_IZQ_MM = 15;
const ANCHO_A4_MM = 210;
const ALTO_A4_MM = 297;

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

function esEncabezadoProtegido(el) {
  return (
    el.classList.contains("texto-titulo") ||
    el.classList.contains("tema-header") ||
    el.classList.contains("curso-print-tema-header")
  );
}

function debeSaltarAPaginaSiguiente(el, posicionEnPagina, altoElemento, altoPaginaUtil) {
  if (el.classList.contains("con-salto-pagina") && posicionEnPagina > 10) {
    return true;
  }

  if (posicionEnPagina <= 8) {
    return false;
  }

  // Si es una tarjeta completa más alta que una página entera, dejar que se pagine por sus ítems internos
  if (el.classList.contains("modulo-ejemplo") && altoElemento > altoPaginaUtil) {
    return false;
  }

  // Evitar dejar títulos huérfanos al final de la hoja
  if (esEncabezadoProtegido(el) && posicionEnPagina + altoElemento + 85 > altoPaginaUtil) {
    return true;
  }

  return posicionEnPagina + altoElemento > altoPaginaUtil;
}

function aplicarSaltosDePaginaInteligentes(contenedor) {
  const anchoContenedor = contenedor.getBoundingClientRect().width || 680;
  const anchoUtilMm = ANCHO_A4_MM - MARGEN_IZQ_MM - MARGEN_DER_MM;
  const altoUtilMm = ALTO_A4_MM - MARGEN_SUP_MM - MARGEN_INF_MM;
  const altoPaginaPx = (anchoContenedor * altoUtilMm) / anchoUtilMm;
  const altoPaginaUtil = altoPaginaPx - 6;

  const candidatos = Array.from(contenedor.querySelectorAll(SELECTORES_BLOQUES_ATOMICOS));
  const estilosOriginales = [];

  for (const el of candidatos) {
    const rectContenedor = contenedor.getBoundingClientRect();
    const rectEl = el.getBoundingClientRect();
    const altoElemento = rectEl.height;

    if (altoElemento <= 0) continue;

    const topRelativo = rectEl.top - rectContenedor.top;
    const indicePagina = Math.floor(topRelativo / altoPaginaPx);
    const posicionEnPagina = topRelativo - indicePagina * altoPaginaPx;

    if (!debeSaltarAPaginaSiguiente(el, posicionEnPagina, altoElemento, altoPaginaUtil)) {
      continue;
    }

    const desplazamientoNecesario = Math.ceil(altoPaginaPx - posicionEnPagina + 4);
    const marginTopActual = Number.parseFloat(window.getComputedStyle(el).marginTop) || 0;

    estilosOriginales.push({ elemento: el, marginTopPrevio: el.style.marginTop });
    el.style.marginTop = `${marginTopActual + desplazamientoNecesario}px`;
  }

  return estilosOriginales;
}

function restaurarEstilosPaginacion(estilosOriginales) {
  for (const item of estilosOriginales) {
    item.elemento.style.marginTop = item.marginTopPrevio;
  }
}

export async function descargarElementoComoPdf(elemento, nombreBase) {
  if (!elemento) {
    throw new Error("No se encontró el contenedor de la guía para exportar.");
  }

  await esperarFuentesYRender();

  const nombreArchivo = `${sanitizarNombreArchivo(nombreBase)}.pdf`;
  const estilosModificados = aplicarSaltosDePaginaInteligentes(elemento);

  const opciones = {
    margin: [MARGEN_SUP_MM, MARGEN_DER_MM, MARGEN_INF_MM, MARGEN_IZQ_MM],
    filename: nombreArchivo,
    image: { type: "jpeg", quality: 0.96 },
    html2canvas: {
      scale: 2,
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
    restaurarEstilosPaginacion(estilosModificados);
  }
}