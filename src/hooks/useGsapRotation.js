// ===========================================================================
// useGsapRotation — reusable hook that returns a "spin" callback
// ---------------------------------------------------------------------------
// Given a ref to a Three.js Object3D (typically a <group> or <primitive>),
// this hook returns a function that, when called, smoothly rotates the
// object by +2π (one full turn) around the chosen axis using GSAP.
//
// Key design points:
//   * Uses GSAP's relative target syntax `+=2π` — each invocation adds a
//     full turn from the *current* rotation, so the value never snaps.
//   * `overwrite: 'auto'` makes the tween interrupt-safe: if the user
//     clicks again mid-spin, GSAP kills the in-flight tween for this
//     property and starts a new one from where the rotation currently is.
//     No duplicate or conflicting tweens stack up.
//   * The active tween is tracked in a ref and killed on unmount so a
//     pending animation doesn't write into a freed Three.js object.
// ===========================================================================

import { useCallback, useEffect, useRef } from 'react'
import gsap from 'gsap'

/**
 * @param {React.RefObject} targetRef  Ref pointing at a Three.js Object3D
 *                                     (must expose a .rotation Euler).
 * @param {object} [options]
 * @param {number} [options.duration=1.8]  Tween duration in seconds.
 * @param {string} [options.ease='power2.inOut']  Any GSAP ease string.
 * @param {'x'|'y'|'z'} [options.axis='y']  Which rotation axis to spin.
 * @returns {() => void}  A stable callback — call it to trigger the spin.
 */
export function useGsapRotation(
  targetRef,
  { duration = 1.8, ease = 'power2.inOut', axis = 'y' } = {}
) {
  // Holds the currently-running GSAP Tween instance (if any). We keep a
  // reference so we can kill it on unmount; we don't *need* it for
  // interruption — overwrite:'auto' below handles that automatically —
  // but unmount cleanup still requires a handle.
  const tweenRef = useRef(null)

  // Cleanup on unmount: if a tween is still running when this component
  // disappears, kill it. Otherwise GSAP would keep ticking and writing
  // into a Three.js object that might already be disposed by R3F.
  useEffect(() => {
    return () => tweenRef.current?.kill()
  }, [])

  // useCallback gives us a stable function identity across renders, which
  // matters when we pass `rotate` to event handlers (no needless rebinds).
  // Dependencies cover everything that affects the tween's behavior.
  const rotate = useCallback(() => {
    const obj = targetRef.current
    if (!obj) return // ref not attached yet (e.g. first render)

    tweenRef.current = gsap.to(obj.rotation, {
      // Relative target: GSAP parses the leading `+=` and resolves it
      // against the current value at the moment the tween starts. This
      // means a click during a previous tween simply queues another
      // full turn from the *current* angle — never a value jump.
      [axis]: `+=${Math.PI * 2}`,
      duration,
      ease,
      // 'auto' tells GSAP: when this tween starts, kill any other tween
      // that is targeting the same property on the same object. This is
      // the "interrupt-safe" guarantee — no tween fights another for the
      // same rotation channel.
      overwrite: 'auto',
    })
  }, [targetRef, duration, ease, axis])

  return rotate
}
