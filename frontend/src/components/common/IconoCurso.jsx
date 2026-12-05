import {
  BookOpen,
  Calculator,
  Variable,
  Shapes,
  Compass,
  Sigma,
  Pi,
  Binary,
  Percent,
  Infinity as InfinityIcon,
  ChartColumn,
  Ruler,
} from "lucide-react";

export const ICONOS_CURSO_DISPONIBLES = [
  { clave: "calculator", etiqueta: "Aritmética / Calculadora", Componente: Calculator },
  { clave: "variable", etiqueta: "Álgebra / Variables", Componente: Variable },
  { clave: "shapes", etiqueta: "Geometría / Figuras", Componente: Shapes },
  { clave: "compass", etiqueta: "Trigonometría / Compás", Componente: Compass },
  { clave: "sigma", etiqueta: "Sumatorias / Cálculo", Componente: Sigma },
  { clave: "pi", etiqueta: "Constantes / Pi", Componente: Pi },
  { clave: "binary", etiqueta: "Lógica / Binario", Componente: Binary },
  { clave: "percent", etiqueta: "Porcentajes / Financiera", Componente: Percent },
  { clave: "infinity", etiqueta: "Infinito / Límites", Componente: InfinityIcon },
  { clave: "chart", etiqueta: "Estadística / Gráficos", Componente: ChartColumn },
  { clave: "ruler", etiqueta: "Medición / Regla", Componente: Ruler },
  { clave: "book", etiqueta: "General / Libro", Componente: BookOpen },
];

const MAPA_ICONOS = new Map(
  ICONOS_CURSO_DISPONIBLES.map((item) => [item.clave, item.Componente])
);

function esRutaImagen(valor) {
  return (
    valor.startsWith("http://") ||
    valor.startsWith("https://") ||
    valor.startsWith("/") ||
    valor.endsWith(".svg") ||
    valor.endsWith(".png") ||
    valor.endsWith(".webp")
  );
}

export function IconoCurso({ valor, size = 24, className = "" }) {
  const claveLimpia = String(valor || "").trim();
  const claveNormalizada = claveLimpia.toLowerCase();

  const IconoLucide = MAPA_ICONOS.get(claveNormalizada);
  if (IconoLucide) {
    return <IconoLucide size={size} className={className} aria-hidden="true" />;
  }

  if (claveLimpia && esRutaImagen(claveNormalizada)) {
    return (
      <img
        src={claveLimpia}
        alt=""
        width={size}
        height={size}
        className={className}
        aria-hidden="true"
      />
    );
  }

  if (claveLimpia) {
    return (
      <span className={className} aria-hidden="true">
        {claveLimpia}
      </span>
    );
  }

  return <BookOpen size={size} className={className} aria-hidden="true" />;
}