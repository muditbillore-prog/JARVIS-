import { useEffect, useRef } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

// JarvisScene: the Monolith MK-X 3D scene (obsidian dais, liquid-mercury core,
// four gimbals, particles, four orbiting clickable nodes) as a React component.
// The look is copied from the reference design. Only the fake telemetry was
// replaced with real inputs: aiState, node labels and onNodeClick.

export type AiState = 'IDLE' | 'LISTENING' | 'PROCESSING' | 'RESPONDING'
export type ThemeKey = 'noir' | 'platinum' | 'carbon'
export type CameraViewKey = 'STUDIO' | 'MACRO' | 'ZENITH'

export interface SceneNode {
  name: string
  hint: string
}

interface JarvisSceneProps {
  aiState: AiState
  theme?: ThemeKey
  cameraView?: CameraViewKey
  // Exactly 4 nodes, in orbit order (octahedron, torus knot, icosahedron, dodecahedron)
  nodes: SceneNode[]
  onNodeClick: (index: number) => void
  // Change this number to fire the white shockwave ring + core flash
  pulse?: number
  // The scene writes its current "energy" (0..1) here so a waveform can read it
  energyRef?: MutableRefObject<number>
  // Scrolling the page moves the camera closer to the core (default: on)
  scrollZoom?: boolean
  // 'high' = original look (glass crystal, 2200 particles), 'balanced' (default) and
  // 'low' are lighter for laptops without a strong graphics card
  quality?: 'high' | 'balanced' | 'low'
}

const QUALITY = {
  high: { pixelRatio: 2, particles: 2200, glassCrystal: true },
  balanced: { pixelRatio: 1.25, particles: 1200, glassCrystal: false },
  low: { pixelRatio: 1, particles: 600, glassCrystal: false },
} as const

const THEMES = {
  noir: { primary: 0xffffff, secondary: 0xd4d8e0, darkCore: 0x060608, hex: 0xffffff, metalHex: 0xd4d8e0, voidHex: 0x040405, fogHex: 0x050507 },
  platinum: { primary: 0xf8fafc, secondary: 0xcbd5e1, darkCore: 0x0b0e14, hex: 0xf8fafc, metalHex: 0xcbd5e1, voidHex: 0x050608, fogHex: 0x07090d },
  carbon: { primary: 0xf5f5f4, secondary: 0xa8a29e, darkCore: 0x0a0908, hex: 0xf5f5f4, metalHex: 0xa8a29e, voidHex: 0x050504, fogHex: 0x080706 },
} as const

const MERCURY_VERTEX = `
  uniform float uTime;
  uniform float uDistortion;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisp;

  float ferroNoise(vec3 p, float t) {
    float w1 = sin(p.x * 3.8 + t * 1.8) * cos(p.y * 3.8 + t * 1.5) * sin(p.z * 3.8 + t * 1.3);
    float w2 = sin(p.x * 8.0 - t * 2.4) * cos(p.z * 8.0 + t * 2.0) * 0.45;
    float w3 = cos(p.y * 12.0 + t * 3.1) * 0.2;
    return (w1 + w2 + w3) * 0.45;
  }

  void main() {
    vNormal = normalize(normalMatrix * normal);
    float n = ferroNoise(position, uTime);
    vDisp = n;
    vec3 displaced = position + normal * (n * uDistortion);
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`

const MERCURY_FRAGMENT = `
  uniform vec3 uColorWhite;
  uniform vec3 uColorSilver;
  uniform vec3 uColorObsidian;
  uniform float uTime;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisp;

  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(viewDir, vNormal), 0.0), 2.1);
    float ridge = smoothstep(-0.08, 0.26, vDisp + 0.06 * sin(uTime * 2.2));
    vec3 surfaceCol = mix(uColorObsidian, uColorSilver, ridge * 0.85);
    surfaceCol = mix(surfaceCol, uColorWhite, smoothstep(0.14, 0.34, vDisp));
    vec3 finalCol = mix(surfaceCol, uColorWhite * 1.65, fresnel) * uIntensity;
    gl_FragColor = vec4(finalCol, 0.98);
  }
`

const BEAM_VERTEX = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`

const BEAM_FRAGMENT = `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float edgeFade = pow(abs(dot(viewDir, vNormal)), 1.7);
    float verticalFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
    float scan = 0.78 + 0.22 * sin(vUv.y * 32.0 - uTime * 2.6);
    float alpha = edgeFade * verticalFade * scan * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`

const CAMERA_VIEWS: Record<CameraViewKey, { pos: [number, number, number]; target: [number, number, number]; auto: boolean }> = {
  STUDIO: { pos: [0, 1.15, 9.6], target: [0, -0.35, 0], auto: true },
  MACRO: { pos: [0.75, 0.35, 4.35], target: [0, 0, 0], auto: false },
  ZENITH: { pos: [0, 9.2, 4.2], target: [0, -0.4, 0], auto: false },
}

interface SatSpec {
  rx: number
  rz: number
  inclination: number
  tiltZ: number
  phase: number
  speed: number
  makeGeometry: () => THREE.BufferGeometry
  makeWireGeometry: () => THREE.BufferGeometry
}

const SATELLITE_SPECS: SatSpec[] = [
  {
    rx: 3.9, rz: 3.3, inclination: 0.18, tiltZ: 0.12, phase: 0.2, speed: 0.3,
    makeGeometry: () => new THREE.OctahedronGeometry(0.32, 0),
    makeWireGeometry: () => new THREE.OctahedronGeometry(0.43, 0),
  },
  {
    rx: 4.35, rz: 3.65, inclination: -0.22, tiltZ: -0.14, phase: 1.85, speed: 0.26,
    makeGeometry: () => new THREE.TorusKnotGeometry(0.21, 0.062, 64, 12),
    makeWireGeometry: () => new THREE.IcosahedronGeometry(0.42, 1),
  },
  {
    rx: 4.75, rz: 4.0, inclination: 0.25, tiltZ: -0.18, phase: 3.45, speed: 0.22,
    makeGeometry: () => new THREE.IcosahedronGeometry(0.31, 1),
    makeWireGeometry: () => new THREE.IcosahedronGeometry(0.44, 1),
  },
  {
    rx: 5.15, rz: 4.35, inclination: -0.16, tiltZ: 0.16, phase: 5.05, speed: 0.19,
    makeGeometry: () => new THREE.DodecahedronGeometry(0.3, 0),
    makeWireGeometry: () => new THREE.DodecahedronGeometry(0.42, 0),
  },
]

interface Satellite {
  spec: SatSpec
  orbitTrackGroup: THREE.Group
  trackLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  nodeGroup: THREE.Group
  coreMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
  wireMesh: THREE.Mesh
  dashedHairline: THREE.Line<THREE.BufferGeometry, THREE.LineDashedMaterial>
  tetherLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  anchorDot: THREE.Mesh
  currentScale: number
  pulseBoost: number
}

interface SceneApi {
  setTheme: (key: ThemeKey) => void
  setCameraView: (key: CameraViewKey) => void
  shockwave: () => void
}

export default function JarvisScene(props: JarvisSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const calloutRef = useRef<HTMLDivElement>(null)
  const calloutTitleRef = useRef<HTMLDivElement>(null)
  const calloutHintRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<SceneApi | null>(null)

  // Always-fresh copy of the props, so the 3D loop never needs to be rebuilt
  const propsRef = useRef(props)
  propsRef.current = props

  // ---------------------------------------------------------------------
  // Build the whole scene once
  // ---------------------------------------------------------------------
  useEffect(() => {
    const container = containerRef.current
    const callout = calloutRef.current
    const calloutTitle = calloutTitleRef.current
    const calloutHint = calloutHintRef.current
    if (!container || !callout || !calloutTitle || !calloutHint) return

    const themeColors = Object.fromEntries(
      (Object.keys(THEMES) as ThemeKey[]).map((k) => [
        k,
        {
          primary: new THREE.Color(THEMES[k].primary),
          secondary: new THREE.Color(THEMES[k].secondary),
          darkCore: new THREE.Color(THEMES[k].darkCore),
        },
      ]),
    ) as Record<ThemeKey, { primary: THREE.Color; secondary: THREE.Color; darkCore: THREE.Color }>

    const state = {
      aiState: 'IDLE' as AiState,
      theme: 'noir' as ThemeKey,
      energy: 0.18,
      targetEnergy: 0.18,
      hoveredNodeIndex: -1,
      autoOrbit: true,
    }

    const Q = QUALITY[propsRef.current.quality ?? 'balanced']

    // ---- Scene, camera, renderer, post-processing ----
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(THEMES.noir.voidHex)
    const fog = new THREE.FogExp2(THEMES.noir.fogHex, 0.034)
    scene.fog = fog

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120)
    camera.position.set(0, 1.15, 9.6)

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, Q.pixelRatio))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.06
    container.appendChild(renderer.domElement)

    const pmremGenerator = new THREE.PMREMGenerator(renderer)
    const roomEnv = new RoomEnvironment()
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture
    scene.environmentIntensity = 0.85
    roomEnv.dispose()

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.055
    controls.enablePan = false
    controls.minDistance = 3.8
    controls.maxDistance = 16.5
    controls.maxPolarAngle = Math.PI * 0.56
    controls.target.set(0, -0.35, 0)

    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.58, 0.52, 0.38))
    composer.addPass(new OutputPass())

    // ---- Lighting ----
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0)
    keyLight.position.set(6, 9, 7)
    scene.add(keyLight)

    const rimSpot = new THREE.SpotLight(0xffffff, 32, 32, Math.PI / 4, 0.45, 1.2)
    rimSpot.position.set(-7, 7, -6)
    scene.add(rimSpot)

    const corePointLight = new THREE.PointLight(0xffffff, 6.0, 16, 1.5)
    corePointLight.position.set(0, 0, 0)
    scene.add(corePointLight)

    const pedestalUpLight = new THREE.PointLight(0xffffff, 3.0, 11, 1.6)
    pedestalUpLight.position.set(0, -3.4, 0)
    scene.add(pedestalUpLight)

    // ---- Obsidian dais ----
    const FLOOR_Y = -3.8
    const pedestalGroup = new THREE.Group()
    pedestalGroup.position.y = FLOOR_Y
    scene.add(pedestalGroup)

    const basaltMat = new THREE.MeshPhysicalMaterial({
      color: 0x070709, metalness: 0.72, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.14,
    })

    const daisOuter = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.9, 0.28, 96), basaltMat)
    daisOuter.position.y = -0.14
    pedestalGroup.add(daisOuter)

    const daisMid = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.85, 0.12, 96), basaltMat)
    daisMid.position.y = 0.06
    pedestalGroup.add(daisMid)

    const daisInner = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.16, 80), basaltMat)
    daisInner.position.y = 0.14
    pedestalGroup.add(daisInner)

    const brushedPlatinumMat = new THREE.MeshStandardMaterial({ color: 0xd4d8e0, metalness: 0.95, roughness: 0.18 })
    const matteTitaniumMat = new THREE.MeshStandardMaterial({ color: 0x16161a, metalness: 0.85, roughness: 0.34 })
    const luminousWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.9, roughness: 0.15,
    })

    const ringConfigs = [
      { r: 2.0, y: 0.225, mat: luminousWhiteMat, w: 0.025 },
      { r: 3.22, y: 0.225, mat: brushedPlatinumMat, w: 0.04 },
      { r: 4.62, y: 0.125, mat: luminousWhiteMat, w: 0.022 },
      { r: 6.42, y: 0.006, mat: brushedPlatinumMat, w: 0.045 },
    ]
    ringConfigs.forEach((cfg) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(cfg.r - cfg.w, cfg.r + cfg.w, 128), cfg.mat)
      ring.rotation.x = -Math.PI / 2
      ring.position.y = cfg.y
      pedestalGroup.add(ring)
    })

    const tickCount = 72
    const minorTickGeo = new THREE.PlaneGeometry(0.018, 0.24)
    const majorTickGeo = new THREE.PlaneGeometry(0.032, 0.44)
    for (let i = 0; i < tickCount; i++) {
      const angle = (i / tickCount) * Math.PI * 2
      const isMajor = i % 6 === 0
      const tick = new THREE.Mesh(isMajor ? majorTickGeo : minorTickGeo, isMajor ? luminousWhiteMat : brushedPlatinumMat)
      const r = 5.55
      tick.position.set(Math.cos(angle) * r, 0.008, Math.sin(angle) * r)
      tick.rotation.x = -Math.PI / 2
      tick.rotation.z = -angle + Math.PI / 2
      pedestalGroup.add(tick)
    }

    // ---- Rising light beams ----
    const beamUniforms = {
      uColor: { value: new THREE.Color(0xffffff) },
      uTime: { value: 0 },
      uOpacity: { value: 0.14 },
    }
    const beamMat = new THREE.ShaderMaterial({
      uniforms: beamUniforms,
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
    const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 6.2, 64, 1, true), beamMat)
    outerBeam.position.y = 3.1
    pedestalGroup.add(outerBeam)
    const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.75, 5.2, 48, 1, true), beamMat)
    innerBeam.position.y = 2.6
    pedestalGroup.add(innerBeam)

    // ---- Shockwave ring ----
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
    const shockwaveRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 96), shockwaveMat)
    shockwaveRing.rotation.x = -Math.PI / 2
    shockwaveRing.position.y = 0.24
    pedestalGroup.add(shockwaveRing)

    let shockwaveProgress = 1.0
    const shockwave = () => {
      shockwaveProgress = 0.0
      state.energy = 1.0
    }

    // ---- Core: liquid mercury + crystal shell + gimbals ----
    const coreGroup = new THREE.Group()
    scene.add(coreGroup)

    const mercuryUniforms = {
      uTime: { value: 0 },
      uDistortion: { value: 0.09 },
      uIntensity: { value: 1.28 },
      uColorWhite: { value: themeColors.noir.primary.clone() },
      uColorSilver: { value: themeColors.noir.secondary.clone() },
      uColorObsidian: { value: themeColors.noir.darkCore.clone() },
    }
    const mercuryCoreMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.84, 5),
      new THREE.ShaderMaterial({
        uniforms: mercuryUniforms,
        vertexShader: MERCURY_VERTEX,
        fragmentShader: MERCURY_FRAGMENT,
        transparent: true,
      }),
    )
    coreGroup.add(mercuryCoreMesh)

    const crystalShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 1),
      Q.glassCrystal
        ? new THREE.MeshPhysicalMaterial({
            color: 0xffffff, transmission: 0.92, roughness: 0.06, ior: 1.5, thickness: 1.2,
            clearcoat: 1.0, clearcoatRoughness: 0.05, metalness: 0.0, transparent: true,
          })
        : // Lighter look-alike: no refraction pass, still glossy with studio reflections
          new THREE.MeshPhysicalMaterial({
            color: 0xffffff, roughness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.05,
            metalness: 0.0, transparent: true, opacity: 0.13, depthWrite: false,
          }),
    )
    coreGroup.add(crystalShell)
    crystalShell.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.185, 1)),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 }),
      ),
    )

    const gimbals: { group: THREE.Group; speed: THREE.Vector3 }[] = []

    const createGimbal = (
      radius: number,
      tubeRadius: number,
      speed: [number, number, number],
      initialRot: [number, number, number],
      options: { notches: number; blades: boolean; darkPrimary: boolean },
    ) => {
      const group = new THREE.Group()
      group.rotation.set(initialRot[0], initialRot[1], initialRot[2])

      group.add(new THREE.Mesh(
        new THREE.TorusGeometry(radius, tubeRadius, 24, 128),
        options.darkPrimary ? matteTitaniumMat : brushedPlatinumMat,
      ))
      group.add(new THREE.Mesh(
        new THREE.TorusGeometry(radius - tubeRadius * 1.15, tubeRadius * 0.45, 16, 128),
        options.darkPrimary ? brushedPlatinumMat : matteTitaniumMat,
      ))
      group.add(new THREE.Mesh(
        new THREE.TorusGeometry(radius + tubeRadius * 0.92, tubeRadius * 0.18, 12, 128),
        luminousWhiteMat,
      ))

      for (let i = 0; i < options.notches; i++) {
        const a = (i / options.notches) * Math.PI * 2
        const isBlade = options.blades && i % 2 === 0
        const notch = new THREE.Mesh(
          new THREE.BoxGeometry(isBlade ? 0.048 : 0.022, isBlade ? 0.18 : 0.085, tubeRadius * 2.5),
          isBlade ? luminousWhiteMat : brushedPlatinumMat,
        )
        notch.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0)
        notch.rotation.z = a + Math.PI / 2
        group.add(notch)
      }

      coreGroup.add(group)
      gimbals.push({ group, speed: new THREE.Vector3(speed[0], speed[1], speed[2]) })
    }

    createGimbal(1.52, 0.032, [0.005, 0.008, 0.002], [0.55, 0.3, 0.1], { notches: 12, blades: false, darkPrimary: false })
    createGimbal(1.94, 0.046, [-0.006, 0.004, -0.005], [-0.7, 0.5, -0.2], { notches: 16, blades: true, darkPrimary: true })
    createGimbal(2.38, 0.028, [0.003, -0.009, 0.004], [0.35, -0.8, 0.25], { notches: 24, blades: false, darkPrimary: false })
    createGimbal(2.82, 0.038, [-0.002, 0.005, 0.006], [1.15, 0.2, -0.35], { notches: 36, blades: true, darkPrimary: true })

    // ---- 2,200 orbiting particles ----
    const PARTICLE_COUNT = Q.particles
    const pPositions = new Float32Array(PARTICLE_COUNT * 3)
    const pColors = new Float32Array(PARTICLE_COUNT * 3)
    const pOrbitData: { radius: number; theta: number; inclination: number; speed: number; phase: number }[] = []

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3
      const isDisk = i < PARTICLE_COUNT * 0.68
      const radius = isDisk ? 2.95 + Math.pow(Math.random(), 1.3) * 4.4 : 3.2 + Math.random() * 8.5
      const theta = Math.random() * Math.PI * 2
      const inclination = isDisk ? (Math.random() - 0.5) * 0.48 : (Math.random() - 0.5) * 2.2
      const speed = (0.08 + Math.random() * 0.18) * (3.5 / radius)
      pOrbitData.push({ radius, theta, inclination, speed, phase: Math.random() * Math.PI * 2 })

      pPositions[i3] = Math.cos(theta) * radius
      pPositions[i3 + 1] = Math.sin(inclination) * radius * 0.45
      pPositions[i3 + 2] = Math.sin(theta) * radius

      const lum = 0.65 + Math.random() * 0.35
      pColors[i3] = lum
      pColors[i3 + 1] = lum
      pColors[i3 + 2] = Math.min(1.0, lum * 1.03)
    }

    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3))
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3))
    const accretionParticles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        size: 0.036, vertexColors: true, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    )
    accretionParticles.frustumCulled = false
    scene.add(accretionParticles)

    // ---- 4 orbiting clickable nodes ----
    const DASH_POINTS = 32
    const satellites: Satellite[] = []
    const interactiveMeshes: THREE.Object3D[] = []

    SATELLITE_SPECS.forEach((spec, idx) => {
      const orbitTrackGroup = new THREE.Group()
      orbitTrackGroup.rotation.set(spec.inclination, 0, spec.tiltZ)
      scene.add(orbitTrackGroup)

      const trackPts: THREE.Vector3[] = []
      for (let i = 0; i <= 128; i++) {
        const theta = (i / 128) * Math.PI * 2
        trackPts.push(new THREE.Vector3(Math.cos(theta) * spec.rx, 0, Math.sin(theta) * spec.rz))
      }
      const trackLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(trackPts),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 }),
      )
      orbitTrackGroup.add(trackLine)

      const nodeGroup = new THREE.Group()
      scene.add(nodeGroup)

      const coreMesh = new THREE.Mesh(
        spec.makeGeometry(),
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.65,
          roughness: 0.14, clearcoat: 1.0, transparent: true, opacity: 0.95,
        }),
      )
      coreMesh.userData.satelliteIndex = idx
      nodeGroup.add(coreMesh)
      interactiveMeshes.push(coreMesh)

      const wireMesh = new THREE.Mesh(
        spec.makeWireGeometry(),
        new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.36 }),
      )
      nodeGroup.add(wireMesh)

      const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12), new THREE.MeshBasicMaterial({ visible: false }))
      hitSphere.userData.satelliteIndex = idx
      nodeGroup.add(hitSphere)
      interactiveMeshes.push(hitSphere)

      // Dashed line from node to core. Buffers are created once and updated in
      // place each frame, so nothing is re-allocated (no GPU memory growth).
      const dashGeo = new THREE.BufferGeometry()
      dashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DASH_POINTS * 3), 3))
      dashGeo.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(DASH_POINTS), 1))
      const dashedHairline = new THREE.Line(
        dashGeo,
        new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.14, gapSize: 0.1, transparent: true, opacity: 0.38 }),
      )
      dashedHairline.frustumCulled = false
      scene.add(dashedHairline)

      const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -4.0, 0)])
      const tetherLine = new THREE.Line(
        tetherGeo,
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 }),
      )
      tetherLine.frustumCulled = false
      scene.add(tetherLine)

      const anchorDot = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.12, 24), luminousWhiteMat)
      anchorDot.rotation.x = -Math.PI / 2
      anchorDot.position.y = FLOOR_Y + 0.012
      scene.add(anchorDot)

      satellites.push({
        spec, orbitTrackGroup, trackLine, nodeGroup, coreMesh, wireMesh, dashedHairline,
        tetherLine, anchorDot, currentScale: 1.0, pulseBoost: 0.0,
      })
    })

    // ---- Pointer: hover, click, subtle panel tilt ----
    const raycaster = new THREE.Raycaster()
    const pointerNDC = new THREE.Vector2(-99, -99)
    const canvasEl = renderer.domElement

    const onPointerMove = (e: PointerEvent) => {
      // Only hover nodes when the pointer is over the 3D canvas itself,
      // not when it is over a chat panel in front of it.
      if (e.target === canvasEl) {
        pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1
        pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1
      } else {
        pointerNDC.set(-99, -99)
      }
      const normX = (e.clientX / window.innerWidth - 0.5) * 2
      const normY = (e.clientY / window.innerHeight - 0.5) * 2
      document.documentElement.style.setProperty('--tilt-y', `${(normX * 2.2).toFixed(2)}deg`)
      document.documentElement.style.setProperty('--tilt-x', `${(-normY * 1.8).toFixed(2)}deg`)
    }
    window.addEventListener('pointermove', onPointerMove)

    let pointerDownPos = { x: 0, y: 0 }
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY }
      state.autoOrbit = false
    }
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y)
      if (dist < 6 && state.hoveredNodeIndex !== -1) {
        const idx = state.hoveredNodeIndex
        satellites[idx].pulseBoost = 1.75
        shockwave()
        propsRef.current.onNodeClick(idx)
      }
    }
    canvasEl.addEventListener('pointerdown', onPointerDown)
    canvasEl.addEventListener('pointerup', onPointerUp)

    // ---- Scroll zoom: scrolling the page moves the camera into the core ----
    const ZOOM_PIXELS = 600 // scroll distance for the full zoom
    const ZOOM_DEPTH = 5.2 // how much closer the camera gets
    let zoomTarget = 0
    let zoomCurrent = 0
    let zoomPrev = 0
    const zoomOffset = new THREE.Vector3()

    const onScroll = (e: Event) => {
      if (propsRef.current.scrollZoom === false) return
      const t = e.target
      let top = 0
      if (t === document || t === document.documentElement || t === document.body) {
        top = window.scrollY
      } else if (t instanceof HTMLElement) {
        // Ignore small scroll areas (chat messages, conversation list)
        if (t.clientWidth < window.innerWidth * 0.5) return
        top = t.scrollTop
      } else {
        return
      }
      zoomTarget = Math.min(1, Math.max(0, top / ZOOM_PIXELS))
    }
    window.addEventListener('scroll', onScroll, true)

    // ---- Camera presets ----
    const targetCameraPos = new THREE.Vector3(...CAMERA_VIEWS.STUDIO.pos)
    const targetControlsLook = new THREE.Vector3(...CAMERA_VIEWS.STUDIO.target)
    let isCameraLerping = false

    const setCameraView = (key: CameraViewKey) => {
      const cfg = CAMERA_VIEWS[key]
      if (!cfg) return
      targetCameraPos.set(...cfg.pos)
      targetControlsLook.set(...cfg.target)
      state.autoOrbit = cfg.auto
      isCameraLerping = true
    }

    // ---- Theme ----
    const setTheme = (key: ThemeKey) => {
      const t = THEMES[key]
      if (!t) return
      state.theme = key
      ;(scene.background as THREE.Color).setHex(t.voidHex)
      fog.color.setHex(t.fogHex)

      keyLight.color.setHex(t.hex)
      rimSpot.color.setHex(t.hex)
      corePointLight.color.setHex(t.hex)
      pedestalUpLight.color.setHex(t.hex)

      brushedPlatinumMat.color.setHex(t.metalHex)
      luminousWhiteMat.color.setHex(t.hex)
      luminousWhiteMat.emissive.setHex(t.hex)
      beamUniforms.uColor.value.setHex(t.primary)
      shockwaveMat.color.setHex(t.hex)

      satellites.forEach((sat) => {
        sat.trackLine.material.color.setHex(t.hex)
        sat.coreMesh.material.color.setHex(t.hex)
        sat.coreMesh.material.emissive.setHex(t.hex)
        sat.dashedHairline.material.color.setHex(t.hex)
        sat.tetherLine.material.color.setHex(t.hex)
      })
    }

    apiRef.current = { setTheme, setCameraView, shockwave }
    setTheme(propsRef.current.theme ?? 'noir')
    if (propsRef.current.cameraView && propsRef.current.cameraView !== 'STUDIO') {
      setCameraView(propsRef.current.cameraView)
    }

    // ---- Render loop ----
    const startTime = performance.now()
    const tempProjVec = new THREE.Vector3()
    const localPos = new THREE.Vector3()
    const midCtrl = new THREE.Vector3()
    const dashCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3())
    const dashPoint = new THREE.Vector3()
    const dashPrev = new THREE.Vector3()
    let frameId = 0
    let lastHoverIdx = -1

    const animate = () => {
      frameId = requestAnimationFrame(animate)
      const elapsed = (performance.now() - startTime) / 1000
      const p = propsRef.current
      state.aiState = p.aiState

      let speedMult = 1.0
      let targetDist = 0.09
      let targetIntens = 1.28

      if (state.aiState === 'IDLE') {
        speedMult = 1.0
        targetDist = 0.09
        targetIntens = 1.28
        state.targetEnergy = 0.2 + Math.sin(elapsed * 1.8) * 0.05
      } else if (state.aiState === 'LISTENING') {
        speedMult = 1.9
        state.targetEnergy = 0.52 + Math.abs(Math.sin(elapsed * 8.5) * Math.cos(elapsed * 4.5)) * 0.45
        targetDist = 0.13 + state.targetEnergy * 0.14
        targetIntens = 1.62
      } else if (state.aiState === 'PROCESSING') {
        speedMult = 4.2
        state.targetEnergy = 0.74 + Math.sin(elapsed * 14) * 0.22
        targetDist = 0.22
        targetIntens = 1.95
      } else if (state.aiState === 'RESPONDING') {
        speedMult = 2.4
        state.targetEnergy = 0.48 + Math.abs(Math.sin(elapsed * 11.5)) * 0.42
        targetDist = 0.12 + state.targetEnergy * 0.1
        targetIntens = 1.58
      }

      state.energy += (state.targetEnergy - state.energy) * 0.09
      if (p.energyRef) p.energyRef.current = state.energy

      const themeObj = themeColors[state.theme]
      mercuryUniforms.uTime.value = elapsed
      mercuryUniforms.uDistortion.value += (targetDist - mercuryUniforms.uDistortion.value) * 0.08
      mercuryUniforms.uIntensity.value += (targetIntens - mercuryUniforms.uIntensity.value) * 0.08
      mercuryUniforms.uColorWhite.value.lerp(themeObj.primary, 0.08)
      mercuryUniforms.uColorSilver.value.lerp(themeObj.secondary, 0.08)
      mercuryUniforms.uColorObsidian.value.lerp(themeObj.darkCore, 0.08)

      beamUniforms.uTime.value = elapsed
      beamUniforms.uOpacity.value = 0.12 + state.energy * 0.12

      corePointLight.intensity = 4.8 + state.energy * 4.2
      mercuryCoreMesh.scale.setScalar(1.0 + Math.sin(elapsed * 2.4) * 0.024 + state.energy * 0.06)

      crystalShell.rotation.y += 0.0042 * speedMult
      crystalShell.rotation.x -= 0.0022 * speedMult

      for (const g of gimbals) {
        g.group.rotation.x += g.speed.x * speedMult
        g.group.rotation.y += g.speed.y * speedMult
        g.group.rotation.z += g.speed.z * speedMult
      }

      if (shockwaveProgress < 1.0) {
        shockwaveProgress += 0.022
        const s = 1.0 + shockwaveProgress * 5.8
        shockwaveRing.scale.set(s, s, 1)
        shockwaveMat.opacity = (1.0 - shockwaveProgress) * 0.85
      } else {
        shockwaveMat.opacity = 0.0
      }

      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute
      const posArr = posAttr.array as Float32Array
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const d = pOrbitData[i]
        d.theta += d.speed * 0.016 * (0.6 + speedMult * 0.4)
        const i3 = i * 3
        posArr[i3] = Math.cos(d.theta) * d.radius
        posArr[i3 + 1] = Math.sin(d.inclination) * d.radius * 0.45 + Math.sin(elapsed * 1.4 + d.phase) * 0.08
        posArr[i3 + 2] = Math.sin(d.theta) * d.radius
      }
      posAttr.needsUpdate = true

      // Hover detection
      raycaster.setFromCamera(pointerNDC, camera)
      const hits = raycaster.intersectObjects(interactiveMeshes, false)
      const newHoverIdx: number = hits.length > 0 ? (hits[0].object.userData.satelliteIndex as number) : -1

      if (newHoverIdx !== lastHoverIdx) {
        lastHoverIdx = newHoverIdx
        state.hoveredNodeIndex = newHoverIdx
        container.style.cursor = newHoverIdx !== -1 ? 'pointer' : ''
        if (newHoverIdx !== -1) {
          const node = p.nodes[newHoverIdx]
          calloutTitle.textContent = node ? node.name : ''
          calloutHint.textContent = node ? node.hint : ''
          callout.style.opacity = '1'
        } else {
          callout.style.opacity = '0'
        }
      }

      // Orbiting nodes
      satellites.forEach((sat, idx) => {
        const { spec } = sat
        const angle = spec.phase + elapsed * spec.speed * (0.7 + speedMult * 0.3)

        localPos.set(Math.cos(angle) * spec.rx, Math.sin(elapsed * 1.6 + idx) * 0.14, Math.sin(angle) * spec.rz)
        localPos.applyEuler(sat.orbitTrackGroup.rotation)
        sat.nodeGroup.position.copy(localPos)

        const isHovered = state.hoveredNodeIndex === idx
        sat.pulseBoost *= 0.94
        const targetScale = (isHovered ? 1.4 : 1.0) + sat.pulseBoost * 0.35
        sat.currentScale += (targetScale - sat.currentScale) * 0.12
        sat.nodeGroup.scale.setScalar(sat.currentScale)

        sat.coreMesh.rotation.y += 0.02
        sat.coreMesh.rotation.x += 0.012
        sat.wireMesh.rotation.y -= 0.015

        // Dashed line to core (updated in place)
        midCtrl.copy(localPos).multiplyScalar(0.5)
        midCtrl.y += 0.55 + Math.sin(elapsed * 2.5 + idx * 1.5) * 0.25
        dashCurve.v0.copy(localPos)
        dashCurve.v1.copy(midCtrl)
        dashCurve.v2.set(0, 0, 0)
        const dashPos = sat.dashedHairline.geometry.attributes.position as THREE.BufferAttribute
        const dashDist = sat.dashedHairline.geometry.attributes.lineDistance as THREE.BufferAttribute
        let total = 0
        for (let i = 0; i < DASH_POINTS; i++) {
          dashCurve.getPoint(i / (DASH_POINTS - 1), dashPoint)
          if (i > 0) total += dashPoint.distanceTo(dashPrev)
          dashPrev.copy(dashPoint)
          dashPos.setXYZ(i, dashPoint.x, dashPoint.y, dashPoint.z)
          dashDist.setX(i, total)
        }
        dashPos.needsUpdate = true
        dashDist.needsUpdate = true
        sat.dashedHairline.material.opacity = isHovered || sat.pulseBoost > 0.15 ? 0.9 : 0.34

        // Vertical tether to the dais
        const tetherPos = sat.tetherLine.geometry.attributes.position as THREE.BufferAttribute
        tetherPos.setXYZ(0, localPos.x, localPos.y - 0.36, localPos.z)
        tetherPos.setXYZ(1, localPos.x, FLOOR_Y + 0.012, localPos.z)
        tetherPos.needsUpdate = true

        sat.anchorDot.position.set(localPos.x, FLOOR_Y + 0.014, localPos.z)
      })

      // Callout follows the hovered node on screen
      if (state.hoveredNodeIndex !== -1) {
        tempProjVec.copy(satellites[state.hoveredNodeIndex].nodeGroup.position)
        tempProjVec.y += 0.48
        tempProjVec.project(camera)
        callout.style.left = `${(tempProjVec.x * 0.5 + 0.5) * window.innerWidth}px`
        callout.style.top = `${(-tempProjVec.y * 0.5 + 0.5) * window.innerHeight}px`
      }

      // Camera: preset transition or gentle auto-orbit
      zoomCurrent += (zoomTarget - zoomCurrent) * 0.08
      if (isCameraLerping) {
        camera.position.lerp(targetCameraPos, 0.055)
        controls.target.lerp(targetControlsLook, 0.055)
        if (camera.position.distanceTo(targetCameraPos) < 0.04) isCameraLerping = false
        zoomPrev = zoomCurrent
      } else if (state.autoOrbit) {
        const orbitAngle = elapsed * 0.13
        const radius = 9.6 - zoomCurrent * ZOOM_DEPTH
        camera.position.x = Math.sin(orbitAngle) * radius
        camera.position.z = Math.cos(orbitAngle) * radius
        camera.position.y = 1.15 - zoomCurrent * 0.7
        zoomPrev = zoomCurrent
      } else {
        // The user took manual control: apply only the change in zoom
        const delta = zoomCurrent - zoomPrev
        if (delta !== 0) {
          zoomOffset.copy(camera.position).sub(controls.target)
          const newLen = Math.min(controls.maxDistance, Math.max(controls.minDistance, zoomOffset.length() - delta * ZOOM_DEPTH))
          zoomOffset.setLength(newLen)
          camera.position.copy(controls.target).add(zoomOffset)
          zoomPrev = zoomCurrent
        }
      }

      controls.update()
      composer.render()
    }
    animate()

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
      composer.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', onResize)

    // ---- Cleanup (also runs between React StrictMode double-mounts) ----
    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
      canvasEl.removeEventListener('pointerdown', onPointerDown)
      canvasEl.removeEventListener('pointerup', onPointerUp)
      controls.dispose()
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else if (mat) mat.dispose()
      })
      if (scene.environment) scene.environment.dispose()
      pmremGenerator.dispose()
      composer.dispose()
      renderer.dispose()
      if (canvasEl.parentElement === container) container.removeChild(canvasEl)
      apiRef.current = null
    }
  }, [])

  // ---------------------------------------------------------------------
  // Props that change while the scene is running
  // ---------------------------------------------------------------------
  useEffect(() => {
    apiRef.current?.setTheme(props.theme ?? 'noir')
  }, [props.theme])

  useEffect(() => {
    if (props.cameraView) apiRef.current?.setCameraView(props.cameraView)
  }, [props.cameraView])

  const firstPulse = useRef(true)
  useEffect(() => {
    if (firstPulse.current) {
      firstPulse.current = false
      return
    }
    apiRef.current?.shockwave()
  }, [props.pulse])

  return (
    <>
      <div ref={containerRef} style={{ position: 'fixed', inset: 0, zIndex: 0, cursor: 'grab' }} />
      <div
        ref={calloutRef}
        style={{
          position: 'fixed',
          zIndex: 25,
          pointerEvents: 'none',
          transform: 'translate(-50%, -138%)',
          opacity: 0,
          transition: 'opacity 0.18s ease',
        }}
      >
        <div
          style={{
            padding: '8px 14px',
            borderRadius: 12,
            background: 'rgba(7,7,9,0.9)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255,255,255,0.3)',
            boxShadow: '0 12px 36px rgba(0,0,0,0.95)',
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            whiteSpace: 'nowrap',
          }}
        >
          <div ref={calloutTitleRef} style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: '#fff' }} />
          <div ref={calloutHintRef} style={{ fontSize: 9, letterSpacing: '0.04em', color: '#a3a3a3', marginTop: 2 }} />
        </div>
      </div>
    </>
  )
}
