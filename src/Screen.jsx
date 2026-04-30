// ===========================================================================
// Screen.jsx — survey UI projected onto the gadget's actual screen mesh
// ---------------------------------------------------------------------------
// Strategy
//   1. Walk the loaded GLB scene looking for a mesh whose name matches a
//      regex (default: /screen|display|lcd/i). The first match wins.
//   2. Compute that mesh's *local* bounding box (in the mesh's own coord
//      system, ignoring parent transforms).
//   3. Re-parent our wrapper <group> as a child of the screen mesh — this
//      makes our overlay inherit every transform applied to the model
//      (idle Float bob, GSAP spin, intro tweens, the model's own pose).
//   4. Inside that group, render a <Html transform> plane sized so the
//      DOM's pixel width covers the mesh's local X extent exactly, with
//      the DOM's height auto-derived from the mesh's aspect ratio.
//
// Result: a pixel-perfect, lit, fully interactive HTML survey that hugs
// the gadget's screen no matter how the model is rotated, scaled, or
// animated.
//
// If auto-detection picks the wrong mesh, look at the dev console for
// "[Screen] using mesh: <name>" and pass that name explicitly:
//   <Screen modelRef={modelRef} screenMeshName="<correct_mesh_name>" />
// ===========================================================================

import { useEffect, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

// -------- Survey content ---------------------------------------------------
// Each entry = one full step. Length of this array drives the pagination
// dot row at the bottom; add or remove entries freely.
const STEPS = [
  {
    number: '01',
    title: 'SELECT INDUSTRY TYPE',
    question: 'What is your industry type?',
    options: [
      'Technology',
      'Healthcare',
      'Finance',
      'Education',
      'Retail',
      'Manufacturing',
      'Other',
    ],
  },
  {
    number: '02',
    title: 'COMPANY SIZE',
    question: 'How big is your team?',
    options: ['Just me', '2 – 10', '11 – 50', '51 – 200', '200+'],
  },
  {
    number: '03',
    title: 'PRIMARY GOAL',
    question: 'What do you want to achieve?',
    options: [
      'Brand awareness',
      'Lead generation',
      'Sales conversion',
      'Customer engagement',
      'Market research',
    ],
  },
  {
    number: '04',
    title: 'BUDGET RANGE',
    question: "What's your monthly budget?",
    options: ['< $1,000', '$1k – $5k', '$5k – $25k', '$25k+', 'Not sure yet'],
  },
]

// Base DOM width (pixels). The actual width on screen is this multiplied
// by the mesh-derived scale. 240 is large enough to read but small enough
// that scaling down doesn't fuzz the text.
const DOM_WIDTH = 240

export default function Screen({
  modelRef,
  // Override if auto-detection picks the wrong mesh. Exact match.
  screenMeshName = null,
  // Regex used when no explicit name is given.
  namePattern = /screen|display|lcd|monitor/i,
  // Lift the Html plane this many local units off the mesh face to
  // avoid z-fighting with the original screen surface.
  zOffset = 0.002,
  // Multiply final scale to leave a margin around the panel
  // (e.g. 0.95 for a small inset within the bezel).
  fit = 1,
  // Optional extra rotation if the screen mesh's local axes don't have
  // +Z pointing outward. Pass radians, e.g. [0, Math.PI, 0] to flip.
  extraRotation = [0, 0, 0],
}) {
  // Wrapper group that we'll re-parent under the screen mesh.
  const groupRef = useRef(null)

  // Cached info about the detected screen mesh.
  // null until detection completes.
  const [target, setTarget] = useState(null)

  // Survey state.
  const [stepIdx, setStepIdx] = useState(0)
  const [selections, setSelections] = useState(() => STEPS.map(() => 0))

  // ----- 1. Find the screen mesh inside the loaded GLB ---------------------
  useEffect(() => {
    const root = modelRef?.current
    if (!root) return

    let chosen = null
    root.traverse((obj) => {
      if (!obj.isMesh || chosen) return
      if (screenMeshName) {
        if (obj.name === screenMeshName) chosen = obj
      } else if (namePattern.test(obj.name)) {
        chosen = obj
      }
    })

    if (!chosen) {
      console.warn(
        '[Screen] No mesh matched. Check the GLB scene tree log and pass screenMeshName="<name>" explicitly.'
      )
      return
    }

    // Make sure the geometry has computed bounds before we read them.
    chosen.geometry.computeBoundingBox()
    const bb = chosen.geometry.boundingBox
    const size = bb.getSize(new THREE.Vector3())
    const center = bb.getCenter(new THREE.Vector3())

    console.log(
      '[Screen] using mesh:',
      chosen.name,
      '— local size:',
      size.toArray().map((n) => n.toFixed(3))
    )

    setTarget({ mesh: chosen, size, center })
  }, [modelRef, screenMeshName, namePattern])

  // ----- 2. Re-parent our wrapper group under the screen mesh --------------
  // Doing this imperatively (instead of rendering inside the mesh in JSX)
  // is simpler since the mesh comes from a parsed GLB scene we don't own.
  useEffect(() => {
    if (!target || !groupRef.current) return
    const g = groupRef.current
    target.mesh.add(g)
    return () => {
      target.mesh.remove(g)
    }
  }, [target])

  if (!target) return null

  // ----- 3. Derive Html size + scale from the mesh -------------------------
  // Aspect of the screen mesh in its local space. We assume the screen's
  // visible face lies in the local XY plane (Z is depth/normal). If not,
  // the user can rotate the panel via extraRotation.
  const aspect = target.size.x / target.size.y
  const domHeight = DOM_WIDTH / aspect

  // Scale so DOM_WIDTH pixels span exactly target.size.x in local units.
  const scale = (target.size.x / DOM_WIDTH) * fit

  // Land the Html plane at the screen's local center, lifted forward by
  // half the mesh thickness + zOffset to avoid z-fighting.
  const planeZ = target.center.z + target.size.z / 2 + zOffset

  // ----- 4. Survey interaction handlers -----------------------------------
  const step = STEPS[stepIdx]
  const activeIdx = selections[stepIdx]

  const select = (i) =>
    setSelections((prev) => {
      const next = prev.slice()
      next[stepIdx] = i
      return next
    })

  const goNext = () =>
    setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))
  const goTo = (i) => setStepIdx(i)

  // Stops a click from bubbling to OrbitControls / R3F event listeners
  // (otherwise every click on the panel also starts an orbit drag).
  const stop = (e) => e.stopPropagation()

  return (
    <group ref={groupRef}>
      <Html
        transform
        position={[target.center.x, target.center.y, planeZ]}
        rotation={extraRotation}
        scale={scale}
        // Don't add the drei default occlusion plane — keep the panel always visible.
        style={{ pointerEvents: 'auto' }}
      >
        <div
          className="qscreen"
          style={{ width: DOM_WIDTH, height: domHeight }}
          onPointerDown={stop}
          onClick={stop}
        >
          {/* status bar */}
          <header className="qscreen__top">
            <div>
              <span className="qscreen__num">{step.number}</span>
              <span className="qscreen__title">{step.title}</span>
            </div>
            <div className="qscreen__battery">
              <span className="qscreen__batt-icon" />
              100%
            </div>
          </header>

          {/* question */}
          <h2 className="qscreen__q">{step.question}</h2>

          {/* options */}
          <ul className="qscreen__opts">
            {step.options.map((opt, i) => {
              const isActive = i === activeIdx
              return (
                <li
                  key={opt}
                  className={
                    'qscreen__opt' + (isActive ? ' is-active' : '')
                  }
                  onClick={(e) => {
                    stop(e)
                    if (isActive) goNext() // confirm + advance
                    else select(i)
                  }}
                >
                  {isActive && <span className="qscreen__bullet" />}
                  <span className="qscreen__label">{opt}</span>
                  <span className="qscreen__chev">›</span>
                </li>
              )
            })}
          </ul>

          {/* pagination dots */}
          <footer className="qscreen__dots">
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                className={
                  'qscreen__dot-nav' + (i === stepIdx ? ' is-active' : '')
                }
                onClick={(e) => {
                  stop(e)
                  goTo(i)
                }}
                aria-label={`Go to step ${i + 1}`}
              />
            ))}
          </footer>
        </div>
      </Html>
    </group>
  )
}
