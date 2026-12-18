import { ApiError } from '../errors.ts'

export const gpuUnavailableMessage = '이 컴퓨터에서는 3D 장면을 그릴 수 없어요. 그래픽 드라이버를 업데이트해 주세요.'

export function requireWebGL(available: boolean) {
  if (!available) throw new ApiError(503, 'gpu_unavailable', gpuUnavailableMessage)
}

// Serialized into the isolated compositor. Draw and read one WebGL2 frame:
// Three.js r187 requires WebGL2, so a WebGL1-only context is insufficient.
export function probeWebGLFrame(): boolean {
  let gl: WebGL2RenderingContext | null = null
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true })
    if (!gl) return false
    gl.clearColor(1, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const pixel = new Uint8Array(4)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    return !gl.isContextLost() && gl.getError() === gl.NO_ERROR &&
      pixel[0] === 255 && pixel[1] === 0 && pixel[2] === 0 && pixel[3] === 255
  } catch {
    return false
  } finally {
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
