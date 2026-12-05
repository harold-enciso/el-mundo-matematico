import { X, GraduationCap } from "lucide-react";
import "./Sidebar.css";
import SidebarItem from "./SidebarItem.jsx";
import progreso from "../../assets/progreso.svg";
import juegos from "../../assets/juegos.svg";
import metas from "../../assets/metas.svg";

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
        <div className="sidebar-titulo-wrap">
          <span className="sidebar-rol-badge">
            <GraduationCap size={17} />
          </span>
          <div className="sidebar-titulo-texto">
            <h2>Mi Panel</h2>
            <span className="sidebar-subtitulo-rol">Estudiante</span>
          </div>
        </div>

        {esMovil && (
          <button
            type="button"
            className="btn-cerrar-sidebar"
            onClick={onCerrar}
            aria-label="Cerrar menú"
          >
            <X size={18} />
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
        <SidebarItem
          to="/dashboard/juegos"
          source={juegos}
          text="Mis Juegos"
          onClick={handleSeleccionarItem}
        />

        <span className="sidebar-section-title">ORGANIZACIÓN</span>
        <SidebarItem
          to="/dashboard/tablero"
          source={metas}
          text="Mi Tablero"
          onClick={handleSeleccionarItem}
        />
      </nav>
    </aside>
  );
}