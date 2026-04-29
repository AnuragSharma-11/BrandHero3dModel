import { Suspense, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  OrbitControls,
  Stage,
} from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import Model from './Model'
import { useGsapRotation } from './hooks/useGsapRotation'
import './App.css'

function App() {
  const modelRef = useRef(null)
  const rotate = useGsapRotation(modelRef, { duration: 1.8, ease: 'power2.inOut' })

  return (
    <section className="hero">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 45 }}
        shadows
        gl={{ antialias: true, toneMappingExposure: 1.2 }}
      >
        <color attach="background" args={['#0b0d12']} />
        <fog attach="fog" args={['#0b0d12', 8, 20]} />

        <Suspense fallback={null}>
          <Stage
            environment={null}
            intensity={0.4}
            shadows={{ type: 'contact', opacity: 0.5, blur: 2 }}
            adjustCamera={1.1}
          >
            <Model ref={modelRef} />
          </Stage>

          <Environment preset="studio" background={false} />
        </Suspense>

        <ContactShadows
          position={[0, -1.2, 0]}
          opacity={0.55}
          scale={10}
          blur={2.5}
          far={4}
        />

        <EffectComposer>
          <Bloom
            intensity={0.6}
            luminanceThreshold={0.7}
            luminanceSmoothing={0.2}
            mipmapBlur
          />
        </EffectComposer>

        <OrbitControls enableDamping makeDefault />
      </Canvas>
      <div className="controls">
        <button onClick={rotate}>Rotate 360°</button>
      </div>
    </section>
  )
}

export default App
