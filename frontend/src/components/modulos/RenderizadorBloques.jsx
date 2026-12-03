import { TextoModulo } from "./TextoModulo";
import { CalloutModulo } from "./CalloutModulo";
import { FormulaModulo } from "./FormulaModulo";
import { EjemploResueltoModulo } from "./EjemploResueltoModulo";
import { CuestionarioModulo } from "./CuestionarioModulo";
import { GraficoModulo } from "./GraficoModulo";

export function RenderizadorBloques({ bloques = [] }) {
  return (
    <div className="tema-bloques-lista">
      {bloques.map((bloque) => {
        const propsModulo = {
          id: bloque.id,
          bloqueId: bloque.id,
          ...bloque.contenido,
        };

        switch (bloque.tipo) {
          case "texto":
            return <TextoModulo key={bloque.id} {...propsModulo} />;
          case "callout":
            return <CalloutModulo key={bloque.id} {...propsModulo} />;
          case "formula":
            return <FormulaModulo key={bloque.id} {...propsModulo} />;
          case "ejemplo_resuelto":
            return <EjemploResueltoModulo key={bloque.id} {...propsModulo} />;
          case "cuestionario":
            return <CuestionarioModulo key={bloque.id} {...propsModulo} />;
          case "grafico":
            return <GraficoModulo key={bloque.id} {...propsModulo} />;
          default:
            return null;
        }
      })}
    </div>
  );
}