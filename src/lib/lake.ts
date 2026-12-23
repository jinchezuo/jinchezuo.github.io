export type LakeHandle = {
  destroy: () => void
  injectAtClient: (clientX: number, clientY: number, strength: number) => void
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
const DESKTOP_PARTICLE_CAP = 1200
const MOBILE_PARTICLE_CAP = 640
const DISPLACE = 0.28
const CREST_GAIN = 0.16
const HEIGHT_CONTRAST = 118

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
uniform float u_displace;
uniform float u_crest;
void main() {
  float hL = texture2D(u_height, v_uv - vec2(u_texel.x, 0.0)).r;
  float hR = texture2D(u_height, v_uv + vec2(u_texel.x, 0.0)).r;
  float hD = texture2D(u_height, v_uv - vec2(0.0, u_texel.y)).r;
  float hU = texture2D(u_height, v_uv + vec2(0.0, u_texel.y)).r;
  vec2 grad = vec2(hR - hL, hU - hD);
  vec2 uv = clamp(v_uv + grad * u_displace, 0.001, 0.999);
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

  let current = new Float32Array(GRID_W * GRID_H)
  let previous = new Float32Array(GRID_W * GRID_H)
  const heightBytes = new Uint8Array(GRID_W * GRID_H)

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
  let dpr = 1
  let cssW = 1
  let cssH = 1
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
  }
  image.onload = uploadImage
  image.src = imageUrl
  if (image.complete && image.naturalWidth > 0) uploadImage()

  function resize() {
    const rect = canvas.getBoundingClientRect()
    cssW = Math.max(1, rect.width)
    cssH = Math.max(1, rect.height)
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
    ctx.viewport(0, 0, canvas.width, canvas.height)
  }

  function idx(x: number, y: number) {
    return y * GRID_W + x
  }

  function inject(u: number, v: number, strength: number, radius: number) {
    const cx = u * (GRID_W - 1)
    const cy = (1 - v) * (GRID_H - 1)
    const r = Math.max(2, radius)
    for (let y = Math.max(1, Math.floor(cy - r)); y <= Math.min(GRID_H - 2, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(1, Math.floor(cx - r)); x <= Math.min(GRID_W - 2, Math.ceil(cx + r)); x++) {
        const dx = x - cx
        const dy = y - cy
        const d = Math.hypot(dx, dy)
        if (d > r) continue
        const falloff = Math.cos((d / r) * Math.PI * 0.5)
        current[idx(x, y)] += strength * falloff
      }
    }
  }

  function step() {
    const next = previous
    for (let y = 1; y < GRID_H - 1; y++) {
      for (let x = 1; x < GRID_W - 1; x++) {
        const i = idx(x, y)
        const value =
          (current[idx(x - 1, y)] +
            current[idx(x + 1, y)] +
            current[idx(x, y - 1)] +
            current[idx(x, y + 1)]) *
            0.5 -
          previous[i]
        next[i] = value * 0.978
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
    ctx.texImage2D(
      ctx.TEXTURE_2D,
      0,
      ctx.LUMINANCE,
      GRID_W,
      GRID_H,
      0,
      ctx.LUMINANCE,
      ctx.UNSIGNED_BYTE,
      heightBytes
    )
  }

  function sampleHeight(u: number, v: number) {
    const x = Math.max(1, Math.min(GRID_W - 2, Math.round(u * (GRID_W - 1))))
    const y = Math.max(1, Math.min(GRID_H - 2, Math.round((1 - v) * (GRID_H - 1))))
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
      posData[count * 2 + 1] = v * 2 - 1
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
    ctx.uniform2f(ctx.getUniformLocation(bgProg, "u_texel"), 1 / GRID_W, 1 / GRID_H)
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
    for (let y = 2; y < GRID_H - 2; y += 3) {
      for (let x = 2; x < GRID_W - 2; x += 3) {
        current[idx(x, y)] +=
          Math.sin(x * 0.11 + t * 1.7) * Math.cos(y * 0.09 - t * 1.3) * 0.012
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
  const onVis = () => {
    visible = !document.hidden
  }
  window.addEventListener("resize", onResize)
  document.addEventListener("visibilitychange", onVis)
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
      document.removeEventListener("visibilitychange", onVis)
      io.disconnect()
    },
    injectAtClient(clientX, clientY, strength) {
      const rect = canvas.getBoundingClientRect()
      const u = (clientX - rect.left) / rect.width
      const v = (clientY - rect.top) / rect.height
      if (u < 0 || v < 0 || u > 1 || v > 1) return
      inject(u, v, strength, strength > 0.4 ? 10 : 5)
    },
    getFps() {
      return fps
    },
  }
}
