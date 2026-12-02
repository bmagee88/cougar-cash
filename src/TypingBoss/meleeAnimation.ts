import { TypingBossClassId, TypingBossProjectile } from "./types";
import weaponRepair from "./weaponRepairAnchors";

export const MELEE_APPROACH_MS = 620;
export const MELEE_RETURN_MS = 440;
export const MELEE_SWING_MS = 360;

export const MELEE_MOTION = {
  rogue: { lift: .40, lean: 12 },
  barbarian: { lift: .54, lean: 7 },
  paladin: { lift: .34, lean: 5 },
};

export const MELEE_ATLASES: Partial<Record<TypingBossClassId, {
  filename: string; width: number; anchors: number[];
}>> = {
  rogue: { filename: "rogue-combat-v2.webp", width: weaponRepair.rogue.cellWidth, anchors: weaponRepair.rogue.weaponAnchors },
  barbarian: {
    filename: "barbarian-combat.webp", width: 96,
    // Foot centers from the original axe row, in source pixels.
    anchors: [61.3808, 58.0698, 50.9777, 53.6706, 50.3669, 42.855],
  },
};

export function isMeleeClass(classId?: TypingBossClassId): classId is keyof typeof MELEE_MOTION {
  return classId === "rogue" || classId === "barbarian" || classId === "paladin";
}

export function isMeleeAttack(shot: TypingBossProjectile, classId?: TypingBossClassId) {
  return isMeleeClass(classId) && shot.kind === "damage" && shot.summonSlot === undefined && !shot.consumeTick;
}
