// The ground and everything that stands on it.
import { createGround } from "../ground.js";
import { createShrine } from "./shrine.js";

export function createProps(ctx) {
  const ground = createGround(ctx);
  createShrine(ctx, ground);
  return ground;
}
