import { activeSet } from '../core/edit'
import { visualWidth } from '../core/director'
import { Matrix4, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { type Project, type Camera, looks, random, locate } from '../core/types'
import { Rig } from '../core/engine'
import { stride, type Builder, DEG, tint } from './builder'
import { vertex, surface, depth, screen, post, overlay } from './shaders'

const GL = {
  texture: 3553,
  rgba: 6408,
  color: 36064,
  depth: 36096,
  frame: 36160,
  nearest: 9728,
  linear: 9729,
  float: 5126,
  uint: 5125,
  byte: 5121,
  clearColor: 16384,
  clearDepth: 256,
  depthTest: 2929,
  vbo: 34962,
  ebo: 34963,
  triangles: 4,
}
function program(g: WebGL2RenderingContext, vert: string, frag: string) {
  const obj = g.createProgram()!
  for (const [kind, source] of [
    [35633, vert],
    [35632, frag],
  ] as const) {
    const shader = g.createShader(kind)!
    g.shaderSource(shader, source)
    g.compileShader(shader)
    if (!g.getShaderParameter(shader, 35713)) throw Error('GLSL error: ' + g.getShaderInfoLog(shader))
    g.attachShader(obj, shader)
    g.deleteShader(shader)
  }
  g.linkProgram(obj)
  if (!g.getProgramParameter(obj, 35714)) throw Error('Link error: ' + g.getProgramInfoLog(obj))
  const uniforms = new Map<string, WebGLUniformLocation>()
  const get = (name: string) => {
    if (!uniforms.has(name)) uniforms.set(name, g.getUniformLocation(obj, name)!)
    return uniforms.get(name)!
  }
  return { obj, get }
}

export function cameraFor(c: Camera, aspect: number, flat = false) {
  const [x, y, z, yaw, pitch, radius, fov, roll] = c
  const size = radius * Math.tan(fov * DEG * 0.5)
  const cam = flat
    ? new OrthographicCamera(-size * aspect, size * aspect, size, -size, 0.05, 120)
    : new PerspectiveCamera(fov, aspect, 0.05, 120)
  const az = flat ? 0 : yaw * DEG,
    el = flat ? 0 : pitch * DEG,
    dist = flat ? Math.max(32, radius) : radius
  cam.position.set(
    x + dist * Math.sin(az) * Math.cos(el),
    y + dist * Math.sin(el),
    z + dist * Math.cos(el) * Math.cos(az),
  )
  cam.lookAt(x, y, z)
  cam.rotateZ(roll * DEG)
  cam.updateMatrixWorld()
  return cam
}
function skyColors(set: Project['set']) {
  switch (set) {
    case 'Space':
    case 'Moon':
      return ['#080c2e', '#3b255d']
    case 'Desert':
      return ['#4aabcf', '#ffe4b0']
    case 'Sunset':
      return ['#7866b6', '#ffb073']
    case 'Snow':
      return ['#5689ba', '#dfeeec']
    case 'Library':
      return ['#663a2a', '#edbb6c']
    case 'Studio':
      return ['#566779', '#c5cbd0']
    case 'Ocean':
      return ['#389ad8', '#c1fcf2']
    default:
      return ['#46a4da', '#ffefc9']
  }
}
function noise() {
  const r = random(43)
  const tex = new Uint8Array(256 * 256 * 4)
  const raw = Float32Array.from({ length: 65536 }, r)
  for (let i = 0; i < 65536; i++) {
    let sum = 0
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) sum += raw[(i + j * 256 + k + 65536) % 65536]
    tex[i * 4] = raw[i] * 255
    tex[i * 4 + 1] = Math.min(255, Math.max(0, (sum / 25 - 0.5) * 630 + 127))
    tex[i * 4 + 2] = r() * 255
    tex[i * 4 + 3] = 255
  }
  return tex
}
type Target = { fb: WebGLFramebuffer; depth?: WebGLTexture; color?: WebGLTexture }
export type DrawOptions = {
  transparent?: boolean
  camera?: Camera
  mode?: number
  selected?: string
  pick?: number
  quality?: boolean
  amplitude?: number
  flat?: boolean
}
export class Renderer {
  private overlay
  private type: WebGLTexture
  private main
  private shadows
  private screen
  private vao: WebGLVertexArrayObject
  private vbo: WebGLBuffer
  private ebo: WebGLBuffer
  private bones: WebGLTexture
  private paints: WebGLTexture
  private sheets: WebGLTexture
  private grain: WebGLTexture
  private frame!: Target
  private shadow: Target
  private out?: Target
  private width = 0
  private height = 0
  private lightCam = new OrthographicCamera(-5.2, 5.2, 5.2, -5.2, 0.1, 31)
  private vp = new Matrix4()
  private lightVP = new Matrix4()
  private count = 0
  private finishShot = ''
  private project!: Project
  private scene!: Builder
  rig!: Rig
  camera!: PerspectiveCamera | OrthographicCamera
  constructor(
    private gl: WebGL2RenderingContext,
    private offscreen = false,
    private mapSize = 2048,
  ) {
    const g = gl
    this.overlay = program(g, screen, overlay)
    this.type = g.createTexture()!
    this.main = program(g, vertex, surface)
    this.shadows = program(g, vertex, depth)
    this.screen = program(g, screen, post)
    this.vao = g.createVertexArray()!
    this.vbo = g.createBuffer()!
    this.ebo = g.createBuffer()!
    this.bones = g.createTexture()!
    this.paints = g.createTexture()!
    this.sheets = g.createTexture()!
    this.grain = this.texture(256, 256, 32856, GL.rgba, GL.byte, GL.linear, noise(), true)
    this.shadow = this.target(mapSize, mapSize, false, true, true)
  }
  private texture(
    w: number,
    h: number,
    internal: number,
    format: number,
    type: number,
    filter: number,
    data: ArrayBufferView | null = null,
    repeat = false,
    existing?: WebGLTexture,
  ) {
    const g = this.gl,
      t = existing ?? g.createTexture()!
    g.bindTexture(GL.texture, t)
    g.texParameteri(GL.texture, 10241, filter)
    g.texParameteri(GL.texture, 10240, filter)
    g.texParameteri(GL.texture, 10242, repeat ? 10497 : 33071)
    g.texParameteri(GL.texture, 10243, repeat ? 10497 : 33071)
    g.texImage2D(GL.texture, 0, internal, w, h, 0, format, type, data as Uint8Array<ArrayBuffer>)
    return t
  }
  private target(w: number, h: number, color: boolean, depth: boolean, shadow = false): Target {
    const g = this.gl,
      t: Target = { fb: g.createFramebuffer()! }
    g.bindFramebuffer(GL.frame, t.fb)
    if (color) {
      t.color = this.texture(w, h, 32856, GL.rgba, GL.byte, GL.linear)
      g.framebufferTexture2D(GL.frame, GL.color, GL.texture, t.color, 0)
    } else {
      g.drawBuffers([0])
      g.readBuffer(0)
    }
    if (depth) {
      t.depth = this.texture(w, h, 33190, 6402, GL.uint, shadow ? GL.linear : GL.nearest)
      g.framebufferTexture2D(GL.frame, GL.depth, GL.texture, t.depth, 0)
      if (shadow) {
        g.texParameteri(GL.texture, 34892, 34894)
        g.texParameteri(GL.texture, 34893, 515)
      }
    }
    if (g.checkFramebufferStatus(GL.frame) !== 36053) throw Error('Incomplete render target')
    return t
  }
  private drop(t?: Target) {
    if (!t) return
    const g = this.gl
    if (t.color) g.deleteTexture(t.color)
    if (t.depth) g.deleteTexture(t.depth)
    g.deleteFramebuffer(t.fb)
  }
  resize(w: number, h: number) {
    if (this.width === w && this.height === h) return
    this.width = w
    this.height = h
    this.drop(this.frame)
    this.drop(this.out)
    this.frame = this.target(w, h, true, true)
    if (this.offscreen) this.out = this.target(w, h, true, false)
  }
  load(scene: Builder, p: Project, art?: Uint8Array) {
    const g = this.gl
    this.scene = scene
    this.rig = new Rig(scene.joints, p)
    g.bindVertexArray(this.vao)
    g.bindBuffer(GL.vbo, this.vbo)
    g.bufferData(GL.vbo, scene.vertexData, 35044)
    for (let i = 0; i < 3; i++) {
      g.vertexAttribPointer(i, 3, GL.float, false, stride * 4, 12 * i)
      g.enableVertexAttribArray(i)
    }
    g.bindBuffer(GL.ebo, this.ebo)
    g.bufferData(GL.ebo, scene.indexData, 35044)
    this.count = scene.indexData.length
    const side = art ? 512 : 1
    g.activeTexture(33988)
    g.bindTexture(35866, this.sheets)
    g.texParameteri(35866, 10241, GL.linear)
    g.texParameteri(35866, 10240, GL.linear)
    g.texParameteri(35866, 10242, 33071)
    g.texParameteri(35866, 10243, 33071)
    g.texImage3D(
      35866,
      0,
      32856,
      side,
      side,
      Math.max(1, scene.art.length),
      0,
      GL.rgba,
      GL.byte,
      (art ?? null) as Uint8Array<ArrayBuffer> | null,
    )
    g.activeTexture(33984)
    this.texture(4, scene.joints.length + 1, 34836, GL.rgba, GL.float, GL.nearest, null, false, this.bones)
    this.update(p)
  }
  update(p: Project) {
    this.project = p
    this.rig.update(p)
    this.finishShot = ''
    this.texture(
      2,
      this.scene.materials.length,
      34836,
      GL.rgba,
      GL.float,
      GL.nearest,
      this.scene.materialPixels(p),
      false,
      this.paints,
    )
  }
  draw(t: number, options: DrawOptions = {}) {
    const g = this.gl,
      w = this.width,
      h = this.height,
      p = this.project
    const recorded = this.rig.sample(t, options.amplitude)
    const c = options.camera ?? recorded
    const { shot } = locate(p, t)
    const paintId = shot.finishes ? shot.id : ''
    if (paintId !== this.finishShot) {
      this.finishShot = paintId
      g.activeTexture(33985)
      this.texture(
        2,
        this.scene.materials.length,
        34836,
        GL.rgba,
        GL.float,
        GL.nearest,
        this.scene.materialPixels(p, shot),
        false,
        this.paints,
      )
    }
    const mode = options.mode || ((options.flat ?? shot.mode === '2D') ? 1 : 0)
    const cam = (this.camera = cameraFor(c, w / h, mode === 1))
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const {
      yaw,
      elevation,
      energy,
      ambient,
      tint: color,
      haze,
      focus,
    } = shot.light ? { ...p.light, ...shot.light } : p.light
    const sun = new Vector3(
      Math.sin(yaw * DEG) * Math.cos(elevation * DEG),
      Math.sin(elevation * DEG),
      Math.cos(yaw * DEG) * Math.cos(elevation * DEG),
    )
    const light = this.lightCam
    light.position
      .copy(sun)
      .multiplyScalar(15)
      .add(new Vector3(0, 1, 0))
    light.lookAt(0, 1, 0)
    light.updateMatrixWorld()
    this.lightVP.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    const bind = (slot: number, tex: WebGLTexture) => {
      g.activeTexture(33984 + slot)
      g.bindTexture(GL.texture, tex)
    }
    bind(0, this.bones)
    g.texSubImage2D(
      GL.texture,
      0,
      0,
      0,
      4,
      this.scene.joints.length + 1,
      GL.rgba,
      GL.float,
      this.rig.world as Float32Array<ArrayBuffer>,
    )
    g.enable(GL.depthTest)
    g.bindVertexArray(this.vao)
    g.activeTexture(33988)
    g.bindTexture(35866, this.sheets)
    bind(1, this.paints)
    g.enable(2884)
    g.cullFace(1029)
    if (mode === 0 && !options.pick) {
      const { get, obj } = this.shadows
      g.useProgram(obj)
      g.bindFramebuffer(GL.frame, this.shadow.fb)
      g.viewport(0, 0, this.mapSize, this.mapSize)
      g.clear(GL.clearDepth)
      g.uniformMatrix4fv(get('vp'), false, this.lightVP.elements)
      g.uniform1i(get('art'), 4)
      g.uniform1i(get('paint'), 1)
      g.uniform1i(get('bones'), 0)
      g.enable(32823)
      g.polygonOffset(1.25, 1.4)
      g.drawElements(GL.triangles, this.count, GL.uint, 0)
      g.disable(32823)
    }
    const set = activeSet(p, shot),
      sky = skyColors(set).map(tint)
    {
      const { get, obj } = this.main
      g.useProgram(obj)
      g.bindFramebuffer(GL.frame, this.frame.fb)
      g.viewport(0, 0, w, h)
      g.clearColor(0, 0, 0, 0)
      g.clear(GL.clearColor | GL.clearDepth)
      g.uniformMatrix4fv(get('vp'), false, this.vp.elements)
      g.uniformMatrix4fv(get('lightVP'), false, this.lightVP.elements)
      g.uniform3f(get('eye'), cam.position.x, cam.position.y, cam.position.z)
      g.uniform3f(get('sun'), sun.x, sun.y, sun.z)
      g.uniform3f(get('lightTint'), ...tint(color))
      g.uniform3f(get('fogColor'), ...sky[1])
      g.uniform3f(get('lighting'), energy, ambient, haze)
      g.uniform1i(get('mode'), mode)
      if (mode === 1 && !options.pick) {
        let contacts = 0
        for (const actor of p.actors) {
          if (contacts === 12) break
          if (actor.kind === 'world' || actor.kind === 'art' || actor.parent) continue
          const offset = (this.scene.lookup.get(actor.id)! + 1) * 16
          const world = this.rig.world
          const width =
            visualWidth(actor.kind) * Math.hypot(world[offset], world[offset + 1], world[offset + 2])
          const height = world[offset + 13]
          if (width < 0.005 || height > 2.2 || height < -0.4) continue
          const radius = Math.min(0.91, 0.43 * width) / (1 + Math.max(0, height) * 0.29)
          g.uniform4f(
            get('contact[' + contacts + ']'),
            world[offset + 12],
            0.007,
            radius,
            Math.max(0.08, 1 - Math.abs(height) * 0.58),
          )
          contacts++
        }
        g.uniform1i(get('contactCount'), contacts)
      }
      g.uniform1i(get('style'), looks.indexOf(shot.look ?? p.look))
      g.uniform1i(get('pick'), options.pick || 0)
      g.uniform1i(get('selected'), options.selected ? (this.scene.lookup.get(options.selected) ?? -1) + 1 : 0)
      g.uniform1f(get('time'), t)
      g.uniform1f(get('texel'), 1 / this.mapSize)
      bind(1, this.paints)
      bind(2, this.shadow.depth!)
      bind(3, this.grain)
      g.uniform1i(get('art'), 4)
      g.uniform1i(get('paint'), 1)
      g.uniform1i(get('bones'), 0)
      g.uniform1i(get('paint'), 1)
      g.uniform1i(get('shadow'), 2)
      g.uniform1i(get('noiseMap'), 3)
      g.drawElements(GL.triangles, this.count, GL.uint, 0)
    }
    if (options.pick) return
    g.disable(2884)
    g.disable(GL.depthTest)
    g.bindFramebuffer(GL.frame, this.out?.fb ?? null)
    const { get, obj } = this.screen
    g.useProgram(obj)
    bind(0, this.frame.color!)
    bind(1, this.frame.depth!)
    bind(0, this.frame.color!)
    if (mode === 0 && options.quality !== false) {
      g.generateMipmap(GL.texture)
      g.texParameteri(GL.texture, 10241, 9987)
    } else g.texParameteri(GL.texture, 10241, GL.linear)
    g.uniform1i(get('frame'), 0)
    g.uniform1i(get('zmap'), 1)
    g.uniform1i(get('mode'), mode)
    g.uniform2f(get('px'), 1 / w, 1 / h)
    g.uniform3f(get('sky1'), ...sky[0])
    g.uniform3f(get('sky2'), ...sky[1])
    g.uniform4f(get('lens'), c[5], focus, c[6] * DEG, c[7])
    g.uniform3f(
      get('skyInfo'),
      -c[4] * DEG,
      options.transparent
        ? -1
        : ['Space', 'Moon'].includes(set)
          ? 1
          : set === 'Sunset'
            ? p.actors.some((a) => a.kind === 'sun' && !a.hidden && !shot.hidden.includes(a.id))
              ? 3
              : 2
            : 0,
      c[3],
    )
    g.uniform1f(get('time'), t)
    g.uniform1i(get('quality'), options.quality === false ? 0 : 1)
    g.drawArrays(GL.triangles, 0, 3)
  }
  caption(width: number, height: number, position: number, data?: Uint8Array) {
    const g = this.gl,
      { get, obj } = this.overlay
    g.useProgram(obj)
    g.activeTexture(33984)
    if (data) this.texture(width, height, 32856, GL.rgba, GL.byte, GL.linear, data, false, this.type)
    else g.bindTexture(GL.texture, this.type)
    g.uniform1i(get('layer'), 0)
    g.enable(3042)
    g.blendFuncSeparate(770, 771, 1, 771)
    g.viewport(
      Math.round((this.width - width) * 0.5),
      Math.round((1 - position) * this.height - height * 0.5),
      width,
      height,
    )
    g.drawArrays(GL.triangles, 0, 3)
    g.disable(3042)
  }
  hit(x: number, y: number, t: number, options: DrawOptions, rig = false) {
    const pixel = new Uint8Array(4)
    this.draw(t, { ...options, pick: rig ? 2 : 1 })
    this.gl.readPixels(x, y, 1, 1, GL.rgba, GL.byte, pixel)
    return this.scene.joints[pixel[0] + pixel[1] * 256 - 1]
  }
  dispose() {
    const g = this.gl
    this.drop(this.shadow)
    this.drop(this.frame)
    this.drop(this.out)
    for (const a of [this.main, this.shadows, this.screen, this.overlay]) g.deleteProgram(a.obj)
    for (const a of [this.bones, this.paints, this.grain, this.sheets, this.type]) g.deleteTexture(a)
    g.deleteBuffer(this.vbo)
    g.deleteBuffer(this.ebo)
    g.deleteVertexArray(this.vao)
  }
}
