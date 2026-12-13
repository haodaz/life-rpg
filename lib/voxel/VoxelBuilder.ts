export class VoxelBuilder {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly voxels: Uint32Array;
  readonly emissive: Uint8Array;

  constructor(width: number, height: number, depth: number) {
    this.width = width;
    this.height = height;
    this.depth = depth;
    const total = width * height * depth;
    this.voxels = new Uint32Array(total);
    this.emissive = new Uint8Array(total);
  }

  private idx(x: number, y: number, z: number): number {
    return (y * this.depth + z) * this.width + x;
  }

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height && z >= 0 && z < this.depth;
  }

  set(x: number, y: number, z: number, hex: number, isEmissive = false): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    if (!this.inBounds(ix, iy, iz)) return;
    const i = this.idx(ix, iy, iz);
    this.voxels[i] = hex;
    this.emissive[i] = isEmissive ? 1 : 0;
  }

  clear(x: number, y: number, z: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    if (!this.inBounds(ix, iy, iz)) return;
    const i = this.idx(ix, iy, iz);
    this.voxels[i] = 0;
    this.emissive[i] = 0;
  }

  get(x: number, y: number, z: number): number {
    if (!this.inBounds(x, y, z)) return 0;
    return this.voxels[this.idx(x, y, z)];
  }

  fillBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    hex: number,
    isEmissive = false,
  ): void {
    // whole voxels only: curved shapes pass fractional corners
    x0 = Math.round(x0); y0 = Math.round(y0); z0 = Math.round(z0); x1 = Math.round(x1); y1 = Math.round(y1); z1 = Math.round(z1);
    const ax0 = Math.max(0, Math.min(x0, x1));
    const ax1 = Math.min(this.width - 1, Math.max(x0, x1));
    const ay0 = Math.max(0, Math.min(y0, y1));
    const ay1 = Math.min(this.height - 1, Math.max(y0, y1));
    const az0 = Math.max(0, Math.min(z0, z1));
    const az1 = Math.min(this.depth - 1, Math.max(z0, z1));
    for (let y = ay0; y <= ay1; y++) {
      for (let z = az0; z <= az1; z++) {
        for (let x = ax0; x <= ax1; x++) {
          const i = this.idx(x, y, z);
          this.voxels[i] = hex;
          this.emissive[i] = isEmissive ? 1 : 0;
        }
      }
    }
  }

  clearBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const ax0 = Math.max(0, Math.min(x0, x1));
    const ax1 = Math.min(this.width - 1, Math.max(x0, x1));
    const ay0 = Math.max(0, Math.min(y0, y1));
    const ay1 = Math.min(this.height - 1, Math.max(y0, y1));
    const az0 = Math.max(0, Math.min(z0, z1));
    const az1 = Math.min(this.depth - 1, Math.max(z0, z1));
    for (let y = ay0; y <= ay1; y++) {
      for (let z = az0; z <= az1; z++) {
        for (let x = ax0; x <= ax1; x++) {
          const i = this.idx(x, y, z);
          this.voxels[i] = 0;
          this.emissive[i] = 0;
        }
      }
    }
  }

  fillCylinderY(
    cx: number,
    y0: number,
    y1: number,
    cz: number,
    radius: number,
    hex: number,
    isEmissive = false,
  ): void {
    const r2 = radius * radius;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minZ = Math.max(0, Math.floor(cz - radius));
    const maxZ = Math.min(this.depth - 1, Math.ceil(cz + radius));
    for (let y = Math.max(0, y0); y <= Math.min(this.height - 1, y1); y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          const dz = z - cz;
          if (dx * dx + dz * dz <= r2) {
            const i = this.idx(x, y, z);
            this.voxels[i] = hex;
            this.emissive[i] = isEmissive ? 1 : 0;
          }
        }
      }
    }
  }
}
