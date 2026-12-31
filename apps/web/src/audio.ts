type Sound = 'woof' | 'yip' | 'spray' | 'meow' | 'howl'
let ctx: AudioContext | undefined
let muted = false
const bank = new Map<string, AudioBuffer>()
const recent = new Map<Sound, number>()
export function setMuted(value: boolean) {
  muted = value
  if (muted && ctx?.state === 'running') void ctx.suspend()
  else if (!muted) unlock()
}
export function unlock() {
  if (muted) return
  if (!ctx && window.AudioContext) {
    try {
      ctx = new AudioContext()
    } catch {
      return
    }
    for (const name of ['woof', 'yip', 'spray', 'meow', 'howl']) {
      fetch('/audio/' + name + '.wav')
        .then((r) => r.arrayBuffer())
        .then((b) => ctx?.decodeAudioData(b))
        .then((data) => {
          if (data) bank.set(name, data)
        })
        .catch(() => {})
    }
  }
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => {})
}
export function sound(name: Sound, volume = 0.21) {
  if (muted || !ctx || ctx.state !== 'running') return
  const sample = bank.get(name)
  if (!sample || ctx.currentTime - (recent.get(name) ?? -10) < 0.5) return
  recent.set(name, ctx.currentTime)
  const source = ctx.createBufferSource(),
    node = ctx.createGain()
  node.gain.value = volume
  source.buffer = sample
  source.connect(node).connect(ctx.destination)
  source.start()
}
export function click(tone = 'tap') {
  if (!ctx || muted || ctx.state !== 'running') return
  const wave = ctx.createOscillator(),
    node = ctx.createGain(),
    now = ctx.currentTime
  const start = tone === 'bad' ? 244 : tone === 'good' ? 520 : 660
  wave.type = 'sine'
  wave.frequency.setValueAtTime(start, now)
  wave.frequency.exponentialRampToValueAtTime(tone === 'good' ? 980 : start * 0.53, now + 0.071)
  node.gain.setValueAtTime(0.001, now)
  node.gain.exponentialRampToValueAtTime(0.082, now + 0.006)
  node.gain.exponentialRampToValueAtTime(0.001, now + 0.088)
  wave.connect(node).connect(ctx.destination)
  wave.start()
  wave.stop(now + 0.09)
}
