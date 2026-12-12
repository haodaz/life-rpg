import { VOXEL_SIZE } from './scale';
import type { VoxelBuilder } from './VoxelBuilder';

interface FaceDef {
  dir: [number, number, number];
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
}

// CCW winding from outside each face
const FACES: FaceDef[] = [
  {
    dir: [1, 0, 0],
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0],
  },
  {
    dir: [-1, 0, 0],
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0],
  },
  {
    dir: [0, 1, 0],
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1],
  },
  {
    dir: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
  },
  {
    dir: [0, 0, 1],
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
  },
  {
    dir: [0, 0, -1],
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0],
  },
];

function srgbToLinear(c: number): number {
  return Math.pow(c, 2.2);
}

export interface MeshBuffers {
  pos: number[];
  norm: number[];
  col: number[];
  idx: number[];
}

export interface MeshedVoxelBuffers {
  stdBuf: MeshBuffers;
  emiBuf: MeshBuffers;
  worldHeight: number;
}

/** AO-exact greedy mesher splitting standard and emissive voxel faces into indexed buffers. */
export function meshVoxelGrid(grid: VoxelBuilder): MeshedVoxelBuffers {
  const stdBuf: MeshBuffers = { pos: [], norm: [], col: [], idx: [] };
  const emiBuf: MeshBuffers = { pos: [], norm: [], col: [], idx: [] };

  const halfW = grid.width * 0.5;
  const halfD = grid.depth * 0.5;
  const worldHeight = grid.height * VOXEL_SIZE;

  const isOccupied = (x: number, y: number, z: number) => grid.get(x, y, z) !== 0;
  const dims: [number, number, number] = [grid.width, grid.height, grid.depth];

  const axisIdx = (a: [number, number, number]) => (a[0] !== 0 ? 0 : a[1] !== 0 ? 1 : 2);

  for (const face of FACES) {
    const dAxis = axisIdx(face.dir);
    const uIdx = axisIdx(face.uAxis);
    const vIdx = axisIdx(face.vAxis);
    const wLen = dims[dAxis];
    const uLen = dims[uIdx];
    const vLen = dims[vIdx];

    const uSign = face.uAxis[uIdx];
    const vSign = face.vAxis[vIdx];

    const sliceHex = new Uint32Array(uLen * vLen);
    const sliceEm = new Uint8Array(uLen * vLen);
    const sliceOcc = new Uint8Array(uLen * vLen * 4);
    const sliceUniform = new Uint8Array(uLen * vLen);
    const visited = new Uint8Array(uLen * vLen);

    for (let w = 0; w < wLen; w++) {
      sliceHex.fill(0);
      visited.fill(0);

      for (let v = 0; v < vLen; v++) {
        for (let u = 0; u < uLen; u++) {
          const coord: [number, number, number] = [0, 0, 0];
          coord[dAxis] = w;
          coord[uIdx] = uSign > 0 ? u : uLen - 1 - u;
          coord[vIdx] = vSign > 0 ? v : vLen - 1 - v;
          const [x, y, z] = coord;

          const hex = grid.get(x, y, z);
          if (hex === 0) continue;

          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];
          if (isOccupied(nx, ny, nz)) continue;

          const isEm = grid.emissive[(y * grid.depth + z) * grid.width + x] === 1 ? 1 : 0;
          const cell = v * uLen + u;
          sliceHex[cell] = hex;
          sliceEm[cell] = isEm;

          let allSame = true;
          let firstOcc = 0;
          for (let ci = 0; ci < 4; ci++) {
            const c = face.corners[ci];
            const su = c[0] * face.uAxis[0] + c[1] * face.uAxis[1] + c[2] * face.uAxis[2] > 0.5 ? 1 : -1;
            const sv = c[0] * face.vAxis[0] + c[1] * face.vAxis[1] + c[2] * face.vAxis[2] > 0.5 ? 1 : -1;
            const side1 = isOccupied(nx + face.uAxis[0] * su, ny + face.uAxis[1] * su, nz + face.uAxis[2] * su) ? 1 : 0;
            const side2 = isOccupied(nx + face.vAxis[0] * sv, ny + face.vAxis[1] * sv, nz + face.vAxis[2] * sv) ? 1 : 0;
            const corner = isOccupied(
              nx + face.uAxis[0] * su + face.vAxis[0] * sv,
              ny + face.uAxis[1] * su + face.vAxis[1] * sv,
              nz + face.uAxis[2] * su + face.vAxis[2] * sv,
            )
              ? 1
              : 0;
            const occ = side1 && side2 ? 3 : side1 + side2 + corner;
            sliceOcc[cell * 4 + ci] = occ;
            if (ci === 0) firstOcc = occ;
            else if (occ !== firstOcc) allSame = false;
          }
          sliceUniform[cell] = allSame ? 1 : 0;
        }
      }

      // Greedy 2D merge for uniform-AO matching cells
      for (let v = 0; v < vLen; v++) {
        for (let u = 0; u < uLen; u++) {
          const cell = v * uLen + u;
          const hex = sliceHex[cell];
          if (hex === 0 || visited[cell]) continue;

          const isEm = sliceEm[cell];
          const isUni = sliceUniform[cell];
          const occ0 = sliceOcc[cell * 4];

          let runW = 1;
          let runH = 1;
          if (isUni) {
            while (u + runW < uLen) {
              const nc = v * uLen + (u + runW);
              if (visited[nc] || sliceHex[nc] !== hex || sliceEm[nc] !== isEm || !sliceUniform[nc] || sliceOcc[nc * 4] !== occ0) {
                break;
              }
              runW++;
            }
            outer: while (v + runH < vLen) {
              for (let du = 0; du < runW; du++) {
                const nc = (v + runH) * uLen + (u + du);
                if (visited[nc] || sliceHex[nc] !== hex || sliceEm[nc] !== isEm || !sliceUniform[nc] || sliceOcc[nc * 4] !== occ0) {
                  break outer;
                }
              }
              runH++;
            }
          }

          for (let dv = 0; dv < runH; dv++) {
            for (let du = 0; du < runW; du++) {
              visited[(v + dv) * uLen + (u + du)] = 1;
            }
          }

          const coord: [number, number, number] = [0, 0, 0];
          coord[dAxis] = w;
          coord[uIdx] = uSign > 0 ? u : uLen - 1 - u;
          coord[vIdx] = vSign > 0 ? v : vLen - 1 - v;
          const [x, y, z] = coord;

          const target = isEm ? emiBuf : stdBuf;
          const rBase = srgbToLinear(((hex >> 16) & 255) / 255);
          const gBase = srgbToLinear(((hex >> 8) & 255) / 255);
          const bBase = srgbToLinear((hex & 255) / 255);

          const baseVert = target.pos.length / 3;
          const aoVals: number[] = [];
          const c0 = face.corners[0];
          const spanOffsets: Array<[number, number]> = [
            [0, 0],
            [runW, 0],
            [runW, runH],
            [0, runH],
          ];

          for (let ci = 0; ci < 4; ci++) {
            const [du, dv] = spanOffsets[ci];
            target.pos.push(
              (x + c0[0] + face.uAxis[0] * du + face.vAxis[0] * dv - halfW) * VOXEL_SIZE,
              (y + c0[1] + face.uAxis[1] * du + face.vAxis[1] * dv) * VOXEL_SIZE,
              (z + c0[2] + face.uAxis[2] * du + face.vAxis[2] * dv - halfD) * VOXEL_SIZE,
            );
            target.norm.push(face.dir[0], face.dir[1], face.dir[2]);
            const occ = sliceOcc[cell * 4 + ci];
            const ao = isEm ? 1.0 : 1.0 - occ * 0.085;
            aoVals.push(ao);
            target.col.push(rBase * ao, gBase * ao, bBase * ao);
          }

          if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
            target.idx.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
          } else {
            target.idx.push(baseVert + 1, baseVert + 2, baseVert + 3, baseVert + 1, baseVert + 3, baseVert);
          }
        }
      }
    }
  }

  return { stdBuf, emiBuf, worldHeight };
}
