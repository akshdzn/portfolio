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
    prevX: number
    dragVx: number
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

    // Web Audio setup for low-latency, overlapping bounce SFX with pitch & volume randomization
    let audioCtx: AudioContext | null = null
    let bounceBuffer: AudioBuffer | null = null
    let dryGain: GainNode | null = null
    let wetGain: GainNode | null = null
    let reverbNode: ConvolverNode | null = null
    let lastBounceSoundAt = 0
    let disposed = false
    const BOUNCE_SOUND_MIN_SPEED = 160
    const BOUNCE_SOUND_MAX_SPEED = 1400
    const BOUNCE_SOUND_COOLDOWN_MS = 35

    const createReverbImpulse = (
      ctx: AudioContext,
      duration = 1.4,
      decay = 2.8,
    ) => {
      const length = Math.floor(ctx.sampleRate * duration)
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch)
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay)
        }
      }
      return impulse
    }

    const ensureAudioLoaded = () => {
      if (disposed || audioCtx) return
      const AudioContextCtor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioContextCtor) return

      audioCtx = new AudioContextCtor()

      dryGain = audioCtx.createGain()
      dryGain.gain.value = 0.72
      dryGain.connect(audioCtx.destination)

      reverbNode = audioCtx.createConvolver()
      reverbNode.buffer = createReverbImpulse(audioCtx)

      wetGain = audioCtx.createGain()
      wetGain.gain.value = 0.38
      reverbNode.connect(wetGain)
      wetGain.connect(audioCtx.destination)

      fetch(`${import.meta.env.BASE_URL}bounce.mp3`)
        .then((res) => {
          if (!res.ok) throw new Error(`Failed to load bounce.mp3: ${res.status}`)
          return res.arrayBuffer()
        })
        .then((data) => {
          if (disposed || !audioCtx) return
          return audioCtx.decodeAudioData(data)
        })
        .then((decoded) => {
          if (!disposed && decoded) bounceBuffer = decoded
        })
        .catch(() => {
          // Ignore audio load/decode failures silently
        })
    }

    const unlockAudio = () => {
      ensureAudioLoaded()
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {})
      }
    }

    const playBounceSound = (impactSpeed: number, x: number, vx = 0) => {
      if (reducedMotion || impactSpeed < BOUNCE_SOUND_MIN_SPEED) return
      if (!audioCtx || !bounceBuffer || !dryGain || !reverbNode || audioCtx.state !== 'running') {
        return
      }

      const now = performance.now()
      if (now - lastBounceSoundAt < BOUNCE_SOUND_COOLDOWN_MS) return
      lastBounceSoundAt = now

      const source = audioCtx.createBufferSource()
      const gain = audioCtx.createGain()

      source.buffer = bounceBuffer
      // Randomize pitch (playbackRate) and scale volume softly with velocity curve
      source.playbackRate.value = 0.78 + Math.random() * 0.44
      const normalizedVelocity = Math.min(
        1,
        Math.max(
          0,
          (impactSpeed - BOUNCE_SOUND_MIN_SPEED) /
            (BOUNCE_SOUND_MAX_SPEED - BOUNCE_SOUND_MIN_SPEED),
        ),
      )
      const curvedVelocity = Math.pow(normalizedVelocity, 1.8)
      const velocityVolume = curvedVelocity * 0.42
      gain.gain.value = Math.min(0.5, velocityVolume * (0.9 + Math.random() * 0.2))

      source.connect(gain)

      if (typeof audioCtx.createStereoPanner === 'function') {
        const panner = audioCtx.createStereoPanner()
        const posPan = boundsWidth > 0 ? (x / boundsWidth) * 2 - 1 : 0
        // Blend horizontal stage position with a subtle bias toward the incoming direction
        const originBias = -Math.max(-1, Math.min(1, vx / 1200)) * 0.22
        panner.pan.value = Math.max(-1, Math.min(1, posPan * 0.85 + originBias))
        gain.connect(panner)
        panner.connect(dryGain)
        panner.connect(reverbNode)
      } else {
        gain.connect(dryGain)
        gain.connect(reverbNode)
      }

      source.start()
    }

    ensureAudioLoaded()
    window.addEventListener('pointerdown', unlockAudio, { passive: true })
    window.addEventListener('keydown', unlockAudio, { passive: true })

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
        prevX: x,
        dragVx: 0,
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
          unlockAudio()
          gsap.killTweensOf(body.el)
          body.dragging = true
          body.resting = false
          body.vx = 0
          body.vy = 0
          body.vr = 0
          body.prevX = body.x
          body.dragVx = 0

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
          body.vr = Math.max(-540, Math.min(540, body.vr * 0.55 + body.vx * 0.35))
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

          playBounceSound(
            Math.abs(velAlongNormal),
            (a.x + b.x) / 2,
            (a.vx + b.vx) / 2,
          )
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
        if (!active[i]) continue

        if (body.dragging) {
          // Simulate weighted pendulum tilt while dragging
          const instVx = dt > 0 ? (body.x - body.prevX) / dt : 0
          body.prevX = body.x
          const clampedVx = Math.max(-2000, Math.min(2000, instVx))
          body.dragVx += (clampedVx - body.dragVx) * Math.min(1, dt * 16)

          // Hanging weight lags behind horizontal movement, creating a clockwise tilt moving right
          const targetAngle = Math.max(-34, Math.min(34, body.dragVx * 0.035))
          const springK = 140
          const damping = 10
          const angularAccel =
            (targetAngle - body.rotation) * springK - body.vr * damping
          body.vr += angularAccel * dt
          body.rotation += body.vr * dt

          body.setRotation(body.rotation)
          body.setTooltipRotation?.(-body.rotation)
          continue
        }

        if (body.resting) continue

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
          const impactSpeed = Math.abs(body.vx)
          const incomingVx = body.vx
          body.x = body.radius
          body.vx = impactSpeed * bounce
          body.vr = body.vy * 0.2
          playBounceSound(impactSpeed, body.x, incomingVx)
        }

        // Right wall
        if (body.x > boundsWidth - body.radius) {
          const impactSpeed = Math.abs(body.vx)
          const incomingVx = body.vx
          body.x = boundsWidth - body.radius
          body.vx = -impactSpeed * bounce
          body.vr = -body.vy * 0.2
          playBounceSound(impactSpeed, body.x, incomingVx)
        }

        // Ceiling
        if (body.y < ceilingY && body.vy < 0) {
          const impactSpeed = Math.abs(body.vy)
          body.y = ceilingY
          body.vy = impactSpeed * bounce
          playBounceSound(impactSpeed, body.x, body.vx)
        }

        // Floor
        if (body.y >= floorY) {
          body.y = floorY
          if (Math.abs(body.vy) > 45) {
            const impactSpeed = Math.abs(body.vy)
            body.vy = -impactSpeed * bounce
            body.vr *= 0.85
            playBounceSound(impactSpeed, body.x, body.vx)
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
      disposed = true
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
      if (audioCtx) {
        audioCtx.close().catch(() => {})
        audioCtx = null
        dryGain = null
        wetGain = null
        reverbNode = null
      }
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
