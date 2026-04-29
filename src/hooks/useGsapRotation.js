import { useCallback, useEffect, useRef } from 'react'
import gsap from 'gsap'

export function useGsapRotation(targetRef, { duration = 1.8, ease = 'power2.inOut', axis = 'y' } = {}) {
  const tweenRef = useRef(null)

  useEffect(() => {
    return () => tweenRef.current?.kill()
  }, [])

  const rotate = useCallback(() => {
    const obj = targetRef.current
    if (!obj) return
    tweenRef.current = gsap.to(obj.rotation, {
      [axis]: `+=${Math.PI * 2}`,
      duration,
      ease,
      overwrite: 'auto',
    })
  }, [targetRef, duration, ease, axis])

  return rotate
}
