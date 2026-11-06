'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, OrbitControls } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function FloatingCore() {
  const ref = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.x = state.clock.elapsedTime * 0.35;
    ref.current.rotation.y = state.clock.elapsedTime * 0.4;
  });

  return (
    <Float speed={2.5} rotationIntensity={1.5} floatIntensity={1.8}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.3, 1]} />
        <MeshDistortMaterial
          color="#7dd3fc"
          emissive="#1d4ed8"
          emissiveIntensity={0.25}
          roughness={0.15}
          metalness={0.75}
          distort={0.35}
          speed={2}
        />
      </mesh>
    </Float>
  );
}

function Orbits() {
  const rings = useMemo(
    () => [
      { radius: 2.2, color: '#7dd3fc', opacity: 0.25 },
      { radius: 3.1, color: '#34d399', opacity: 0.18 },
      { radius: 4.0, color: '#fdba74', opacity: 0.12 },
    ],
    [],
  );

  return (
    <group>
      {rings.map((ring, index) => (
        <mesh key={ring.radius} rotation={[Math.PI / 2.2 + index * 0.4, 0, 0]}>
          <torusGeometry args={[ring.radius, 0.02, 20, 200]} />
          <meshStandardMaterial color={ring.color} transparent opacity={ring.opacity} emissive={ring.color} emissiveIntensity={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function FloatingNodes() {
  const nodes = useMemo(
    () => [
      { x: -2.8, y: 1.2, z: -0.2, s: 0.22, c: '#6ee7b7' },
      { x: 2.6, y: -0.9, z: 0.8, s: 0.28, c: '#67e8f9' },
      { x: -1.9, y: -1.7, z: -0.6, s: 0.24, c: '#fdba74' },
      { x: 1.4, y: 2.2, z: 0.5, s: 0.18, c: '#93c5fd' },
    ],
    [],
  );

  return (
    <group>
      {nodes.map((node, index) => (
        <Float key={`${node.x}-${index}`} speed={1.8 + index * 0.4} rotationIntensity={0.8} floatIntensity={1.2} position={[node.x, node.y, node.z]}>
          <mesh>
            <sphereGeometry args={[node.s, 20, 20]} />
            <meshStandardMaterial color={node.c} emissive={node.c} emissiveIntensity={0.4} metalness={0.5} roughness={0.2} />
          </mesh>
        </Float>
      ))}
    </group>
  );
}

export function HealthMateVisual() {
  return (
    <div className="healthmate-visual" aria-label="HealthMate 3D nutrition intelligence visual">
      <Canvas camera={{ position: [0, 0, 7], fov: 42 }} dpr={[1, 1.8]}>
        <ambientLight intensity={1.2} />
        <directionalLight position={[3, 4, 2]} intensity={2.2} color="#dbeafe" />
        <pointLight position={[-3, -1, 4]} intensity={14} color="#38bdf8" />
        <pointLight position={[3, 2, 3]} intensity={10} color="#34d399" />

        <group>
          <Orbits />
          <FloatingCore />
          <FloatingNodes />
        </group>

        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.9} />
      </Canvas>
    </div>
  );
}
