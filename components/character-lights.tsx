"use client";

/** The hero's lighting, shared with the floating character so both look the same. */
export function CharacterLights({ shadows }: { shadows: boolean }) {
  return (
    <>
      <ambientLight intensity={.65} />
      <hemisphereLight color="#fffaf0" groundColor="#b3bbc7" intensity={1.1} />
      <directionalLight position={[-4, 7, 7]} intensity={2.3} color="#fff0de" castShadow={shadows} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-.0005} shadow-normalBias={.02} />
      <directionalLight position={[5, 1, 5]} intensity={.8} color="#d9e9ff" />
      <directionalLight position={[0, 5, -4]} intensity={1.5} color="#fff0df" />
    </>
  );
}
