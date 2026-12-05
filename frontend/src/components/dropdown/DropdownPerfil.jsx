import "./Dropdown.css";
import { useState, useEffect, useRef, useContext, useCallback } from "react";
import { UserContext, esRutaPrivada } from "../../context/UserContext";
import { SidebarContext } from "../../context/SidebarContext";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  User,
  ShieldCheck,
  LayoutDashboard,
  BookOpen,
  Home,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { useToast } from "../../context/useToast";

export default function DropdownPerfil() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const { user, cargando, logout } = useContext(UserContext);
  const sidebarCtx = useContext(SidebarContext);

  const handleClose = useCallback(() => {
    setIsAnimating(false);
    setTimeout(() => setOpen(false), 200);
  }, []);

  const toggleMenu = () => {
    if (open) {
      handleClose();
      return;
    }

    if (sidebarCtx?.esTabletOMovil && sidebarCtx?.sidebarAbierto) {
      sidebarCtx.cerrarSidebar();
    }
    setOpen(true);
    setTimeout(() => setIsAnimating(true), 10);
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target) && open) {
        handleClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, handleClose]);

  const handleCerrarSesion = () => {
    handleClose();
    logout();
    showToast("Sesión cerrada", "info");
    if (esRutaPrivada(location.pathname)) {
      void navigate("/login");
    }
  };

  if (cargando || !user) return null;

  const nombreMostrar = user.username || user.email?.split("@")[0] || "Usuario";
  const inicial = nombreMostrar.charAt(0).toUpperCase();
  const enAdmin = location.pathname.startsWith("/admin/dashboard");
  const enUserDashboard = location.pathname.startsWith("/dashboard");

  return (
    <div className="dropdown-button perfil" ref={menuRef}>
      <button
        type="button"
        className={`perfil-trigger-btn ${open ? "activo" : ""}`}
        onClick={toggleMenu}
        aria-label="Menú de cuenta"
        aria-expanded={open}
      >
        <span className="perfil-avatar-circulo">{inicial}</span>
        <ChevronDown
          size={15}
          className={`perfil-chevron ${open ? "rotado" : ""}`}
        />
      </button>

      {open && (
        <div
          className={`dropdown-menu dropdown-perfil-card right ${
            isAnimating ? "visible" : "closing"
          }`}
        >
          <div className="perfil-card-top">
            <div className="perfil-avatar-grande">{inicial}</div>
            <div className="perfil-card-datos">
              <div className="perfil-card-nombre-fila">
                <span className="perfil-card-nombre">{nombreMostrar}</span>
                <span
                  className={`perfil-role-badge ${
                    user.role === "admin" ? "admin" : ""
                  }`}
                >
                  {user.role === "admin" ? "Admin" : "Estudiante"}
                </span>
              </div>
              <span className="perfil-card-email">{user.email}</span>
            </div>
          </div>

          <hr className="linea" />

          <div className="perfil-lista">
            {location.pathname !== "/perfil" && (
              <Link to="/perfil" onClick={handleClose} className="perfil-link">
                <User size={16} />
                <span>Mi Perfil</span>
              </Link>
            )}

            {user.role === "admin" && !enAdmin && (
              <Link
                to="/admin/dashboard"
                onClick={handleClose}
                className="perfil-link destacado"
              >
                <ShieldCheck size={16} />
                <span>Panel Administrador</span>
              </Link>
            )}

            {!enUserDashboard && (
              <Link
                to="/dashboard"
                onClick={handleClose}
                className="perfil-link"
              >
                <LayoutDashboard size={16} />
                <span>Panel Estudiante</span>
              </Link>
            )}

            <Link to="/cursos" onClick={handleClose} className="perfil-link">
              <BookOpen size={16} />
              <span>Explorar Cursos</span>
            </Link>

            <Link to="/" onClick={handleClose} className="perfil-link">
              <Home size={16} />
              <span>Ir al Inicio</span>
            </Link>
          </div>

          <hr className="linea" />

          <button
            type="button"
            onClick={handleCerrarSesion}
            className="perfil-btn rojo"
          >
            <LogOut size={16} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      )}
    </div>
  );
}