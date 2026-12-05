import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useContext } from "react";
import { UserContext } from "../../../context/UserContext";
import { SidebarContext } from "../../../context/SidebarContext";
import SidebarUser from "../../../components/layout/SidebarUser";
import Footer from "../../../components/layout/Footer";
import "../../admin/dashboard/DashboardAdminLayout.css";

export default function DashboardUserLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, cargando } = useContext(UserContext);
  const { esTabletOMovil, sidebarAbierto, cerrarSidebar } =
    useContext(SidebarContext);

  useEffect(() => {
    if (!cargando && !user?.token) {
      void navigate("/login");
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
        <button
          type="button"
          className="sidebar-backdrop-admin"
          onClick={cerrarSidebar}
          aria-label="Cerrar menú lateral"
        />
      )}

      <SidebarUser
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