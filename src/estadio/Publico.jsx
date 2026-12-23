import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { A0, B0, BANDEJAS, SECTORES, puntoBorde } from './Estadio'

// La gente en las tribunas: miles de hinchas (cuerpo + cabeza) y las butacas vacías.
// Todo va en tres mallas instanciadas; el salto y la ola se hacen en el shader.
// Medidas sin escalar (va dentro del grupo del estadio).

// Escaleras entre bloques de butacas: 5 por tribuna. La gente no se sienta ahí.
export const PASILLOS = SECTORES.flatMap((s) => [0, 1, 2, 3, 4].map((k) => s.t0 + ((k + 0.5) / 5) * (s.t1 - s.t0)))
const ESQUINAS = SECTORES.map((s) => s.t0)

const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

// Lugares donde no va nadie para que se vea lo que hay pintado o colgado.
// Debajo del palco de la deudora no hay ni butacas: atravesarían su piso.
const bajoElPalco = (bandeja, fila, x, z) => bandeja === 'alta' && z > B0 && Math.abs(x) < 4.8 && fila >= 6

// Letras pintadas en la bandeja alta: ahí no va gente ni butacas, para que se lean.
// "7 DE AGOSTO 1924" en Sur y "CHEVA 10" en Oriente (frente al palco).
const letras = (fila, x, z) => fila >= 4 && fila <= 9 && ((x < -A0 && Math.abs(z) < 5.6) || (z < -B0 && Math.abs(x) < 4.6))

function reservado(bandeja, fila, x, z) {
  if (bandeja === 'baja') {
    if (x > A0 && Math.abs(z) < 2.7) return true // escudo de la Trinchera Norte
    if (x < -A0 && Math.abs(z) < 7.2 && (fila === 3 || fila === 4)) return true // pancartas de Sur
  } else {
    if (letras(fila, x, z)) return true
  }
  return false
}

// más granate que crema, para que la gente se distinga sobre la tribuna clara
const CAMISETAS = ['#8a1f2e', '#8a1f2e', '#8a1f2e', '#6d1522', '#a32a3c', '#f6f3ea', '#efe3c4', '#2b2d42', '#6d1522', '#3d4048']
const PIELES = ['#f1c9a5', '#d9a47a', '#b9805a', '#8a5a3c']
const BUTACAS = { baja: '#c2bba9', alta: '#cdc5b0' } // butacas vacías, crema/gris como las reales

// Se calcula una sola vez por densidad: al volver del camerino no se repite.
const TRIBUNAS = new Map()
function tribunas(ancho) {
  if (!TRIBUNAS.has(ancho)) TRIBUNAS.set(ancho, crearTribunas(ancho))
  return TRIBUNAS.get(ancho)
}

function crearTribunas(ancho) {
  const gente = []
  const butacas = []
  let n = 0
  for (const [nombre, g] of Object.entries(BANDEJAS)) {
    for (let fila = 0; fila < g.filas; fila++) {
      const d = g.d0 + g.paso * (fila + 0.5)
      const h = g.h0 + g.sube * (fila + 1)
      const en = (t) => { const b = puntoBorde(t); return [b.x + b.nx * d, b.z + b.nz * d] }
      const pasillos = PASILLOS.map(en)
      const esquinas = ESQUINAS.map(en)
      let anterior = null
      let acumulado = 0
      for (let i = 0; i <= 3000; i++) {
        const t = (i / 3000) * Math.PI * 2
        const b = puntoBorde(t)
        const x = b.x + b.nx * d
        const z = b.z + b.nz * d
        if (anterior) acumulado += Math.hypot(x - anterior[0], z - anterior[1])
        anterior = [x, z]
        if (acumulado < ancho) continue
        acumulado = 0
        n++
        // cerca de una escalera (más ancho abajo de la bandeja alta, donde está la boca de salida)
        const boca = nombre === 'alta' && fila <= 2 ? 0.62 : 0.24
        if (pasillos.some(([px, pz]) => Math.hypot(x - px, z - pz) < boca)) continue
        if (esquinas.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.2)) continue
        if (bajoElPalco(nombre, fila, x, z)) continue
        const giro = Math.atan2(-b.nx, -b.nz)
        const norte = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < Math.PI / 4
        const lleno = norte ? 0.93 : 0.74
        if (nombre === 'alta' && letras(fila, x, z)) continue
        if (reservado(nombre, fila, x, z) || hash(n * 1.31) > lleno) {
          butacas.push({ x, z, h, giro, d, nx: b.nx, nz: b.nz, paso: g.paso, color: BUTACAS[nombre] })
          continue
        }
        gente.push({
          x, z, h, giro, t,
          talla: 0.88 + hash(n * 2.7) * 0.26,
          camiseta: CAMISETAS[Math.floor(hash(n * 3.9) * CAMISETAS.length)],
          piel: PIELES[Math.floor(hash(n * 5.3) * PIELES.length)],
          fase: hash(n * 7.1) * Math.PI * 2,
          // La Trinchera Norte salta más.
          ganas: norte ? 0.75 + hash(n * 9.7) * 0.5 : 0.15 + hash(n * 9.7) * 0.4,
        })
      }
    }
  }
  return { gente, butacas }
}

// Agrega al material el salto (al ritmo del bombo) y la ola que da la vuelta al estadio.
function conSalto(material, tiempo, animo) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTiempo = tiempo
    shader.uniforms.uAnimo = animo
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFase;\nuniform float uTiempo;\nuniform float uAnimo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float salto = abs(sin(uTiempo * 5.5 + aFase.x)) * 0.075 * aFase.y * uAnimo;
        float ola = pow(max(0.0, cos(aFase.z - uTiempo * 0.5)), 60.0) * 0.15;
        transformed.y += salto + ola;`)
  }
  return material
}

export default function Publico({ sonando = false, calidad = 'alta' }) {
  const cuerpos = useRef()
  const cabezas = useRef()
  const sillas = useRef()
  const { gente, butacas } = useMemo(() => tribunas(calidad === 'alta' ? 0.32 : 0.52), [calidad])
  const { geoCuerpo, geoCabeza } = useMemo(() => {
    const a = new Float32Array(gente.length * 3)
    gente.forEach((p, i) => a.set([p.fase, p.ganas, p.t], i * 3))
    const geoCuerpo = new THREE.BoxGeometry(0.2, 0.3, 0.13).translate(0, 0.15, 0)
    const geoCabeza = new THREE.BoxGeometry(0.11, 0.12, 0.11).translate(0, 0.37, 0)
    for (const g of [geoCuerpo, geoCabeza]) g.setAttribute('aFase', new THREE.InstancedBufferAttribute(a, 3))
    return { geoCuerpo, geoCabeza }
  }, [gente])
  const { tiempo, animo, matCuerpo, matCabeza } = useMemo(() => {
    const tiempo = { value: 0 }
    const animo = { value: 0.3 }
    return {
      tiempo,
      animo,
      matCuerpo: conSalto(new THREE.MeshLambertMaterial(), tiempo, animo),
      matCabeza: conSalto(new THREE.MeshLambertMaterial(), tiempo, animo),
    }
  }, [])

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    gente.forEach((p, i) => {
      o.position.set(p.x, p.h, p.z)
      o.rotation.set(0, p.giro, 0)
      o.scale.setScalar(p.talla)
      o.updateMatrix()
      cuerpos.current.setMatrixAt(i, o.matrix)
      cabezas.current.setMatrixAt(i, o.matrix)
      cuerpos.current.setColorAt(i, c.set(p.camiseta))
      cabezas.current.setColorAt(i, c.set(p.piel))
    })
    for (const m of [cuerpos.current, cabezas.current]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor.needsUpdate = true
    }
    butacas.forEach((b, i) => {
      // el respaldo va al fondo del escalón
      const atras = b.paso * 0.36
      o.position.set(b.x + b.nx * atras, b.h + 0.09, b.z + b.nz * atras)
      o.rotation.set(0, b.giro, 0)
      o.scale.setScalar(1)
      o.updateMatrix()
      sillas.current.setMatrixAt(i, o.matrix)
      sillas.current.setColorAt(i, c.set(b.color))
    })
    sillas.current.instanceMatrix.needsUpdate = true
    if (sillas.current.instanceColor) sillas.current.instanceColor.needsUpdate = true
  }, [gente, butacas])

  useFrame((state, dt) => {
    tiempo.value = state.clock.elapsedTime
    // Con el bombo sonando, todos saltan más.
    animo.value += ((sonando ? 1 : 0.3) - animo.value) * Math.min(1, dt * 2)
  })

  return (
    <group>
      <instancedMesh ref={cuerpos} args={[geoCuerpo, matCuerpo, gente.length]} frustumCulled={false} />
      <instancedMesh ref={cabezas} args={[geoCabeza, matCabeza, gente.length]} frustumCulled={false} />
      <instancedMesh ref={sillas} args={[undefined, undefined, butacas.length]} frustumCulled={false}>
        <boxGeometry args={[0.22, 0.18, 0.04]} />
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  )
}
