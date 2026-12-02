import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useContext } from "react";
import { UserContext } from "../../../context/UserContext";
import { SidebarContext } from "../../../context/SidebarContext";
import SidebarAdmin from "../../../components/layout/SidebarAdmin";
import Footer from "../../../components/layout/Footer";
import "./DashboardAdminLayout.css";

export default function DashboardAdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, cargando } = useContext(UserContext);
  const { esTabletOMovil, sidebarAbierto, cerrarSidebar } = useContext(SidebarContext);

  useEffect(() => {
    if (!cargando && !user?.token) {
      navigate("/login");
    } else if (user && user.role !== "admin") {
      navigate("/dashboard");
    }
  }, [user, cargando, navigate]);

  useEffect(() => {
    if (esTabletOMovil) {
      cerrarSidebar();
    }
  }, [location.pathname, esTabletOMovil, cerrarSidebar]);

  if (cargando || !user) return null;

  return (
    <div className="contenedor-dashboard-admin">
      {esTabletOMovil && sidebarAbierto && (
        <div
          className="sidebar-backdrop-admin"
          onClick={cerrarSidebar}
          aria-hidden="true"
        />
      )}

      <SidebarAdmin
        abierto={sidebarAbierto}
        esMovil={esTabletOMovil}
        onCerrar={cerrarSidebar}
      />

      <div className="columna-derecha-admin">
        <main className="contenido-dashboard-admin">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}