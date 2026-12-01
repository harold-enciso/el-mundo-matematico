import { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import logo from "../../assets/elmundomatematico.webp";
import "./Header.css";
import DropdownMenu from "../dropdown/DropdownMenu";
import DropdownCursos from "../dropdown/DropdownCursos";
import DropdownPerfil from "../dropdown/DropdownPerfil";
import { UserContext } from "../../context/UserContext";
import { SidebarContext } from "../../context/SidebarContext";

export default function HeaderPrincipal() {
  const { user, cargando } = useContext(UserContext);
  const { esTabletOMovil, sidebarAbierto, toggleSidebar } = useContext(SidebarContext);
  const location = useLocation();

  if (cargando) return null;

  const esRutaDashboard =
    location.pathname.startsWith("/dashboard") ||
    location.pathname.startsWith("/admin/dashboard");

  const navLinks = [
    { to: "/juegos", label: "Juegos" },
    { to: "/dashboard", label: "Dashboard" },
  ];

  const mobileLinks = [
    { to: "/", label: "Inicio" },
    { to: "/cursos", label: "Cursos" },
    ...navLinks,
  ];

  return (
    <header className="header-principal">
      <div className="header-bloque header-izquierdo">
        {esRutaDashboard && esTabletOMovil && (
          <button
            type="button"
            className="btn-hamburguesa-dashboard"
            onClick={toggleSidebar}
            aria-label={sidebarAbierto ? "Cerrar menú del panel" : "Abrir menú del panel"}
            aria-expanded={sidebarAbierto}
          >
            {sidebarAbierto ? <X size={24} /> : <Menu size={24} />}
          </button>
        )}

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
        {/* Escritorio (o dentro del dashboard en móvil): mantiene saludo + perfil o botones auth */}
        <div className={`acciones-escritorio ${esRutaDashboard ? "en-dashboard" : ""}`}>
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

        {/* Fuera del dashboard en tablet/móvil: hamburguesa unificada a la derecha */}
        {!esRutaDashboard && esTabletOMovil && (
          <DropdownMenu navLinks={mobileLinks} />
        )}
      </div>
    </header>
  );
}