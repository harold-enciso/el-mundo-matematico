import { createContext, useState, useEffect, useCallback } from "react";

export const SidebarContext = createContext();

export const TABLET_BREAKPOINT = 900;

export function SidebarProvider({ children }) {
  const [esTabletOMovil, setEsTabletOMovil] = useState(
    () => window.innerWidth <= TABLET_BREAKPOINT
  );
  const [sidebarAbierto, setSidebarAbierto] = useState(
    () => window.innerWidth > TABLET_BREAKPOINT
  );

  useEffect(() => {
    const handleResize = () => {
      const compacto = window.innerWidth <= TABLET_BREAKPOINT;
      setEsTabletOMovil(compacto);
      setSidebarAbierto(!compacto);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarAbierto((prev) => !prev);
  }, []);

  const cerrarSidebar = useCallback(() => {
    setSidebarAbierto(false);
  }, []);

  return (
    <SidebarContext.Provider
      value={{
        esTabletOMovil,
        sidebarAbierto,
        setSidebarAbierto,
        toggleSidebar,
        cerrarSidebar,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}