import { Navigate, BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useContext } from "react";
import { UserContext } from "./context/UserContext";
import { SidebarProvider } from "./context/SidebarContext";

import HeaderPrincipal from "./components/layout/HeaderPrincipal";
import Footer from "./components/layout/Footer";
import LoadingScreen from "./components/common/LoadingScreen";
import ScrollToTop from "./components/common/ScrollToTop";

import Home from "./pages/Home";
import Register from "./pages/auth/Register";
import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import VerifyEmail from "./pages/auth/VerifyEmail";
import PoliticaPrivacidad from "./pages/auth/PoliticaPrivacidad";

import DashboardUserLayout from "./pages/user/dashboard/DashboardUserLayout";
import MiProgreso from "./pages/user/dashboard/sections/MiProgreso";
import MisJuegos from "./pages/user/dashboard/sections/MisJuegos";
import MiTablero from "./pages/user/dashboard/sections/MiTablero";
import MiPerfil from "./pages/user/MiPerfil";

import Juegos from "./pages/games/Juegos";
import Pentomino from "./pages/games/Pentomino";
import DominoFracciones from "./pages/games/DominoFracciones";
import Sudoku from "./pages/games/Sudoku";

import DashboardAdminLayout from "./pages/admin/dashboard/DashboardAdminLayout";
import GestionEstadisticas from "./pages/admin/dashboard/sections/GestionEstadisticas";
import GestionUsuarios from "./pages/admin/dashboard/sections/GestionUsuarios";
import GestionCursos from "./pages/admin/dashboard/sections/GestionCursos";
import GestionLegales from "./pages/admin/dashboard/sections/GestionLegales";
import EditarCursoTemas from "./pages/admin/dashboard/sections/EditarCursoTemas";
import EditarTemaBloques from "./pages/admin/dashboard/sections/EditarTemaBloques";

import CatalogoCursos from "./pages/cursos/CatalogoCursos";
import CursoTemas from "./pages/cursos/CursoTemas";
import TemaContenido from "./pages/cursos/TemaContenido";

function AppLayout() {
  const location = useLocation();
  const esDashboard =
    location.pathname.startsWith("/dashboard") ||
    location.pathname.startsWith("/admin/dashboard");

  return (
    <div className="app-layout">
      <HeaderPrincipal />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/privacy-policy" element={<PoliticaPrivacidad />} />

          <Route path="/cursos" element={<CatalogoCursos />} />
          <Route path="/cursos/:cursoId" element={<CursoTemas />} />
          <Route path="/cursos/:cursoId/:temaSlug" element={<TemaContenido />} />

          {/* Ruta independiente de Perfil (sin sidebar) */}
          <Route path="/perfil" element={<MiPerfil />} />

          <Route path="/dashboard" element={<DashboardUserLayout />}>
            <Route index element={<Navigate to="/dashboard/progreso" replace />} />
            <Route path="progreso" element={<MiProgreso />} />
            <Route path="juegos" element={<MisJuegos />} />
            <Route path="tablero" element={<MiTablero />} />
            <Route path="perfil" element={<Navigate to="/perfil" replace />} />
          </Route>

          <Route path="/admin/dashboard" element={<DashboardAdminLayout />}>
            <Route index element={<Navigate to="analitica" replace />} />
            <Route path="analitica" element={<GestionEstadisticas />} />
            <Route path="cursos" element={<GestionCursos />} />
            <Route path="cursos/:cursoId/temas" element={<EditarCursoTemas />} />
            <Route path="cursos/:cursoId/temas/:temaId/bloques" element={<EditarTemaBloques />} />
            <Route path="usuarios" element={<GestionUsuarios />} />
            <Route path="legales" element={<GestionLegales />} />
          </Route>

          <Route path="/juegos" element={<Juegos />} />
          <Route path="/juegos/pentomino" element={<Pentomino />} />
          <Route path="/juegos/domino-fracciones" element={<DominoFracciones />} />
          <Route path="/juegos/sudoku" element={<Sudoku />} />
        </Routes>
      </main>
      {!esDashboard && <Footer />}
    </div>
  );
}

export default function App() {
  const { cargando } = useContext(UserContext);

  if (cargando) {
    return <LoadingScreen />;
  }

  return (
    <BrowserRouter>
      <SidebarProvider>
        <ScrollToTop />
        <AppLayout />
      </SidebarProvider>
    </BrowserRouter>
  );
}