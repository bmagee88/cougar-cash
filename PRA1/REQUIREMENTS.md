# PRA1 • Requirements

[Game manifest](PROJECT.md) · [Design notes](DECISIONS.md) · [Work plan](TODO.md)

These are targets for the future game. The checks describe how to demonstrate each group of requirements in a playable build. Examples do not set final prices, controls or difficulty.

## Browser and classroom

**R01 — Independent browser project.** Keep the game, its assets, configuration and any services it needs within an independently movable project. It must run without Cougar Cash routes, packages installed by the parent project, accounts, currency or servers.

**R02 — Play while art is unfinished.** Interactions, physics, dialogue and safety must work with crude placeholder sprites and frames. Replacing artwork must preserve the underlying rules, saved collection entries and interaction points.

**Check** — Move PRA1 to a clean location and follow its own setup instructions. Complete an interaction with placeholder art, replace the art and repeat it without editing game logic.

## Kind interactions and driving

**R03 — A tap and a compliment.** An attempted punch extends an arm for a gentle tap and triggers a funny, kind speech bubble. Nobody takes damage or gets knocked back. Keep dialogue and visual content school-appropriate throughout the game.

**R04 — TESTLA protects living creatures.** Players can adjust how early or strongly the car slows down. Every setting must prevent running over people, players, animals and other living creatures. Protection holds in reverse, at speed, on landing, during mechanical trouble and in sandbox mode. A last-moment stop or safe repositioning must cover cases where gradual slowing cannot work.

**R05 — Separate driving assists.** Provide independent settings for slowing near vehicles and near objects. Players can enable, disable or adjust each without weakening protection for living creatures. An occupied vehicle still protects the people inside.

**R06 — Seat belt.** Give the player a dedicated buckle button, an audible click and a visible change from unbuckled to buckled. Show the current state whenever the player gets in.

**Check** — Try the tap on a pedestrian. Try all four on/off combinations of car and object assists at the gentlest creature setting. Reverse toward a duck and land near a pedestrian. Verify the living characters stay safe and that the belt indicator agrees with the click.

## Getting and keeping cars

**R07 — Ask the owner.** Approach an occupied car and choose “Can I have your car?” or enter an offer. The owner can give it away, accept the offer or counter with a price. The player can agree, revise the offer or walk away. Starter junkers are free on request. The owner willingly gives up the driver's seat when the deal closes.

**R08 — Each owner has a right price.** Car rarity and owner personality influence the target price, with a little individual variation. Some valuable or rare cars also require a variable payment to transfer the title. Show the offer, any title charge and the total before confirmation. A failed or declined deal leaves money and ownership unchanged.

**R09 — Expandable garage.** Keep each owned vehicle's identity, condition and faults separate, even for two cars of the same model. Let players store and retrieve cars and expand garage capacity. Explain what to do when storage is full before taking money or giving up a car.

**Check** — Start with no money and obtain a free junker. Negotiate with two different owners of the same model. Decline one deal, then complete a deal with a title fee. Verify the total is charged once, expand the garage and retrieve the same cars.

## Mechanical mysteries

**R10 — Faults affect play.** Each car has its own set of mechanical problems. A fault produces observable clues and a corresponding effect on driving or starting. Repairing one fault clears its own effects while any other faults remain.

**R11 — Investigate or use the garage.** Get out and walk to the hood to inspect the car. Offer a garage service path and a slower hands-on investigation. Reveal educational dialogue as the player spends time investigating. Underline key terms and make them selectable by pointer, touch or keyboard. Opening and closing a definition returns the player to the same clue.

**Check** — Give two similar cars different problems. Follow a clue, open a term and return to the investigation. Resolve one problem, then use garage service on the other car. Verify that each outcome matches its symptoms.

## Work and sandbox

**R12 — Go to work.** Freelance jobs present practice problems. Completing them earns in-game money and builds relevant abilities. Let players see feedback, skill growth and how that growth leads to better pay. Money supports deals, garage service and expansion.

**R13 — Earn sandbox play.** Show progress toward a work milestone. Once reached, let the player explore and play freely without needing to keep completing jobs. TESTLA, kind interactions and school account restrictions still apply.

**Check** — Complete a first job, observe an increase in both money and skill, earn a higher payout and cross the visible milestone. Play in sandbox without taking another job.

## Student art and the camera

**R14 — Upload art by view.** Provide a student-art submission option with four labeled corner slots for each directional asset. The first view is enough to submit for review. Accept the remaining views later under the same identity. Support optional broken artwork, speech bubbles and interface frames. Flat interface art can use one image across views.

**R15 — Replaceable interface.** Provide speech bubbles with a clear speaker, legible text, choice buttons, underlined terms and basic frames for the game's screens. Start with intentionally rough art. Student replacements must leave text, click targets and controls usable.

**R16 — Photograph every asset.** The in-game camera can collect every game art asset, including cars, characters, plants, terrain, props, broken artwork, bubbles and interface art. Make it possible to select the intended subject when several overlap. Show the discovery, rarity and album entry. Some assets should be harder to encounter. Photographing a car and owning it are separate achievements.

**Check** — Add a one-view student sprite, photograph it and later add the other three views. Keep the original discovery. Photograph a rare car without buying it, a fallen sign, a terrain tile and a bubble frame. The camera must also work without access to the device camera.

## Sessions and collections

**R17 — Guest play.** Guests can play in or out of school. Clearly explain before play that their progress and collections last only for the session. End the session without retaining a guest save.

**R18 — Personal play outside school.** Allow personal sign-in and persistent collections outside school. Restore the player's album, owned cars and garage on return. Block personal sign-in in school, including attempts to resume an existing personal session. Guest play remains available. A school access policy still needs to be chosen.

**Check** — End a guest session and start fresh. Save a personal collection outside school, try to reopen it at school and then return outside school. Verify that the collection was unavailable at school and remains intact afterward.

## World, elevation and physics

**R19 — Generate connected sectors.** Build the world in sections as the player explores. Vary biomes, land types and elevation. Preserve already generated terrain when generation rules change. New sectors must blend with existing neighbors, including shared corners, slopes, roads, shorelines and biome transitions.

**R20 — Give every map pixel a height.** Each terrain pixel has world coordinates x and y and a height z relative to sea level. Each placed asset adds local heights at its footprint pixels to the supporting surface, which can itself be an asset. Keep absolute surface heights available for movement, takeoff, falling and landing. A sprite's decorative pixels do not automatically become solid ground.

**R21 — Show depth with 2D sprites.** Start with one fixed corner view using the requested 45° diagonal look. Place, sort and obscure sprites according to their world positions and elevation. Prepare for four corner views. Support hand-drawn and model-generated sprites, including the missing-view behavior in R33. Changing the viewing corner later must preserve world coordinates and physics.

**R22 — Move over the same surfaces players see.** Players, cars and movable objects use the elevation created by terrain and fixed assets. Support slopes, jumps, airborne motion, gravity and landing on valid surfaces. Driving off a raised ramp must preserve the car's launch height and momentum.

**R23 — Temporary breakage.** Breakable objects have individual force thresholds. A sufficient impact makes the object fall, using optional broken art or a placeholder, and updates its physical footprint. Below the threshold it stays intact. Unloading the owning sector clears impact damage. Album discoveries survive the reset within the applicable session or save. A deliberate property demolition under R27 persists.

**Check** — Generate two neighboring sectors, change the generation rules and fill in a corner beside both. Cross the seams on foot and by car. Launch from a ramp placed on another raised asset. Bump a sign gently, then hard enough to topple it. Unload and revisit. Check its appearance, collision surface and album entry.

## Student waitlist and admin review

**R24 — Submit, review and publish.** Students can upload artwork and its tags to a private waitlist during class without signing into a personal game account. Show the submission's status and any revision feedback. Only the project owner or an authorized admin can approve or reject a submission in an owner menu or separate admin app. Only approved versions can appear in the world, album catalog or donation options. Keep the current approved version available while a revision awaits review.

**R25 — Tag the art and its shape.** Save the images, tags and coordinate maps together for each revision. Allow selection by pixel or region. Map sprite pixels (u, v) to local (x, y, z) coordinates relative to the asset anchor, including height ranges for solid parts. Mark decorative pixels, gaps, support surfaces, collision areas and interaction points. Include view, variant, asset type, placement, rarity, behavior, property eligibility, creator credit and creator school. Admins can inspect, correct and validate tags before approval. See the [tagging guide](DECISIONS.md#tagging-guide).

**R26 — Monochrome 3D inspection.** Let reviewers switch between the original art and a rotatable, zoomable monochrome 3D model built from the tagged coordinates. Show axes, ground contact and height slices. Selecting a point reveals its coordinates and the corresponding sprite pixels, and vice versa. Let the reviewer correct the map and preview the result before publishing.

**Check** — Submit a one-view kiosk from class. Verify it stays private. Use the monochrome preview to spot a filled-in doorway and a floating roof. Reject with feedback, resubmit, fix the tags and approve. Check that the doorway is passable in play and that a pending replacement leaves the approved kiosk unchanged.

## Personal property and resale

**R27 — Own, demolish and rebuild.** A personal account can own individual properties in the world. Only the current owner can pay to demolish or rebuild one. Show each action's cost and resulting state before confirmation. Keep ownership of the site after demolition. Save changes across sessions and sector reloads, including the matching physical surfaces. The original student design, other copies, creator credit and photos remain intact.

**R28 — List inactive property.** Track qualifying owner activity separately for each property. Show what counts and when the inactivity period expires. When it expires, the world automatically lists that property for sale, even if the owner is offline or the sector is unloaded. Show the property's current condition and asking price. The seller retains ownership until someone buys it.

**R29 — Pay the previous owner.** Another personal account can buy a listed property. Confirm payment, transfer that site in its current condition, credit the full sale price to the former owner's account, close the listing and restart the activity clock together. The seller receives the proceeds even while offline. Failed or duplicate purchases must never charge or credit anyone twice.

**Check** — Own two kiosks. Demolish one, reload the sector and rebuild it. Keep using only that kiosk and advance the test clock. Verify only the idle kiosk is listed. Have two buyers try to buy it at once. Verify one sale, one seller credit, and that only the new owner can change that property.

## Free play and school donations

**R30 — Support an asset.** Keep PRA1 free to play. Optional real-money donations to an approved asset direct a disclosed share to its creator's school. Show the school, its share and where the remainder goes before confirmation. The school follows the artwork through property sales, demolition and rebuilding. Donations grant no coins, ownership, unlocks or gameplay advantages.

**R31 — Support a school directly.** Anyone can choose a school and donate directly without creating or signing into a PRA1 account, selecting an asset or starting the game. Confirm the school, amount and any fees before payment. Keep donation records separate from game saves and property transactions. Keep student identities private.

**Check** — Use test payments. Donate to a kiosk design after one copy changes owners. Verify the agreed share goes to the creator's school. While signed out, choose a different school and donate directly. Verify the second donation goes to that school without the asset split. Confirm that a canceled payment creates no credit and no game balance changes.

## Optional 3D pixel editor and missing views

**R32 — Build once and view from any angle.** Students can choose a 3D pixel editor alongside the existing 2D upload option. Let them place, paint and erase individual voxels on an x, y, z grid, fill a selected volume, carve openings and inspect layers. Rotate and tilt the preview freely. Generate a 2D pixel-art sprite from any viewing direction, including angles between the four corners. Save the editable model, anchor and tags together and submit them through the same waitlist and monochrome review process.

**R33 — Face the viewer when a view is missing.** If an approved asset has no matching sprite and cannot generate the requested angle, turn its available artwork toward the camera. Accept the visual mismatch. Keep the sprite attached to its anchor and preserve the object's actual heading, footprint, height, collision surfaces and interaction points. Use the matching view again as soon as one is available.

**Check** — Fill a kiosk wall, cut a doorway and add a window only on the back. Preview the model from above, behind and between corners. Check that the window appears from the correct directions. Then preview a front-only drawing with no model. Verify it faces the camera from behind and that the doorway still works at its original coordinates. Approve a rear drawing and confirm it replaces the fallback in that view.
