import { useState, useEffect, useContext, useRef, useCallback } from "react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import "./GestionLegales.css";
import { sanitizarHtmlLegal } from "../../../../utils/legalHtml";

const REGEX_URL_SEGURA = /^(https?:\/\/|mailto:)/i;
const URLS_VACIAS = new Set(["https://", "http://", "mailto:"]);

function slugificarClave(texto) {
  let limpia = (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");

  while (limpia.startsWith("_")) {
    limpia = limpia.slice(1);
  }
  while (limpia.endsWith("_")) {
    limpia = limpia.slice(0, -1);
  }
  return limpia;
}

function escaparHtml(texto) {
  return String(texto || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function obtenerBloqueRaiz(editorEl, nodo) {
  let actual = nodo?.nodeType === Node.TEXT_NODE ? nodo.parentElement : nodo;
  while (actual && actual !== editorEl) {
    if (actual.parentElement === editorEl) {
      return actual;
    }
    actual = actual.parentElement;
  }
  return null;
}

function convertirBloque(editorEl, rango, etiquetaDestino) {
  const bloque = obtenerBloqueRaiz(editorEl, rango.commonAncestorContainer);
  const nuevoBloque = document.createElement(etiquetaDestino);

  if (bloque && bloque !== editorEl) {
    while (bloque.firstChild) {
      nuevoBloque.appendChild(bloque.firstChild);
    }
    bloque.replaceWith(nuevoBloque);
  } else {
    const fragmento = rango.extractContents();
    if (!fragmento.textContent?.trim()) {
      nuevoBloque.textContent = "Texto";
    } else {
      nuevoBloque.appendChild(fragmento);
    }
    rango.insertNode(nuevoBloque);
  }

  const nuevoRango = document.createRange();
  nuevoRango.selectNodeContents(nuevoBloque);
  return nuevoRango;
}

function envolverSeleccionInline(rango, etiqueta, atributos = {}) {
  if (rango.collapsed) return rango;

  const elemento = document.createElement(etiqueta);
  Object.entries(atributos).forEach(([clave, valor]) => {
    elemento.setAttribute(clave, valor);
  });

  const contenido = rango.extractContents();
  elemento.appendChild(contenido);
  rango.insertNode(elemento);

  const nuevoRango = document.createRange();
  nuevoRango.selectNodeContents(elemento);
  return nuevoRango;
}

function convertirAListaDesordenada(editorEl, rango) {
  const bloque = obtenerBloqueRaiz(editorEl, rango.commonAncestorContainer);
  const ul = document.createElement("ul");
  const li = document.createElement("li");

  if (bloque && bloque !== editorEl) {
    if (bloque.tagName === "UL") {
      const p = document.createElement("p");
      p.textContent = bloque.textContent || "";
      bloque.replaceWith(p);
      const r = document.createRange();
      r.selectNodeContents(p);
      return r;
    }
    while (bloque.firstChild) {
      li.appendChild(bloque.firstChild);
    }
    ul.appendChild(li);
    bloque.replaceWith(ul);
  } else {
    const fragmento = rango.extractContents();
    if (fragmento.textContent?.trim()) {
      li.appendChild(fragmento);
    } else {
      li.textContent = "Elemento de lista";
    }
    ul.appendChild(li);
    rango.insertNode(ul);
  }

  const nuevoRango = document.createRange();
  nuevoRango.selectNodeContents(li);
  return nuevoRango;
}

function limpiarFormatoSeleccion(editorEl, rango) {
  const bloque = obtenerBloqueRaiz(editorEl, rango.commonAncestorContainer);
  const p = document.createElement("p");

  if (bloque && bloque !== editorEl) {
    p.textContent = bloque.textContent || "";
    bloque.replaceWith(p);
  } else if (!rango.collapsed) {
    const textoPlano = rango.toString();
    rango.deleteContents();
    p.textContent = textoPlano;
    rango.insertNode(p);
  } else {
    return rango;
  }

  const nuevoRango = document.createRange();
  nuevoRango.selectNodeContents(p);
  return nuevoRango;
}

function FormularioNuevoDocumento({
  nuevoNombreDoc,
  nuevaClaveDoc,
  creandoDoc,
  onNombreChange,
  onClaveChange,
  onCrear,
}) {
  return (
    <div className="legales-nuevo-panel">
      <div className="legales-nuevo-fila">
        <div className="legales-nuevo-campo">
          <label htmlFor="nuevo-nombre-doc">Nombre / Tipo del documento</label>
          <input
            id="nuevo-nombre-doc"
            type="text"
            className="legales-input"
            placeholder="Ej: Términos y Condiciones"
            value={nuevoNombreDoc}
            onChange={(e) => onNombreChange(e.target.value)}
          />
        </div>

        <div className="legales-nuevo-campo">
          <label htmlFor="nueva-clave-doc">Identificador (clave)</label>
          <input
            id="nueva-clave-doc"
            type="text"
            className="legales-input"
            placeholder="ej: terminos_condiciones"
            value={nuevaClaveDoc}
            onChange={(e) => onClaveChange(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="legales-btn-guardar"
          disabled={creandoDoc}
          onClick={onCrear}
        >
          {creandoDoc ? "Creando..." : "Crear documento"}
        </button>
      </div>
    </div>
  );
}

function BarraFormatoLegal({
  guardando,
  onAplicarFormato,
  onAbrirEnlace,
  onLimpiarFormato,
}) {
  return (
    <div
      className="legales-barra-formato"
      role="toolbar"
      aria-label="Formato de texto"
    >
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onAplicarFormato("subtitulo")}
        disabled={guardando}
      >
        Subtítulo
      </button>
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onAplicarFormato("parrafo")}
        disabled={guardando}
      >
        Párrafo
      </button>
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onAplicarFormato("negrita")}
        disabled={guardando}
      >
        <strong>Negrita</strong>
      </button>
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onAplicarFormato("cursiva")}
        disabled={guardando}
      >
        <em>Cursiva</em>
      </button>
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onAplicarFormato("lista")}
        disabled={guardando}
      >
        • Lista
      </button>
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onAbrirEnlace}
        disabled={guardando}
      >
        Enlace
      </button>
      <button
        type="button"
        className="legales-btn-formato"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onLimpiarFormato}
        disabled={guardando}
      >
        Limpiar formato
      </button>
    </div>
  );
}

export default function GestionLegales() {
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const apiUrl = import.meta.env.VITE_API_URL;
  const editorRef = useRef(null);
  const rangoGuardadoRef = useRef(null);

  const [documentos, setDocumentos] = useState([]);
  const [claveActiva, setClaveActiva] = useState("politica_privacidad");
  const [tituloGuardado, setTituloGuardado] = useState("");
  const [contenidoGuardado, setContenidoGuardado] = useState("");
  const [tituloBorrador, setTituloBorrador] = useState("");
  const [mesAnio, setMesAnio] = useState("");
  const [actualizadoPorNombre, setActualizadoPorNombre] = useState("");

  const [modoEdicion, setModoEdicion] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [mostrarEnlaceForm, setMostrarEnlaceForm] = useState(false);
  const [urlEnlace, setUrlEnlace] = useState("");

  const [mostrarNuevoForm, setMostrarNuevoForm] = useState(false);
  const [nuevoNombreDoc, setNuevoNombreDoc] = useState("");
  const [nuevaClaveDoc, setNuevaClaveDoc] = useState("");
  const [claveEditadaManualmente, setClaveEditadaManualmente] = useState(false);
  const [creandoDoc, setCreandoDoc] = useState(false);

  const cargarListado = useCallback(
    async (clavePreferida = null) => {
      if (!apiUrl) return;
      try {
        const res = await fetch(`${apiUrl}/legal/listar`);
        if (!res.ok) return;
        const lista = await res.json();
        setDocumentos(Array.isArray(lista) ? lista : []);

        if (clavePreferida) {
          setClaveActiva(clavePreferida);
        } else if (Array.isArray(lista) && lista.length > 0) {
          setClaveActiva((actual) =>
            lista.some((item) => item.clave === actual) ? actual : lista[0].clave
          );
        }
      } catch {
        // Sin acción si falla el listado inicial
      }
    },
    [apiUrl]
  );

  useEffect(() => {
    void cargarListado();
  }, [cargarListado]);

  useEffect(() => {
    if (!apiUrl || !claveActiva) return undefined;

    const controller = new AbortController();
    setCargando(true);
    setModoEdicion(false);
    setMostrarEnlaceForm(false);

    fetch(`${apiUrl}/legal/${encodeURIComponent(claveActiva)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          if (res.status === 404) {
            setTituloGuardado("");
            setTituloBorrador("");
            setContenidoGuardado("");
            setMesAnio("");
            setActualizadoPorNombre("");
            return null;
          }
          throw new Error("Error al cargar el documento legal");
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        const limpio = sanitizarHtmlLegal(data.contenido || "");
        setTituloGuardado(data.titulo || "");
        setTituloBorrador(data.titulo || "");
        setContenidoGuardado(limpio);
        setMesAnio(data.mes_anio || "");
        setActualizadoPorNombre(data.actualizado_por_nombre || "");
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        showToast("No se pudo cargar el documento legal", "error");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [apiUrl, claveActiva, showToast]);

  const guardarSeleccionActual = useCallback(() => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      rangoGuardadoRef.current = sel.getRangeAt(0).cloneRange();
    }
  }, []);

  useEffect(() => {
    if (!modoEdicion || !editorRef.current) return undefined;

    const editorEl = editorRef.current;
    editorEl.innerHTML = contenidoGuardado;
    editorEl.focus();

    editorEl.addEventListener("keyup", guardarSeleccionActual);
    editorEl.addEventListener("mouseup", guardarSeleccionActual);
    document.addEventListener("selectionchange", guardarSeleccionActual);

    return () => {
      editorEl.removeEventListener("keyup", guardarSeleccionActual);
      editorEl.removeEventListener("mouseup", guardarSeleccionActual);
      document.removeEventListener("selectionchange", guardarSeleccionActual);
    };
  }, [modoEdicion, contenidoGuardado, guardarSeleccionActual]);

  const obtenerRangoActivo = () => {
    const editorEl = editorRef.current;
    if (!editorEl) return null;
    editorEl.focus();

    const sel = window.getSelection();
    if (rangoGuardadoRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(rangoGuardadoRef.current);
      return rangoGuardadoRef.current;
    }

    if (sel && sel.rangeCount > 0 && editorEl.contains(sel.anchorNode)) {
      return sel.getRangeAt(0);
    }

    const rangoAlFinal = document.createRange();
    rangoAlFinal.selectNodeContents(editorEl);
    rangoAlFinal.collapse(false);
    return rangoAlFinal;
  };

  const actualizarSeleccion = (nuevoRango) => {
    const sel = window.getSelection();
    if (sel && nuevoRango) {
      sel.removeAllRanges();
      sel.addRange(nuevoRango);
      rangoGuardadoRef.current = nuevoRango.cloneRange();
    }
  };

  const aplicarFormato = (tipo) => {
    const editorEl = editorRef.current;
    const rango = obtenerRangoActivo();
    if (!editorEl || !rango) return;

    let nuevoRango = rango;
    if (tipo === "subtitulo") {
      nuevoRango = convertirBloque(editorEl, rango, "h2");
    } else if (tipo === "parrafo") {
      nuevoRango = convertirBloque(editorEl, rango, "p");
    } else if (tipo === "negrita") {
      nuevoRango = envolverSeleccionInline(rango, "strong");
    } else if (tipo === "cursiva") {
      nuevoRango = envolverSeleccionInline(rango, "em");
    } else if (tipo === "lista") {
      nuevoRango = convertirAListaDesordenada(editorEl, rango);
    }

    actualizarSeleccion(nuevoRango);
  };

  const handleAbrirEnlace = () => {
    guardarSeleccionActual();
    setUrlEnlace("https://");
    setMostrarEnlaceForm((prev) => !prev);
  };

  const handleConfirmarEnlace = (e) => {
    e.preventDefault();
    const limpia = (urlEnlace || "").trim();
    if (!REGEX_URL_SEGURA.test(limpia) || URLS_VACIAS.has(limpia.toLowerCase())) {
      showToast(
        "La URL debe comenzar con https://, http:// o mailto:",
        "warning"
      );
      return;
    }

    const rango = obtenerRangoActivo();
    if (!rango) return;

    if (rango.collapsed) {
      const enlace = document.createElement("a");
      enlace.setAttribute("href", limpia);
      enlace.textContent = limpia.replace(/^mailto:/i, "");
      rango.insertNode(enlace);

      const nuevoRango = document.createRange();
      nuevoRango.selectNodeContents(enlace);
      actualizarSeleccion(nuevoRango);
    } else {
      const nuevoRango = envolverSeleccionInline(rango, "a", { href: limpia });
      actualizarSeleccion(nuevoRango);
    }

    setMostrarEnlaceForm(false);
    setUrlEnlace("");
  };

  const handleLimpiarFormato = () => {
    const editorEl = editorRef.current;
    const rango = obtenerRangoActivo();
    if (!editorEl || !rango) return;

    const nuevoRango = limpiarFormatoSeleccion(editorEl, rango);
    actualizarSeleccion(nuevoRango);
  };

  const handleIniciarEdicion = () => {
    setTituloBorrador(tituloGuardado);
    setMostrarEnlaceForm(false);
    setModoEdicion(true);
  };

  const handleCancelarEdicion = () => {
    setTituloBorrador(tituloGuardado);
    setMostrarEnlaceForm(false);
    setUrlEnlace("");
    setModoEdicion(false);
    showToast("Cambios descartados", "info");
  };

  const toggleNuevoFormulario = () => {
    setMostrarNuevoForm((prev) => {
      if (prev) {
        setNuevoNombreDoc("");
        setNuevaClaveDoc("");
        setClaveEditadaManualmente(false);
      }
      return !prev;
    });
  };

  const handleNuevoNombreChange = (valor) => {
    setNuevoNombreDoc(valor);
    if (!claveEditadaManualmente) {
      setNuevaClaveDoc(slugificarClave(valor));
    }
  };

  const handleNuevaClaveChange = (valor) => {
    setClaveEditadaManualmente(true);
    setNuevaClaveDoc(slugificarClave(valor));
  };

  const handleCrearDocumentoLegal = async (e) => {
    e.preventDefault();
    if (!apiUrl) return;

    const nombreLimpio = nuevoNombreDoc.trim();
    const claveLimpia = slugificarClave(nuevaClaveDoc || nombreLimpio);

    if (!nombreLimpio || !claveLimpia) {
      showToast("Ingresa el nombre o tipo del documento legal", "warning");
      return;
    }

    setCreandoDoc(true);
    try {
      const nombreSeguro = escaparHtml(nombreLimpio);
      const plantillaInicial = sanitizarHtmlLegal(
        `<p>Escribe aquí el contenido de <strong>${nombreSeguro}</strong>.</p>`
      );

      const res = await fetch(`${apiUrl}/legal/${encodeURIComponent(claveLimpia)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user?.token}`,
        },
        body: JSON.stringify({
          titulo: nombreLimpio,
          contenido: plantillaInicial,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "No se pudo crear el documento legal");
      }

      setNuevoNombreDoc("");
      setNuevaClaveDoc("");
      setClaveEditadaManualmente(false);
      setMostrarNuevoForm(false);
      await cargarListado(claveLimpia);
      showToast(`Documento "${nombreLimpio}" añadido`, "success");
    } catch (err) {
      showToast(err.message || "Error al crear documento", "error");
    } finally {
      setCreandoDoc(false);
    }
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!apiUrl) return;

    const htmlActual = sanitizarHtmlLegal(editorRef.current?.innerHTML || "").trim();

    if (!claveActiva || !tituloBorrador.trim() || !htmlActual) {
      showToast("Completa el título y el contenido antes de guardar", "warning");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch(`${apiUrl}/legal/${encodeURIComponent(claveActiva)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user?.token}`,
        },
        body: JSON.stringify({
          titulo: tituloBorrador.trim(),
          contenido: htmlActual,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Error al guardar el documento");
      }

      const actualizado = await res.json();
      const htmlLimpio = sanitizarHtmlLegal(actualizado.contenido || htmlActual);

      setTituloGuardado(actualizado.titulo);
      setTituloBorrador(actualizado.titulo);
      setContenidoGuardado(htmlLimpio);
      setMesAnio(actualizado.mes_anio || "");
      setActualizadoPorNombre(actualizado.actualizado_por_nombre || "");
      setMostrarEnlaceForm(false);
      setModoEdicion(false);
      await cargarListado(actualizado.clave);
      showToast("Documento guardado y actualizado a modo lectura", "success");
    } catch (err) {
      showToast(err.message || "Error al guardar", "error");
    } finally {
      setGuardando(false);
    }
  };

  const renderCuerpoDocumento = () => {
    if (cargando) {
      return (
        <div className="legales-lectura-box">
          <p className="legales-lectura-sub">Cargando documento...</p>
        </div>
      );
    }

    if (!modoEdicion) {
      return (
        <>
          <div className="legales-lectura-box">
            <div className="legales-lectura-encabezado">
              <h2>{tituloGuardado || "Documento Legal"}</h2>
              {mesAnio && (
                <p className="legales-lectura-sub">
                  Última actualización: {mesAnio}
                </p>
              )}
            </div>

            {contenidoGuardado ? (
              <div
                className="legales-cuerpo-render"
                dangerouslySetInnerHTML={{ __html: contenidoGuardado }}
              />
            ) : (
              <p className="legales-lectura-sub">
                Este documento aún no tiene contenido registrado. Pulsa
                &ldquo;Editar documento&rdquo; para redactarlo.
              </p>
            )}
          </div>

          <div className="legales-acciones">
            <button
              type="button"
              className="legales-btn-editar"
              onClick={handleIniciarEdicion}
            >
              Editar documento
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <div className="legales-campo">
          <label htmlFor="titulo-doc-legal">Título</label>
          <input
            id="titulo-doc-legal"
            type="text"
            className="legales-input"
            value={tituloBorrador}
            onChange={(e) => setTituloBorrador(e.target.value)}
            disabled={guardando}
          />
        </div>

        <div className="legales-campo">
          <span className="legales-etiqueta-editor">Contenido del documento</span>

          <BarraFormatoLegal
            guardando={guardando}
            onAplicarFormato={aplicarFormato}
            onAbrirEnlace={handleAbrirEnlace}
            onLimpiarFormato={handleLimpiarFormato}
          />

          {mostrarEnlaceForm && (
            <div className="legales-enlace-popover">
              <input
                type="text"
                className="legales-input"
                placeholder="https://... o mailto:soporte@elmundomatematico.com"
                value={urlEnlace}
                onChange={(e) => setUrlEnlace(e.target.value)}
                aria-label="Dirección del enlace"
              />
              <button
                type="button"
                className="legales-btn-editar"
                onClick={handleConfirmarEnlace}
              >
                Insertar enlace
              </button>
              <button
                type="button"
                className="legales-btn-cancelar"
                onClick={() => setMostrarEnlaceForm(false)}
              >
                Cerrar
              </button>
            </div>
          )}

          <div
            id="editor-contenido-legal"
            ref={editorRef}
            aria-label="Contenido del documento"
            className="legales-editor-visual"
            contentEditable={!guardando}
            suppressContentEditableWarning
          />
        </div>

        <div className="legales-acciones">
          <button
            type="button"
            className="legales-btn-cancelar"
            disabled={guardando}
            onClick={handleCancelarEdicion}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="legales-btn-guardar"
            disabled={guardando}
          >
            {guardando ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </>
    );
  };

  return (
    <section className="seccion-admin">
      <div className="encabezado-seccion">
        <div>
          <h1>Documentos Legales</h1>
          <p>
            Consulta el documento vigente y actívalo en modo edición solo cuando
            necesites cambiarlo.
          </p>
        </div>
      </div>

      <form className="legales-admin-card" onSubmit={handleGuardar}>
        <div className="legales-toolbar">
          <div className="legales-selector-grupo">
            <label htmlFor="selector-doc-legal">Documento:</label>
            <select
              id="selector-doc-legal"
              className="legales-select"
              value={claveActiva}
              disabled={modoEdicion || guardando}
              onChange={(e) => setClaveActiva(e.target.value)}
            >
              {documentos.length > 0 ? (
                documentos.map((doc) => (
                  <option key={doc.clave} value={doc.clave}>
                    {doc.titulo}
                  </option>
                ))
              ) : (
                <option value="politica_privacidad">Política de Privacidad</option>
              )}
            </select>

            <button
              type="button"
              className="legales-btn-nuevo"
              disabled={modoEdicion || guardando}
              onClick={toggleNuevoFormulario}
            >
              {mostrarNuevoForm ? "Cerrar" : "+ Añadir documento legal"}
            </button>
          </div>

          <div className="legales-meta">
            {mesAnio && <span className="legales-badge">Vigente: {mesAnio}</span>}
            {actualizadoPorNombre && (
              <span>
                Último cambio por: <strong>{actualizadoPorNombre}</strong>
              </span>
            )}
          </div>
        </div>

        {mostrarNuevoForm && !modoEdicion && (
          <FormularioNuevoDocumento
            nuevoNombreDoc={nuevoNombreDoc}
            nuevaClaveDoc={nuevaClaveDoc}
            creandoDoc={creandoDoc}
            onNombreChange={handleNuevoNombreChange}
            onClaveChange={handleNuevaClaveChange}
            onCrear={handleCrearDocumentoLegal}
          />
        )}

        {renderCuerpoDocumento()}
      </form>
    </section>
  );
}