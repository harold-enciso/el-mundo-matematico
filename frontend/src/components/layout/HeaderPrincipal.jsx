import { Link } from "react-router-dom";
import logo from "../../assets/elmundomatematico.webp";
import "./Header.css";
import DropdownMenu from "../dropdown/DropdownMenu";
import DropdownCursos from "../dropdown/DropdownCursos";
import DropdownPerfil from "../dropdown/DropdownPerfil";

import { useContext } from "react";
import { UserContext } from "../../context/UserContext";

export default function HeaderPrincipal() {
  const { user, cargando } = useContext(UserContext);
  if (cargando) return null;

  const navLinks = [
    { to: "/juegos", label: "Juegos" },
    { to: "/dashboard", label: "Dashboard" },
  ];

  // En móvil, el menú hamburguesa incluye un enlace directo a /cursos
  const mobileLinks = [
    { to: "/cursos", label: "Cursos" },
    ...navLinks,
  ];

  return (
    <header className="header-principal">
      <div className="header-bloque header-izquierdo">
        <DropdownMenu navLinks={mobileLinks} />
        <Link to="/" className="header-logo-link">
          <img src={logo} className="header-logo-img" alt="El Mundo Matemático" />
          <span className="header-logo-texto">
            El Mundo <strong>Matemático</strong>
          </span>
        </Link>
      </div>

      <nav className="header-bloque header-centro">
        <DropdownCursos />
        {navLinks.map((link) => (
          <Link key={link.to} to={link.to} className="nav-link">
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="header-bloque header-derecho">
        {user ? (
          <>
            <span className="user-saludo">
              Hola, {user.username || user.email.split("@")[0]}
            </span>
            <DropdownPerfil />
          </>
        ) : (
          <>
            <Link to="/login" className="btn-link-secundario">
              Inicia sesión
            </Link>
            <Link to="/register" className="btn-header-primario">
              Regístrate
            </Link>
          </>
        )}
      </div>
    </header>
  );
}