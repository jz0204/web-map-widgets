// Metres, seconds and metres per second throughout the simulation.
export const VIEW_AHEAD = 265;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export function noise(index, salt = 0) {
  let x =
    Math.imul(index + 0x9e37, 0x85ebca6b) ^ Math.imul(salt + 31, 0xc2b2ae35);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export function courseCenter(z, seed) {
  const phase = (seed % 71) / 11;
  return (
    8 * (Math.sin(z / 74 + phase) - Math.sin(phase)) + 3.5 * Math.sin(z / 29)
  );
}
// A continuous fall line, a glacial trough and shorter wind-loaded rolls.
// All coordinates are absolute, so neighboring strips sample identical borders.
export function elevation(x, z, seed = 17) {
  const phase = (seed % 97) * 0.071;
  const across = x - courseCenter(z, seed);
  const side = Math.sign(across),
    bank = Math.max(0, Math.abs(across) - 8);
  const flank = Math.min(1, bank / 43);
  const spurs =
    0.4 +
    0.22 * Math.sin(z / 41 + phase + side * 1.6) +
    0.14 * Math.cos(z / 23 - across / 54);
  const rim = clamp((Math.abs(across) - 64) / 57, 0, 1);
  const taper = 1 - 0.82 * rim * rim * (3 - 2 * rim);
  const crags =
    2.4 * Math.sin(z / 9 + across / 19) + 1.4 * Math.sin(z / 5.5 - across / 10);
  const ridge =
    taper *
    (bank * spurs +
      flank * flank * (8 + crags + 8 * Math.sin(z / 36 + across / 23)));
  const fall =
    3090 -
    0.31 * z +
    4.5 * Math.sin(z / 38 + phase) +
    1.65 * Math.sin(z / 14 + phase * 0.4);
  const rollers =
    1.8 * Math.sin(z / 11.8 + across / 15 + phase) +
    1.3 * Math.cos(across / 9.5 - z / 26) +
    0.36 * Math.sin(across / 3.9 + z / 5.8);
  return fall + ridge + rollers;
}
export class Mountain {
  constructor(seed = 17) {
    this.reset(seed);
  }
  reset(seed) {
    this.seed = seed;
    this.x =
      this.distance =
      this.speed =
      this.lateral =
      this.lean =
      this.gates =
      this.time =
        0;
    this.hit = null;
    this.grade = 0.3;
    this.camber = 0;
    this.lastSlopeZ = -10;
    this.braking = false;
    this.objects = [];
    this.row = 3;
    this.trailX = new Float64Array(64);
    this.trailZ = new Float64Array(64);
    this.trailHead = this.trailCount = 0;
    for (let i = -23; i <= 0; i++)
      this.mark(-3.3 * (1 - Math.cos(i * 0.105)), i * 0.68);
    this.lastMark = 0;
    // The same legible opening leads into the generated backcountry.
    const opening = [
      [-17, -4, 5.2],
      [-13.4, -1, 5.8],
      [16.3, -1.5, 6.2],
      [20, 4, 5.6],
      [-24, 9, 7],
      [-12.3, 13, 4.6],
      [13.1, 15, 4.9],
      [-19, 18, 6.1],
      [27, 21, 6.4],
      [-26, 25, 4.7],
    ];
    for (let i = 0; i < opening.length; i++) {
      const [x, z, size] = opening[i];
      this.objects.push({ x, z, size, type: "pine", variant: i % 5 });
    }
    this.objects.push(
      { type: "rock", x: 8.9, z: 4.8, size: 1.6, variant: 1 },
      { type: "rock", x: -9.8, z: 17, size: 1.5, variant: 2 },
      { type: "gate", x: 1.2, z: 26, size: 4.1, variant: 0, cleared: false },
    );
    this.objects.sort((a, b) => a.z - b.z);
    this.fill();
  }
  fill() {
    let discard = 0;
    while (
      discard < this.objects.length &&
      this.objects[discard].z < this.distance - 16
    )
      discard++;
    if (discard) this.objects.splice(0, discard);
    while (this.row * 11 < this.distance + VIEW_AHEAD) {
      const row = this.row++;
      const z = row * 11;
      const center = courseCenter(z, this.seed);
      const random = (n) => noise(row * 19 + n, this.seed);
      const batch = [];
      for (const side of [-1, 1]) {
        const offset = side < 0 ? 0 : 6;
        for (let i = 0; i < 3; i++) {
          batch.push({
            type: "pine",
            x: center + side * (11 + i * 12 + 9 * random(offset + i)),
            z: z + 8 * random(offset + i + 11),
            size: 3.8 + 3.4 * random(offset + i + 23),
            variant: (row + i + offset) % 5,
          });
        }
      }
      if (row % 5 === 1) {
        batch.push({
          type: "gate",
          x: center + 3 * (random(40) - 0.5),
          z: z + 4,
          size: 4.1,
          variant: 0,
          cleared: false,
        });
      } else if (row > 5 && row % 3 !== 2) {
        const type = random(42) < 0.48 ? "rock" : "pine";
        batch.push({
          type,
          x: center + (random(41) < 0.5 ? -1 : 1) * (4.2 + random(43) * 6),
          z: z + 4,
          size: type === "rock" ? 1.4 + random(44) : 3.2 + random(44) * 2,
          variant: row % 5,
        });
      }
      batch.sort((a, b) => a.z - b.z);
      this.objects.push(...batch);
    }
  }
  mark(x, z) {
    this.trailX[this.trailHead] = x;
    this.trailZ[this.trailHead] = z;
    this.trailHead = (this.trailHead + 1) % this.trailX.length;
    this.trailCount = Math.min(this.trailCount + 1, this.trailX.length);
  }
  step(dt, steer, brake) {
    if (this.hit || dt <= 0) return;
    this.time += dt;
    if (this.distance - this.lastSlopeZ >= 0.55) {
      this.lastSlopeZ = this.distance;
      this.grade =
        (elevation(this.x, this.distance - 1, this.seed) -
          elevation(this.x, this.distance + 1, this.seed)) *
        0.5;
      this.camber =
        (elevation(this.x + 1, this.distance, this.seed) -
          elevation(this.x - 1, this.distance, this.seed)) *
        0.5;
    }
    this.braking = brake;
    const targetSpeed = brake
      ? 5.4
      : clamp(
          9.7 +
            21 * this.grade +
            Math.min(3, this.distance / 450) -
            Math.abs(this.lean) * 1.2,
          8.5,
          26,
        );
    this.speed +=
      (targetSpeed - this.speed) * (1 - Math.exp(-dt * (brake ? 3.9 : 1.4)));
    this.lateral +=
      (clamp(steer, -1, 1) * (4.6 + this.speed * 0.58) -
        clamp(this.camber * 1.6, -2, 2) -
        this.lateral) *
      (1 - Math.exp(-dt * 6.5));
    this.lean += (this.lateral / 14 - this.lean) * (1 - Math.exp(-dt * 8));
    const previous = this.distance;
    const previousX = this.x;
    this.distance += this.speed * dt;
    const center = courseCenter(this.distance, this.seed);
    this.x = clamp(this.x + this.lateral * dt, center - 37, center + 37);
    for (const o of this.objects) {
      if (o.z < previous - 1.1) continue;
      if (o.z > this.distance + 1.1) break;
      if (o.type === "gate") {
        if (previous < o.z && this.distance >= o.z) {
          const gateX =
            previousX +
            ((this.x - previousX) * (o.z - previous)) /
              (this.distance - previous);
          if (Math.abs(o.x - gateX) < o.size) {
            this.gates++;
            o.cleared = true;
          }
        }
      } else {
        const radius =
          o.type === "rock" ? 0.35 + o.size * 0.35 : 0.4 + o.size * 0.09;
        if (
          (o.z - this.distance) ** 2 + (o.x - this.x) ** 2 <
          radius * radius
        ) {
          this.hit = o.type;
          break;
        }
      }
    }
    if (this.distance - this.lastMark > 0.4) {
      this.mark(this.x, this.distance);
      this.lastMark = this.distance;
    }
    this.fill();
  }
}
