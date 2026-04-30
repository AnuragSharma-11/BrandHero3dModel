// ===========================================================================
// App.jsx — Root component
// ---------------------------------------------------------------------------
// Sets up the 3D hero scene:
//   1. A React Three Fiber <Canvas> that renders the WebGL scene
//   2. The GLB model loaded via <Model />, wrapped in idle-float and a
//      rotation-target group (spinRef) so we can spin it on click
//   3. Lighting (Stage), studio reflections (Environment), grounded
//      shadows (ContactShadows), and a Bloom post-process for shine
//   4. OrbitControls so the user can drag to look around the model
//   5. An HTML button that triggers a smooth GSAP 360° rotation
// ===========================================================================

import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  Float,
  OrbitControls,
  Stage,
} from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import Model from './Model'
import Screen from './Screen'
import { useGsapRotation } from './hooks/useGsapRotation'
import './App.css'

function App() {
  // spinRef points at the outer <group>. The Rotate-360 button drives a
  // GSAP tween on this object's rotation, so the entire group (Float wrapper
  // + Model) rotates together. Keeping it as a ref (not state) avoids React
  // re-renders during the animation — GSAP mutates the Three.js object
  // directly each frame.
  const spinRef = useRef(null)

  // modelRef points at the loaded GLB scene root. Used by <Screen /> to
  // walk the scene tree and locate the actual screen mesh, so the survey
  // overlay can size + position itself to cover that mesh exactly.
  const modelRef = useRef(null)

  // useGsapRotation returns a stable callback. Calling it kicks off (or
  // restarts) a Y-axis tween of +2π radians, eased with power2.inOut over
  // 1.8s. Multiple clicks are interrupt-safe — see the hook for details.
  const rotate = useGsapRotation(spinRef, {
    duration: 1.8,
    ease: 'power2.inOut',
  })

  return (
    <section className="hero">
      {/*
        <Canvas> bootstraps the WebGL renderer and the R3F render loop.
        - camera.position [0,0,5] places the camera 5 units in front of origin
        - fov 45 keeps perspective natural (lower = more telephoto/flatter)
        - shadows enables the shadow map; meshes opt in via castShadow/receiveShadow
        - gl.toneMappingExposure boosts overall brightness slightly so the
          scene looks punchy without re-tuning every material
      */}
      <Canvas
        camera={{ position: [0, 0, 5], fov: 45 }}
        shadows
        gl={{ antialias: true, toneMappingExposure: 1.2 }}
      >
        {/* Solid dark background. Using <color attach="background"> tells
            Three.js to paint the scene background directly — no DOM CSS needed. */}
        <color attach="background" args={['#0b0d12']} />

        {/* Linear fog from 8u to 20u distance. Adds depth and lets the
            background fade into the model rather than a hard cut. */}
        <fog attach="fog" args={['#0b0d12', 8, 20]} />

        {/* Suspense waits for async assets (the .glb fetched by useGLTF)
            before rendering. fallback={null} means we show nothing while
            loading — could be replaced with a loader/progress bar later. */}
        <Suspense fallback={null}>
          {/*
            <Stage> is a drei helper that:
              - auto-frames the camera around the content (adjustCamera={1.1}
                pulls back slightly so the model isn't cropped)
              - adds a key/fill/back light rig (intensity controls strength)
              - drops a contact shadow underneath
            We pass environment={null} because we render our own <Environment>
            below for finer control over the reflection map.
          */}
          <Stage
            environment={null}
            intensity={0.4}
            shadows={{ type: 'contact', opacity: 0.5, blur: 2 }}
            adjustCamera={1.1}
          >
            {/*
              Outer group — receives the GSAP rotation when the button is
              clicked. Wrapping the whole sub-tree means the spin includes
              the floating animation and any future siblings.
            */}
            <group ref={spinRef}>
              {/*
                <Float> is a drei helper that gently animates its children's
                position and rotation each frame using sine waves.
                - speed: how fast the cycle repeats
                - rotationIntensity: max wobble angle on all axes (radians-ish)
                - floatIntensity: strength of the vertical bob
                - floatingRange: hard min/max for the bob in world units

                Putting Float *inside* spinRef means the breath is local
                to the model. The button-click spin happens on top of it
                without the two animations cancelling each other out.
              */}
              <Float
                speed={1.4}
                rotationIntensity={0.35}
                floatIntensity={0.6}
                floatingRange={[-0.08, 0.08]}
              >
                <Model ref={modelRef} />
                {/*
                  Survey UI auto-attaches to the GLB's screen mesh. The
                  Screen component walks modelRef's scene, finds a mesh
                  whose name matches /screen|display|lcd/i, and sizes
                  itself to cover that mesh exactly. If it picks the
                  wrong mesh, check the dev console for the chosen name
                  and pass screenMeshName="..." to override.
                */}
                <Screen modelRef={modelRef} />
              </Float>
            </group>
          </Stage>

          {/*
            Environment with preset="studio" loads a built-in HDR equirect
            and uses it as the scene's environment map — drives the metallic
            reflections and clearcoat highlights without us authoring
            lights manually. background={false} keeps it as a reflection-
            only effect; the HDR doesn't replace the dark <color> we set.
          */}
          <Environment preset="studio" background={false} />
        </Suspense>

        {/*
          ContactShadows draws a faked soft shadow blob below the model.
          - position y=-1.2 sits the shadow plane just below the model
          - opacity/blur tune the shadow's visual softness
          - far is the maximum distance the shadow camera looks; tighter
            values produce sharper, more accurate shadows
          This is cheaper and softer than dynamic shadow maps for a single
          hero asset.
        */}
        <ContactShadows
          position={[0, -1.2, 0]}
          opacity={0.55}
          scale={10}
          blur={2.5}
          far={4}
        />

        {/*
          Post-processing pipeline. EffectComposer runs after the regular
          render. We add a Bloom pass that selectively glows pixels whose
          luminance exceeds the threshold — this is what gives the screen
          and metallic highlights their cinematic shine.
          - intensity: overall bloom strength
          - luminanceThreshold 0.7: only bright pixels bloom (avoids haze)
          - luminanceSmoothing: rolloff between threshold and full bloom
          - mipmapBlur: faster, higher-quality blur
        */}
        <EffectComposer>
          <Bloom
            intensity={0.6}
            luminanceThreshold={0.7}
            luminanceSmoothing={0.2}
            mipmapBlur
          />
        </EffectComposer>

        {/*
          OrbitControls lets the user drag to orbit the camera around the
          model. enableDamping smooths the inertia after release. We disable
          zoom so wheel scrolling stays available for the page itself.
          makeDefault registers this as the default controls — drei helpers
          like Stage will respect it for camera fitting.
        */}
        <OrbitControls enableDamping makeDefault enableZoom={false} />
      </Canvas>

      {/*
        Floating control panel rendered as plain HTML over the canvas.
        Styled in App.css with absolute positioning and backdrop-filter blur.
        Using a normal <button> keeps it accessible and click-targetable
        without going through R3F event handling.
      */}
      <div className="controls">
        <button onClick={rotate}>Rotate 360°</button>
      </div>
    </section>
  )
}

export default App
