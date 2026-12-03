import { useState, useEffect, useContext, useCallback } from "react";
import { HelpCircle, RotateCcw } from "lucide-react";
import { UserContext } from "../../context/UserContext";
import { TextoMatematico } from "./TextoMatematico";
import "./CuestionarioModulo.css";

function barajarArray(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function CuestionarioModulo({
  bloqueId,
  pregunta,
  opciones = [],
  respuesta_correcta,
  explicacion,
}) {
  const { user } = useContext(UserContext);

  const normalizarYBarajar = useCallback(() => {
    const indiceCorrecto = respuesta_correcta ?? 0;
    const normalizadas = opciones.map((opcion, index) => {
      if (typeof opcion === "string") {
        return { texto: opcion, esCorrecta: index === indiceCorrecto };
      }
      return {
        texto: opcion.texto,
        esCorrecta: Boolean(opcion.esCorrecta),
      };
    });
    return barajarArray(normalizadas);
  }, [opciones, respuesta_correcta]);

  const userKey = user?.id ? `u_${user.id}` : "invitado";
  const idPregunta =
    bloqueId ||
    String(pregunta || "")
      .trim()
      .slice(0, 60);
  const storageKey = `emm_cuestionario_${userKey}_${idPregunta}`;

  const [estado, setEstado] = useState(() => ({
    opcionesMezcladas: normalizarYBarajar(),
    indiceSeleccionado: null,
    respondido: false,
    intento: 1,
  }));

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(storageKey);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (
          Array.isArray(parsed.opcionesMezcladas) &&
          parsed.opcionesMezcladas.length === opciones.length
        ) {
          setEstado({
            opcionesMezcladas: parsed.opcionesMezcladas,
            indiceSeleccionado: parsed.indiceSeleccionado ?? null,
            respondido: Boolean(parsed.respondido),
            intento: parsed.intento || 1,
          });
          return;
        }
      }
    } catch {
      // Si localStorage falla o está corrupto, continúa con estado limpio
    }

    setEstado({
      opcionesMezcladas: normalizarYBarajar(),
      indiceSeleccionado: null,
      respondido: false,
      intento: 1,
    });
  }, [storageKey, opciones.length, normalizarYBarajar]);

  const guardarEnStorage = (nuevoEstado) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nuevoEstado));
    } catch {
      // Ignora errores de cuota de almacenamiento
    }
  };

  const manejarSeleccion = (index) => {
    if (estado.respondido) return;

    const nuevoEstado = {
      ...estado,
      indiceSeleccionado: index,
      respondido: true,
    };
    setEstado(nuevoEstado);
    guardarEnStorage(nuevoEstado);
  };

  const manejarReiniciar = () => {
    let nuevasOpciones = normalizarYBarajar();
    if (nuevasOpciones.length > 1) {
      const ordenAnterior = estado.opcionesMezcladas.map((o) => o.texto).join("|");
      let intentosMezcla = 0;
      while (
        nuevasOpciones.map((o) => o.texto).join("|") === ordenAnterior &&
        intentosMezcla < 5
      ) {
        nuevasOpciones = normalizarYBarajar();
        intentosMezcla++;
      }
    }

    const nuevoEstado = {
      opcionesMezcladas: nuevasOpciones,
      indiceSeleccionado: null,
      respondido: false,
      intento: estado.intento + 1,
    };

    setEstado(nuevoEstado);
    guardarEnStorage(nuevoEstado);
  };

  const opcionElegida =
    estado.indiceSeleccionado !== null
      ? estado.opcionesMezcladas[estado.indiceSeleccionado]
      : null;
  const acerto = Boolean(opcionElegida?.esCorrecta);

  return (
    <div className="modulo-cuestionario">
      <div className="cuestionario-header">
        <span className="cuestionario-badge-practica">
          <HelpCircle size={13} />
          <span>Ejercicio de práctica</span>
        </span>
        {estado.intento > 1 && (
          <span className="cuestionario-intento">Intento #{estado.intento}</span>
        )}
      </div>

      <h4 className="cuestionario-pregunta">
        <TextoMatematico contenido={pregunta} inline />
      </h4>

      <div className="cuestionario-opciones">
        {estado.opcionesMezcladas.map((opcion, index) => {
          let claseBoton = "opcion-btn";
          if (estado.respondido) {
            if (opcion.esCorrecta) claseBoton += " correcta";
            else if (index === estado.indiceSeleccionado) claseBoton += " incorrecta";
          }

          return (
            <button
              key={`intento-${estado.intento}-${opcion.texto.slice(0, 24)}-${index}`}
              type="button"
              className={claseBoton}
              disabled={estado.respondido}
              onClick={() => manejarSeleccion(index)}
            >
              <TextoMatematico contenido={opcion.texto} inline />
            </button>
          );
        })}
      </div>

      {estado.respondido && (
        <div className="cuestionario-feedback">
          <div className={`feedback-estado ${acerto ? "acierto" : "fallo"}`}>
            {acerto ? "✓ ¡Respuesta correcta!" : "✕ Respuesta incorrecta"}
          </div>

          {explicacion && (
            <div className="feedback-texto">
              <TextoMatematico contenido={explicacion} />
            </div>
          )}

          <div className="cuestionario-acciones">
            <button
              type="button"
              className="btn-reiniciar-cuestionario"
              onClick={manejarReiniciar}
            >
              <RotateCcw size={15} />
              <span>Intentar de nuevo</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}