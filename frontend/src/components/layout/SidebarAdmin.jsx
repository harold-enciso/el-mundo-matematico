import { X } from "lucide-react";
import "./Sidebar.css";
import SidebarItem from "./SidebarItem.jsx";
import cursos from "../../assets/cursos.svg";
import usuarios from "../../assets/usuarios.svg";
import documentos from "../../assets/documentos.svg";

export default function SidebarAdmin({ abierto = true, esMovil = false, onCerrar }) {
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
        <h2>Panel Admin</h2>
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
        <span className="sidebar-section-title">CONTENIDO</span>
        <SidebarItem
          to="/admin/dashboard/cursos"
          source={cursos}
          text="Gestión de Cursos"
          onClick={handleSeleccionarItem}
        />

        <span className="sidebar-section-title">COMUNIDAD</span>
        <SidebarItem
          to="/admin/dashboard/usuarios"
          source={usuarios}
          text="Usuarios"
          onClick={handleSeleccionarItem}
        />

        <span className="sidebar-section-title">LEGAL</span>
        <SidebarItem
          to="/admin/dashboard/legales"
          source={documentos}
          text="Documentos Legales"
          onClick={handleSeleccionarItem}
        />
      </nav>
    </aside>
  );
}