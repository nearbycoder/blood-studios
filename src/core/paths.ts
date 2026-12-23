// Both the browser and server use this restricted, absolute SVG path grammar.
// A project stores coordinates, never SVG elements, URLs or executable markup.
const arity = { M: 2, L: 2, Q: 4, C: 6, Z: 0 }
type Command = keyof typeof arity
export function tracePath(d: string, ctx?: CanvasRenderingContext2D) {
  if (d.length > 60000 || !d.trimStart().startsWith('M')) return false
  const token = /[+\-]?(?:\d+\.?\d*|\.\d+)/gy
  let cursor = 0,
    count = 0,
    command: Command = 'M'
  while (cursor < d.length) {
    if (/\s/.test(d[cursor])) {
      cursor++
      continue
    }
    if (++count > 24000) return false
    const explicit = Object.hasOwn(arity, d[cursor])
    if (explicit) command = d[cursor++] as Command
    else if (command === 'Z') return false
    const args: number[] = []
    for (let i = 0; i < arity[command]; i++) {
      while (/\s/.test(d[cursor])) cursor++
      if ((i !== 0 || !explicit) && d[cursor] === ',') {
        cursor++
        while (/\s/.test(d[cursor])) cursor++
      }
      token.lastIndex = cursor
      const t = token.exec(d)
      if (!t) return false
      const v = Number(t[0])
      if (!Number.isFinite(v) || Math.abs(v) > 100000) return false
      args.push(v)
      cursor = token.lastIndex
    }
    switch (command) {
      case 'M':
        ctx?.moveTo(args[0], args[1])
        command = 'L'
        break
      case 'L':
        ctx?.lineTo(args[0], args[1])
        break
      case 'Q':
        ctx?.quadraticCurveTo(args[0], args[1], args[2], args[3])
        break
      case 'C':
        ctx?.bezierCurveTo(args[0], args[1], args[2], args[3], args[4], args[5])
        break
      case 'Z':
        ctx?.closePath()
        break
    }
  }
  return true
}
