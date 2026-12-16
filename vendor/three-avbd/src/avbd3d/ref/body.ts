// Rigid body and force base, ported from avbd-demo3d (solver.h, rigid.cpp, force.cpp).
// As in the 2D port, the C++ intrusive linked lists (head insertion, newest first) become
// arrays in creation order that the solver walks in reverse where order affects the result.

import { length, mat3, quat, vec3, type M3, type V3 } from './math.ts';
import type { Solver } from './solver.ts';

export const PENALTY_MIN = 1.0; // Minimum penalty parameter
export const PENALTY_MAX = 10000000000.0; // Maximum penalty parameter
export const COLLISION_MARGIN = 0.01; // Margin to avoid flickering contacts
export const STICK_THRESH = 0.00001; // Position threshold for sticking contacts (static friction)

export class Rigid {
  readonly solver: Solver;
  readonly forces: Force[] = [];
  readonly positionLin: V3;
  readonly positionAng = quat();
  readonly initialLin = vec3();
  readonly initialAng = quat();
  readonly inertialLin = vec3();
  readonly inertialAng = quat();
  readonly velocityLin: V3;
  readonly velocityAng = vec3();
  readonly prevVelocityLin: V3;
  /** Full widths along each local axis. */
  readonly size: V3;
  mass: number;
  readonly moment: V3;
  friction: number;
  radius: number;

  constructor(
    solver: Solver,
    size: ArrayLike<number>,
    density: number,
    friction: number,
    position: ArrayLike<number>,
    velocity: ArrayLike<number> = [0, 0, 0],
  ) {
    this.solver = solver;
    this.size = vec3();
    this.positionLin = vec3();
    this.velocityLin = vec3();
    this.prevVelocityLin = vec3();
    this.moment = vec3();
    this.friction = friction;
    this.mass = this.radius = 0;
    this.setBoxData(size, density, friction, position, velocity);
    solver.bodies.push(this);
  }

  /** @internal Refill a scratch box for packing only. Rotation and spin are set by World. */
  setBoxData(size: ArrayLike<number>, density: number, friction: number, position: ArrayLike<number>, velocity: ArrayLike<number>): void {
    this.friction = friction;
    for (let a = 0; a < 3; a++) {
      this.size[a] = size[a];
      this.positionLin[a] = position[a];
      this.velocityLin[a] = this.prevVelocityLin[a] = velocity[a];
    }

    // Mass properties and bounding radius
    const [sx, sy, sz] = this.size;
    this.mass = sx * sy * sz * density;
    this.moment[0] = ((sy * sy + sz * sz) / 12) * this.mass;
    this.moment[1] = ((sx * sx + sz * sz) / 12) * this.mass;
    this.moment[2] = ((sx * sx + sy * sy) / 12) * this.mass;
    this.radius = length([sx * 0.5, sy * 0.5, sz * 0.5]);
  }

  constrainedTo(other: Rigid): boolean {
    for (const f of this.forces) {
      if ((f.bodyA === this && f.bodyB === other) || (f.bodyA === other && f.bodyB === this)) return true;
    }
    return false;
  }
}

/** The per-body 6x6 linear system (Eqs. 5, 6): [lin, crossᵀ; cross, ang]·dx = -rhs. */
export interface BodySystem {
  lhsLin: M3;
  lhsAng: M3;
  lhsCross: M3;
  rhsLin: V3;
  rhsAng: V3;
}

export const bodySystem = (): BodySystem => ({ lhsLin: mat3(), lhsAng: mat3(), lhsCross: mat3(), rhsLin: vec3(), rhsAng: vec3() });

/** Common interface for all forces. When bodyA is null the force attaches bodyB to the world. */
export abstract class Force {
  readonly solver: Solver;
  readonly bodyA: Rigid | null;
  readonly bodyB: Rigid;

  constructor(solver: Solver, bodyA: Rigid | null, bodyB: Rigid) {
    this.solver = solver;
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    solver.forces.push(this);
    bodyA?.forces.push(this);
    bodyB.forces.push(this);
  }

  /** Unlink from the solver and both bodies (the C++ destructor). */
  destroy(): void {
    const list = this.solver.forces;
    const i = list.indexOf(this);
    if (i >= 0) list.splice(i, 1);
    this.unlinkFromBodies();
  }

  /** Unlink from the bodies only; used when the solver rebuilds its own list in bulk. */
  unlinkFromBodies(): void {
    for (const body of [this.bodyA, this.bodyB]) {
      if (!body) continue;
      const i = body.forces.indexOf(this);
      if (i >= 0) body.forces.splice(i, 1);
    }
  }

  /** Cache anything constant over the step and warm-start. Returning false removes the force. */
  abstract initialize(): boolean;
  /** Stamp this force's gradient and Hessian for `body` into its linear system. */
  abstract updatePrimal(body: Rigid, alpha: number, sys: BodySystem): void;
  abstract updateDual(alpha: number): void;
}
