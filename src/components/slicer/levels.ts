export type Tier = "easy" | "medium" | "hard" | "expert";

export type Level = {
  id: number;
  name: string;
  hint: string;
  tier: Tier;
  objectId: string;
  unified: boolean;
  goalPieces: number;
  maxCuts: number;
  seconds: number;
  spin: number;
};

export const TIERS: { id: Tier; label: string; colorClass: string }[] = [
  { id: "easy", label: "Easy", colorClass: "text-accent" },
  { id: "medium", label: "Medium", colorClass: "text-fg" },
  { id: "hard", label: "Hard", colorClass: "text-warn" },
  { id: "expert", label: "Expert", colorClass: "text-danger" },
];

export const LEVELS: Level[] = [
  { id: 1, name: "First Spark", hint: "One swipe. Two pieces.", tier: "easy", objectId: "block", unified: true, goalPieces: 2, maxCuts: 4, seconds: 0, spin: 0 },
  { id: 2, name: "Split the Beam", hint: "Cut the plank twice.", tier: "easy", objectId: "plank", unified: true, goalPieces: 3, maxCuts: 5, seconds: 0, spin: 0 },
  { id: 3, name: "Twin Cubes", hint: "Break both blocks.", tier: "easy", objectId: "twin", unified: false, goalPieces: 4, maxCuts: 6, seconds: 0, spin: 0 },
  { id: 4, name: "Needle Intro", hint: "Three from the shaft.", tier: "easy", objectId: "needle", unified: false, goalPieces: 4, maxCuts: 6, seconds: 0, spin: 0 },
  { id: 5, name: "Stool", hint: "Seat or a leg.", tier: "easy", objectId: "stool", unified: false, goalPieces: 7, maxCuts: 8, seconds: 0, spin: 0 },
  { id: 6, name: "Lamp", hint: "Base, stem, shade.", tier: "easy", objectId: "lamp", unified: false, goalPieces: 5, maxCuts: 7, seconds: 0, spin: 0 },
  { id: 7, name: "Frame", hint: "Open the picture.", tier: "easy", objectId: "frame", unified: false, goalPieces: 6, maxCuts: 8, seconds: 0, spin: 0 },
  { id: 8, name: "Tower", hint: "Topple the stack.", tier: "easy", objectId: "tower", unified: false, goalPieces: 7, maxCuts: 8, seconds: 0, spin: 0 },
  { id: 9, name: "Bottle", hint: "Neck or body.", tier: "easy", objectId: "bottle", unified: false, goalPieces: 9, maxCuts: 10, seconds: 0, spin: 0 },
  { id: 10, name: "One Mesh Cube", hint: "Four pieces, one body.", tier: "easy", objectId: "block", unified: true, goalPieces: 4, maxCuts: 5, seconds: 0, spin: 0 },

  { id: 11, name: "The Chair", hint: "Classic. Three extra cuts.", tier: "medium", objectId: "chair", unified: false, goalPieces: 18, maxCuts: 8, seconds: 0, spin: 0 },
  { id: 12, name: "Dining Table", hint: "Take a leg or the top.", tier: "medium", objectId: "table", unified: false, goalPieces: 12, maxCuts: 8, seconds: 90, spin: 0 },
  { id: 13, name: "Park Bench", hint: "Five extra shards.", tier: "medium", objectId: "bench", unified: false, goalPieces: 13, maxCuts: 9, seconds: 80, spin: 0 },
  { id: 14, name: "Crate", hint: "Open the slats.", tier: "medium", objectId: "crate", unified: false, goalPieces: 24, maxCuts: 10, seconds: 80, spin: 0 },
  { id: 15, name: "Column", hint: "Drop a drum.", tier: "medium", objectId: "column", unified: false, goalPieces: 9, maxCuts: 8, seconds: 70, spin: 0 },
  { id: 16, name: "Stairs", hint: "Split the treads.", tier: "medium", objectId: "stairs", unified: false, goalPieces: 14, maxCuts: 9, seconds: 75, spin: 0 },
  { id: 17, name: "Solid Chair", hint: "One mesh. Eight pieces.", tier: "medium", objectId: "chair", unified: true, goalPieces: 8, maxCuts: 10, seconds: 70, spin: 0 },
  { id: 18, name: "Solid Table", hint: "One mesh. Seven pieces.", tier: "medium", objectId: "table", unified: true, goalPieces: 7, maxCuts: 9, seconds: 65, spin: 0 },
  { id: 19, name: "Twins Plus", hint: "Six pieces from two.", tier: "medium", objectId: "twin", unified: false, goalPieces: 6, maxCuts: 6, seconds: 50, spin: 0 },
  { id: 20, name: "Lamp Rush", hint: "Six pieces, 50 seconds.", tier: "medium", objectId: "lamp", unified: false, goalPieces: 6, maxCuts: 6, seconds: 50, spin: 0 },

  { id: 21, name: "Needlework", hint: "Thin target. Stay precise.", tier: "hard", objectId: "needle", unified: true, goalPieces: 5, maxCuts: 5, seconds: 40, spin: 0 },
  { id: 22, name: "Tower Tax", hint: "Nine pieces, seven cuts.", tier: "hard", objectId: "tower", unified: false, goalPieces: 9, maxCuts: 7, seconds: 45, spin: 0 },
  { id: 23, name: "Chair Budget", hint: "Five extra. Five cuts.", tier: "hard", objectId: "chair", unified: false, goalPieces: 20, maxCuts: 5, seconds: 50, spin: 0 },
  { id: 24, name: "Table Tax", hint: "Four extra. Four cuts.", tier: "hard", objectId: "table", unified: false, goalPieces: 13, maxCuts: 4, seconds: 45, spin: 0 },
  { id: 25, name: "Spin Cube", hint: "It turns. Lead the cut.", tier: "hard", objectId: "block", unified: true, goalPieces: 6, maxCuts: 6, seconds: 40, spin: 1.4 },
  { id: 26, name: "Spin Frame", hint: "Orbiting picture.", tier: "hard", objectId: "frame", unified: false, goalPieces: 8, maxCuts: 6, seconds: 40, spin: 1.1 },
  { id: 27, name: "Crate Rush", hint: "Eight extra, 40 seconds.", tier: "hard", objectId: "crate", unified: false, goalPieces: 26, maxCuts: 8, seconds: 40, spin: 0 },
  { id: 28, name: "Solid Stairs", hint: "One mesh. Ten pieces.", tier: "hard", objectId: "stairs", unified: true, goalPieces: 10, maxCuts: 10, seconds: 45, spin: 0 },
  { id: 29, name: "Bottle Dash", hint: "Four extra. Fast.", tier: "hard", objectId: "bottle", unified: false, goalPieces: 11, maxCuts: 5, seconds: 35, spin: 0 },
  { id: 30, name: "Bench Lock", hint: "Six extra, six cuts.", tier: "hard", objectId: "bench", unified: false, goalPieces: 14, maxCuts: 6, seconds: 40, spin: 0.6 },

  { id: 31, name: "Perfect Three", hint: "Three cuts. Four pieces.", tier: "expert", objectId: "block", unified: true, goalPieces: 4, maxCuts: 3, seconds: 22, spin: 0 },
  { id: 32, name: "Master Chair", hint: "Eight extra. Eight cuts.", tier: "expert", objectId: "chair", unified: true, goalPieces: 8, maxCuts: 8, seconds: 40, spin: 0 },
  { id: 33, name: "Whirl Tower", hint: "Spinning stack.", tier: "expert", objectId: "tower", unified: true, goalPieces: 8, maxCuts: 7, seconds: 28, spin: 1.6 },
  { id: 34, name: "Frame Surgery", hint: "Eight pieces, four cuts.", tier: "expert", objectId: "frame", unified: true, goalPieces: 8, maxCuts: 4, seconds: 26, spin: 0 },
  { id: 35, name: "Needle Ballet", hint: "Spinning needle.", tier: "expert", objectId: "needle", unified: true, goalPieces: 5, maxCuts: 4, seconds: 20, spin: 1.8 },
  { id: 36, name: "Table Blitz", hint: "Six from one mesh.", tier: "expert", objectId: "table", unified: true, goalPieces: 6, maxCuts: 5, seconds: 24, spin: 0.8 },
  { id: 37, name: "Crate God", hint: "Ten extra. Seven cuts.", tier: "expert", objectId: "crate", unified: true, goalPieces: 10, maxCuts: 7, seconds: 28, spin: 0 },
  { id: 38, name: "Column Storm", hint: "Ten pieces, six cuts.", tier: "expert", objectId: "column", unified: true, goalPieces: 10, maxCuts: 6, seconds: 24, spin: 1.0 },
  { id: 39, name: "Stairs God", hint: "Twelve from one mesh.", tier: "expert", objectId: "stairs", unified: true, goalPieces: 12, maxCuts: 9, seconds: 30, spin: 0.7 },
  { id: 40, name: "Final Form", hint: "Chair. Twelve pieces. Nine cuts. Spin.", tier: "expert", objectId: "chair", unified: true, goalPieces: 12, maxCuts: 9, seconds: 28, spin: 0.9 },
];

export function levelById(id: number): Level {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}

export function extraPieces(level: Level, catalogStart: number) {
  return Math.max(1, level.goalPieces - Math.max(1, catalogStart));
}

export function adaptedGoal(level: Level, startPieces: number, catalogStart: number) {
  if (startPieces === catalogStart) return level.goalPieces;
  return startPieces + extraPieces(level, catalogStart);
}

export function starsFor(level: Level, cuts: number, pieces: number, elapsed: number, startPieces: number): 0 | 1 | 2 | 3 {
  if (pieces < level.goalPieces) return 0;
  if (level.maxCuts > 0 && cuts > level.maxCuts) return 0;
  if (level.seconds > 0 && elapsed > level.seconds) return 0;
  const needed = Math.max(1, level.goalPieces - startPieces);
  if (cuts <= needed) return 3;
  if (cuts <= level.maxCuts - 1 || (level.seconds > 0 && elapsed <= level.seconds * 0.65)) return 2;
  return 1;
}
