import { Link } from "react-router-dom";
import logo from "../../assets/elmundomatematico.webp";
import "./Footer.css";

export default function Footer() {
  return (
    <footer className="pie-pagina">
      <div className="pie-contenedor">
        <div className="pie-brand">
          <img src={logo} alt="El Mundo Matemático" className="pie-logo" />
          <span className="pie-marca">El Mundo Matemático</span>
        </div>

        <span className="pie-copy">
          © 2026 elmundomatematico.com — Todos los derechos reservados.
        </span>

        <Link to="/privacy-policy" className="pie-enlace">
          Política de Privacidad
        </Link>
      </div>
    </footer>
  );
}