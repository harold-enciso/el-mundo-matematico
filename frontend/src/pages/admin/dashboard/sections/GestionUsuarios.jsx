import { useState, useEffect, useContext } from "react";
import { UserContext } from "../../../../context/UserContext";
import { useToast } from "../../../../context/useToast";
import { useModal } from "../../../../context/useModal";
import "./GestionUsuarios.css";

export default function GestionUsuarios() {
  const { user } = useContext(UserContext);
  const { showToast } = useToast();
  const { showModal } = useModal();

  const apiUrl = import.meta.env.VITE_API_URL;
  const [usuarios, setUsuarios] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    fetch(`${apiUrl}/users`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setUsuarios(data);
        setCargando(false);
      })
      .catch((err) => {
        console.error(err);
        showToast("Error al cargar la lista de usuarios", "error");
        setCargando(false);
      });
  }, [apiUrl, user.token]);

  const handleCambiarRol = (usuarioId, nuevoRol) => {
    fetch(`${apiUrl}/users/${usuarioId}/role`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${user.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role: nuevoRol }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.detail || "No se pudo cambiar el rol");
        }
        return res.json();
      })
      .then(() => {
        setUsuarios((prev) =>
          prev.map((u) => (u.id === usuarioId ? { ...u, role: nuevoRol } : u))
        );
        showToast("Rol actualizado con éxito", "success");
      })
      .catch((err) => showToast(err.message || "No se pudo cambiar el rol", "error"));
  };

  const handleEliminarUsuario = (usuarioId) => {
    fetch(`${apiUrl}/users/${usuarioId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.detail || "Error al eliminar usuario");
        }
        setUsuarios((prev) => prev.filter((u) => u.id !== usuarioId));
        showToast("Usuario eliminado correctamente", "info");
      })
      .catch((err) => showToast(err.message || "Error al eliminar usuario", "error"));
  };

  const termino = busqueda.trim().toLowerCase();
  const usuariosFiltrados = usuarios.filter((u) => {
    if (!termino) return true;
    const nombreCompleto = `${u.first_name || ""} ${u.last_name || ""}`.toLowerCase();
    return (
      (u.email || "").toLowerCase().includes(termino) ||
      (u.username || "").toLowerCase().includes(termino) ||
      nombreCompleto.includes(termino)
    );
  });

  const renderContenidoUsuarios = () => {
    if (cargando) {
      return <div className="mensaje-cargando">Cargando usuarios...</div>;
    }

    if (usuariosFiltrados.length === 0) {
      const mensajeVacio = termino
        ? "No se encontraron usuarios que coincidan con tu búsqueda."
        : "No hay usuarios registrados aún.";
      return <div className="bloque-vacio-admin">{mensajeVacio}</div>;
    }

    return (
      <div className="contenedor-tabla">
        <table className="tabla-admin">
          <thead>
            <tr>
              <th>Usuario / Nombre</th>
              <th>Correo Electrónico</th>
              <th>Estado</th>
              <th>Rol</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {usuariosFiltrados.map((u) => {
              const esCuentaPropia = u.id === user?.id;
              const nombreMostrado = u.first_name
                ? `${u.first_name} ${u.last_name || ""}`
                : "Sin nombre";
              const rolDestino = u.role === "admin" ? "user" : "admin";
              const etiquetaRolDestino = u.role === "admin" ? "usuario" : "admin";

              return (
                <tr key={u.id}>
                  <td>
                    <div className="nombre-usuario-col">
                      <strong>{u.username || "Sin usuario"}</strong>
                      <small>{nombreMostrado}</small>
                    </div>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge-estado ${u.verified ? "verificado" : "pendiente"}`}>
                      {u.verified ? "Verificado" : "Pendiente"}
                    </span>
                  </td>
                  <td>
                    <span className={`badge-rol ${u.role === "admin" ? "admin" : "user"}`}>
                      {u.role}
                    </span>
                  </td>
                  <td>
                    {esCuentaPropia ? (
                      <span className="etiqueta-cuenta-propia">Tú (Sesión actual)</span>
                    ) : (
                      <div className="acciones-celda">
                        <button
                          type="button"
                          className="boton-tabla secundario"
                          onClick={() =>
                            showModal({
                              title: "Cambiar Rol",
                              message: `¿Deseas cambiar el rol de ${u.email} a ${etiquetaRolDestino}?`,
                              onConfirm: () => handleCambiarRol(u.id, rolDestino),
                            })
                          }
                        >
                          {u.role === "admin" ? "Hacer Usuario" : "Hacer Admin"}
                        </button>

                        <button
                          type="button"
                          className="boton-tabla peligro"
                          onClick={() =>
                            showModal({
                              title: "Eliminar Usuario",
                              message: `¿Estás seguro de eliminar la cuenta de ${u.email}? Esta acción no se puede deshacer.`,
                              onConfirm: () => handleEliminarUsuario(u.id),
                            })
                          }
                        >
                          Eliminar
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="seccion-admin">
      <div className="encabezado-seccion">
        <div>
          <h1>Gestión de Usuarios ({usuarios.length})</h1>
          <p>Administra los usuarios registrados en la plataforma.</p>
        </div>

        <input
          type="text"
          className="buscador-usuarios-input"
          placeholder="Buscar por correo, usuario o nombre..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {renderContenidoUsuarios()}
    </div>
  );
}