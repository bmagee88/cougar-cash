# PRA1 • Work plan

[Game manifest](PROJECT.md) · [Requirements](REQUIREMENTS.md) · [Current state](STATE.md)

This is a proposed build order for a future implementation. All tasks are open. Use the matching requirement checks before marking work complete.

## 1. Try one street with the class

- [ ] Sketch a starter car, a person, a duck, a breakable sign, a speech bubble and a button. Compare the viewing angles and agree on a common scale and ground anchor. **R02, R14–R15, R21**
- [ ] Start an independent browser project with a guest-only session, one short street, a raised ramp and a garage. Verify it runs outside the parent repository. **R01, R17, R20–R22**
- [ ] Make it possible to walk up, tap and compliment someone, ask for a free car, accept the keys, get in and buckle up. **R03, R06–R07**
- [ ] Implement TESTLA with separate car and object settings. Test the duck, a parked car and the sign, including a jump and a reverse approach. **R04–R05, R22**
- [ ] Photograph the car before acquiring it. Photograph the sign before and after it falls. Verify the album, garage and sector reset each track the right thing. **R09, R16, R23**

**First playtest** — Can a student find the car, get permission, buckle up, stop safely for the duck and collect a classmate's drawing without help? End the guest session and check that the next student starts fresh.

## 2. Give the car a story

- [ ] Add personality and rarity pricing, counteroffers and title payments. Test a declined deal, insufficient funds, full storage and an expanded garage. **R07–R09**
- [ ] Give two cars distinct faults. Build the walk-to-hood investigation, selectable terms, diagnosis feedback and garage service. Make sure a stranded starter car never blocks access to work or help. **R10–R11**
- [ ] Build one freelance practice set with feedback, visible skill gains, pay, a spending choice and an achievable sandbox milestone. Retest TESTLA in sandbox. **R04, R12–R13**

## 3. Bring in student work

- [ ] Build four corner slots, optional fallen art, rough defaults and replaceable interface frames. **R02, R14–R15**
- [ ] Create classroom submissions, a private waitlist and an owner or admin review screen. Test rejection, feedback, resubmission, approval and a pending revision without a personal game login. **R14, R17–R18, R24**
- [ ] Add the [tagging fields](DECISIONS.md#tagging-guide), pixel and region selection, coordinate tools and creator school verification. Build a monochrome 3D inspector with rotation, zoom, slices and linked pixel selection. Test a kiosk with a blocked doorway before approval and walk through the corrected version after publication. **R20–R22, R25–R26**
- [ ] Build the optional 3D pixel editor. Test filling a volume, carving a doorway, painting a back window, saving, reopening and submitting the model. Preview a generated sprite from any angle alongside the monochrome collision map. **R24–R26, R32**
- [ ] Test a hand-drawn view, a model-generated view and a single drawing that turns to face the camera. Confirm the anchor, heading and interaction points stay fixed as the preview rotates. **R21, R32–R33**
- [ ] Add rarity and a camera subject picker. Check that every approved asset can be photographed, including terrain, overlapping objects and interface art. Swap an image and add a view without losing discoveries. **R14–R16**

## 4. Grow beyond one street

- [ ] Stream multiple biomes and land types. Generate adjacent sectors in different orders, then change the generator and add a sector beside two old ones. Compare the old terrain, borders, roads, rivers and corners. **R19**
- [ ] Drive across seams, jump from a stacked ramp and drop a movable prop on a lower surface. Verify heights, draw order and the intact and fallen collision shapes of a sign spanning a sector boundary. **R20–R23**

## 5. Test personal saves outside school

- [ ] Define the school access rule and test fresh sign-ins, resumed sessions and unknown school status. Confirm guest play remains available. **R17–R18**
- [ ] Save and restore the album, individual cars and expanded garage outside school. Check that switching to guest play never exposes or overwrites a personal collection. **R09, R16–R18**

## 6. Open the property market

- [ ] Give each ownable site a persistent record. Test buying, paid demolition and rebuilding, including insufficient funds, non-owner attempts, sector reloads and a second copy of the same design. **R18, R23, R27**
- [ ] Track inactivity by site and automatically list eligible properties. Test an offline owner, an unloaded sector and two simultaneous buyers. Verify the sale pays the former owner exactly once. **R28–R29**

## 7. Support schools

- [ ] Choose the donation split and school verification process. Use test payments to follow an asset donation from the approved design to its creator's school before and after a property sale. **R24, R30**
- [ ] Let a signed-out visitor select and support a school directly. Test cancellation, duplicate confirmations and refunds. Verify the school totals and confirm that all gameplay remains free. **R30–R31**

## Later • Rotate the view

- [ ] Test all four corners on the same street with a mix of single drawings, multi-view sprites and voxel models. Verify that changing the view preserves positions, height, interactions, safety and collection identity. **R02, R14, R21–R22, R32–R33**
