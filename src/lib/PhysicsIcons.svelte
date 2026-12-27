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
    cornerRadius: number
    innerHalf: number
    dragging: boolean
    resting: boolean
    setX: (v: number) => void
    setY: (v: number) => void
    setRotation: (v: number) => void
    setTooltipRotation: ((v: number) => void) | null
    pointerDownX: number
    pointerDownY: number
    prevX: number
    prevY: number
    dragVx: number
    dragVy: number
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

    const DEG_TO_RAD = Math.PI / 180
    const RAD_TO_DEG = 180 / Math.PI
    const HITBOX_SCALE = 0.82
    const CORNER_RADIUS_RATIO = 0.22

    const effectiveSize = iconSize * scale
    const halfSize = effectiveSize / 2
    const radius = halfSize * HITBOX_SCALE
    const cornerRadius = radius * 2 * CORNER_RADIUS_RATIO
    const innerHalf = Math.max(0, radius - cornerRadius)

    const getStageTopInViewport = () => stage.getBoundingClientRect().top
    const getFloorLineY = () => boundsHeight - 2
    const getCeilingLineY = () =>
      -(stage.getBoundingClientRect().top + window.scrollY)
    const getBoxHalfExtent = (body: Body) => {
      const rad = body.rotation * DEG_TO_RAD
      return (
        body.innerHalf * (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad))) +
        body.cornerRadius
      )
    }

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
      const floorY = Math.max(radius, boundsHeight - radius - 2)
      const spawnTop = Math.min(-180, -getStageTopInViewport() - radius)
      const y = reducedMotion ? floorY : spawnTop - index * 48 - Math.random() * 40
      const rotation = reducedMotion ? 0 : Math.random() * 40 - 20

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
        x: x - halfSize,
        y: y - halfSize,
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
        cornerRadius,
        innerHalf,
        dragging: false,
        resting: reducedMotion,
        setX,
        setY,
        setRotation,
        setTooltipRotation,
        pointerDownX: 0,
        pointerDownY: 0,
        prevX: x,
        prevY: y,
        dragVx: 0,
        dragVy: 0,
      }
    })

    const syncBodyToDom = (body: Body) => {
      body.setX(body.x - halfSize)
      body.setY(body.y - halfSize)
      body.setRotation(body.rotation)
      body.setTooltipRotation?.(-body.rotation)
    }

    const clampBodyToBounds = (
      body: Body,
      floorLineY: number,
      ceilingLineY: number,
    ) => {
      const extent = getBoxHalfExtent(body)
      if (body.x < extent) body.x = extent
      if (body.x > boundsWidth - extent) body.x = boundsWidth - extent
      if (body.y > floorLineY - extent) body.y = floorLineY - extent
      if (body.y < ceilingLineY + extent) body.y = ceilingLineY + extent
    }

    const applyFloorGravityTorque = (body: Body, dt: number) => {
      const rad = body.rotation * DEG_TO_RAD
      const c = Math.cos(rad)
      const s = Math.sin(rad)

      let maxY = -Infinity
      const cornerXs: number[] = []
      const cornerYs: number[] = []
      const signs: [number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]

      for (let i = 0; i < 4; i++) {
        const sx = signs[i][0] * body.innerHalf
        const sy = signs[i][1] * body.innerHalf
        const rx = sx * c - sy * s
        const ry = sx * s + sy * c
        cornerXs.push(rx)
        cornerYs.push(ry)
        if (ry > maxY) maxY = ry
      }

      let sumRx = 0
      let count = 0
      for (let i = 0; i < 4; i++) {
        if (maxY - cornerYs[i] <= 1.2) {
          sumRx += cornerXs[i]
          count++
        }
      }

      const pivotRx = count > 0 ? sumRx / count : 0
      const nearestRightAngle = Math.round(body.rotation / 90) * 90
      const angleError = Math.abs(body.rotation - nearestRightAngle)

      if (angleError < 1.2 && Math.abs(body.vr) < 35) {
        body.rotation = nearestRightAngle
        body.vr = 0
        return
      }

      if (count >= 2) {
        const angularAccel =
          (nearestRightAngle - body.rotation) * 180 - body.vr * 16
        body.vr += angularAccel * dt
        return
      }

      // Single corner contact: gravitational torque tau = -pivotRx * g, I = (2/3) * r^2
      const inertia = (2 / 3) * body.radius * body.radius
      const alphaDeg = ((-pivotRx * gravity) / inertia) * RAD_TO_DEG
      body.vr += alphaDeg * dt
      body.vr *= Math.pow(0.9, dt * 60)

      // Nudge off an exact unstable 45-degree corner balance
      if (Math.abs(pivotRx) < 0.5 && Math.abs(body.vr) < 10) {
        body.vr += (body.rotation >= nearestRightAngle ? 1 : -1) * 40 * dt
      }
    }

    interface Contact {
      nx: number
      ny: number
      overlap: number
    }

    const getRoundedSquareCollision = (
      a: Body,
      b: Body,
      padding = 0,
    ): Contact | null => {
      const rSum = a.cornerRadius + b.cornerRadius + padding

      const radA = a.rotation * DEG_TO_RAD
      const ca = Math.cos(radA)
      const sa = Math.sin(radA)
      const axX = ca
      const axY = sa
      const ayX = -sa
      const ayY = ca

      const radB = b.rotation * DEG_TO_RAD
      const cb = Math.cos(radB)
      const sb = Math.sin(radB)
      const bxX = cb
      const bxY = sb
      const byX = -sb
      const byY = cb

      const dx = b.x - a.x
      const dy = b.y - a.y

      // SAT on the two inner oriented squares
      const axes: [number, number][] = [
        [axX, axY],
        [ayX, ayY],
        [bxX, bxY],
        [byX, byY],
      ]

      let minSatOverlap = Infinity
      let minAxisX = 0
      let minAxisY = 1
      let separated = false

      for (let i = 0; i < 4; i++) {
        const ux = axes[i][0]
        const uy = axes[i][1]
        const centerDist = dx * ux + dy * uy
        const projA =
          a.innerHalf *
          (Math.abs(axX * ux + axY * uy) + Math.abs(ayX * ux + ayY * uy))
        const projB =
          b.innerHalf *
          (Math.abs(bxX * ux + bxY * uy) + Math.abs(byX * ux + byY * uy))
        const satOverlap = projA + projB - Math.abs(centerDist)

        if (satOverlap <= 0) {
          separated = true
          break
        }

        if (satOverlap < minSatOverlap) {
          minSatOverlap = satOverlap
          const sign = centerDist < 0 ? -1 : 1
          minAxisX = ux * sign
          minAxisY = uy * sign
        }
      }

      if (!separated) {
        return {
          nx: minAxisX,
          ny: minAxisY,
          overlap: minSatOverlap + rSum,
        }
      }

      // Inner squares are separated: find closest point pair between them
      let bestDistSq = Infinity
      let bestDx = 0
      let bestDy = 0

      const testVertex = (
        vx: number,
        vy: number,
        box: Body,
        uxX: number,
        uxY: number,
        uyX: number,
        uyY: number,
        fromAToB: boolean,
      ) => {
        const relX = vx - box.x
        const relY = vy - box.y
        const lx = relX * uxX + relY * uxY
        const ly = relX * uyX + relY * uyY
        const clampedX = Math.max(-box.innerHalf, Math.min(box.innerHalf, lx))
        const clampedY = Math.max(-box.innerHalf, Math.min(box.innerHalf, ly))
        const cx = box.x + clampedX * uxX + clampedY * uyX
        const cy = box.y + clampedX * uxY + clampedY * uyY

        const diffX = fromAToB ? cx - vx : vx - cx
        const diffY = fromAToB ? cy - vy : vy - cy
        const distSq = diffX * diffX + diffY * diffY

        if (distSq < bestDistSq) {
          bestDistSq = distSq
          bestDx = diffX
          bestDy = diffY
        }
      }

      const signs: [number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]

      for (let i = 0; i < 4; i++) {
        const sx = signs[i][0]
        const sy = signs[i][1]

        const avx = a.x + (sx * axX + sy * ayX) * a.innerHalf
        const avy = a.y + (sx * axY + sy * ayY) * a.innerHalf
        testVertex(avx, avy, b, bxX, bxY, byX, byY, true)

        const bvx = b.x + (sx * bxX + sy * byX) * b.innerHalf
        const bvy = b.y + (sx * bxY + sy * byY) * b.innerHalf
        testVertex(bvx, bvy, a, axX, axY, ayX, ayY, false)
      }

      if (bestDistSq >= rSum * rSum) return null

      if (bestDistSq > 1e-8) {
        const dist = Math.sqrt(bestDistSq)
        return {
          nx: bestDx / dist,
          ny: bestDy / dist,
          overlap: rSum - dist,
        }
      }

      const centerDist = Math.hypot(dx, dy)
      return {
        nx: centerDist > 0.0001 ? dx / centerDist : 0,
        ny: centerDist > 0.0001 ? dy / centerDist : 1,
        overlap: rSum,
      }
    }

    const active = bodies.map(() => reducedMotion)
    const supportIndex: number[] = bodies.map(() => -1)

    const CONTACT_REST_SPEED = 45
    const CONTACT_FRICTION = 0.65

    const wakeAbove = (target: Body) => {
      const queue: Body[] = [target]
      const visited = new Set<Body>([target])
      while (queue.length > 0) {
        const cur = queue.pop()!
        for (let i = 0; i < bodies.length; i++) {
          const other = bodies[i]
          if (visited.has(other) || !other.resting) continue
          if (
            other.y < cur.y &&
            Math.abs(other.x - cur.x) < (cur.radius + other.radius) * 1.1
          ) {
            other.resting = false
            visited.add(other)
            queue.push(other)
          }
        }
      }
    }

    const resolvePositions = (floorLineY: number, ceilingLineY: number) => {
      const PUSH_ITERATIONS = 8
      const STOP_ITERATIONS = 4

      // Phase 1: push free bodies out of each other and out of dragged bodies
      for (let iter = 0; iter < PUSH_ITERATIONS; iter++) {
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i]
            const b = bodies[j]
            if (!active[i] || !active[j]) continue
            if (a.resting && b.resting) continue

            const contact = getRoundedSquareCollision(a, b)
            if (!contact) continue

            const { nx, ny, overlap } = contact

            if (!a.dragging && !b.dragging) {
              const aSupportedByB = b.resting && !a.resting && ny > 0.7
              const bSupportedByA = a.resting && !b.resting && ny < -0.7
              if (aSupportedByB) {
                a.x -= nx * overlap
                a.y -= ny * overlap
              } else if (bSupportedByA) {
                b.x += nx * overlap
                b.y += ny * overlap
              } else {
                a.x -= nx * (overlap * 0.5)
                a.y -= ny * (overlap * 0.5)
                b.x += nx * (overlap * 0.5)
                b.y += ny * (overlap * 0.5)
              }
            } else if (a.dragging && !b.dragging) {
              b.x += nx * overlap
              b.y += ny * overlap
              b.resting = false
              wakeAbove(b)
            } else if (!a.dragging && b.dragging) {
              a.x -= nx * overlap
              a.y -= ny * overlap
              a.resting = false
              wakeAbove(a)
            }
          }
        }

        for (let i = 0; i < bodies.length; i++) {
          if (!active[i]) continue
          clampBodyToBounds(bodies[i], floorLineY, ceilingLineY)
        }
      }

      // Phase 2: stop dragged bodies against any remaining overlap (e.g., when
      // a free body is pinned against a wall, floor, ceiling, or another icon)
      for (let iter = 0; iter < STOP_ITERATIONS; iter++) {
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i]
            const b = bodies[j]
            if (!active[i] || !active[j]) continue
            if (a.resting && b.resting) continue

            const contact = getRoundedSquareCollision(a, b)
            if (!contact) continue

            const { nx, ny, overlap } = contact

            if (a.dragging && !b.dragging) {
              a.x -= nx * overlap
              a.y -= ny * overlap
            } else if (!a.dragging && b.dragging) {
              b.x += nx * overlap
              b.y += ny * overlap
            } else {
              const aSupportedByB = b.resting && !a.resting && ny > 0.7
              const bSupportedByA = a.resting && !b.resting && ny < -0.7
              if (aSupportedByB) {
                a.x -= nx * overlap
                a.y -= ny * overlap
              } else if (bSupportedByA) {
                b.x += nx * overlap
                b.y += ny * overlap
              } else {
                a.x -= nx * (overlap * 0.5)
                a.y -= ny * (overlap * 0.5)
                b.x += nx * (overlap * 0.5)
                b.y += ny * (overlap * 0.5)
              }
            }
          }
        }

        for (let i = 0; i < bodies.length; i++) {
          if (!active[i]) continue
          clampBodyToBounds(bodies[i], floorLineY, ceilingLineY)
        }
      }
    }

    const resolveVelocityImpulses = () => {
      for (let i = 0; i < bodies.length; i++) {
        supportIndex[i] = -1
      }

      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i]
          const b = bodies[j]
          if (!active[i] || !active[j]) continue

          const contact = getRoundedSquareCollision(
            a,
            b,
            a.dragging || b.dragging ? 1 : 0.5,
          )
          if (!contact) continue

          const { nx, ny } = contact

          // Track vertical support for flat-stacked icons
          if (Math.abs(ny) > 0.7) {
            const maxSupportOffset = a.innerHalf + b.innerHalf
            if (Math.abs(b.x - a.x) <= maxSupportOffset) {
              if (ny > 0 && !a.dragging) supportIndex[i] = j
              else if (ny < 0 && !b.dragging) supportIndex[j] = i
            }
          }

          if (a.resting && b.resting) continue

          const avx = a.dragging ? a.dragVx : a.vx
          const avy = a.dragging ? a.dragVy : a.vy
          const bvx = b.dragging ? b.dragVx : b.vx
          const bvy = b.dragging ? b.dragVy : b.vy

          const rvx = bvx - avx
          const rvy = bvy - avy
          const velAlongNormal = rvx * nx + rvy * ny

          if (velAlongNormal > 0) continue

          const impactSpeed = Math.abs(velAlongNormal)
          const isHardImpact = impactSpeed > CONTACT_REST_SPEED
          const restitution = isHardImpact ? bounce * 0.85 : 0

          playBounceSound(
            impactSpeed,
            (a.x + b.x) / 2,
            (avx + bvx) / 2,
          )

          const aStatic = a.dragging || (!isHardImpact && a.resting && ny < -0.7)
          const bStatic = b.dragging || (!isHardImpact && b.resting && ny > 0.7)

          const tx = -ny
          const ty = nx
          const velAlongTangent = rvx * tx + rvy * ty

          if (aStatic && !bStatic) {
            const impulse = -(1 + restitution) * velAlongNormal
            b.vx += impulse * nx
            b.vy += impulse * ny
            if (isHardImpact) {
              b.vr -= impulse * nx * 0.25
              b.resting = false
              wakeAbove(b)
            }
            const jt = Math.max(
              -CONTACT_FRICTION * impulse,
              Math.min(CONTACT_FRICTION * impulse, -velAlongTangent),
            )
            b.vx += jt * tx
            b.vy += jt * ty
          } else if (bStatic && !aStatic) {
            const impulse = -(1 + restitution) * velAlongNormal
            a.vx -= impulse * nx
            a.vy -= impulse * ny
            if (isHardImpact) {
              a.vr += impulse * nx * 0.25
              a.resting = false
              wakeAbove(a)
            }
            const jt = Math.max(
              -CONTACT_FRICTION * impulse,
              Math.min(CONTACT_FRICTION * impulse, -velAlongTangent),
            )
            a.vx -= jt * tx
            a.vy -= jt * ty
          } else if (!aStatic && !bStatic) {
            const impulse = (-(1 + restitution) * velAlongNormal) / 2
            a.vx -= impulse * nx
            a.vy -= impulse * ny
            b.vx += impulse * nx
            b.vy += impulse * ny
            if (isHardImpact) {
              a.vr += impulse * nx * 0.25
              b.vr -= impulse * nx * 0.25
              a.resting = false
              b.resting = false
              wakeAbove(a)
              wakeAbove(b)
            }
            const jt = Math.max(
              -CONTACT_FRICTION * impulse,
              Math.min(CONTACT_FRICTION * impulse, -velAlongTangent * 0.5),
            )
            a.vx -= jt * tx
            a.vy -= jt * ty
            b.vx += jt * tx
            b.vy += jt * ty
          }
        }
      }
    }

    const moveDraggedBody = (body: Body, targetX: number, targetY: number) => {
      const floorLineY = getFloorLineY()
      const ceilingLineY = getCeilingLineY()

      const dx = targetX - body.x
      const dy = targetY - body.y
      const dist = Math.hypot(dx, dy)
      const maxStep = Math.max(4, radius * 0.25)
      const steps = Math.min(24, Math.max(1, Math.ceil(dist / maxStep)))
      const stepX = dx / steps
      const stepY = dy / steps

      for (let s = 0; s < steps; s++) {
        body.x += stepX
        body.y += stepY
        clampBodyToBounds(body, floorLineY, ceilingLineY)
        resolvePositions(floorLineY, ceilingLineY)
      }

      for (let i = 0; i < bodies.length; i++) {
        if (!active[i]) continue
        syncBodyToDom(bodies[i])
      }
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
          wakeAbove(body)
          body.vx = 0
          body.vy = 0
          body.vr = 0
          body.prevX = body.x
          body.prevY = body.y
          body.dragVx = 0
          body.dragVy = 0

          const pt = 'touches' in e ? e.touches[0] : e
          body.pointerDownX = pt?.clientX ?? 0
          body.pointerDownY = pt?.clientY ?? 0

          gsap.set(body.el, { zIndex: 10 })
        },
        onDrag() {
          const propX = Number(gsap.getProperty(body.el, 'x'))
          const propY = Number(gsap.getProperty(body.el, 'y'))
          const targetX = propX + halfSize
          const targetY = propY + halfSize
          moveDraggedBody(body, targetX, targetY)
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

    const tick = (_time: number, deltaTimeMs: number) => {
      const dt = Math.min(deltaTimeMs / 1000, 0.032)
      const floorLineY = getFloorLineY()
      const ceilingLineY = getCeilingLineY()

      for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i]
        if (!active[i]) continue

        if (body.dragging) {
          // Simulate weighted pendulum tilt while dragging
          const instVx = dt > 0 ? (body.x - body.prevX) / dt : 0
          const instVy = dt > 0 ? (body.y - body.prevY) / dt : 0
          body.prevX = body.x
          body.prevY = body.y
          const clampedVx = Math.max(-2000, Math.min(2000, instVx))
          const clampedVy = Math.max(-2000, Math.min(2000, instVy))
          body.dragVx += (clampedVx - body.dragVx) * Math.min(1, dt * 16)
          body.dragVy += (clampedVy - body.dragVy) * Math.min(1, dt * 16)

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

        const extent = getBoxHalfExtent(body)
        const floorY = floorLineY - extent
        const ceilingY = ceilingLineY + extent

        // Left wall
        if (body.x < extent) {
          const impactSpeed = Math.abs(body.vx)
          const incomingVx = body.vx
          body.x = extent
          body.vx = impactSpeed * bounce
          body.vr = body.vy * 0.2
          playBounceSound(impactSpeed, body.x, incomingVx)
        }

        // Right wall
        if (body.x > boundsWidth - extent) {
          const impactSpeed = Math.abs(body.vx)
          const incomingVx = body.vx
          body.x = boundsWidth - extent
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

          applyFloorGravityTorque(body, dt)
          body.y = floorLineY - getBoxHalfExtent(body)

          const nearestRightAngle = Math.round(body.rotation / 90) * 90
          const isFlat = Math.abs(body.rotation - nearestRightAngle) < 0.5
          if (
            Math.abs(body.vx) < 4 &&
            Math.abs(body.vy) < 4 &&
            Math.abs(body.vr) < 4 &&
            isFlat
          ) {
            body.vx = 0
            body.vy = 0
            body.vr = 0
            body.rotation = nearestRightAngle
            body.resting = true
          }
        }
      }

      resolveVelocityImpulses()
      resolvePositions(floorLineY, ceilingLineY)

      // Settle icons stacked on top of another icon (friction, upright torque, rest state)
      for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i]
        const supIdx = supportIndex[i]
        if (!active[i] || body.dragging || body.resting || supIdx === -1) continue

        const sup = bodies[supIdx]
        if (sup.dragging) continue

        const relVx = (body.vx - sup.vx) * Math.pow(friction * 0.85, dt * 60)
        body.vx = sup.vx + relVx

        if (Math.abs(body.vy) < CONTACT_REST_SPEED) {
          body.vy = Math.max(0, sup.vy)
        }

        applyFloorGravityTorque(body, dt)

        const nearestRightAngle = Math.round(body.rotation / 90) * 90
        const isFlat = Math.abs(body.rotation - nearestRightAngle) < 0.5
        if (
          sup.resting &&
          Math.abs(body.vx - sup.vx) < 4 &&
          Math.abs(body.vy) < 4 &&
          Math.abs(body.vr) < 4 &&
          isFlat
        ) {
          body.vx = 0
          body.vy = 0
          body.vr = 0
          body.rotation = nearestRightAngle
          body.resting = true
        }
      }

      for (let i = 0; i < bodies.length; i++) {
        const body = bodies[i]
        if (!active[i]) continue
        clampBodyToBounds(body, floorLineY, ceilingLineY)
        syncBodyToDom(body)
      }
    }

    gsap.ticker.add(tick)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      boundsWidth = entry.contentRect.width
      boundsHeight = entry.contentRect.height
      const floorLineY = getFloorLineY()

      bodies.forEach((body) => {
        const extent = getBoxHalfExtent(body)
        if (body.x > boundsWidth - extent) {
          body.x = Math.max(extent, boundsWidth - extent)
        }
        if (body.y > floorLineY - extent) {
          body.y = Math.max(extent, floorLineY - extent)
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
