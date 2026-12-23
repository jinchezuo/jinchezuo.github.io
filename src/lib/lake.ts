export type LakeHandle = {
  destroy: () => void
  injectAtClient: (clientX: number, clientY: number, strength: number) => void
  injectMoveAtClient: (clientX: number, clientY: number, strength: number) => void
  getFps: () => number
}

type Particle = {
  u: number
  v: number
  size: number
  phase: number
  density: number
}

const MAX_DPR = 2
const GRID_W = 192
const GRID_H = 128
const GRID_CELLS = GRID_W * GRID_H
const DESKTOP_PARTICLE_CAP = 1200
const MOBILE_PARTICLE_CAP = 640
const DISPLACE = 0.2
const CREST_GAIN = 0.12
const HEIGHT_CONTRAST = 118
const DAMPING = 0.968
const MOVE_GAIN = 0.5
const CLICK_GAIN = 0.56

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) throw new Error("shader")
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || "compile")
  }
  return shader
}

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
  const prog = gl.createProgram()
  if (!prog) throw new Error("program")
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vs))
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "link")
  }
  return prog
}

const BG_VS = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const BG_FS = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_image;
uniform sampler2D u_height;
uniform vec2 u_texel;
uniform vec2 u_viewSize;
uniform float u_imgAspect;
uniform float u_portrait;
uniform float u_displace;
uniform float u_crest;

vec2 coverUv(vec2 uv) {
  float viewAspect = u_viewSize.x / max(u_viewSize.y, 1.0);
  vec2 sampleUv = uv;
  if (viewAspect < u_imgAspect) {
    sampleUv.x = (uv.x - 0.5) * (viewAspect / u_imgAspect) + 0.5;
  } else if (viewAspect > u_imgAspect) {
    sampleUv.y = (uv.y - 0.5) * (u_imgAspect / viewAspect) + 0.5;
  }
  return sampleUv;
}

void main() {
  float hL = texture2D(u_height, v_uv - vec2(u_texel.x, 0.0)).r;
  float hR = texture2D(u_height, v_uv + vec2(u_texel.x, 0.0)).r;
  float hD = texture2D(u_height, v_uv - vec2(0.0, u_texel.y)).r;
  float hU = texture2D(u_height, v_uv + vec2(0.0, u_texel.y)).r;
  vec2 grad = vec2(hR - hL, hU - hD);
  vec2 disp = grad * u_displace;
  if (u_portrait > 0.5) {
    disp.x *= u_viewSize.y / max(u_viewSize.x, 1.0);
  }
  vec2 screenUv = clamp(v_uv + disp, 0.001, 0.999);
  vec2 uv = u_portrait > 0.5 ? coverUv(screenUv) : screenUv;
  uv = clamp(uv, 0.001, 0.999);
  vec3 color = texture2D(u_image, uv).rgb;
  float height = texture2D(u_height, v_uv).r;
  float crest = clamp((height - 0.5) * 2.4, 0.0, 1.0);
  float trough = clamp((0.5 - height) * 1.8, 0.0, 1.0);
  color += crest * u_crest;
  color -= trough * 0.10;
  gl_FragColor = vec4(color, 1.0);
}
`

const PT_VS = `
attribute vec2 a_pos;
attribute float a_size;
attribute float a_bright;
varying float v_bright;
void main() {
  v_bright = a_bright;
  gl_Position = vec4(a_pos, 0.0, 1.0);
  gl_PointSize = a_size;
}
`

const PT_FS = `
precision mediump float;
varying float v_bright;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float edge = smoothstep(1.0, 0.42, d);
  float core = smoothstep(0.42, 0.0, d);
  vec3 color = mix(vec3(0.72, 0.86, 1.0), vec3(1.0), core);
  gl_FragColor = vec4(color, edge * v_bright);
}
`

export function createLake(
  canvas: HTMLCanvasElement,
  imageUrl: string,
  options?: { particleCap?: number }
): LakeHandle {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    premultipliedAlpha: false,
  })
  if (!gl) throw new Error("webgl")
  const ctx: WebGLRenderingContext = gl

  const bgProg = program(gl, BG_VS, BG_FS)
  const ptProg = program(gl, PT_VS, PT_FS)
  const quad = ctx.createBuffer()
  ctx.bindBuffer(ctx.ARRAY_BUFFER, quad)
  ctx.bufferData(
    ctx.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    ctx.STATIC_DRAW
  )

  const imageTex = ctx.createTexture()
  const heightTex = ctx.createTexture()
  ctx.bindTexture(ctx.TEXTURE_2D, heightTex)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
  ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)

  let gridW = GRID_W
  let gridH = GRID_H
  let current = new Float32Array(gridW * gridH)
  let previous = new Float32Array(gridW * gridH)
  let heightBytes = new Uint8Array(gridW * gridH)

  const mobile = Math.min(window.innerWidth, window.innerHeight) < 720
  const particleCap =
    options?.particleCap ?? (mobile ? MOBILE_PARTICLE_CAP : DESKTOP_PARTICLE_CAP)
  const particles: Particle[] = []
  for (let i = 0; i < particleCap; i++) {
    const seed = Math.sin(i * 12.9898) * 43758.5453
    const rnd = seed - Math.floor(seed)
    const seed2 = Math.sin(i * 78.233) * 23421.631
    const rnd2 = seed2 - Math.floor(seed2)
    particles.push({
      u: rnd,
      v: rnd2,
      size: 2.4 + (i % 7) * 0.55,
      phase: 0,
      density: 0.35 + ((i * 17) % 65) / 100,
    })
  }

  const posBuf = ctx.createBuffer()
  const sizeBuf = ctx.createBuffer()
  const brightBuf = ctx.createBuffer()
  const posData = new Float32Array(particleCap * 2)
  const sizeData = new Float32Array(particleCap)
  const brightData = new Float32Array(particleCap)

  let running = true
  let visible = true
  let raf = 0
  let fps = 0
  let frames = 0
  let fpsStamp = performance.now()
  let last = performance.now()
  let lastMoveU: number | null = null
  let lastMoveV: number | null = null
  let lastMoveT = 0
  let dpr = 1
  let cssW = 1
  let cssH = 1
  let imgAspect = 3240 / 2160
  let portrait = false
  let particleCount = particleCap
  let slowFrames = 0

  const image = new Image()
  image.decoding = "async"
  let imageReady = false
  const uploadImage = () => {
    imageReady = true
    ctx.bindTexture(ctx.TEXTURE_2D, imageTex)
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, 1)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGB, ctx.RGB, ctx.UNSIGNED_BYTE, image)
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, 0)
  }
  image.onload = () => {
    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      imgAspect = image.naturalWidth / image.naturalHeight
    }
    uploadImage()
  }
  image.src = imageUrl
  if (image.complete && image.naturalWidth > 0) {
    imgAspect = image.naturalWidth / image.naturalHeight
    uploadImage()
  }

  function chooseGrid(width: number, height: number) {
    if (width >= height) return { w: GRID_W, h: GRID_H }
    const cell = Math.sqrt((width * height) / GRID_CELLS)
    let w = Math.max(48, Math.round(width / cell))
    let h = Math.max(48, Math.round(height / cell))
    w -= w % 4
    h -= h % 4
    while (w * h > GRID_CELLS && (w > 48 || h > 48)) {
      if (w / width > h / height) w -= 4
      else h -= 4
    }
    return { w: Math.max(48, w), h: Math.max(48, h) }
  }

  function resizeGrid(nextW: number, nextH: number) {
    if (nextW === gridW && nextH === gridH) return
    gridW = nextW
    gridH = nextH
    current = new Float32Array(gridW * gridH)
    previous = new Float32Array(gridW * gridH)
    heightBytes = new Uint8Array(gridW * gridH)
    ctx.bindTexture(ctx.TEXTURE_2D, heightTex)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    cssW = Math.max(1, rect.width)
    cssH = Math.max(1, rect.height)
    portrait = cssW < cssH
    const next = chooseGrid(cssW, cssH)
    resizeGrid(next.w, next.h)
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
    ctx.viewport(0, 0, canvas.width, canvas.height)
    canvas.dataset.lakeCols = String(gridW)
    canvas.dataset.lakeRows = String(gridH)
    canvas.dataset.lakeViewAspect = (cssW / cssH).toFixed(4)
    canvas.dataset.lakeImgAspect = imgAspect.toFixed(4)
    canvas.dataset.lakePortrait = portrait ? "1" : "0"
    canvas.dataset.lakeCss = `${Math.round(cssW)}x${Math.round(cssH)}`
  }

  function idx(x: number, y: number) {
    return y * gridW + x
  }

  function inject(u: number, v: number, strength: number, radius: number) {
    const cx = u * (gridW - 1)
    const cy = (1 - v) * (gridH - 1)
    const r = Math.max(2, radius)
    for (let y = Math.max(1, Math.floor(cy - r)); y <= Math.min(gridH - 2, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(1, Math.floor(cx - r)); x <= Math.min(gridW - 2, Math.ceil(cx + r)); x++) {
        const dx = x - cx
        const dy = y - cy
        const d = Math.hypot(dx, dy)
        if (d > r) continue
        const falloff = Math.cos((d / r) * Math.PI * 0.5)
        current[idx(x, y)] += strength * falloff
      }
    }
  }

  function injectParting(
    u: number,
    v: number,
    dirU: number,
    dirV: number,
    strength: number
  ) {
    const cx = u * (gridW - 1)
    const cy = (1 - v) * (gridH - 1)
    let dirX = dirU
    let dirY = -dirV
    if (portrait) {
      const px = dirU * cssW
      const py = dirV * cssH
      const plen = Math.hypot(px, py) || 1
      dirX = px / plen
      dirY = -py / plen
    }
    const rAlong = 4.6
    const rAcross = 6.4
    const reach = Math.ceil(rAcross + 1)
    for (let y = Math.max(1, Math.floor(cy - reach)); y <= Math.min(gridH - 2, Math.ceil(cy + reach)); y++) {
      for (let x = Math.max(1, Math.floor(cx - reach)); x <= Math.min(gridW - 2, Math.ceil(cx + reach)); x++) {
        const dx = x - cx
        const dy = y - cy
        const along = dx * dirX + dy * dirY
        const across = -dx * dirY + dy * dirX
        const nd = Math.hypot(along / rAlong, across / rAcross)
        if (nd > 1) continue
        const envelope = Math.cos(nd * Math.PI * 0.5)
        const acrossN = across / rAcross
        const trough = Math.exp(-acrossN * acrossN * 4.4)
        const ridge = Math.exp(-((Math.abs(acrossN) - 0.5) ** 2) * 16)
        const amp = strength * envelope * (-0.7 * trough + 0.42 * ridge)
        const i = idx(x, y)
        current[i] += amp
        previous[i] += amp * 0.88
      }
    }
  }

  function injectStroke(
    fromU: number,
    fromV: number,
    toU: number,
    toV: number,
    dirU: number,
    dirV: number,
    rect: DOMRect,
    strength: number
  ) {
    const distPx = Math.hypot((toU - fromU) * rect.width, (toV - fromV) * rect.height)
    const steps = Math.max(1, Math.ceil(distPx / 7))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      injectParting(
        fromU + (toU - fromU) * t,
        fromV + (toV - fromV) * t,
        dirU,
        dirV,
        strength
      )
    }
  }

  function step() {
    const next = previous
    for (let y = 1; y < gridH - 1; y++) {
      for (let x = 1; x < gridW - 1; x++) {
        const i = idx(x, y)
        const value =
          (current[idx(x - 1, y)] +
            current[idx(x + 1, y)] +
            current[idx(x, y - 1)] +
            current[idx(x, y + 1)]) *
            0.5 -
          previous[i]
        next[i] = value * DAMPING
      }
    }
    previous = current
    current = next
    for (let i = 0; i < current.length; i++) {
      heightBytes[i] = Math.max(
        0,
        Math.min(255, Math.round(current[i] * HEIGHT_CONTRAST + 128))
      )
    }
    ctx.bindTexture(ctx.TEXTURE_2D, heightTex)
    ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 1)
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, 0)
    ctx.texImage2D(
      ctx.TEXTURE_2D,
      0,
      ctx.LUMINANCE,
      gridW,
      gridH,
      0,
      ctx.LUMINANCE,
      ctx.UNSIGNED_BYTE,
      heightBytes
    )
    ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 4)
  }

  function sampleHeight(u: number, v: number) {
    const x = Math.max(1, Math.min(gridW - 2, Math.round(u * (gridW - 1))))
    const y = Math.max(1, Math.min(gridH - 2, Math.round((1 - v) * (gridH - 1))))
    return current[idx(x, y)]
  }

  function drawParticles() {
    let count = 0
    for (let i = 0; i < particleCount; i++) {
      const p = particles[i]
      const h = sampleHeight(p.u, p.v)
      const hx = sampleHeight(Math.min(1, p.u + 0.01), p.v)
      const hy = sampleHeight(p.u, Math.min(1, p.v + 0.01))
      const nx = h - hx
      const ny = h - hy
      const u = Math.min(1, Math.max(0, p.u + nx * 0.35))
      const v = Math.min(1, Math.max(0, p.v + ny * 0.35))
      const crest = Math.max(0, h)
      if (crest < 0.008 && p.density < 0.42) continue
      posData[count * 2] = u * 2 - 1
      posData[count * 2 + 1] = 1 - v * 2
      sizeData[count] = (p.size + crest * 10) * dpr
      brightData[count] = Math.min(1, 0.42 + crest * 1.8 + p.density * 0.2)
      count++
    }

    ctx.useProgram(ptProg)
    ctx.bindBuffer(ctx.ARRAY_BUFFER, posBuf)
    ctx.bufferData(ctx.ARRAY_BUFFER, posData.subarray(0, count * 2), ctx.DYNAMIC_DRAW)
    const aPos = ctx.getAttribLocation(ptProg, "a_pos")
    ctx.enableVertexAttribArray(aPos)
    ctx.vertexAttribPointer(aPos, 2, ctx.FLOAT, false, 0, 0)

    ctx.bindBuffer(ctx.ARRAY_BUFFER, sizeBuf)
    ctx.bufferData(ctx.ARRAY_BUFFER, sizeData.subarray(0, count), ctx.DYNAMIC_DRAW)
    const aSize = ctx.getAttribLocation(ptProg, "a_size")
    ctx.enableVertexAttribArray(aSize)
    ctx.vertexAttribPointer(aSize, 1, ctx.FLOAT, false, 0, 0)

    ctx.bindBuffer(ctx.ARRAY_BUFFER, brightBuf)
    ctx.bufferData(ctx.ARRAY_BUFFER, brightData.subarray(0, count), ctx.DYNAMIC_DRAW)
    const aBright = ctx.getAttribLocation(ptProg, "a_bright")
    ctx.enableVertexAttribArray(aBright)
    ctx.vertexAttribPointer(aBright, 1, ctx.FLOAT, false, 0, 0)

    ctx.enable(ctx.BLEND)
    ctx.blendFunc(ctx.SRC_ALPHA, ctx.ONE)
    ctx.drawArrays(ctx.POINTS, 0, count)
    ctx.disable(ctx.BLEND)
  }

  function draw() {
    if (!imageReady) return
    ctx.useProgram(bgProg)
    ctx.bindBuffer(ctx.ARRAY_BUFFER, quad)
    const aPos = ctx.getAttribLocation(bgProg, "a_pos")
    ctx.enableVertexAttribArray(aPos)
    ctx.vertexAttribPointer(aPos, 2, ctx.FLOAT, false, 0, 0)
    ctx.activeTexture(ctx.TEXTURE0)
    ctx.bindTexture(ctx.TEXTURE_2D, imageTex)
    ctx.uniform1i(ctx.getUniformLocation(bgProg, "u_image"), 0)
    ctx.activeTexture(ctx.TEXTURE1)
    ctx.bindTexture(ctx.TEXTURE_2D, heightTex)
    ctx.uniform1i(ctx.getUniformLocation(bgProg, "u_height"), 1)
    ctx.uniform2f(ctx.getUniformLocation(bgProg, "u_texel"), 1 / gridW, 1 / gridH)
    ctx.uniform2f(ctx.getUniformLocation(bgProg, "u_viewSize"), cssW, cssH)
    ctx.uniform1f(ctx.getUniformLocation(bgProg, "u_imgAspect"), imgAspect)
    ctx.uniform1f(ctx.getUniformLocation(bgProg, "u_portrait"), portrait ? 1 : 0)
    ctx.uniform1f(ctx.getUniformLocation(bgProg, "u_displace"), DISPLACE)
    ctx.uniform1f(ctx.getUniformLocation(bgProg, "u_crest"), CREST_GAIN)
    ctx.drawArrays(ctx.TRIANGLE_STRIP, 0, 4)
    drawParticles()
  }

  function frame(now: number) {
    if (!running) return
    raf = requestAnimationFrame(frame)
    if (!visible || document.hidden) return
    const dt = now - last
    last = now
    if (dt > 22) slowFrames++
    else slowFrames = Math.max(0, slowFrames - 1)
    if (slowFrames > 45 && particleCount > 500) {
      particleCount = Math.max(500, Math.floor(particleCount * 0.75))
      slowFrames = 0
    }
    const t = now * 0.001
    const ambient = 0.007
    for (let y = 2; y < gridH - 2; y += 3) {
      for (let x = 2; x < gridW - 2; x += 3) {
        current[idx(x, y)] +=
          Math.sin(x * 0.11 + t * 1.7) * Math.cos(y * 0.09 - t * 1.3) * ambient
      }
    }
    step()
    draw()
    frames++
    if (now - fpsStamp >= 1000) {
      fps = (frames * 1000) / (now - fpsStamp)
      frames = 0
      fpsStamp = now
    }
  }

  const onResize = () => resize()
  const onOrient = () => {
    resize()
    window.setTimeout(resize, 250)
  }
  const onVis = () => {
    visible = !document.hidden
  }
  window.addEventListener("resize", onResize)
  window.addEventListener("orientationchange", onOrient)
  window.visualViewport?.addEventListener("resize", onResize)
  document.addEventListener("visibilitychange", onVis)
  const canvasRo = new ResizeObserver(onResize)
  canvasRo.observe(canvas)
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting) && !document.hidden
  })
  io.observe(canvas)

  resize()
  raf = requestAnimationFrame(frame)

  return {
    destroy() {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("orientationchange", onOrient)
      window.visualViewport?.removeEventListener("resize", onResize)
      document.removeEventListener("visibilitychange", onVis)
      canvasRo.disconnect()
      io.disconnect()
    },
    injectAtClient(clientX, clientY, strength) {
      const rect = canvas.getBoundingClientRect()
      const u = (clientX - rect.left) / rect.width
      const v = (clientY - rect.top) / rect.height
      if (u < 0 || v < 0 || u > 1 || v > 1) return
      inject(u, v, strength * CLICK_GAIN, strength > 0.4 ? 8 : 5)
    },
    injectMoveAtClient(clientX, clientY, strength) {
      const rect = canvas.getBoundingClientRect()
      const u = (clientX - rect.left) / rect.width
      const v = (clientY - rect.top) / rect.height
      if (u < 0 || v < 0 || u > 1 || v > 1) {
        lastMoveU = null
        lastMoveV = null
        lastMoveT = 0
        return
      }
      const now = performance.now()
      if (lastMoveU == null || lastMoveV == null) {
        lastMoveU = u
        lastMoveV = v
        lastMoveT = now
        inject(u, v, strength * MOVE_GAIN * 0.45, 4)
        return
      }
      const fromU = lastMoveU
      const fromV = lastMoveV
      const dirU = u - fromU
      const dirV = v - fromV
      const len = Math.hypot(dirU, dirV)
      const distPx = Math.hypot(dirU * rect.width, dirV * rect.height)
      const dt = Math.max(8, now - (lastMoveT || now))
      lastMoveU = u
      lastMoveV = v
      lastMoveT = now
      if (len < 0.0012) return
      const speed = distPx / dt
      const speedGain = Math.min(1.12, Math.max(0.42, 0.5 + speed * 0.28))
      injectStroke(
        fromU,
        fromV,
        u,
        v,
        dirU / len,
        dirV / len,
        rect,
        strength * MOVE_GAIN * speedGain
      )
    },
    getFps() {
      return fps
    },
  }
}
