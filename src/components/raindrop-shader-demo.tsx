"use client";

import { RaindropShader } from "@/components/ui/raindrop-shader";

export default function RaindropShaderDemo() {
  return (
    <RaindropShader
      src="https://assets.aceternity.com/components/morning.webp"
      poster="https://assets.aceternity.com/components/morning-still.webp"
      density={0.6}
      dropSize={1.8}
      frostBlur={26}
      frostHaze={0.2}
      refraction={1}
      highlight={0.6}
      tintColor={{ r: 0.02, g: 0.03, b: 0.06 }}
      tintAmount={0.22}
      className="aspect-[8/5] min-h-80 w-full"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-b from-[#0a121a8c] via-[#0a121a59] to-[#0a121abf]"
      />
    </RaindropShader>
  );
}
