import "./Dropdown.css";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useEffect, useRef } from "react";

export default function DropdownCursos() {
  const [open, setOpen] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const [cursos, setCursos] = useState([]);
  const [cursosAbiertos, setCursosAbiertos] = useState({});
  const [temasPorCurso, setTemasPorCurso] = useState({});

  const menuRef = useRef(null);
  const apiUrl = import.meta.env.VITE_API_URL;

  useEffect(() => {
    fetch(`${apiUrl}/cursos/listar`)
      .then((res) => {
        if (!res.ok) throw new Error("Error al obtener cursos");
        return res.json();
      })
      .then((data) => setCursos(data))
      .catch((err) => console.error("Error en DropdownCursos:", err));
  }, [apiUrl]);

  const handleClose = () => {
    setIsAnimating(false);
    setTimeout(() => {
      setOpen(false);
      setCursosAbiertos({});
    }, 250);
  };

  const toggleMenu = () => {
    if (open) {
      handleClose();
    } else {
      setOpen(true);
      setTimeout(() => setIsAnimating(true), 10);
    }
  };

  const toggleCurso = (id) => {
    const estaAbiertoActualmente = !!cursosAbiertos[id];
    setCursosAbiertos((prev) => ({
      ...prev,
      [id]: !estaAbiertoActualmente,
    }));

    if (!estaAbiertoActualmente && temasPorCurso[id] === undefined) {
      // Validamos que 'id' solo tenga letras, números, guiones o guiones bajos
      if (typeof id !== "string" && typeof id !== "number") return;
      const idStr = String(id);
      if (!/^[a-zA-Z0-9_-]+$/.test(idStr)) return;

      const url = new URL(`/cursos/${encodeURIComponent(idStr)}`, apiUrl);

      fetch(url.toString())
        .then((res) => {
          if (!res.ok) throw new Error(`Error HTTP: ${res.status}`);
          return res.json();
        })
        .then((data) => {
          setTemasPorCurso((prev) => ({
            ...prev,
            [id]: Array.isArray(data.temas) ? data.temas : [],
          }));
        })
        .catch((err) => {
          console.error("Error al cargar temas del curso:", err);
          setTemasPorCurso((prev) => ({ ...prev, [id]: [] }));
        });
    }
  };
  const renderSublistaTemas = (cursoId, temas) => {
    if (temasPorCurso[cursoId] === undefined) {
      return <span className="tema-loading-text">Cargando temas...</span>;
    }

    if (temas.length === 0) {
      return <span className="tema-loading-text">Sin temas disponibles</span>;
    }

    return temas.map((tema) => (
      <Link
        key={tema.id}
        to={`/cursos/${cursoId}/${tema.slug}`}
        onClick={handleClose}
        className="tema-link"
      >
        • {tema.titulo}
      </Link>
    ));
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
    <div className="dropdown-button" ref={menuRef}>
      <button
        type="button"
        className={`nav-link cursos-trigger ${open ? "activo" : ""}`}
        onClick={toggleMenu}
        aria-label="Abrir catálogo de Cursos"
        aria-expanded={open}
      >
        <span>Cursos</span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {open && (
        <div className={`dropdown-menu dropdown-cursos ${isAnimating ? "visible" : "closing"}`}>
          <div className="cursos-header">
            <span>Catálogo de Cursos</span>
          </div>
          <Link to="/cursos" onClick={handleClose} className="ver-todos-btn">
            🚀 Ver todos los cursos →
          </Link>
          <div className="cursos-lista">
            {cursos.map((curso) => {
              const estaAbierto = !!cursosAbiertos[curso.id];
              const temas = temasPorCurso[curso.id] || [];

              return (
                <div key={curso.id} className="curso-seccion">
                  <button
                    type="button"
                    className={`curso-btn ${estaAbierto ? "activo" : ""}`}
                    onClick={() => toggleCurso(curso.id)}
                  >
                    <span>
                      {curso.icono_url || curso.icono} {curso.nombre}
                    </span>
                    {estaAbierto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>

                  {estaAbierto && (
                    <div className="temas-sublista">
                        {renderSublistaTemas(curso.id, temas)}
                    </div>
                    )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}