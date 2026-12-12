import * as THREE from 'three';
import type { MeshBuffers } from './VoxelMesher';

export interface SpriteStackHandle {
  group: THREE.Group;
  setEmissiveStrength: (strength: number) => void;
  setPeel: (peelNormalized: number) => void;
  setOccluderFocus: (focusWorldPos: THREE.Vector3, enabled: boolean) => void;
  dispose: () => void;
}

/**
 * Indoors, the roof is lifted off (user, 2026-12-06, after the sprite-stack demo's "lower walls near the view"):
 * while this is a finite height, every voxel above it within about eight units of the hero is not drawn, so a
 * hall can be walked into and still seen. Shared by every voxel material; the game sets it each frame
 * (Game.updateRoofCut) and leaves it far above everything outdoors.
 */
export const ROOF_CUT = { value: 1e6 };

export function createSpriteStackHandleFromBuffers(
  stdBuf: MeshBuffers,
  emiBuf: MeshBuffers,
  worldHeight: number,
): SpriteStackHandle {
  const group = new THREE.Group();
  const peelUniform = { value: 1.0 };
  const emissiveUniform = { value: 0.45 };
  const occluderFocusUniform = { value: new THREE.Vector3(0, 1.0, 0) };
  const occluderEnabledUniform = { value: 0.0 };

  const applyPeelShader = (mat: THREE.MeshStandardMaterial, isEmissiveMat: boolean) => {
    mat.customProgramCacheKey = () => (isEmissiveMat ? 'voxel_emissive_peel' : 'voxel_std_peel');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPeelY = peelUniform;
      shader.uniforms.uWorldHeight = { value: worldHeight };
      shader.uniforms.uOccluderFocus = occluderFocusUniform;
      shader.uniforms.uOccluderEnabled = occluderEnabledUniform;
      shader.uniforms.uRoofCutY = ROOF_CUT;
      if (isEmissiveMat) {
        shader.uniforms.uEmissiveStrength = emissiveUniform;
      }

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vLocalY;
           varying vec3 vStackWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vLocalY = transformed.y;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vStackWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uPeelY;
           uniform float uWorldHeight;
           uniform vec3 uOccluderFocus;
           uniform float uOccluderEnabled;
           uniform float uRoofCutY;
           ${isEmissiveMat ? 'uniform float uEmissiveStrength;' : ''}
           varying float vLocalY;
           varying vec3 vStackWorldPos;
           float stackBayer2(vec2 a) {
             a = floor(a);
             return fract(a.x * 0.5 + a.y * a.y * 0.75);
           }
           float stackBayer4(vec2 p) {
             return stackBayer2(p * 0.5) * 0.25 + stackBayer2(p);
           }`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
           if (vLocalY > uPeelY * uWorldHeight + 0.0001) discard;
           if (vStackWorldPos.y > uRoofCutY) {
             // Indoors: everything above the hero's head is taken off, out to a soft edge.
             float roofDist = distance(vStackWorldPos.xz, uOccluderFocus.xz);
             float roofKeep = smoothstep(7.5, 10.0, roofDist);
             if (roofKeep <= 0.001 || roofKeep < stackBayer4(floor(gl_FragCoord.xy * 0.5)) + 0.03125) discard;
           }
           if (uOccluderEnabled > 0.5 && vStackWorldPos.y > 0.28) {
             bool camSouthBlock = (cameraPosition.z > 4.5 && uOccluderFocus.z < 6.0 && vStackWorldPos.z > 6.5);
             bool camNorthBlock = (cameraPosition.z < -4.5 && uOccluderFocus.z > -6.0 && vStackWorldPos.z < -6.5);
             if (camSouthBlock || camNorthBlock) {
               float keepAlpha = 1.0 - smoothstep(0.28, 0.42, vStackWorldPos.y);
               if (keepAlpha <= 0.001 || keepAlpha < stackBayer4(floor(gl_FragCoord.xy * 0.5)) + 0.03125) discard;
             } else {
               vec3 cf = uOccluderFocus - cameraPosition;
               float cfLenSq = max(dot(cf, cf), 0.0001);
               float segT = dot(vStackWorldPos - cameraPosition, cf) / cfLenSq;
               if (segT > 0.04 && segT < 0.94) {
                 vec3 rayPt = cameraPosition + cf * segT;
                 float perpDist = length(vStackWorldPos - rayPt);
                 float keepAlpha = smoothstep(2.2, 4.0, perpDist);
                 if (keepAlpha <= 0.001 || keepAlpha < stackBayer4(floor(gl_FragCoord.xy * 0.5)) + 0.03125) discard;
               }
             }
           }`,
        );

      if (isEmissiveMat) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           totalEmissiveRadiance = diffuseColor.rgb * uEmissiveStrength;`,
        );
      }
    };
  };

  const addBufferMesh = (
    buf: MeshBuffers,
    isEmissiveMat: boolean,
    roughness: number,
    metalness: number,
    castShadow: boolean,
  ) => {
    if (buf.pos.length === 0) return;
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness,
      metalness,
    });
    applyPeelShader(mat, isEmissiveMat);
    for (const part of sliceAlongX(buf)) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(part.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(part.norm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(part.col, 3));
      geo.setIndex(part.idx);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  addBufferMesh(stdBuf, false, 0.82, 0.05, true);
  addBufferMesh(emiBuf, true, 0.35, 0.0, false);

  return {
    group,
    setEmissiveStrength: (strength: number) => {
      emissiveUniform.value = strength;
    },
    setPeel: (peelNormalized: number) => {
      peelUniform.value = peelNormalized;
    },
    setOccluderFocus: (focusWorldPos: THREE.Vector3, enabled: boolean) => {
      occluderFocusUniform.value.copy(focusWorldPos);
      occluderEnabledUniform.value = enabled ? 1.0 : 0.0;
    },
    dispose: () => {
      // Slices share one material; disposing it twice is harmless.
      for (const child of group.children) {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            for (const m of child.material) m.dispose();
          } else {
            child.material.dispose();
          }
        }
      }
    },
  };
}

/**
 * A street chunk is a whole block of buildings merged into one buffer (about 200k triangles). Drawn as one mesh it
 * is drawn whole whenever any corner of it is on screen or inside the sun's shadow box, which on a phone cost more
 * than the rest of the frame (2026-12-08: 1.57M triangles a frame, 60% of it the shadow pass). Cut into slices
 * along x, each slice is culled on its own, so only the part near the view is drawn. Small buffers stay whole.
 */
const SLICE_X = 4;
const SLICE_MIN_TRIS = 8000;
function sliceAlongX(buf: MeshBuffers): MeshBuffers[] {
  const tris = buf.idx.length / 3;
  if (tris < SLICE_MIN_TRIS) return [buf];
  const parts = new Map<number, { out: MeshBuffers; remap: Map<number, number> }>();
  for (let t = 0; t < buf.idx.length; t += 3) {
    const a = buf.idx[t], b = buf.idx[t + 1], c = buf.idx[t + 2];
    const cx = (buf.pos[a * 3] + buf.pos[b * 3] + buf.pos[c * 3]) / 3;
    const key = Math.floor(cx / SLICE_X);
    let part = parts.get(key);
    if (!part) { part = { out: { pos: [], norm: [], col: [], idx: [] }, remap: new Map() }; parts.set(key, part); }
    for (const v of [a, b, c]) {
      let nv = part.remap.get(v);
      if (nv === undefined) {
        nv = part.out.pos.length / 3;
        part.remap.set(v, nv);
        part.out.pos.push(buf.pos[v * 3], buf.pos[v * 3 + 1], buf.pos[v * 3 + 2]);
        part.out.norm.push(buf.norm[v * 3], buf.norm[v * 3 + 1], buf.norm[v * 3 + 2]);
        part.out.col.push(buf.col[v * 3], buf.col[v * 3 + 1], buf.col[v * 3 + 2]);
      }
      part.out.idx.push(nv);
    }
  }
  return [...parts.values()].map((p) => p.out);
}
