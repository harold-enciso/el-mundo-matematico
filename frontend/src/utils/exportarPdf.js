import html2pdf from "html2pdf.js";

const MARGENES_A4_MM = [16, 15, 16, 15];

const SELECTORES_EVITAR_CORTE = [
  ".modulo-formula",
  ".modulo-callout",
  ".modulo-ejemplo",
  ".modulo-cuestionario",
  ".modulo-grafico",
  ".curso-print-portada",
  ".tema-header",
  ".curso-print-tema-header",
  ".texto-titulo",
  ".texto-matematico-parrafo",
  ".texto-matematico-lista li",
  ".texto-matematico-bloque",
  ".ejemplo-pasos li",
];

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

export async function descargarElementoComoPdf(elemento, nombreBase) {
  if (!elemento) {
    throw new Error("No se encontró el contenedor de la guía para exportar.");
  }

  await esperarFuentesYRender();

  const nombreArchivo = `${sanitizarNombreArchivo(nombreBase)}.pdf`;

  const opciones = {
    margin: MARGENES_A4_MM,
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
      mode: ["css", "legacy"],
      before: ".con-salto-pagina",
      after: [".texto-titulo", ".tema-header", ".curso-print-tema-header"],
      avoid: SELECTORES_EVITAR_CORTE,
    },
  };

  await html2pdf().set(opciones).from(elemento).save();
}