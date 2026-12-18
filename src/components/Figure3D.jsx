import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const BASE = `${import.meta.env.BASE_URL}figures/`
const STEP = 3 // pixels between mesh vertices

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function pixels(img) {
  const c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  return ctx.getImageData(0, 0, c.width, c.height).data
}

/**
 * Builds the body as a closed shell: a front surface pushed out by the depth map and a back
 * surface pushed in, meeting at the silhouette, so it has real thickness from the side.
 */
function buildGeometry(depthImg, zScale) {
  const W = depthImg.width, H = depthImg.height
  const px = pixels(depthImg)
  const cols = Math.floor((W - 1) / STEP) + 1, rows = Math.floor((H - 1) / STEP) + 1
  const s = 2 / H
  const make = (sign) => {
    const pos = new Float32Array(cols * rows * 3), uv = new Float32Array(cols * rows * 2), legs = new Float32Array(cols * rows), solid = new Float32Array(cols * rows)
    const inside = new Uint8Array(cols * rows)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = Math.min(W - 1, c * STEP), y = Math.min(H - 1, r * STEP), i = r * cols + c, p = (y * W + x) * 4
      pos[i * 3] = (x - W / 2) * s; pos[i * 3 + 1] = (H / 2 - y) * s; pos[i * 3 + 2] = sign * (px[p] / 255) * zScale
      uv[i * 2] = sign > 0 ? x / (W - 1) : 1 - x / (W - 1); uv[i * 2 + 1] = 1 - y / (H - 1)
      legs[i] = px[p + 1] / 255; inside[i] = px[p + 2] > 127 ? 1 : 0; solid[i] = px[p + 2] / 255
    }
    const idx = []
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1
      if (!(inside[a] || inside[b] || inside[d] || inside[e])) continue
      if (sign > 0) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('legs', new THREE.BufferAttribute(legs, 1))
    g.setAttribute('solid', new THREE.BufferAttribute(solid, 1))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  return { front: make(1), back: make(-1) }
}

const vertex = `
attribute float legs; attribute float solid;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vLegs; varying float vSolid;
void main() {
  vUv = uv; vLegs = legs; vSolid = solid;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`
const fragment = `
uniform sampler2D map; uniform float uPulse; uniform vec3 uRim;
uniform vec3 uFill; uniform vec3 uFillLegs;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vLegs; varying float vSolid;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.45 && vSolid < 0.5) discard;
  if (t.a < 0.45) t = vec4(mix(uFill, uFillLegs, vLegs), 1.0);
  vec3 n = normalize(vN);
  float key = max(dot(n, normalize(vec3(-0.4, 0.5, 0.8))), 0.0);
  float fill = max(dot(n, normalize(vec3(0.7, 0.1, 0.5))), 0.0);
  float rim = pow(1.0 - max(dot(n, vV), 0.0), 2.5);
  vec3 c = t.rgb * (0.45 + 0.75 * key + 0.2 * fill) + uRim * rim * 0.35;
  c *= 1.0 - vLegs * uPulse * 0.35;
  gl_FragColor = vec4(c, 1.0);
}`

/** The muscle figure as a real 3D shell, turning clockwise on its own. */
export default function Figure3D({ sex = 'male', legsBehind = false, className = '' }) {
  const mount = useRef(null)
  const pulse = useRef(legsBehind)
  pulse.current = legsBehind

  useEffect(() => {
    const el = mount.current
    if (!el) return undefined
    let renderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) } catch { return undefined }
    const width = el.clientWidth, height = el.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 20)
    camera.position.set(0, 0, 4.6)
    const group = new THREE.Group(); scene.add(group)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0, stopped = false, last = performance.now(), t0 = last
    const materials = []

    Promise.all([loadImage(BASE + `${sex}-depth.png`), loadImage(BASE + `${sex}-front.webp`), loadImage(BASE + `${sex}-back.webp`)])
      .then(([depth, front, back]) => {
        if (stopped) return
        const zScale = (sex === 'male' ? 0.85 : 1.1) * (2 / depth.height) * (sex === 'male' ? 85 : 35)
        const geo = buildGeometry(depth, zScale)
        const tex = (img) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t }
        const mat = (img) => {
          const m = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { map: { value: tex(img) }, uPulse: { value: 0 }, uRim: { value: new THREE.Color('#4cd07d') }, uFill: { value: new THREE.Color(sex === 'male' ? '#2f7a45' : '#111114') }, uFillLegs: { value: new THREE.Color(sex === 'male' ? '#8a2f28' : '#111114') } } })
          materials.push(m); return m
        }
        group.add(new THREE.Mesh(geo.front, mat(front)), new THREE.Mesh(geo.back, mat(back)))
        const tick = (now) => {
          const dt = Math.min(0.05, (now - last) / 1000); last = now
          if (!reduce.matches) group.rotation.y -= dt * 0.6
          const p = pulse.current && !reduce.matches ? 0.5 + 0.5 * Math.sin((now - t0) / 380) : 0
          materials.forEach((m) => { m.uniforms.uPulse.value = p })
          renderer.render(scene, camera)
          raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      })
      .catch(() => {})

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      group.traverse((o) => { o.geometry?.dispose(); o.material?.uniforms?.map.value.dispose(); o.material?.dispose() })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [sex])

  return <div ref={mount} className={className} />
}
