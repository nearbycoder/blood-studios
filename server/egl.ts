/**
 * Small GLES 3 adapter for the same draw calls and GLSL that run in WebGL 2.
 * A surfaceless context keeps export independent of Chrome, X11 and Wayland.
 */
import koffi from 'koffi'

export function createEGL() {
  const egl = koffi.load('libEGL.so.1'),
    gl = koffi.load('libGLESv2.so.2')
  const display = egl.func('void *eglGetPlatformDisplay(unsigned int, void *, void *)')(0x31dd, null, null)
  if (!display || !egl.func('int eglInitialize(void *, void *, void *)')(display, null, null))
    throw Error('EGL could not initialize. Install Mesa EGL with a render device or llvmpipe.')
  const cfg = [null],
    count = [0]
  const config = new Int32Array([0x3033, 1, 0x3040, 64, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3021, 8, 0x3038])
  egl.func('int eglChooseConfig(void *, const int *, _Out_ void **, int, _Out_ int *)')(
    display,
    config,
    cfg,
    1,
    count,
  )
  if (!count[0]) throw Error('No OpenGL ES 3 configuration.')
  const ctx = egl.func('void *eglCreateContext(void *, void *, void *, const int *)')(
    display,
    cfg[0],
    null,
    [0x3098, 3, 0x3038],
  )
  const makeCurrent = egl.func('int eglMakeCurrent(void *, void *, void *, void *)')
  if (!ctx || !makeCurrent(display, null, null, ctx)) throw Error('Failed to bind EGL context.')
  type Args = (...args: any[]) => any
  const api: Record<string, Args> = {}
  const bind = (sig: string) => {
    const fn = gl.func(sig)
    const name = sig.match(/gl(\w+)\(/)![1]
    api[name[0].toLowerCase() + name.slice(1)] = fn
    return fn
  }
  for (const signature of [
    'uint glGetError()',
    'uint glCreateShader(uint)',
    'uint glCreateProgram()',
    'void glCompileShader(uint)',
    'void glAttachShader(uint,uint)',
    'void glLinkProgram(uint)',
    'void glDeleteShader(uint)',
    'void glDeleteProgram(uint)',
    'void glUseProgram(uint)',
    'int glGetUniformLocation(uint,const char*)',
    'void glUniform1i(int,int)',
    'void glUniform1f(int,float)',
    'void glUniform2f(int,float,float)',
    'void glUniform3f(int,float,float,float)',
    'void glUniform4f(int,float,float,float,float)',
    'void glGenerateMipmap(uint)',
    'void glViewport(int,int,int,int)',
    'void glClearColor(float,float,float,float)',
    'void glClear(uint)',
    'void glEnable(uint)',
    'void glDisable(uint)',
    'void glDepthFunc(uint)',
    'void glDepthMask(bool)',
    'void glCullFace(uint)',
    'void glPolygonOffset(float,float)',
    'void glEnableVertexAttribArray(uint)',
    'void glBindVertexArray(uint)',
    'void glActiveTexture(uint)',
    'void glBindTexture(uint,uint)',
    'void glBindBuffer(uint,uint)',
    'void glBindFramebuffer(uint,uint)',
    'void glTexParameteri(uint,uint,int)',
    'void glTexImage2D(uint,int,int,int,int,int,uint,uint,const void*)',
    'void glTexImage3D(uint,int,int,int,int,int,int,uint,uint,const void*)',
    'void glTexSubImage2D(uint,int,int,int,int,int,uint,uint,const void*)',
    'void glFramebufferTexture2D(uint,uint,uint,uint,int)',
    'uint glCheckFramebufferStatus(uint)',
    'void glDrawArrays(uint,int,int)',
    'void glReadBuffer(uint)',
    'void glPixelStorei(uint,int)',
    'void glReadPixels(int,int,int,int,uint,uint,void*)',
    'void glFlush()',
    'void glFinish()',
    'void glBlendFunc(uint,uint)',
    'void glBlendFuncSeparate(uint,uint,uint,uint)',
  ])
    bind(signature)
  for (const thing of ['Texture', 'Framebuffer', 'Buffer', 'VertexArray']) {
    const create = gl.func('void glGen' + thing + 's(int,_Out_ uint*)')
    const remove = gl.func('void glDelete' + thing + 's(int,const uint*)')
    api['create' + thing] = () => {
      const out = [0]
      create(1, out)
      return out[0]
    }
    api['delete' + thing] = (v: number) => {
      if (v) remove(1, [v])
    }
  }
  for (const kind of ['Shader', 'Program']) {
    const get = gl.func('void glGet' + kind + 'iv(uint,uint,_Out_ int*)')
    const info = gl.func('void glGet' + kind + 'InfoLog(uint,int,void*,void*)')
    api['get' + kind + 'Parameter'] = (v: number, key: number) => {
      const out = [0]
      get(v, key, out)
      return out[0]
    }
    api['get' + kind + 'InfoLog'] = (v: number) => {
      const out = Buffer.alloc(4096)
      info(v, out.length, null, out)
      return out.toString().split('\0')[0]
    }
  }
  const source = gl.func('void glShaderSource(uint,int,const char **,const int*)')
  const data = gl.func('void glBufferData(uint,intptr_t,const void*,uint)')
  const matrix = gl.func('void glUniformMatrix4fv(int,int,bool,const float*)')
  const attr = gl.func('void glVertexAttribPointer(uint,int,uint,bool,int,intptr_t)')
  const draw = gl.func('void glDrawElements(uint,int,uint,intptr_t)')
  const buffers = gl.func('void glDrawBuffers(int,const uint*)')
  api.shaderSource = (v: number, s: string) => source(v, 1, [s], null)
  api.bufferData = (target: number, v: Uint8Array | number, usage: number) =>
    data(target, typeof v === 'number' ? v : v.byteLength, typeof v === 'number' ? null : v, usage)
  api.vertexAttribPointer = (...a) => attr(...a)
  api.drawElements = (...a) => draw(...a)
  api.drawBuffers = (v: number[]) => buffers(v.length, v)
  api.uniformMatrix4fv = (u: number, t: boolean, v: number[]) => matrix(u, 1, t, v)
  const renderer = gl.func('const char *glGetString(uint)')(0x1f01) as string
  const readOffset = gl.func('void glReadPixels(int,int,int,int,uint,uint,intptr_t)')
  const map = gl.func('void *glMapBufferRange(uint,intptr_t,intptr_t,uint)')
  const unmap = gl.func('bool glUnmapBuffer(uint)')
  const pbo = 0x88eb
  const slots: number[] = []
  let seq = 0,
    read = 0
  return {
    gl: api as unknown as WebGL2RenderingContext,
    renderer,
    enqueue(w: number, h: number) {
      const index = seq % 3
      if (!slots[index]) {
        slots[index] = api.createBuffer()
        api.bindBuffer(pbo, slots[index])
        data(pbo, w * h * 4, null, 0x88e1)
      } else api.bindBuffer(pbo, slots[index])
      readOffset(0, 0, w, h, 0x1908, 0x1401, 0)
      api.bindBuffer(pbo, 0)
      api.flush()
      seq++
    },
    retrieve(bytes: number) {
      if (read === seq) throw Error('Readback queue is empty')
      api.bindBuffer(pbo, slots[read++ % 3])
      const ptr = map(pbo, 0, bytes, 1)
      if (!ptr) throw Error('Could not map render buffer.')
      const copy = Buffer.from(new Uint8Array(koffi.view(ptr, bytes)))
      unmap(pbo)
      api.bindBuffer(pbo, 0)
      return copy
    },
    close() {
      slots.forEach((s) => api.deleteBuffer(s))
      makeCurrent(display, null, null, null)
      egl.func('int eglDestroyContext(void *,void *)')(display, ctx)
      egl.func('int eglTerminate(void *)')(display)
    },
  }
}
