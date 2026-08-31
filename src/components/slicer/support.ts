import type { Piece } from "./types";
import { getHandle } from "./registry";
import { isGlueable, pieceWorldAabb } from "./glue";

/** Pieces sitting on the floor stay anchored. Everything else can fall. */
const GROUND_Y = 0.08;

/**
 * After a cut, only parts that themselves rest on the floor stay static.
 * Upper islands (canopy, rails, shelves) become dynamic so they drop —
 * remaining welds still hold a falling cluster together.
 */
export function dropUnsupported(pieces: Piece[]): Piece[] {
  return pieces.map((p) => {
    if (!p.fixed) return p;
    if (p.glued === false || p.generation > 0) return { ...p, fixed: false };
    if (!isGlueable(p)) return { ...p, fixed: false };
    const aabb = pieceWorldAabb(p, getHandle(p.id)?.mesh);
    if (aabb.min.y <= GROUND_Y) return p;
    return { ...p, fixed: false };
  });
}
