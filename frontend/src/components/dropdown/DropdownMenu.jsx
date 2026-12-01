import "./Dropdown.css";
import { Menu, X, ChevronRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useContext } from "react";
import { UserContext } from "../../context/UserContext";
import { useToast } from "../../context/useToast";

export default function DropdownMenu({ navLinks = [] }) {
  const [open, setOpen] = useState(false);
  const { user, setUser } = useContext(UserContext);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleClose = () => setOpen(false);
  const toggleMenu = () => setOpen((prev) => !prev);

  // Bloquea el scroll del fondo mientras el drawer móvil está abierto
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleLogout = () => {
    handleClose();
    localStorage.removeItem("token");
    setUser(null);
    showToast("Sesión cerrada", "info");
    navigate("/login");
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

      {open && (
        <>
          <div className="mobile-drawer-backdrop" onClick={handleClose} aria-hidden="true" />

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
        </>
      )}
    </div>
  );
}