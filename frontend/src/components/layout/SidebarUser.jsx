import { X } from "lucide-react";
import "./Sidebar.css";
import SidebarItem from "./SidebarItem.jsx";
import progreso from "../../assets/progreso.svg";

export default function SidebarUser({ abierto = true, esMovil = false, onCerrar }) {
  const clasesSidebar = [
    "sidebar-admin",
    esMovil ? "modo-drawer" : "",
    abierto ? "abierto" : "cerrado",
  ]
    .filter(Boolean)
    .join(" ");

  const handleSeleccionarItem = () => {
    if (esMovil && onCerrar) {
      onCerrar();
    }
  };

  return (
    <aside className={clasesSidebar}>
      <div className="sidebar-header">
        <h2>Mi Panel</h2>
        {esMovil && (
          <button
            type="button"
            className="btn-cerrar-sidebar"
            onClick={onCerrar}
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-section-title">APRENDIZAJE</span>
        <SidebarItem
          to="/dashboard/progreso"
          source={progreso}
          text="Mi Progreso"
          onClick={handleSeleccionarItem}
        />
      </nav>
    </aside>
  );
}