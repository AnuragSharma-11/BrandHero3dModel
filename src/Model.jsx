import { forwardRef, useEffect } from 'react'
import { useGLTF } from '@react-three/drei'

const MODEL_URL = '/3af989e8-6de3-437d-8a12-e2e233616884.glb'

const Model = forwardRef(function Model(props, ref) {
  const { scene } = useGLTF(MODEL_URL)

  useEffect(() => {
    console.log('=== GLB scene tree ===')
    scene.traverse((obj) => {
      if (obj.isMesh) {
        console.log('mesh:', obj.name, '— parent:', obj.parent?.name)
      } else if (obj.isGroup || obj.isObject3D) {
        if (obj.name) console.log('group:', obj.name)
      }
    })
    console.log('======================')

    scene.traverse((obj) => {
      if (!obj.isMesh) return
      obj.castShadow = true
      obj.receiveShadow = true

      const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
      materials.forEach((mat) => {
        if (!mat) return
        if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
          mat.metalness = Math.min(1, (mat.metalness ?? 0) + 0.35)
          mat.roughness = Math.max(0.05, (mat.roughness ?? 0.5) - 0.35)
          mat.envMapIntensity = 1.6
          if (mat.isMeshPhysicalMaterial) {
            mat.clearcoat = 1
            mat.clearcoatRoughness = 0.08
            mat.reflectivity = 0.9
          }
          mat.needsUpdate = true
        }
      })
    })
  }, [scene])

  return <primitive ref={ref} object={scene} {...props} />
})

useGLTF.preload(MODEL_URL)

export default Model
