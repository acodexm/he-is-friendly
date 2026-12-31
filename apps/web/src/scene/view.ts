import * as T from 'three'
import { Kit } from './sculpt'
import { Board, type Highlight } from './board'
import type { Frame } from '@friendly/protocol'
import { makeMenu } from './menu'

export class View {
  readonly kit = new Kit()
  readonly renderer: T.WebGLRenderer
  readonly menu = makeMenu(this.kit)
  board?: Board
  private painter: CanvasRenderingContext2D
  private costs: number[] = []
  private lastResize = 0
  reduced = false
  width = 1
  height = 1
  private raf = 0
  private observer: ResizeObserver
  private last = 0
  private dpr = Math.min(window.devicePixelRatio || 1, 1.8)
  constructor(
    public canvas: HTMLCanvasElement,
    private overlay: HTMLCanvasElement,
  ) {
    this.painter = overlay.getContext('2d')!
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.outputColorSpace = T.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.observer = new ResizeObserver(this.resize)
    this.observer.observe(canvas)
    this.resize()
    this.draw(0)
  }
  show(frame: Frame | null, highlight: Highlight) {
    if (!frame) {
      if (this.board) {
        this.board.dispose()
        this.board = undefined
        this.overlay.hidden = true
      }
      return
    }
    if (
      !this.board ||
      this.board.frame.match.seed !== frame.match.seed ||
      this.board.map.side !== frame.side ||
      this.board.map.n !== frame.match.players.length
    ) {
      this.board?.dispose()
      this.overlay.hidden = false
      this.board = new Board(frame)
      this.board.map.resize(this.width, this.height)
    } else this.board.update(frame)
    this.board.focus = highlight
    if (highlight.building && !this.board.map.building) this.board.map.forBuild()
    if (!highlight.building && this.board.map.building) this.board.map.unbuild()
  }
  resize = () => {
    this.width = this.canvas.clientWidth || 1
    this.height = this.canvas.clientHeight || 1
    this.overlay.width = Math.round(this.width * Math.min(2, window.devicePixelRatio))
    this.overlay.height = Math.round(this.height * Math.min(2, window.devicePixelRatio))
    this.painter.setTransform(
      this.overlay.width / this.width,
      0,
      0,
      this.overlay.height / this.height,
      0,
      0,
    )
    this.board?.map.resize(this.width, this.height)
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.width, this.height, false)
    this.menu.resize(this.width, this.height)
    this.last = -100
  }
  private draw = (ms: number) => {
    this.raf = requestAnimationFrame(this.draw)
    if (document.hidden || ms - this.last < (this.reduced ? 100 : 1000 / 60 - 1.6)) return
    const delta = ms - this.last
    this.last = ms
    if (!this.reduced && delta < 250 && ms - this.lastResize > 4000) {
      this.costs.push(delta)
      if (this.costs.length >= 100) {
        const average = this.costs.reduce((a, b) => a + b, 0) / this.costs.length
        this.costs = []
        if (average > 36 && this.dpr > 0.79) {
          this.dpr = Math.max(0.78, this.dpr * 0.76)
          this.lastResize = ms
          this.resize()
        }
      }
    }
    if (this.board) {
      this.renderer.shadowMap.enabled = false
      this.board.draw(this.renderer, this.painter, ms, this.reduced)
      return
    }
    this.renderer.shadowMap.enabled = this.dpr >= 0.95
    this.menu.animate(ms / 1000, this.reduced)
    this.menu.renderBackdrop(this.renderer)
    this.renderer.render(this.menu.scene, this.menu.camera)
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.menu.sun.shadow.dispose()
    this.menu.dispose()
    this.board?.dispose()
    this.kit.dispose()
    this.renderer.dispose()
  }
}
