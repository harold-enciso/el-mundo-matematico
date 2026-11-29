import { useEffect, useState } from "react";
import "./Login.css";
import Seo from "../../components/common/Seo";
import { sanitizarHtmlLegal } from "../../utils/legalHtml";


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