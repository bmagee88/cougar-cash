# Lady of Rot

The adult uses the approved v5 concept with the original plum/ivory gown and no root tentacles. Her Rotcap summon uses the original scary child concept.

The animation preview is `/typing-boss/animations?section=rot`. It exposes every sequence and all six frames. The game atlas is `public/assets/typing-boss/rot/combat.webp`; the exportable sheet is `combat.png`. Both are 2592×5184, with six columns, twelve rows, 432px cells and 24px outer padding per cell. All 72 frames were regenerated in six matching high-resolution batches, with 362px native cells and over 300px of standing character detail. The old sources mixed roughly 135px and 208px figures. Registration retains native pixels at 1:1 scale across every sequence, preserving detail density and the collapsed defeat pose. Wide sleeves are extracted at the transparent source gutters so they are not cut at nominal grid lines. Runtime WebP is lossless.

Generated sources and exact built-in imagegen prompts are retained in `output/rot-hires-sources`; a copy of the prompt manifest is beside the atlas. `node scripts/prepare-typing-boss-rot.cjs` reproducibly packs the generated frames without redrawing them. `node scripts/verify-rot-atlas.cjs` checks native resolution, consistent scale, clear source edges, all 72 cells, transparent margins, and the final collapsed pose.

Rows: idle, Claw Attack, Spore Bomb, Spore Wave, Sleep Spore, block, dodge, victory, normal hit, heavy hit, critical hit, defeat. The final defeat frame holds the forward collapse.

The fungal forest uses three independent artwork layers in `public/assets/typing-boss/rot/scenery`: the distant forest and open clearing, transparent nearer trees and shelf fungi, and a transparent low foreground of moss, logs and mushrooms. `RotScenery` shares the artwork across the battle scene and host setup, with the distant forest also used in her typing profile. A subtle mist layer and drifting spores respect reduced-motion preferences. The Lady of Rot animation preview includes a classroom arena view with twelve heroes for checking the composition.

## Combat

Lady of Rot is an adult boss in Host vs. players mode. She uses normal adult damage and the existing promotion password gate at Start. Basic attacks rotate through Claw (one standing player), Spore Bomb (a local group), and Spore Wave (everyone standing). A gold attack replaces the basic attack with Sleep Spore on all participating heroes, including players typing Second Wind. Sleep applies at impact without direct HP damage.

A perfect blue activation spends the Block it would have granted on a Rotcap's hidden HP. With three live Rotcaps, the most injured is healed first. Remaining Block restores the other Rotcaps and then raises the front Rotcap's current and maximum HP. Shots reserve the incoming damage against the first available Rotcap. On impact a surviving Rotcap recoils with a normal, powerful, or critical pose. Any damage above its remaining HP is shown on Lady of Rot with her hit animation. Damage to either counts toward the player's total. Each living Rotcap adds a green prefix word to the next run. A perfect prefix word makes one base-damage claw strike, separate from Lady of Rot's ten words and color bonuses. The prefix stays fixed while that run is being typed.

Sleeping heroes use their held KO artwork in both the scene and typing portrait, with a `Zzz` marker. Their HP and typing access remain intact. All displayed letters are teal and bonus notices are suppressed. Underlying issued words and tickets do not change, so a cast cannot invalidate text already in flight.

A completed sleeping attack fires no projectile, heal, shield cast or summon. Its accepted characters are stored, including colored letters that would normally fund Balanced resource banks. Its earned offense multiplier is saved, defensive gains are deferred until waking, and gold support casts are carried to the next actual attack. Existing active defenses are not taken away. Word-count rules stay stable for words already issued or in flight when sleep lands; these additional letters also join the bank. Monk run lengths and Rogue defensive rolls are applied once rather than replayed with a delayed support cast.

At the next actual attack, stored characters use the same roster divisor as ordinary damage, receive that attack's multiplier, and the saved sleep multiplier applies to the combined attack. Consecutive sleeping attacks add their characters and multiply their saved factors together. Balanced additive power from a run with no white-letter base is retained separately, and unspent Balanced banks continue to survive normally. Saved resources clear only when spent on the real attack. Correcting a mistake still preserves accepted-letter earnings; perfect-word color triggers retain the existing accuracy requirement.

Repeated casts before waking add one sleeping attack per cast. Client prediction and the server use the same shared release rules; snapshots preserve sleep and bank state across reconnects. Batch validation remains atomic and exact retries cannot award a second bank or attack.

Existing zombies remain separate attackers: their prefix words still cause their normal base-damage strike and never enter the owner's ATK or sleep bank. Sleeping prevents the owner's gold summon cast until the eventual real attack.

## Checks

`node --test server/rotCombat.test.js` covers targeting, impact timing, wake-only attacks, accumulated multipliers, all-color Balanced runs, deferred class abilities, atomic validation and retries. `RotBoss.test.tsx` covers teal typing, the held sleep pose, waking, animation routing and young Kraken ocean profiles. The latter now select their scenery by boss ID; the shared young-form sprite class no longer makes them inherit the Wyrm desert background.
