import { Bloom, EffectComposer, SMAA, ToneMapping } from '@react-three/postprocessing'

// Resplandor de reflectores, pantallas y bengalas. Va en su propio archivo para que
// en calidad baja (celulares) ni siquiera se descargue la librería de efectos.
// Sin multimuestreo (gasta muchísima memoria): los bordes los suaviza SMAA.
// El resplandor solo va en calidad alta.
export default function Efectos({ calidad }) {
  return (
    <EffectComposer disableNormalPass multisampling={0}>
      {calidad === 'alta' ? <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={0.85} /> : <></>}
      <SMAA />
      {/* 6 = ACES Filmic, el mismo tono que usa el lienzo sin efectos */}
      <ToneMapping mode={6} />
    </EffectComposer>
  )
}
