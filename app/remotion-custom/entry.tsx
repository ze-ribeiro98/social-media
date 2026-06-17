// Entry point for the custom TSX render project.
// Registers a single "Custom" composition that imports Generated.tsx.
// The Generated.tsx file is written at render time by the API.
import { registerRoot, Composition } from "remotion";
import { GeneratedComposition } from "./Generated";
// Carrega todas as fontes curadas para o TSX gerado as poder usar — side-effect.
import "../remotion/utils/brand-fonts";

const Root: React.FC = () => (
  <Composition
    id="Custom"
    component={GeneratedComposition}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={90}
    defaultProps={{}}
  />
);

registerRoot(Root);
