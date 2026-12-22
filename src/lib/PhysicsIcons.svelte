<script lang="ts">
  import gsap from 'gsap'
  import { Draggable } from 'gsap/Draggable'
  import { InertiaPlugin } from 'gsap/InertiaPlugin'
  import { Physics2DPlugin } from 'gsap/Physics2DPlugin'
  import Tooltip from './Tooltip.svelte'

  gsap.registerPlugin(Draggable, InertiaPlugin, Physics2DPlugin)

  export interface PhysicsIcon {
    src: string
    name: string
  }

  interface Props {
    icons?: PhysicsIcon[]
    iconSize?: number
    scale?: number
    gravity?: number
    bounce?: number
    friction?: number
    height?: number
  }

  let {
    icons = [],
    iconSize = 84,
    scale = 1,
    gravity = 1600,
    bounce = 0.58,
    friction = 0.985,
    height = 220,
  }: Props = $props()

  let stageEl: HTMLDivElement | undefined = $state()

  interface Body {
    el: HTMLDivElement
    x: number
    y: number
    vx: number
    vy: number
    rotation: number
    vr: number
    radius: number
    dragging: boolean
    resting: boolean
    setX: (v: number) => void
    setY: (v: number) => void
    setRotation: (v: number) => void
    setTooltipRotation: ((v: number) => void) | null
    pointerDownX: number
    pointerDownY: number
  }

  $effect(() => {
    const stage = stageEl
    const iconList = icons
    if (!stage || iconList.length === 0) return

    const elements = Array.from(
      stage.querySelectorAll<HTMLDivElement>('.physics-icon'),
    )
    if (elements.length === 0) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    let boundsWidth = stage.clientWidth || window.innerWidth
    let boundsHeight = stage.clientHeight || height

    const getStageTopInViewport = () => stage.getBoundingClientRect().top

    const effectiveSize = iconSize * scale
    const radius = effectiveSize / 2
    const draggables: Draggable[] = []

    const bodies: Body[] = elements.map((el, index) => {
      const spread = Math.min(
        boundsWidth * 0.65,
        iconList.length * effectiveSize * 1.9,
      )
      const startCenter = boundsWidth / 2
      const slotOffset =
        iconList.length === 1
          ? 0
          : (index / (iconList.length - 1) - 0.5) * spread

      const x = Math.max(
        radius,
        Math.min(boundsWidth - radius, startCenter + slotOffset),
      )
      const floorY = Math.max(radius, boundsHeight - radius - 8)
      const spawnTop = Math.min(-180, -getStageTopInViewport() - radius)
      const y = reducedMotion ? floorY : spawnTop - index * 48 - Math.random() * 40
      const rotation = reducedMotion ? (index % 2 === 0 ? -6 : 6) : Math.random() * 40 - 20

      const setX = gsap.quickSetter(el, 'x', 'px') as (v: number) => void
      const setY = gsap.quickSetter(el, 'y', 'px') as (v: number) => void
      const setRotation = gsap.quickSetter(el, 'rotation', 'deg') as (
        v: number,
      ) => void
      const tooltipOrbit = el.querySelector<HTMLSpanElement>('.tooltip-orbit')
      const setTooltipRotation = tooltipOrbit
        ? (gsap.quickSetter(tooltipOrbit, 'rotation', 'deg') as (
            v: number,
          ) => void)
        : null

      gsap.set(el, {
        x: x - radius,
        y: y - radius,
        rotation,
        width: effectiveSize,
        height: effectiveSize,
      })
      if (tooltipOrbit) {
        gsap.set(tooltipOrbit, { rotation: -rotation })
      }

      return {
        el,
        x,
        y,
        vx: reducedMotion ? 0 : (Math.random() - 0.5) * 420,
        vy: reducedMotion ? 0 : 120 + Math.random() * 140,
        rotation,
        vr: reducedMotion ? 0 : (Math.random() - 0.5) * 320,
        radius,
        dragging: false,
        resting: reducedMotion,
        setX,
        setY,
        setRotation,
        setTooltipRotation,
        pointerDownX: 0,
        pointerDownY: 0,
      }
    })

    const syncBodyToDom = (body: Body) => {
      body.setX(body.x - body.radius)
      body.setY(body.y - body.radius)
      body.setRotation(body.rotation)
      body.setTooltipRotation?.(-body.rotation)
    }

    // Track pointer velocity via InertiaPlugin
    bodies.forEach((body) => {
      InertiaPlugin.track(body.el, 'x,y')

      const [draggable] = Draggable.create(body.el, {
        type: 'x,y',
        cursor: 'grab',
        activeCursor: 'grabbing',
        allowContextMenu: true,
        onPress(e: PointerEvent | MouseEvent | TouchEvent) {
          gsap.killTweensOf(body.el)
          body.dragging = true
          body.resting = false
          body.vx = 0
          body.vy = 0
          body.vr = 0

          const pt = 'touches' in e ? e.touches[0] : e
          body.pointerDownX = pt?.clientX ?? 0
          body.pointerDownY = pt?.clientY ?? 0

          gsap.set(body.el, { zIndex: 10 })
        },
        onDrag() {
          const propX = Number(gsap.getProperty(body.el, 'x'))
          const propY = Number(gsap.getProperty(body.el, 'y'))
          body.x = propX + body.radius
          body.y = propY + body.radius
        },
        onRelease(e: PointerEvent | MouseEvent | TouchEvent) {
          body.dragging = false
          gsap.set(body.el, { clearProps: 'zIndex' })

          const pt = 'changedTouches' in e ? e.changedTouches[0] : e
          const dx = (pt?.clientX ?? 0) - body.pointerDownX
          const dy = (pt?.clientY ?? 0) - body.pointerDownY
          const isClick = Math.hypot(dx, dy) < 6

          if (isClick) {
            // Playful upward hop on click/tap
            body.vx = (Math.random() - 0.5) * 380
            body.vy = -(520 + Math.random() * 240)
            body.vr = (Math.random() - 0.5) * 420
            body.resting = false
            return
          }

          const velX = InertiaPlugin.getVelocity(body.el, 'x')
          const velY = InertiaPlugin.getVelocity(body.el, 'y')

          body.vx = Number.isFinite(velX) ? Math.max(-1800, Math.min(1800, velX)) : 0
          body.vy = Number.isFinite(velY) ? Math.max(-1800, Math.min(1800, velY)) : 0
          body.vr = Math.max(-540, Math.min(540, body.vx * 0.45))
          body.resting = false
        },
      })

      draggables.push(draggable)
    })

    // Initial staggered toss-in using GSAP delayed calls (and Physics2D feel)
    const active = bodies.map(() => reducedMotion)
    const tossTweens: gsap.core.Tween[] = []

    if (!reducedMotion) {
      bodies.forEach((body, index) => {
        const tween = gsap.delayedCall(index * 0.11, () => {
          active[index] = true
          // Small horizontal impulse on entry
          body.vx = (Math.random() - 0.5) * 360
          body.vy = 80 + Math.random() * 140
          body.vr = (Math.random() - 0.5) * 360
        })
        tossTweens.push(tween)
      })
    }

    const resolveCollisions = () => {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i]
          const b = bodies[j]
          if (!active[i] || !active[j]) continue

          const dx = b.x - a.x
          const dy = b.y - a.y
          const dist = Math.hypot(dx, dy)
          const minDist = a.radius + b.radius

          if (dist === 0 || dist >= minDist) continue

          const nx = dx / dist
          const ny = dy / dist
          const overlap = minDist - dist

          if (!a.dragging && !b.dragging) {
            a.x -= nx * (overlap / 2)
            a.y -= ny * (overlap / 2)
            b.x += nx * (overlap / 2)
            b.y += ny * (overlap / 2)
          } else if (a.dragging && !b.dragging) {
            b.x += nx * overlap
            b.y += ny * overlap
            b.resting = false
          } else if (!a.dragging && b.dragging) {
            a.x -= nx * overlap
            a.y -= ny * overlap
            a.resting = false
          }

          const rvx = b.vx - a.vx
          const rvy = b.vy - a.vy
          const velAlongNormal = rvx * nx + rvy * ny

          if (velAlongNormal > 0) continue

          const impulse = (-(1 + bounce * 0.85) * velAlongNormal) / 2
          if (!a.dragging) {
            a.vx -= impulse * nx
            a.vy -= impulse * ny
            a.vr += impulse * nx * 0.25
            a.resting = false
          }
          if (!b.dragging) {
            b.vx += impulse * nx
            b.vy += impulse * ny
            b.vr -= impulse * nx * 0.25
            b.resting = false
          }
        }
      }
    }

    const tick = (_time: number, deltaTimeMs: number) => {
      const dt = Math.min(deltaTimeMs / 1000, 0.032)
      const floorY = boundsHeight - radius - 8
      const stageTopInDoc = stage.getBoundingClientRect().top + window.scrollY
      const ceilingY = radius - stageTopInDoc

      for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i]
        if (!active[i] || body.dragging || body.resting) continue

        body.vy += gravity * dt
        body.x += body.vx * dt
        body.y += body.vy * dt
        body.rotation += body.vr * dt

        // Slight air drag
        const airDrag = Math.pow(0.995, dt * 60)
        body.vx *= airDrag
        body.vr *= airDrag

        // Left wall
        if (body.x < body.radius) {
          body.x = body.radius
          body.vx = Math.abs(body.vx) * bounce
          body.vr = body.vy * 0.2
        }

        // Right wall
        if (body.x > boundsWidth - body.radius) {
          body.x = boundsWidth - body.radius
          body.vx = -Math.abs(body.vx) * bounce
          body.vr = -body.vy * 0.2
        }

        // Ceiling
        if (body.y < ceilingY && body.vy < 0) {
          body.y = ceilingY
          body.vy = Math.abs(body.vy) * bounce
        }

        // Floor
        if (body.y >= floorY) {
          body.y = floorY
          if (Math.abs(body.vy) > 45) {
            body.vy = -Math.abs(body.vy) * bounce
            body.vr *= 0.85
          } else {
            body.vy = 0
          }
          body.vx *= Math.pow(friction * 0.92, dt * 60)
          body.vr = body.vx * 0.85

          if (Math.abs(body.vx) < 4 && Math.abs(body.vy) < 4) {
            body.vx = 0
            body.vy = 0
            body.vr = 0
            body.resting = true
          }
        }
      }

      resolveCollisions()

      for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i]
        if (!active[i] || body.dragging) continue
        if (body.x < body.radius) body.x = body.radius
        if (body.x > boundsWidth - body.radius) body.x = boundsWidth - body.radius
        if (body.y > floorY) body.y = floorY
        syncBodyToDom(body)
      }
    }

    gsap.ticker.add(tick)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      boundsWidth = entry.contentRect.width
      boundsHeight = entry.contentRect.height
      const floorY = Math.max(radius, boundsHeight - radius - 8)

      bodies.forEach((body) => {
        if (body.x > boundsWidth - body.radius) {
          body.x = Math.max(body.radius, boundsWidth - body.radius)
        }
        if (body.y > floorY) {
          body.y = floorY
        }
        if (!body.dragging) {
          body.resting = false
          syncBodyToDom(body)
        }
      })
    })
    resizeObserver.observe(stage)

    return () => {
      gsap.ticker.remove(tick)
      resizeObserver.disconnect()
      tossTweens.forEach((t) => t.kill())
      draggables.forEach((d) => d.kill())
      bodies.forEach((b) => {
        InertiaPlugin.untrack(b.el)
        gsap.killTweensOf(b.el)
      })
    }
  })
</script>

{#if icons.length > 0}
  <div
    bind:this={stageEl}
    class="physics-stage"
    style:height="{height}px"
    aria-hidden="true"
  >
    {#each icons as icon, index (`${icon.src}-${index}`)}
      <div class="physics-icon tooltip-trigger" role="presentation">
        <img src={icon.src} alt={icon.name} draggable="false" />
        <span class="tooltip-orbit" aria-hidden="true">
          <span class="tooltip-slot">
            <Tooltip LinkText={icon.name} />
          </span>
        </span>
      </div>
    {/each}
  </div>
{/if}

<style>
  .physics-stage {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    overflow: visible;
    pointer-events: none;
    z-index: 5;
  }

  .physics-icon {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: auto;
    user-select: none;
    -webkit-user-select: none;
    touch-action: none;
    cursor: grab;
    will-change: transform;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .physics-icon:hover {
    z-index: 20;
  }

  .physics-icon:active {
    cursor: grabbing;
  }

  .tooltip-orbit {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  .tooltip-slot {
    position: absolute;
    bottom: calc(100% + 10px);
    left: 50%;
    transform: translateX(-50%) translateY(4px);
    opacity: 0;
    pointer-events: none;
    z-index: 20;
    transition:
      opacity 150ms ease,
      transform 150ms ease;
  }

  .tooltip-trigger:hover .tooltip-slot {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }

  .physics-icon:active .tooltip-slot {
    opacity: 0;
  }

  .physics-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    pointer-events: none;
    user-select: none;
    -webkit-user-drag: none;
  }
</style>
