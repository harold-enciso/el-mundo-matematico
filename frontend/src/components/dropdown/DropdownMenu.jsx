import "./Dropdown.css";
import { Menu } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useEffect, useRef } from "react";

export default function DropdownMenu({ navLinks = [] }) {
  const [open, setOpen] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const menuRef = useRef(null);

  const handleClose = () => {
    setIsAnimating(false);
    setTimeout(() => setOpen(false), 250);
  };

  const toggleMenu = () => {
    if (open) {
      handleClose();
    } else {
      setOpen(true);
      setTimeout(() => setIsAnimating(true), 10);
    }
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target) && open) {
        handleClose();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div className="dropdown-button menu" ref={menuRef}>
      <button
        type="button"
        className="icon-dropdown"
        onClick={toggleMenu}
        aria-label="Abrir menú de navegación"
      >
        <Menu size={26} />
      </button>

      {open && (
        <div className={`dropdown-menu ${isAnimating ? "visible" : "closing"}`}>
          <div className="cursos-header">
            <span>Navegación</span>
          </div>
          <div className="nav-movil-lista">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={handleClose}
                className="nav-movil-link"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}