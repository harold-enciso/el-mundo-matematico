import { useState, useEffect, useContext, useRef, useCallback } from "react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import "./GestionLegales.css";

function slugificarClave(texto) {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function sanitizarHtmlLegal(html) {
  if (!html) return "";
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const permitidas = new Set([
    "H1",
    "H2",
    "H3",
    "P",
    "UL",
    "OL",
    "LI",
    "STRONG",
    "B",
    "EM",
    "I",
    "A",
    "BR",
  ]);

  const limpiarNodo = (nodo) => {
    if (nodo.nodeType === Node.TEXT_NODE) return nodo.textContent;
    if (nodo.nodeType !== Node.ELEMENT_NODE) return "";

    const tag = nodo.tagName.toUpperCase();
    const hijosHtml = Array.from(nodo.childNodes).map(limpiarNodo).join("");

    if (!permitidas.has(tag)) {
      return hijosHtml;
    }

    if (tag === "BR") return "<br />";

    if (tag === "A") {
      const href = (nodo.getAttribute("href") || "").trim();
      const segura =
        href.startsWith("https://") ||
        href.startsWith("http://") ||
        href.startsWith("mailto:");
      const attrs = segura
        ? ` href="${href.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer"`
        : "";
      return `<a${attrs}>${hijosHtml}</a>`;
    }

    return `<${tag.toLowerCase()}>${hijosHtml}</${tag.toLowerCase()}>`;
  };

  return Array.from(doc.body.childNodes).map(limpiarNodo).join("");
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

  // Mini formulario interno para enlaces (sin window.prompt)
  const [mostrarEnlaceForm, setMostrarEnlaceForm] = useState(false);
  const [urlEnlace, setUrlEnlace] = useState("");

  // Añadir nuevo documento legal
  const [mostrarNuevoForm, setMostrarNuevoForm] = useState(false);
  const [nuevoNombreDoc, setNuevoNombreDoc] = useState("");
  const [nuevaClaveDoc, setNuevaClaveDoc] = useState("");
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
    cargarListado();
  }, [cargarListado]);

  useEffect(() => {
    if (!apiUrl || !claveActiva) return;
    setCargando(true);
    setModoEdicion(false);
    setMostrarEnlaceForm(false);

    fetch(`${apiUrl}/legal/${encodeURIComponent(claveActiva)}`)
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
      .catch(() => {
        showToast("No se pudo cargar el documento legal", "error");
      })
      .finally(() => setCargando(false));
  }, [apiUrl, claveActiva, showToast]);

  useEffect(() => {
    if (modoEdicion && editorRef.current) {
      editorRef.current.innerHTML = contenidoGuardado;
      editorRef.current.focus();
    }
  }, [modoEdicion, contenidoGuardado]);

  const guardarSeleccionActual = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      rangoGuardadoRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restaurarSeleccion = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    const sel = window.getSelection();
    if (rangoGuardadoRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(rangoGuardadoRef.current);
    }
  };

  const aplicarComando = (comando, valor = null) => {
    restaurarSeleccion();
    document.execCommand(comando, false, valor);
    guardarSeleccionActual();
  };

  const handleAbrirEnlace = () => {
    guardarSeleccionActual();
    setUrlEnlace("https://");
    setMostrarEnlaceForm((prev) => !prev);
  };

  const handleConfirmarEnlace = (e) => {
    e.preventDefault();
    const limpia = (urlEnlace || "").trim();
    if (!limpia || limpia === "https://" || limpia === "http://") {
      showToast("Escribe una dirección válida (https:// o mailto:)", "warning");
      return;
    }
    restaurarSeleccion();
    document.execCommand("createLink", false, limpia);
    setMostrarEnlaceForm(false);
    setUrlEnlace("");
  };

  const handleLimpiarFormato = () => {
    restaurarSeleccion();
    document.execCommand("removeFormat", false, null);
    document.execCommand("formatBlock", false, "P");
    guardarSeleccionActual();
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

  const handleCrearDocumentoLegal = async (e) => {
    e.preventDefault();
    const nombreLimpio = nuevoNombreDoc.trim();
    const claveLimpia = slugificarClave(nuevaClaveDoc || nombreLimpio);

    if (!nombreLimpio || !claveLimpia) {
      showToast("Ingresa el nombre o tipo del documento legal", "warning");
      return;
    }

    setCreandoDoc(true);
    try {
      const plantillaInicial = `<p>Escribe aquí el contenido de <strong>${nombreLimpio}</strong>.</p>`;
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

  return (
    <section className="seccion-admin">
      <div className="encabezado-seccion">
        <div>
          <h1>Documentos Legales</h1>
          <p>Consulta el documento vigente y actívalo en modo edición solo cuando necesites cambiarlo.</p>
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
              onClick={() => setMostrarNuevoForm((prev) => !prev)}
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
                  onChange={(e) => {
                    const val = e.target.value;
                    setNuevoNombreDoc(val);
                    if (!nuevaClaveDoc) {
                      setNuevaClaveDoc(slugificarClave(val));
                    }
                  }}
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
                  onChange={(e) => setNuevaClaveDoc(slugificarClave(e.target.value))}
                />
              </div>

              <button
                type="button"
                className="legales-btn-guardar"
                disabled={creandoDoc}
                onClick={handleCrearDocumentoLegal}
              >
                {creandoDoc ? "Creando..." : "Crear documento"}
              </button>
            </div>
          </div>
        )}

        {cargando ? (
          <div className="legales-lectura-box">
            <p className="legales-lectura-sub">Cargando documento...</p>
          </div>
        ) : !modoEdicion ? (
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
                  Este documento aún no tiene contenido registrado. Pulsa &ldquo;Editar documento&rdquo; para redactarlo.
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
        ) : (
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
              <label>Contenido del documento</label>

              <div className="legales-barra-formato" role="toolbar" aria-label="Formato de texto">
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => aplicarComando("formatBlock", "H2")}
                  disabled={guardando}
                >
                  Subtítulo
                </button>
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => aplicarComando("formatBlock", "P")}
                  disabled={guardando}
                >
                  Párrafo
                </button>
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => aplicarComando("bold")}
                  disabled={guardando}
                >
                  <strong>Negrita</strong>
                </button>
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => aplicarComando("italic")}
                  disabled={guardando}
                >
                  <em>Cursiva</em>
                </button>
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => aplicarComando("insertUnorderedList")}
                  disabled={guardando}
                >
                  • Lista
                </button>
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleAbrirEnlace}
                  disabled={guardando}
                >
                  Enlace
                </button>
                <button
                  type="button"
                  className="legales-btn-formato"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleLimpiarFormato}
                  disabled={guardando}
                >
                  Limpiar formato
                </button>
              </div>

              {mostrarEnlaceForm && (
                <div className="legales-enlace-popover">
                  <input
                    type="text"
                    className="legales-input"
                    placeholder="https://... o mailto:soporte@elmundomatematico.com"
                    value={urlEnlace}
                    onChange={(e) => setUrlEnlace(e.target.value)}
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
                ref={editorRef}
                className="legales-editor-visual"
                contentEditable={!guardando}
                suppressContentEditableWarning
                onKeyUp={guardarSeleccionActual}
                onMouseUp={guardarSeleccionActual}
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
        )}
      </form>
    </section>
  );
}