import "./Dropdown.css";
import { Menu, X, ChevronRight } from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useContext, useCallback } from "react";
import { createPortal } from "react-dom";
import { UserContext, esRutaPrivada } from "../../context/UserContext";
import { useToast } from "../../context/useToast";

export default function DropdownMenu({ navLinks = [] }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useContext(UserContext);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const handleClose = useCallback(() => setOpen(false), []);
  const toggleMenu = () => setOpen((prev) => !prev);

  useEffect(() => {
    if (!open) return undefined;

    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, handleClose]);

  const handleLogout = () => {
    handleClose();
    logout();
    showToast("Sesión cerrada", "info");
    if (esRutaPrivada(location.pathname)) {
      void navigate("/login");
    }
  };

  return (
    <div className="dropdown-button menu">
      <button
        type="button"
        className="icon-dropdown menu-derecha-btn"
        onClick={toggleMenu}
        aria-label="Abrir menú principal"
        aria-expanded={open}
      >
        {open ? <X size={26} /> : <Menu size={26} />}
      </button>

      {open &&
        createPortal(
          <>
            <button
              type="button"
              className="mobile-drawer-backdrop"
              onClick={handleClose}
              aria-label="Cerrar menú"
            />

            <aside className="mobile-drawer-panel" aria-label="Menú principal">
              <div className="mobile-drawer-top">
                <span className="mobile-drawer-titulo">Menú</span>
                <button
                  type="button"
                  className="mobile-drawer-close"
                  onClick={handleClose}
                  aria-label="Cerrar menú"
                >
                  <X size={22} />
                </button>
              </div>

              <nav className="mobile-drawer-nav">
                {navLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={handleClose}
                    className="mobile-drawer-item"
                  >
                    <span>{link.label}</span>
                    <ChevronRight size={18} className="mobile-drawer-arrow" />
                  </Link>
                ))}

                {user && (
                  <Link
                    to="/perfil"
                    onClick={handleClose}
                    className="mobile-drawer-item"
                  >
                    <span>Mi Perfil</span>
                    <ChevronRight size={18} className="mobile-drawer-arrow" />
                  </Link>
                )}

                {user?.role === "admin" && (
                  <Link
                    to="/admin/dashboard"
                    onClick={handleClose}
                    className="mobile-drawer-item destacado-admin"
                  >
                    <span>Panel Administrador</span>
                    <ChevronRight size={18} className="mobile-drawer-arrow" />
                  </Link>
                )}
              </nav>

              <div className="mobile-drawer-footer">
                {user ? (
                  <>
                    <div className="mobile-drawer-user-info">
                      Conectado como <strong>{user.username || user.email}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mobile-drawer-btn-logout"
                    >
                      Cerrar Sesión
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={handleClose}
                      className="mobile-drawer-btn-login"
                    >
                      Inicia sesión
                    </Link>
                    <Link
                      to="/register"
                      onClick={handleClose}
                      className="mobile-drawer-btn-register"
                    >
                      Regístrate gratis
                    </Link>
                  </>
                )}
              </div>
            </aside>
          </>,
          document.body
        )}
    </div>
  );
}