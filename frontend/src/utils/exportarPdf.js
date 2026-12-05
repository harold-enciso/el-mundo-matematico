import html2pdf from "html2pdf.js";

const MARGEN_SUP_MM = 16;
const MARGEN_DER_MM = 15;
const MARGEN_INF_MM = 16;
const MARGEN_IZQ_MM = 15;
const ANCHO_A4_MM = 210;
const ALTO_A4_MM = 297;
const ANCHO_UTIL_MM = ANCHO_A4_MM - MARGEN_IZQ_MM - MARGEN_DER_MM;
const ALTO_UTIL_MM = ALTO_A4_MM - MARGEN_SUP_MM - MARGEN_INF_MM;
const FACTOR_SEGURIDAD_ALTURA = 0.94;
const ESCALA_CANVAS = 2;
const COLOR_FONDO_BLANCO = "#ffffff";

const OPCIONES_HTML2CANVAS = {
  scale: ESCALA_CANVAS,
  useCORS: true,
  backgroundColor: COLOR_FONDO_BLANCO,
  logging: false,
  scrollX: 0,
  scrollY: 0,
};

const OPCIONES_JSPDF = {
  unit: "mm",
  format: "a4",
  orientation: "portrait",
};

const CLASES_UNIDAD_HOJA = [
  "tema-print-membrete",
  "tema-header",
  "curso-print-portada",
  "curso-print-tema-header",
  "modulo-texto",
  "modulo-formula",
  "modulo-callout",
  "modulo-ejemplo",
  "modulo-cuestionario",
  "modulo-grafico",
];

const SELECTOR_UNIDADES_INTERNAS = CLASES_UNIDAD_HOJA.map((c) => `.${c}`).join(", ");

const CLASES_MANTENER_CON_SIGUIENTE = new Set([
  "tema-print-membrete",
  "tema-header",
  "curso-print-tema-header",
]);

function sanitizarNombreArchivo(nombre) {
  const sinAcentos = String(nombre || "guia-estudio")
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .replaceAll(/[^a-zA-Z0-9\s-_]/g, "")
    .trim();

  if (!sinAcentos) return "guia_estudio";

  return sinAcentos
    .split(/\s/)
    .filter(Boolean)
    .join("_");
}

async function esperarImagenes(contenedor) {
  const imagenes = Array.from(contenedor.querySelectorAll("img"));
  const pendientes = imagenes.filter((img) => !img.complete);
  if (pendientes.length === 0) return;

  await Promise.all(
    pendientes.map(
      (img) =>
        new Promise((resolve) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        })
    )
  );
}

async function esperarFuentesYRender(contenedor) {
  if (document.fonts) {
    await document.fonts.ready;
  }
  await esperarImagenes(contenedor);
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 180);
    });
  });
}

function medirMilimetrosEnPx(mm) {
  const sonda = document.createElement("div");
  sonda.style.position = "fixed";
  sonda.style.left = "-12000px";
  sonda.style.top = "0";
  sonda.style.width = `${mm}mm`;
  sonda.style.height = "1px";
  document.body.appendChild(sonda);
  const px = sonda.getBoundingClientRect().width;
  sonda.remove();
  return px;
}

function esUnidadHoja(nodo) {
  return CLASES_UNIDAD_HOJA.some((clase) => nodo.classList.contains(clase));
}

function esContenedorEstructural(nodo) {
  if (nodo.classList.contains("tema-bloques-lista")) return true;
  if (esUnidadHoja(nodo)) return false;
  return Boolean(nodo.querySelector(SELECTOR_UNIDADES_INTERNAS));
}

function debeMantenerConSiguiente(nodo) {
  return Array.from(nodo.classList).some((clase) =>
    CLASES_MANTENER_CON_SIGUIENTE.has(clase)
  );
}

function obtenerContenedorCuerpoTexto(moduloTexto) {
  return (
    moduloTexto.querySelector(".texto-contenido > .texto-matematico-contenedor") ||
    moduloTexto.querySelector("div.texto-matematico-contenedor") ||
    moduloTexto.querySelector(".texto-contenido")
  );
}

function crearUnidadesDeLista(listaEl, moduloId, saltoInicial, estadoExtraccion) {
  estadoExtraccion.listaSeq += 1;
  const listaId = estadoExtraccion.listaSeq;
  const tagLista = listaEl.tagName.toLowerCase();
  const items = Array.from(listaEl.children);

  return items.map((item, idxItem) => ({
    tipo: "texto_lista_item",
    moduloId,
    listaId,
    tagLista,
    claseLista: listaEl.className,
    indiceEnLista: idxItem,
    nodo: item,
    saltoAntes: idxItem === 0 ? saltoInicial : false,
    mantenerConSiguiente: false,
  }));
}

function extraerUnidadesDeModuloTexto(moduloTexto, saltoInicial, estadoExtraccion) {
  estadoExtraccion.moduloSeq += 1;
  const moduloId = estadoExtraccion.moduloSeq;
  const resultado = [];
  let saltoPendiente = saltoInicial;

  const tituloEl = moduloTexto.querySelector(":scope > .texto-titulo");
  if (tituloEl) {
    resultado.push({
      tipo: "texto_titulo",
      moduloId,
      nodo: tituloEl,
      saltoAntes: saltoPendiente,
      mantenerConSiguiente: true,
    });
    saltoPendiente = false;
  }

  const contenedorCuerpo = obtenerContenedorCuerpoTexto(moduloTexto);
  if (!contenedorCuerpo) return resultado;

  for (const hijo of Array.from(contenedorCuerpo.children)) {
    const tag = hijo.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      const itemsLista = crearUnidadesDeLista(
        hijo,
        moduloId,
        saltoPendiente,
        estadoExtraccion
      );
      resultado.push(...itemsLista);
      if (itemsLista.length > 0) {
        saltoPendiente = false;
      }
    } else {
      resultado.push({
        tipo: "texto_bloque",
        moduloId,
        nodo: hijo,
        saltoAntes: saltoPendiente,
        mantenerConSiguiente: false,
      });
      saltoPendiente = false;
    }
  }

  return resultado;
}

function extraerUnidadesRecursivo(contenedor, unidades, estadoExtraccion, saltoHeredado) {
  let saltoParaPrimero = saltoHeredado;

  for (const hijo of Array.from(contenedor.children)) {
    const saltoPropio = hijo.classList.contains("con-salto-pagina");
    const saltoEfectivo = saltoParaPrimero || saltoPropio;

    if (esContenedorEstructural(hijo)) {
      const cantidadAntes = unidades.length;
      extraerUnidadesRecursivo(hijo, unidades, estadoExtraccion, saltoEfectivo);
      if (unidades.length > cantidadAntes) {
        saltoParaPrimero = false;
      }
      continue;
    }

    if (hijo.classList.contains("modulo-texto")) {
      const extraidas = extraerUnidadesDeModuloTexto(hijo, saltoEfectivo, estadoExtraccion);
      unidades.push(...extraidas);
      if (extraidas.length > 0) {
        saltoParaPrimero = false;
      }
      continue;
    }

    unidades.push({
      tipo: "nodo",
      nodo: hijo,
      saltoAntes: saltoEfectivo,
      mantenerConSiguiente: debeMantenerConSiguiente(hijo),
    });
    saltoParaPrimero = false;
  }
}

function agruparUnidadesIndivisibles(unidades) {
  const grupos = [];
  let i = 0;

  while (i < unidades.length) {
    const grupo = [unidades[i]];
    while (unidades[i].mantenerConSiguiente && i + 1 < unidades.length) {
      i += 1;
      if (unidades[i].saltoAntes) {
        i -= 1;
        break;
      }
      grupo.push(unidades[i]);
    }
    grupos.push(grupo);
    i += 1;
  }

  return grupos;
}

function crearContextoTextoVacio() {
  return {
    moduloId: null,
    moduloEl: null,
    contenidoEl: null,
    contenedorMathEl: null,
    listaId: null,
    listaEl: null,
  };
}

function crearPaginaContenedor() {
  const pagina = document.createElement("div");
  pagina.className = "pdf-guia-hoja";
  return pagina;
}

function asegurarContenedorTexto(pagina, moduloId, contextoTexto, nodosInsertados) {
  if (contextoTexto.moduloId === moduloId && contextoTexto.moduloEl) {
    return;
  }

  const moduloEl = document.createElement("div");
  moduloEl.className = "modulo-texto";

  const contenidoEl = document.createElement("div");
  contenidoEl.className = "texto-contenido";

  const contenedorMathEl = document.createElement("div");
  contenedorMathEl.className = "texto-matematico-contenedor";

  contenidoEl.appendChild(contenedorMathEl);
  moduloEl.appendChild(contenidoEl);
  pagina.appendChild(moduloEl);

  nodosInsertados.push(moduloEl);
  contextoTexto.moduloId = moduloId;
  contextoTexto.moduloEl = moduloEl;
  contextoTexto.contenidoEl = contenidoEl;
  contextoTexto.contenedorMathEl = contenedorMathEl;
  contextoTexto.listaId = null;
  contextoTexto.listaEl = null;
}

function agregarUnidadAPagina(pagina, unidad, contextoTexto, nodosInsertados) {
  const clon = unidad.nodo.cloneNode(true);

  if (unidad.tipo === "nodo") {
    pagina.appendChild(clon);
    nodosInsertados.push(clon);
    Object.assign(contextoTexto, crearContextoTextoVacio());
    return;
  }

  asegurarContenedorTexto(pagina, unidad.moduloId, contextoTexto, nodosInsertados);

  if (unidad.tipo === "texto_titulo") {
    contextoTexto.moduloEl.insertBefore(clon, contextoTexto.contenidoEl);
    nodosInsertados.push(clon);
    contextoTexto.listaId = null;
    contextoTexto.listaEl = null;
    return;
  }

  if (unidad.tipo === "texto_bloque") {
    contextoTexto.contenedorMathEl.appendChild(clon);
    nodosInsertados.push(clon);
    contextoTexto.listaId = null;
    contextoTexto.listaEl = null;
    return;
  }

  if (contextoTexto.listaId !== unidad.listaId || !contextoTexto.listaEl) {
    const listaEl = document.createElement(unidad.tagLista);
    listaEl.className = unidad.claseLista;
    if (unidad.tagLista === "ol") {
      listaEl.start = unidad.indiceEnLista + 1;
    }
    contextoTexto.contenedorMathEl.appendChild(listaEl);
    nodosInsertados.push(listaEl);
    contextoTexto.listaId = unidad.listaId;
    contextoTexto.listaEl = listaEl;
  }

  contextoTexto.listaEl.appendChild(clon);
  nodosInsertados.push(clon);
}

function insertarGrupoEnPagina(pagina, grupo, contextoTexto) {
  const nodosInsertados = [];
  for (const unidad of grupo) {
    agregarUnidadAPagina(pagina, unidad, contextoTexto, nodosInsertados);
  }
  return nodosInsertados;
}

function revertirNodosInsertados(nodosInsertados) {
  for (let i = nodosInsertados.length - 1; i >= 0; i -= 1) {
    nodosInsertados[i].remove();
  }
}

function construirPaginasFisicas(elementoOrigen) {
  const hostPaginas = document.createElement("div");
  hostPaginas.className = "pdf-offscreen-host";
  hostPaginas.style.width = `${ANCHO_UTIL_MM}mm`;
  document.body.appendChild(hostPaginas);

  const altoMaximoPaginaPx = medirMilimetrosEnPx(ALTO_UTIL_MM) * FACTOR_SEGURIDAD_ALTURA;
  const unidades = [];
  extraerUnidadesRecursivo(elementoOrigen, unidades, { moduloSeq: 0, listaSeq: 0 }, false);
  const grupos = agruparUnidadesIndivisibles(unidades);

  const paginas = [];
  let paginaActual = crearPaginaContenedor();
  let contextoTexto = crearContextoTextoVacio();
  hostPaginas.appendChild(paginaActual);

  const abrirNuevaPagina = () => {
    paginas.push(paginaActual);
    paginaActual = crearPaginaContenedor();
    contextoTexto = crearContextoTextoVacio();
    hostPaginas.appendChild(paginaActual);
  };

  for (const grupo of grupos) {
    const paginaTieneContenido = paginaActual.childNodes.length > 0;
    if (grupo[0].saltoAntes && paginaTieneContenido) {
      abrirNuevaPagina();
    }

    const estabaVacia = paginaActual.childNodes.length === 0;
    const respaldoContexto = { ...contextoTexto };
    const nodosInsertados = insertarGrupoEnPagina(paginaActual, grupo, contextoTexto);
    const alturaPagina = paginaActual.getBoundingClientRect().height;

    if (!estabaVacia && alturaPagina > altoMaximoPaginaPx) {
      revertirNodosInsertados(nodosInsertados);
      contextoTexto = respaldoContexto;
      abrirNuevaPagina();
      insertarGrupoEnPagina(paginaActual, grupo, contextoTexto);
    }
  }

  if (paginaActual.childNodes.length > 0) {
    paginas.push(paginaActual);
  }

  return { hostPaginas, paginas };
}

async function crearInstanciaJsPdf() {
  const nodoSemilla = document.createElement("div");
  nodoSemilla.style.width = "10px";
  nodoSemilla.style.height = "10px";
  nodoSemilla.style.backgroundColor = COLOR_FONDO_BLANCO;

  return html2pdf()
    .set({
      margin: 0,
      html2canvas: { scale: 1, backgroundColor: COLOR_FONDO_BLANCO, logging: false },
      jsPDF: OPCIONES_JSPDF,
    })
    .from(nodoSemilla)
    .toPdf()
    .get("pdf");
}

async function renderizarPaginaEnCanvas(pagina) {
  return html2pdf()
    .set({
      margin: [MARGEN_SUP_MM, MARGEN_DER_MM, MARGEN_INF_MM, MARGEN_IZQ_MM],
      html2canvas: OPCIONES_HTML2CANVAS,
      jsPDF: OPCIONES_JSPDF,
    })
    .from(pagina)
    .toCanvas()
    .get("canvas");
}

function dibujarCanvasEnHojaPdf(pdf, canvas) {
  const imgData = canvas.toDataURL("image/jpeg", 0.96);
  let anchoDibujoMm = ANCHO_UTIL_MM;
  let altoDibujoMm = (canvas.height * ANCHO_UTIL_MM) / canvas.width;
  let xMm = MARGEN_IZQ_MM;

  if (altoDibujoMm > ALTO_UTIL_MM) {
    const factorEscala = ALTO_UTIL_MM / altoDibujoMm;
    altoDibujoMm = ALTO_UTIL_MM;
    anchoDibujoMm = ANCHO_UTIL_MM * factorEscala;
    xMm = MARGEN_IZQ_MM + (ANCHO_UTIL_MM - anchoDibujoMm) / 2;
  }

  pdf.addImage(imgData, "JPEG", xMm, MARGEN_SUP_MM, anchoDibujoMm, altoDibujoMm);
}

export async function descargarElementoComoPdf(elemento, nombreBase) {
  if (!elemento) {
    throw new Error("No se encontró el contenedor de la guía para exportar.");
  }

  await esperarFuentesYRender(elemento);

  const nombreArchivo = `${sanitizarNombreArchivo(nombreBase)}.pdf`;
  const { hostPaginas, paginas } = construirPaginasFisicas(elemento);

  try {
    if (paginas.length === 0) {
      throw new Error("No hay contenido disponible para exportar.");
    }

    const pdf = await crearInstanciaJsPdf();
    pdf.setPage(1);

    await paginas.reduce(async (promesaAnterior, pagina, i) => {
      await promesaAnterior;
      const canvas = await renderizarPaginaEnCanvas(pagina);
      if (i > 0) {
        pdf.addPage();
      }
      dibujarCanvasEnHojaPdf(pdf, canvas);
    }, Promise.resolve());

    pdf.save(nombreArchivo);
  } finally {
    hostPaginas.remove();
  }
}