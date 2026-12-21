# PRA1 • Design decisions

[Game manifest](PROJECT.md) · [Requirements](REQUIREMENTS.md) · [Open questions](STATE.md)

## Settled in the brief

| Decision | Why it matters | Requirements |
| --- | --- | --- |
| Keep PRA1 self-contained and browser-based. | A class can take the folder to its own project without bringing Cougar Cash along. | R01 |
| Build behavior with placeholders and let students replace the art. | Programmers and artists can work at the same time. A new drawing should never disable TESTLA or break a dialogue choice. | R02, R14–R15 |
| Protect living creatures at every assist setting. Turn punches into compliments and get permission for car transfers. | The fun comes from exploring, negotiating and surprising people with kindness. | R03–R08 |
| Give cars individual histories and keep the photo album separate from the garage. | A player can discover a rare design long before they can afford one. | R09–R11, R16 |
| Tie higher pay and sandbox access to practice. | Schoolwork has an immediate reward and a longer-term goal. | R12–R13 |
| Offer temporary guest play and reserve saved personal collections for outside school. | Students can play in class without signing in to a personal account. | R17–R18 |
| Use 2D art over a world with real elevation. Start at one corner and accept art for four. | A jump, a ramp and a landing should still make sense from another view. | R19–R22 |
| Clear accidental impact damage on sector unload. | A temporary accident should leave deliberate property changes intact. | R23, R27 |
| Put student uploads on a waitlist for owner or admin approval. Include a monochrome 3D coordinate preview. | Reviewers can check both the artwork and how a player will move around it. | R24–R26 |
| Allow personal accounts to own, demolish and rebuild property at a cost. Automatically list inactive sites and pay the previous owner when sold. | Unused sites become available again and the former owner receives the sale proceeds. | R27–R29 |
| Keep play free. Offer donations tied to artwork and direct, account-free school donations. | Supporters can recognize a student's design or choose a school independently. | R30–R31 |
| Offer a 3D pixel editor alongside 2D uploads. Turn the available drawing toward the viewer when a view is missing. | One model can supply any angle, and a student with one drawing can still contribute. | R32–R33 |

## Proposals to try in a prototype

Everything below is a design proposal. The numbers, names and methods can change after classroom testing.

### Put TESTLA in the driving rules

| What is ahead? | What the player adjusts | What always happens |
| --- | --- | --- |
| Living creature | Choose an early, gentle slowdown or a later, firmer stop. | The car stops short or lands clear. There is no off switch. |
| Another car | Turn vehicle assist off or choose how soon to slow. | The car remains solid. Occupants stay safe. |
| A prop | Turn object assist off or choose how soon to slow. | An impact can topple a breakable prop if it meets the force threshold. |

Before moving the car, check the entire path it would travel during that step, including any landing. If a duck walks out from behind a sign, the duck's protection takes priority even with object assist off. Use the same checks for a plain rectangle and the finished car sprite.

### Make an offer that feels fair

Give each car an instance ID and each owner a personality. Set a target once per owner and car pairing. Start with a value for the model and rarity, apply a small personality adjustment, then add a small, repeatable individual variation. Reopening the same conversation should yield a consistent answer.

| Example encounter | Calculation in game coins | Owner response |
| --- | --- | --- |
| Starter junker | Free, including the title | “Sure! The cup holder is the only part with a warranty.” |
| Collector with a rare wagon | 800 base + 40 sentimental value − 10 individual variation = 830 target | “Seven hundred? I promised the wagon I'd hold out for 830.” |
| Same wagon, separate title charge | 830 agreed price + 45 for the title = **875 total** | “That includes the title. The fuzzy dice are complimentary.” |

Show the title charge before the player agrees. Check the balance and available garage space together, then transfer the car, title and money in one step. Keep the car's faults with its instance when it changes hands.

### Turn clues into a short lesson

Use a small set of clues for each fault. Let players spend time on one observation at a time. A slow start alone can suggest several possibilities.

1. The Crouton cranks slowly. The player selects **Listen** at the hood.
2. A bubble says “The <u>starter</u> sounds tired. What else changes when it tries to turn?” Selecting the word explains its job.
3. **Watch the lights** reveals a dim dashboard. A simulated battery check supplies the next clue. The player can revise a guess without losing the clues.
4. The game explains why the clues fit this car's weak battery. The garage can handle diagnosis and repair at any point.

One possible freelance job uses the same town. A sign painter finishes 3 signs in 12 minutes. How long would 5 take at that rate? The player can reveal a hint about minutes per sign, get feedback on **20 minutes**, then see coins and skill progress awarded together. The curriculum and reward amounts are still open.

### Give students a small art handoff

Keep an art entry separate from each placed copy. For example, ten copies of one sign share a design ID. Each sign has its own position and temporary damage. A student's redraw can replace the image under that design ID.

| Submission field | Example for a student artist |
| --- | --- |
| Name and description | **Late for Work** — A duck crossing sign. The painted duck carries a briefcase. |
| Where to find it | Uncommon beside roads near wetlands |
| Corner slots | Viewed from NE, SE, SW and NW. Fill the class's first corner now. Use the same ground anchor in all views. |
| Ground contact | Mark the bottom of the post. Sketch where the base touches the ground. |
| Extra art | Optional fallen sign with the briefcase popped open |
| Bubble line | “He's got a very important pond meeting.” |

Students can propose tags and mark up their own art. A reviewer can complete technical details before approval. A duck **character** gets living-creature protection. The duck **drawing** inherits the sign's behavior. A flat bubble frame needs a text-safe area and a pointer location.

For the camera, freeze the game view before drawing the camera controls. Let the player cycle through subjects under the focus point, including terrain and interface art. Offer a preview for camera controls and other art that normally disappears in photo mode. Record the art ID and any discovered variants in the album. Repeated photographs of the same design keep a single entry.

### Review an upload

A teacher could issue a classroom submission code and a private tracking receipt for each upload. That lets students check feedback without a personal game login. The waitlist keeps the submitted files and tags even when guest play ends.

The reviewer opens a submission, checks its school attribution, inspects its art and shape, then chooses **Approve** or **Reject with feedback**. Record the reviewer, time, revision and reason. A resubmission starts a new review under the same design ID. Publish the approved art and its matching map together.

### Tagging guide

Show fields appropriate to the asset type. Let students paint regions, copy tags between variants and correct individual pixels. Keep the original drawing untouched.

| Tag group | Fields to capture |
| --- | --- |
| Identity and attribution | Design ID, revision, name, description, category, approved display credit and verified creator school. Keep private submission details out of the public catalog. |
| Image and alignment | Corner view, animation frame, intact or broken variant, pixel dimensions, scale, transparency and anchor pixel (u, v). |
| Shape | Local x, y and z relative to the anchor, solid height intervals, footprint, gaps, decorative pixels, walkable or drivable surfaces, support points and overhangs. |
| Behavior | Living status, material, collision response, break force, fallen shape, interaction points such as doors and hoods, and dialogue. |
| World placement | Biomes, land types, rarity, allowed slopes, orientation, spacing and whether a placed copy may be owned. |
| Interface art | Text bounds, stretchable margins, pointer position and button areas. Flat frames can skip world geometry. |

**Example inspection** — A kiosk has a floor at local z = 0, an open doorway from z = 1 through 5 and a lintel at z = 6. Place it on a test pad at world z = 12. The lintel should read 18 in world coordinates. In the monochrome view, hide the artwork, rotate the shape and slice at local z = 3. The doorway should be empty. Select any stray block to highlight its source pixels. Correct the tags and walk a test character through the opening.

Build that preview from the same solid surfaces used for collisions. A reviewer can inspect all sides of the shape even if a student has drawn only one corner.

### Choose the artwork for a viewing angle

The editor can preview any angle while the first playable camera stays at one corner. A voxel model stores the colors and shape needed to draw the object from different directions. The monochrome collision preview alone cannot supply missing artwork.

For the current pose or variant, try these options in order.

1. **Matching drawing.** Use the approved hand-drawn sprite if the artist supplied that view.
2. **Generated view.** If an approved voxel model exists, project it from the requested direction relative to the object's heading. Reuse the resulting sprite for repeated views of that model revision.
3. **Face the viewer.** Display the designated default sprite facing the camera, a technique called billboarding. If there is only one drawing, use it as the default. Rotate only the displayed image around its anchor.

For example, a front-only car may appear to face the viewer even as it drives away. Its wheels still travel along the road and the hood interaction stays at the physical front of the car. All views share the same album entry.

### Separate a design from a property

Imagine two **Pond Stop** kiosks drawn by the same class. Both share a design and a creator school. Each site has its own property ID, location, owner, built or demolished state, last qualifying activity and optional listing. Load the saved property state over the generated map, then apply temporary impact damage. A sector reload clears only the last layer.

Use earned game coins for demolition, rebuilding and resale. For example, visiting and operating the west kiosk could refresh its clock while the east kiosk remains idle. A passerby's photo or the owner's work elsewhere would leave the east clock alone. Warn the owner before listing it. A completed sale for 600 coins deducts 600 from the buyer and credits 600 to the seller. A second purchase attempt against the same listing changes nothing.

### Keep donations separate from property sales

| Donor choice | Destination |
| --- | --- |
| **Support Pond Stop** | Look up the approved design's creator school. Show the donor the allocation before payment and retain that allocation with the donation record. A new kiosk owner cannot redirect it. |
| **Choose a school** | Let a signed-out visitor search by school and location, confirm the intended recipient and donate directly. Skip the artwork split. |

Record a confirmed payment once, track what each school is owed and reconcile any reversals with the original allocation. Keep these records outside the coin economy. The percentage, remaining recipient, fees and payout arrangements are open decisions.

### Stack surfaces in world coordinates

Use a world pixel as a horizontal map sample. Screen pixels change with projection and zoom. At each world coordinate, start with terrain height relative to sea level, where **z = 0**. Add solid surfaces from the supporting assets. Keep the support identity with each surface so a bridge can have both a deck and a usable space below.

| At world pixel (120, 44) | Local contribution | Surface z above sea level |
| --- | --- | --- |
| Hillside | Terrain at 12 | 12 |
| Platform on hillside | +3 | 15 |
| High end of ramp on platform | +2 | 17 |

A car leaving this pixel launches from **17**. If the next ground sample is **10**, the car travels through the air until its path meets a valid surface. The camera never forces it down to 10. A rigid prop uses one placement height and a local shape across its footprint so it keeps its shape on uneven land.

Project the same world from a diagonal corner. A useful first mockup turns the view 45° across the ground plane and looks down 45°. Compare it with a shallower pixel-art view before fixing the art grid. Keep the three world axes independent of how they appear on screen.

### Let new terrain meet an older map

The important test is a **new** sector meeting two **old** neighbors made with a previous generator. A shared seed alone cannot preserve a border after the generation rules change.

1. **Keep a base map.** Identify each sector by world seed and integer grid coordinates. Save its generator version and settled terrain, fixed placements and borders. Keep this base separate from player saves and temporary damage.
2. **Share border data.** Give each common edge one world-coordinate key and each junction one corner key. Record height samples, slope, water levels, biome weights, road and river crossings, widths and directions. Two sectors read the same boundary in the same coordinate order.
3. **Build from the outside in.** Reuse every existing edge and corner first. For unexplored boundaries, derive shared values from world coordinates. Generate proposed interior terrain with the new rules.
4. **Blend inside the new sector.** Pin the existing boundary values. Ease heights, slopes and biome weights into the proposed interior over a transition strip. Where strips overlap, solve both edges together around their shared corner. Continue roads and watercourses from their recorded positions and directions. Widen the strip or reroute the interior if necessary. Leave the old land intact.
5. **Check before keeping it.** Compare matching samples, trace each crossing and drive the joins. If a join fails, regenerate the new interior against the same boundaries. Save accepted borders for the next neighbor.

For example, an old west neighbor brings in a road at z = 12. An old north neighbor shares a pond shore at z = 9. The new hills may rise to 24 farther inland. Continue the road at 12 and carry the shore at 9 before climbing. Both old sectors keep their original pixels.

Assign a prop spanning a border to one owning sector. Keep its temporary fallen state while that sector is active. When it unloads, discard the damage. On return, restore the footprint appropriate to the site's saved state. A photo of the fallen sign stays in the album for the life of the session or personal save.
