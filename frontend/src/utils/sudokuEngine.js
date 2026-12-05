export const DIFICULTADES_SUDOKU = {
  facil: {
    clave: "facil",
    nombre: "Fácil",
    pistasIniciales: 40,
    puntajeBase: 1200,
    penalizacionSegundo: 1,
  },
  medio: {
    clave: "medio",
    nombre: "Medio",
    pistasIniciales: 32,
    puntajeBase: 2000,
    penalizacionSegundo: 2,
  },
  dificil: {
    clave: "dificil",
    nombre: "Difícil",
    pistasIniciales: 25,
    puntajeBase: 3200,
    penalizacionSegundo: 3,
  },
};

function obtenerEnteroAleatorio(maxExclusivo) {
  const buffer = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buffer);
  return Math.floor((buffer[0] / 4294967296) * maxExclusivo);
}

function mezclarArray(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = obtenerEnteroAleatorio(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function esNumeroValido(tablero, fila, col, num) {
  for (let i = 0; i < 9; i += 1) {
    if (tablero[fila][i] === num || tablero[i][col] === num) {
      return false;
    }
  }

  const inicioFila = Math.floor(fila / 3) * 3;
  const inicioCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      if (tablero[inicioFila + r][inicioCol + c] === num) {
        return false;
      }
    }
  }
  return true;
}

function encontrarCeldaVacia(tablero) {
  for (let f = 0; f < 9; f += 1) {
    for (let c = 0; c < 9; c += 1) {
      if (tablero[f][c] === 0) {
        return [f, c];
      }
    }
  }
  return null;
}

function resolverTablero(tablero) {
  const vacia = encontrarCeldaVacia(tablero);
  if (!vacia) return true;

  const [fila, col] = vacia;
  const candidatos = mezclarArray([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  for (const num of candidatos) {
    if (esNumeroValido(tablero, fila, col, num)) {
      tablero[fila][col] = num;
      if (resolverTablero(tablero)) {
        return true;
      }
      tablero[fila][col] = 0;
    }
  }
  return false;
}

function contarSoluciones(tablero, limite = 2) {
  const vacia = encontrarCeldaVacia(tablero);
  if (!vacia) return 1;

  const [fila, col] = vacia;
  let total = 0;

  for (let num = 1; num <= 9; num += 1) {
    if (esNumeroValido(tablero, fila, col, num)) {
      tablero[fila][col] = num;
      total += contarSoluciones(tablero, limite);
      tablero[fila][col] = 0;
      if (total >= limite) {
        return total;
      }
    }
  }
  return total;
}

export function generarPartidaSudoku(dificultadClave = "medio") {
  const config = DIFICULTADES_SUDOKU[dificultadClave] || DIFICULTADES_SUDOKU.medio;
  const solucion = Array.from({ length: 9 }, () => new Array(9).fill(0));
  resolverTablero(solucion);

  const inicial = solucion.map((fila) => [...fila]);
  const posiciones = mezclarArray(Array.from({ length: 81 }, (_, idx) => idx));
  let celdasRestantes = 81;

  for (const pos of posiciones) {
    if (celdasRestantes <= config.pistasIniciales) break;

    const f = Math.floor(pos / 9);
    const c = pos % 9;
    const respaldo = inicial[f][c];
    inicial[f][c] = 0;

    const copiaPrueba = inicial.map((fila) => [...fila]);
    if (contarSoluciones(copiaPrueba, 2) !== 1) {
      inicial[f][c] = respaldo;
    } else {
      celdasRestantes -= 1;
    }
  }

  const notasVacias = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => [])
  );

  return {
    dificultad: config.clave,
    solucion,
    inicial,
    tablero: inicial.map((fila) => [...fila]),
    notas: notasVacias,
  };
}

export function calcularPuntajeSudoku({
  dificultad,
  tiempoSegundos,
  errores,
  pistasUsadas,
}) {
  const config = DIFICULTADES_SUDOKU[dificultad] || DIFICULTADES_SUDOKU.medio;
  const penalizacionTiempo = tiempoSegundos * config.penalizacionSegundo;
  const penalizacionErrores = errores * 180;
  const penalizacionPistas = pistasUsadas * 220;

  const total =
    config.puntajeBase -
    penalizacionTiempo -
    penalizacionErrores -
    penalizacionPistas;

  return Math.max(100, Math.round(total));
}

export function formatearTiempo(segundosTotales) {
  const mins = Math.floor(segundosTotales / 60);
  const segs = segundosTotales % 60;
  return `${String(mins).padStart(2, "0")}:${String(segs).padStart(2, "0")}`;
}

export function evaluarMensajeGuardado({
  nuevoPuntaje,
  nuevoTiempo,
  puntajesGuardados,
  limiteSlots,
}) {
  const totalActual = puntajesGuardados.length;

  if (totalActual < limiteSlots) {
    const restantes = limiteSlots - totalActual;
    const textoEspacios =
      restantes === 1
        ? "1 espacio libre disponible"
        : `${restantes} espacios libres disponibles`;

    return {
      titulo: "¡Tablero completado con éxito!",
      mensajePrincipal: `Actualmente tienes ${totalActual} de ${limiteSlots} espacios ocupados en tu historial. ¿Deseas guardar este puntaje?`,
      notaPequena: `Aún tienes ${textoEspacios}, por lo que no perderás ningún puntaje guardado.`,
      tipo: "libre",
    };
  }

  const mejorActual = puntajesGuardados[0];
  const menorActual = puntajesGuardados[totalActual - 1];

  const superaMejor =
    nuevoPuntaje > mejorActual.puntaje ||
    (nuevoPuntaje === mejorActual.puntaje &&
      nuevoTiempo < mejorActual.tiempo_segundos);

  const esMenorQueTodos =
    nuevoPuntaje < menorActual.puntaje ||
    (nuevoPuntaje === menorActual.puntaje &&
      nuevoTiempo >= menorActual.tiempo_segundos);

  if (superaMejor) {
    return {
      titulo: "🏆 ¡Superaste tu récord personal!",
      mensajePrincipal: `Has establecido una nueva mejor marca (${nuevoPuntaje} pts frente a tu récord anterior de ${mejorActual.puntaje} pts). ¿Deseas guardar este puntaje?`,
      notaPequena: `Al guardar, este nuevo récord desplazará y eliminará tu menor puntaje registrado (${menorActual.puntaje} pts) para mantener tu límite de ${limiteSlots} partidas.`,
      tipo: "record",
    };
  }

  if (esMenorQueTodos) {
    return {
      titulo: "Partida completada",
      mensajePrincipal: `Este puntaje (${nuevoPuntaje} pts) es menor que tus ${limiteSlots} marcas registradas (tu menor puntaje actual es ${menorActual.puntaje} pts). ¿Deseas guardarlo de todas formas?`,
      notaPequena: `Si decides guardarlo, sustituirá y eliminará tu menor puntaje registrado (${menorActual.puntaje} pts).`,
      tipo: "menor",
    };
  }

  return {
    titulo: "¡Buena partida!",
    mensajePrincipal: `Tu puntaje (${nuevoPuntaje} pts) supera tu marca más baja actual (${menorActual.puntaje} pts) y entra en tu Top ${limiteSlots}. ¿Deseas guardarlo?`,
    notaPequena: `Al guardar, este puntaje sustituirá y eliminará tu menor registro (${menorActual.puntaje} pts).`,
    tipo: "estandar",
  };
}