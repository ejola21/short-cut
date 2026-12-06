const { open } = require('node:fs/promises')

const width = 540
const height = 360
const fps = 30

async function generate(path, count) {
  const output = await open(path, 'w')
  try {
    for (let index = 0; index < count; index++) {
      const rgb = Buffer.alloc(width * height * 3)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const light = Math.max(0.2, 1 - ((x - 85) ** 2 + (y - 42) ** 2) / 300000)
          const pixel = (y * width + x) * 3
          rgb[pixel] = 58 + 53 * light
          rgb[pixel + 1] = 72 + 50 * light
          rgb[pixel + 2] = 92 + 52 * light
        }
      }
      const cx = 276 + Math.round(34 * Math.sin(index / fps * 1.3))
      const cy = 150 + Math.round(8 * Math.sin(index / fps * 2))
      function ellipse(dx, dy, rx, ry, red, green, blue) {
        const left = cx + dx
        const top = cy + dy
        for (let y = Math.max(0, top - ry); y <= Math.min(height - 1, top + ry); y++) {
          for (let x = Math.max(0, left - rx); x <= Math.min(width - 1, left + rx); x++) {
            const radius = ((x - left) / rx) ** 2 + ((y - top) / ry) ** 2
            if (radius > 1) continue
            const pixel = (y * width + x) * 3
            rgb[pixel] = red
            rgb[pixel + 1] = green
            rgb[pixel + 2] = blue
          }
        }
      }
      ellipse(0, 183, 177, 102, 42, 73, 97)
      ellipse(0, 91, 42, 30, 172, 107, 79)
      ellipse(0, -38, 82, 66, 44, 34, 33)
      ellipse(-68, 18, 14, 23, 184, 112, 81)
      ellipse(68, 18, 14, 23, 170, 104, 79)
      ellipse(0, 4, 68, 82, 221, 157, 128)
      ellipse(-25, -55, 52, 24, 52, 39, 37)
      for (const eye of [-29, 29]) {
        ellipse(eye, -22, 19, 3, 78, 47, 37)
        ellipse(eye, -3, 17, 8, 248, 229, 213)
        ellipse(eye + 2, -4, 6, 6, 45, 36, 32)
        ellipse(eye + 1, -6, 2, 2, 250, 231, 208)
      }
      ellipse(2, 18, 9, 12, 203, 137, 109)
      const spread = 4 + Math.round(8 * Math.abs(Math.sin(index / fps * 12)))
      ellipse(0, 50, 26, 6 + spread, 162, 75, 74)
      ellipse(0, 50, 21, spread, 71, 35, 39)
      ellipse(0, 47, 15, 2, 248, 225, 209)
      await output.write(rgb)
    }
  } finally {
    await output.close()
  }
}

module.exports = { generate, width, height, fps }
