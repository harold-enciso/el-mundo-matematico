import { X, ShieldCheck } from "lucide-react";
import "./Sidebar.css";
import SidebarItem from "./SidebarItem.jsx";
import cursos from "../../assets/cursos.svg";
import usuarios from "../../assets/usuarios.svg";
import documentos from "../../assets/documentos.svg";

const iconoAnalitica =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>'
  );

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
        <div className="sidebar-titulo-wrap">
          <span className="sidebar-rol-badge">
            <ShieldCheck size={17} />
          </span>
          <div className="sidebar-titulo-texto">
            <h2>Panel Admin</h2>
            <span className="sidebar-subtitulo-rol">Administración</span>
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
        <span className="sidebar-section-title">RESUMEN</span>
        <SidebarItem
          to="/admin/dashboard/analitica"
          source={iconoAnalitica}
          text="Analítica y Métricas"
          onClick={handleSeleccionarItem}
        />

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