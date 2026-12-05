import { useEffect, useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Shield,
  Calendar,
  ArrowLeft,
  ArrowUp,
  FileText,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import Seo from "../../components/common/Seo";
import { sanitizarHtmlLegal } from "../../utils/legalHtml";
import "./PoliticaPrivacidad.css";

const OFFSET_DETECCION_SCROLL = 135;

function procesarContenidoConIndice(htmlSanitizado) {
  if (!htmlSanitizado || typeof window === "undefined") {
    return { htmlFinal: htmlSanitizado, secciones: [] };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlSanitizado, "text/html");
  const encabezados = Array.from(doc.querySelectorAll("h2, h3"));
  const secciones = [];

  encabezados.forEach((el, index) => {
    const texto = (el.textContent || "").trim();
    if (!texto) return;
    const id = `seccion-legal-${index + 1}`;
    el.setAttribute("id", id);
    secciones.push({
      id,
      texto,
      nivel: el.tagName.toLowerCase(),
    });
  });

  return {
    htmlFinal: doc.body.innerHTML,
    secciones,
  };
}

function obtenerSeccionActualPorScroll(secciones) {
  if (secciones.length === 0) return "";

  const cercaDelFinal =
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - 40;

  if (cercaDelFinal) {
    return secciones[secciones.length - 1].id;
  }

  let candidata = secciones[0].id;
  for (const sec of secciones) {
    const el = document.getElementById(sec.id);
    if (!el) continue;
    const top = el.getBoundingClientRect().top;
    if (top <= OFFSET_DETECCION_SCROLL) {
      candidata = sec.id;
    } else {
      break;
    }
  }

  return candidata;
}

function IndiceContenidoLegal({
  secciones,
  seccionActiva,
  abiertoMovil,
  onToggleMovil,
  onSeleccionarSeccion,
}) {
  return (
    <aside className="legal-toc" aria-label="Índice del documento">
      <div className="legal-toc-card">
        <div className="legal-toc-header">
          <FileText size={15} />
          <span>Contenido</span>
        </div>

        <button
          type="button"
          className="legal-toc-toggle-movil"
          onClick={onToggleMovil}
          aria-expanded={abiertoMovil}
          aria-controls="legal-toc-nav-list"
        >
          <span className="legal-toc-toggle-label">
            <FileText size={16} />
            <span>
              {abiertoMovil
                ? "Ocultar índice de contenido"
                : "Ver índice de contenido"}
            </span>
          </span>
          <ChevronDown
            size={17}
            className={`legal-toc-chevron ${abiertoMovil ? "rotado" : ""}`}
          />
        </button>

        <nav
          id="legal-toc-nav-list"
          className={`legal-toc-nav ${abiertoMovil ? "abierto-movil" : ""}`}
        >
          {secciones.map((sec) => {
            const clasesItem = [
              "legal-toc-item",
              sec.nivel === "h3" ? "subitem" : "",
              seccionActiva === sec.id ? "activo" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => onSeleccionarSeccion(sec.id)}
                className={clasesItem}
                aria-current={seccionActiva === sec.id ? "location" : undefined}
              >
                {sec.texto}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

export default function PoliticaPrivacidad() {
  const [titulo, setTitulo] = useState("Política de Privacidad");
  const [mesAnio, setMesAnio] = useState("");
  const [contenidoRaw, setContenidoRaw] = useState("");
  const [cargando, setCargando] = useState(true);
  const [noDisponible, setNoDisponible] = useState(false);
  const [seccionActiva, setSeccionActiva] = useState("");
  const [indiceMovilAbierto, setIndiceMovilAbierto] = useState(false);

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL;
    if (!apiUrl) {
      setCargando(false);
      setNoDisponible(true);
      return undefined;
    }

    const controller = new AbortController();
    setCargando(true);
    setNoDisponible(false);

    fetch(`${apiUrl}/legal/politica_privacidad`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error("No disponible");
        return res.json();
      })
      .then((data) => {
        if (!data?.contenido) {
          setNoDisponible(true);
          return;
        }
        setTitulo(data.titulo || "Política de Privacidad");
        setMesAnio(data.mes_anio || "");
        setContenidoRaw(sanitizarHtmlLegal(data.contenido));
        setNoDisponible(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setNoDisponible(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, []);

  const { htmlFinal, secciones } = useMemo(
    () => procesarContenidoConIndice(contenidoRaw),
    [contenidoRaw]
  );

  useEffect(() => {
    if (secciones.length === 0) return undefined;

    const actualizarScrollSpy = () => {
      const actual = obtenerSeccionActualPorScroll(secciones);
      if (actual) {
        setSeccionActiva((prev) => (prev === actual ? prev : actual));
      }
    };

    actualizarScrollSpy();
    window.addEventListener("scroll", actualizarScrollSpy, { passive: true });
    window.addEventListener("resize", actualizarScrollSpy, { passive: true });

    return () => {
      window.removeEventListener("scroll", actualizarScrollSpy);
      window.removeEventListener("resize", actualizarScrollSpy);
    };
  }, [secciones]);

  const irASeccion = useCallback((id) => {
    setSeccionActiva(id);
    setIndiceMovilAbierto(false);

    const elemento = document.getElementById(id);
    if (elemento) {
      elemento.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const volverArriba = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderContenido = () => {
    if (cargando) {
      return (
        <div className="legal-card legal-estado">
          <div className="legal-skeleton-line titulo" />
          <div className="legal-skeleton-line" />
          <div className="legal-skeleton-line" />
          <div className="legal-skeleton-line corta" />
        </div>
      );
    }

    if (noDisponible || !htmlFinal) {
      return (
        <div className="legal-card legal-estado error">
          <AlertCircle size={32} />
          <h2>Documento no disponible</h2>
          <p>
            Actualmente no podemos acceder a la política de privacidad. Por
            favor, inténtalo de nuevo más tarde.
          </p>
        </div>
      );
    }

    const tieneIndice = secciones.length > 1;
    const claseGrid = tieneIndice ? "legal-grid con-indice" : "legal-grid";

    return (
      <div className={claseGrid}>
        {tieneIndice && (
          <IndiceContenidoLegal
            secciones={secciones}
            seccionActiva={seccionActiva}
            abiertoMovil={indiceMovilAbierto}
            onToggleMovil={() => setIndiceMovilAbierto((prev) => !prev)}
            onSeleccionarSeccion={irASeccion}
          />
        )}

        <article className="legal-card">
          <div
            className="legal-prose"
            dangerouslySetInnerHTML={{ __html: htmlFinal }}
          />

          <footer className="legal-card-footer">
            <Link to="/" className="legal-footer-link">
              <ArrowLeft size={15} />
              <span>Volver al inicio</span>
            </Link>

            <button
              type="button"
              onClick={volverArriba}
              className="legal-footer-top-btn"
            >
              <ArrowUp size={15} />
              <span>Volver arriba</span>
            </button>
          </footer>
        </article>
      </div>
    );
  };

  return (
    <div className="legal-page">
      <Seo title={`${titulo} | El Mundo Matemático`} noindex />

      <header className="legal-hero">
        <div className="legal-hero-inner">
          <Link to="/" className="legal-back-link">
            <ArrowLeft size={16} />
            <span>Volver al inicio</span>
          </Link>

          <div className="legal-badge">
            <Shield size={14} />
            <span>Transparencia y Protección de Datos</span>
          </div>

          <h1 className="legal-title">{titulo}</h1>

          {mesAnio && (
            <div className="legal-meta">
              <Calendar size={15} />
              <span>Última actualización: {mesAnio}</span>
            </div>
          )}
        </div>
      </header>

      <div className="legal-container">{renderContenido()}</div>
    </div>
  );
}