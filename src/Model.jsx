// ===========================================================================
// Model.jsx — GLB loader + material upgrade pass
// ---------------------------------------------------------------------------
// Loads a binary glTF (.glb) from the public folder, runs a one-time
// traversal that:
//   1. Logs every mesh/group name to the console (useful for wiring up
//      per-part interactions later)
//   2. Enables shadow casting/receiving on every mesh
//   3. Boosts metalness/lowers roughness/bumps envMapIntensity so the
//      whole model picks up the studio HDR reflections more aggressively
//   4. Applies clearcoat to any MeshPhysicalMaterial for that polished feel
//
// The component uses forwardRef so a parent can attach a ref to the
// underlying Three.js <primitive> object (used by App.jsx for GSAP
// rotation tweens).
// ===========================================================================

import { forwardRef, useEffect } from 'react'
import { useGLTF } from '@react-three/drei'

// Path is resolved against the /public folder by Vite at build/serve time.
// Using a constant keeps the URL in one place and lets us preload below.
const MODEL_URL = '/3af989e8-6de3-437d-8a12-e2e233616884.glb'

const Model = forwardRef(function Model(props, ref) {
  // useGLTF caches by URL — if the same model is rendered elsewhere, it
  // reuses the parsed scene instead of re-fetching/re-decoding.
  const { scene } = useGLTF(MODEL_URL)

  // Run the enhancement pass once per loaded scene. We mutate materials
  // in place rather than cloning them — this is fine because the scene
  // is dedicated to this component and won't be reused elsewhere as-is.
  useEffect(() => {
    // Diagnostic log: lets the developer (you) see the structure of the
    // GLB. Mesh names are needed if we ever want to attach per-button
    // click handlers, swap one part's color, etc. Open DevTools console.
    console.log('=== GLB scene tree ===')
    scene.traverse((obj) => {
      if (obj.isMesh) {
        console.log('mesh:', obj.name, '— parent:', obj.parent?.name)
      } else if (obj.isGroup || obj.isObject3D) {
        if (obj.name) console.log('group:', obj.name)
      }
    })
    console.log('======================')

    // Material/shadow pass.
    scene.traverse((obj) => {
      // Skip non-mesh nodes (groups, lights baked into the GLB, etc.).
      if (!obj.isMesh) return

      // Each visible mesh both casts shadows onto and receives shadows
      // from other meshes. Required for the ContactShadows + shadow map
      // we set up in App.jsx to actually have something to shade.
      obj.castShadow = true
      obj.receiveShadow = true

      // A mesh's material can be a single material or an array (when the
      // GLB defines a multi-material mesh). Normalize to an array so the
      // loop below handles both cases identically.
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material]

      materials.forEach((mat) => {
        if (!mat) return

        // Only the standard/physical PBR materials understand the
        // properties we want to tweak. Skip anything else (basic, lambert,
        // shader materials, etc.) to avoid setting properties that don't
        // exist or that would silently no-op.
        if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
          // Push toward more metallic + less rough. Math.min/max clamp the
          // result inside the legal [0..1] range so artist values that are
          // already near the edge don't go out of bounds.
          mat.metalness = Math.min(1, (mat.metalness ?? 0) + 0.35)
          mat.roughness = Math.max(0.05, (mat.roughness ?? 0.5) - 0.35)

          // envMapIntensity multiplies how much the environment map
          // contributes to the final shading. >1 makes reflections more
          // pronounced — helps a metallic look on a dim scene.
          mat.envMapIntensity = 1.6

          // MeshPhysicalMaterial extends Standard with extra layers.
          // Clearcoat simulates a thin glossy varnish on top — perfect
          // for plastic/metal devices, car paint, lacquered surfaces.
          if (mat.isMeshPhysicalMaterial) {
            mat.clearcoat = 1
            mat.clearcoatRoughness = 0.08
            mat.reflectivity = 0.9
          }

          // Three.js caches material parameters into a compiled shader.
          // Setting needsUpdate forces the shader to recompile on the
          // next frame so our new property values actually take effect.
          mat.needsUpdate = true
        }
      })
    })
  }, [scene])

  // <primitive> takes an existing Three.js Object3D and inserts it into
  // the R3F scene graph as-is. Using it (rather than cloning into JSX)
  // preserves the node hierarchy + names from the GLB.
  return <primitive ref={ref} object={scene} {...props} />
})

// Tells useGLTF to start fetching/parsing this model as soon as the JS
// loads, instead of waiting until the component first renders. Reduces
// the visible loading delay when the scene mounts.
useGLTF.preload(MODEL_URL)

export default Model
