import { useEffect, useState } from "react";
import "./Login.css";
import Seo from "../../components/common/Seo";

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

export default function PoliticaPrivacidad() {
  const [titulo, setTitulo] = useState("Política de Privacidad");
  const [mesAnio, setMesAnio] = useState("");
  const [contenidoHtml, setContenidoHtml] = useState("");
  const [cargando, setCargando] = useState(true);
  const [noDisponible, setNoDisponible] = useState(false);

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL;
    if (!apiUrl) {
      setCargando(false);
      setNoDisponible(true);
      return;
    }

    let activo = true;
    setCargando(true);
    setNoDisponible(false);

    fetch(`${apiUrl}/legal/politica_privacidad`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("No disponible");
        }
        return res.json();
      })
      .then((data) => {
        if (!activo) return;
        if (!data || !data.contenido) {
          setNoDisponible(true);
          return;
        }
        setTitulo(data.titulo || "Política de Privacidad");
        setMesAnio(data.mes_anio || "");
        setContenidoHtml(sanitizarHtmlLegal(data.contenido));
        setNoDisponible(false);
      })
      .catch(() => {
        if (!activo) return;
        setNoDisponible(true);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  const renderCuerpoLegal = () => {
    if (cargando) {
      return <p>Cargando política de privacidad...</p>;
    }

    if (noDisponible || !contenidoHtml) {
      return (
        <div className="contenido-legal">
          <p>
            Actualmente no podemos acceder a la política de privacidad. Por
            favor, inténtalo de nuevo más tarde.
          </p>
        </div>
      );
    }

    return (
      <>
        {mesAnio && <p>Última actualización: {mesAnio}</p>}
        <div
          className="contenido-legal"
          dangerouslySetInnerHTML={{ __html: contenidoHtml }}
        />
      </>
    );
  };

  return (
    <div className="fondo-login">
      <Seo title={`${titulo} | El Mundo Matemático`} noindex />
      <div className="recuadro-login recuadro-legales">
        <h1>{titulo}</h1>
        {renderCuerpoLegal()}
      </div>
    </div>
  );
}