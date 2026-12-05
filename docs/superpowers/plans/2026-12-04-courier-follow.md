# Courier follow on the tracking map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the customer tracking page the camera follows the courier once it is on the map; any user move pauses following; a visible "Locate courier" button resumes it; a "How to move the map" card explains the controls (EN/NL).

**Architecture:** The renderer's `CameraRig` already glides to a follow point each frame (`setFollow`). This change makes a user move pause that follow (a capture-phase `pointerdown` plus the existing `start` event) and reports the pause through a new `onFollowChange` renderer option. The tracking mount turns follow on when the courier appears, shows the locate button and the help card, and tracks the paused state per delivery.

**Tech Stack:** TypeScript, Three.js (`OrbitControls`), Vitest (+ happy-dom), Vite, the existing `@dt/renderer` and `@dt/tracking` packages.

**Spec:** `docs/superpowers/specs/2026-12-04-courier-follow-design.md`

## Global Constraints

- Follow starts once the courier is on the map; before that the overview stays (`frameAll`, unchanged).
- A user move (any pointer press on the map, wheel, pinch, two-finger) pauses follow. "Locate courier" resumes it.
- No panning while following: `controls.enablePan` stays `false` while following (`camera.test.ts`, existing assertion).
- 2D: left-drag and one-finger drag pan (`mouseButtons.LEFT` and `touches.ONE` become `PAN`); 3D keeps the defaults.
- Reduced motion: every move snaps (the rig's `glide()` gate).
- Copy: the English strings and the Dutch table in `tracking/src/i18n.ts` share the same keys; Dutch uses "je".
- The locate button and the help button are not inside the map canvas (so a press on them never pauses follow).

## Review Focus

1. No courier on the map (preparing, delivered, or courier removed): the locate button is hidden and `setFollow(true)` is never called. Expected: the overview stays as today.
2. A new delivery (`delivery_id` changes) after a pause: follow resumes automatically for the new courier. Expected: the paused state does not leak across deliveries.
3. The courier disappears while following (delivered, signal lost): follow stops, and the next status change reframes as today. Expected: no camera stuck on an empty point.
4. A press on the locate or help button does not pause follow. Expected: following stays on after using the help card.
5. Reduced motion on: pressing "Locate courier" snaps to the courier with no glide. Expected: the camera is on the courier in the same frame.

---

### Task 1: Renderer pauses following on a user move

**Files:**
- Modify: `web/packages/renderer/src/view/camera.ts` (the constructor's listeners, `setFollow`, `setMode`)
- Test: `web/packages/renderer/src/view/camera.test.ts`

**Interfaces:**
- Consumes: the existing `CameraRig` (`setFollow`, `following`, `setMode`).
- Produces: `CameraRig.onFollowEnd: (() => void) | null` (set by the scene; called once when a user move ends following). `CameraRig.setMode` also sets `controls.mouseButtons.LEFT` and `controls.touches.ONE` to `THREE.MOUSE.PAN` / `THREE.TOUCH.PAN` in 2D, and back to `THREE.MOUSE.ROTATE` / `THREE.TOUCH.ROTATE` in 3D.

- [ ] **Step 1: Write the failing tests** (append to `describe('CameraRig')` in `camera.test.ts`)

```ts
it('a press on the map while following pauses following: panning on, the callback once', () => {
  const r = rig(false);
  const at = new THREE.Vector3(10, 0, 5);
  let ends = 0;
  r.onFollowEnd = () => ends++;
  r.setFollow(true, at, 2);
  expect(r.controls.enablePan).toBe(false);
  r.controls.domElement!.dispatchEvent(new PointerEvent('pointerdown', { button: 2 }));
  expect(r.following).toBe(false);
  expect(r.controls.enablePan).toBe(true);
  expect(ends).toBe(1);
  r.controls.domElement!.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }));
  expect(ends).toBe(1); // already paused: no second call
});

it("2D maps left-drag and one finger to pan; 3D maps them back to rotate", () => {
  const r = rig(false);
  r.setMode('2d');
  expect(r.controls.mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
  expect(r.controls.touches.ONE).toBe(THREE.TOUCH.PAN);
  r.setMode('3d');
  expect(r.controls.mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
  expect(r.controls.touches.ONE).toBe(THREE.TOUCH.ROTATE);
});
```

Note: `rig(false)` passes `null` as the DOM element, so the test must use a real element. Change the helper call for these two tests to `new CameraRig(document.createElement('div'), motion(false), mode)` (add a `document` parameter to `rig` or build the rig inline). The existing tests keep `null`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd web && pnpm --filter @dt/renderer exec vitest run src/view/camera.test.ts`
Expected: FAIL (`onFollowEnd` does not exist; `enablePan` stays `false` after the press).

- [ ] **Step 3: Implement in `camera.ts`**

- Add `onFollowEnd: (() => void) | null = null;` to the class.
- In the constructor, add `c.domElement.addEventListener('pointerdown', this.onPress, { capture: true })`, where `onPress` is an arrow property: `if (this.follow) this.pause();`.
- Add a private `pause()`: `this.follow = false; this.controls.enablePan = true; this.goal = null; this.introLeft = 0; this.moved = true; this.onFollowEnd?.();`.
- In the existing `start` listener, replace the body with `if (this.follow) this.pause(); else { this.goal = null; this.introLeft = 0; this.moved = true; }`.
- In `setMode`, set the mouse and touch mapping (see Interfaces) before the glide starts.
- Capture-phase listener, not the `start` event: OrbitControls only fires `start` when a press actually starts an action, and with panning off while following a right-drag never starts one.

Verification of step 3: `pnpm --filter @dt/renderer exec vitest run src/view/camera.test.ts` passes, including the existing `follows the point it is given` test.

- [ ] **Step 4: Run the renderer tests**

Run: `cd web && pnpm --filter @dt/renderer test`
Expected: PASS (146 tests before this change, plus the new ones).

- [ ] **Step 5: Commit**

```bash
git add web/packages/renderer/src/view/camera.ts web/packages/renderer/src/view/camera.test.ts
git commit -m "feat(renderer): a user move pauses courier follow; 2D pans with left-drag"
```

---

### Task 2: Renderer option `onFollowChange`

**Files:**
- Modify: `web/packages/renderer/src/view/CityScene.ts` (constructor options, `rig.onFollowEnd` wiring)
- Modify: `web/packages/renderer/src/index.ts` (`RendererOptions`, pass-through)
- Test: `web/packages/renderer/src/index.test.ts`

**Interfaces:**
- Consumes: `CameraRig.onFollowEnd` (Task 1).
- Produces: `RendererOptions.onFollowChange?: (following: boolean) => void`. Called with `false` when a user move pauses follow. It is never called with `true`; the page calls `setFollow(true)` itself and knows its own state.

- [ ] **Step 1: Write the failing test** (in `index.test.ts`, following the file's existing pattern for `onTiles`)

```ts
it('reports a user move that pauses courier follow', () => {
  const onFollowChange = vi.fn();
  const r = createRendererForTest({ onFollowChange }); // the file's existing helper for a mounted renderer with a mock WebGL
  r.update(snapshotWithCourier());
  r.setFollow(true);
  // a press on the map canvas, as the user makes it
  r.canvasForTest().dispatchEvent(new PointerEvent('pointerdown', { button: 0 }));
  expect(onFollowChange).toHaveBeenCalledWith(false);
  expect(onFollowChange).toHaveBeenCalledTimes(1);
});
```

Use the helpers the file already has. If there is no `createRendererForTest`, copy the setup of the nearest existing test in `index.test.ts` that creates a renderer and sends it a snapshot. Replace the placeholder names with the real ones.

- [ ] **Step 2: Run to verify it fails**

Run: `cd web && pnpm --filter @dt/renderer exec vitest run src/index.test.ts -t "reports a user move"`
Expected: FAIL (`onFollowChange` is never called).

- [ ] **Step 3: Implement**

- `CityScene.ts`: add `onFollowChange?: (following: boolean) => void` to the options interface and a `private readonly onFollowChange`, set in the constructor from `opts`. After `this.rig = new CameraRig(...)`, add `this.rig.onFollowEnd = () => this.onFollowChange?.(false);`.
- `index.ts`: add the same optional option to `RendererOptions` (next to `onTiles`, with the doc comment "A user move paused courier follow.") and pass `onFollowChange: o.onFollowChange` into the `CityScene` construction.

- [ ] **Step 4: Run the renderer tests**

Run: `cd web && pnpm --filter @dt/renderer test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/packages/renderer/src/view/CityScene.ts web/packages/renderer/src/index.ts web/packages/renderer/src/index.test.ts
git commit -m "feat(renderer): onFollowChange reports when a user move pauses follow"
```

---

### Task 3: Copy in English and Dutch

**Files:**
- Modify: `web/packages/tracking/src/i18n.ts` (both tables, same keys)
- Test: `web/packages/tracking/src/i18n.test.ts` (the file's existing "same keys in both languages" check covers this; add the new keys to any fixed list it has)

**Interfaces:**
- Produces these keys (`CopyKey`), used by Task 4:

| Key | English | Dutch |
|---|---|---|
| `locateCourier` | Locate courier | Toon bezorger |
| `followingCourier` | Following courier | Volgt de bezorger |
| `mapHelp` | How to move the map | Kaart verplaatsen |
| `helpDrag3d` | Drag to turn the map | Sleep om de kaart te draaien |
| `helpDrag2d` | Drag to move the map | Sleep om de kaart te verplaatsen |
| `helpMouse3d` | Right-drag to move · scroll to zoom | Rechtermuisknop slepen om te verplaatsen · scrollen om te zoomen |
| `helpMouse2d` | Scroll or pinch to zoom | Scrollen of knijpen om te zoomen |
| `helpTouch3d` | One finger turns · two fingers move and pinch to zoom | Eén vinger draait · twee vingers verplaatsen en knijpen om te zoomen |
| `helpTouch2d` | One finger moves · two fingers pinch to zoom | Eén vinger verplaatst · twee vingers knijpen om te zoomen |
| `helpFollow` | Moving the map stops following the courier. Locate courier brings it back. | Als je de kaart verplaatst, volgt hij de bezorger niet meer. Met "Toon bezorger" volg je hem weer. |
| `closeHelp` | Close | Sluiten |

Use `hij` for the courier in Dutch because the Dutch table uses "bezorger" with "hij" in this sentence only; if the existing Dutch table uses a different gender for couriers, match it.

- [ ] **Step 1: Write the failing test**

```ts
it('has the map-control copy in both languages', () => {
  for (const lang of ['en', 'nl'] as const) {
    expect(t('locateCourier', lang)).not.toBe('');
    expect(t('helpFollow', lang)).not.toBe('');
  }
  expect(t('locateCourier', 'nl')).toBe('Toon bezorger');
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `cd web && pnpm --filter @dt/tracking exec vitest run src/i18n.test.ts`
Expected: FAIL (keys missing; TypeScript may fail first).

- [ ] **Step 3: Add the keys to both tables** with the strings above.

- [ ] **Step 4: Run the tests**

Run: `cd web && pnpm --filter @dt/tracking exec vitest run src/i18n.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/packages/tracking/src/i18n.ts web/packages/tracking/src/i18n.test.ts
git commit -m "feat(tracking): copy for the locate button and the map-control hint"
```

---

### Task 4: Locate button, follow wiring and the help card

**Files:**
- Modify: `web/packages/tracking/src/mount.ts` (DOM, `showMode`, the snapshot handler, the renderer options)
- Modify: `web/packages/tracking/src/styles.ts` (`.dt-locate`, `.dt-help`, `.dt-help-card`)
- Test: `web/packages/tracking/src/mount.test.ts`
- Test support: `web/packages/tracking/src/testing/fixtures.ts` (the fake renderer's `setFollow` records its calls as `calls.setFollow: boolean[]`; add `calls` to the `FakeRenderer` interface and to `createRenderer`)

**Interfaces:**
- Consumes: `RendererOptions.onFollowChange` (Task 2); copy keys (Task 3); `Renderer.setFollow`.
- Produces: no exports change. Internal state: `courierOnMap: boolean`, `followPaused: boolean` (reset to `false` when `delivery_id` changes), `helpOpen: boolean`.

**Behaviour to implement:**

- Renderer option: `onFollowChange: (following) => { if (!following) { followPaused = true; syncLocate(); } }`.
- Snapshot handler (the `live` branch that calls `renderer.update`): compute `courierOnMap = snapshot.courier != null`. If `delivery_id` differs from the last one, set `followPaused = false`. If `courierOnMap && !followPaused`, call `renderer.setFollow(true)`. If `!courierOnMap`, call `renderer.setFollow(false)` (only when it was on), then `syncLocate()`.
- Locate button `.dt-locate`: a `<button type="button">` in `rootEl` after `modeBtn`. Hidden (`hidden` attribute) unless `courierOnMap`. Click: `followPaused = false; renderer.setFollow(true); syncLocate();`. `syncLocate()` sets its text to `t('followingCourier')` with `aria-pressed="true"` when following (`!followPaused && courierOnMap`), otherwise `t('locateCourier')` with `aria-pressed="false"` and `data-paused="true"` (the accent style). The `title` matches the text.
- Help button `.dt-help`: a `<button>` with text `?`, `aria-label` = `t('mapHelp')`, `aria-expanded`. Click toggles a `.dt-help-card` `<section>` (hidden unless open). Escape while the card is open closes it; the close button inside the card uses `t('closeHelp')`.
- The card lists: `t('helpDrag3d')` or `t('helpDrag2d')`, then `t('helpMouse3d')` or `t('helpMouse2d')`, then `t('helpTouch3d')` or `t('helpTouch2d')`, then `t('helpFollow')`. `showMode()` (already called on every mode change) rewrites the three mode lines.
- Layout: the stack sits top-right under `.dt-mode`: locate at `top: calc(max(var(--g), env(safe-area-inset-top)) + 52px)`, help under it at `+ 104px`; the card under the help button, `max-width: min(300px, 80vw)`, glass card like `.dt-panel`. Focus-visible outline as `.dt-mode`.
- Locate `.dt-locate[data-paused='true']`: background `var(--accent)`, colour `var(--on-accent)`, bold. Following: the glass style of `.dt-mode`.
- Mount wiring: the help and the locate button use the `dt-` class names so existing CSS hooks match.
- `destroy()` removes the new listeners (follow the pattern at `mount.ts:342`).

- [ ] **Step 1: Write the failing tests** (in `mount.test.ts`, using the existing `snapshot`, `courier`, `live`, `lastViewer().push` helpers)

```ts
it('shows the locate button only when the courier is on the map, and follows it', () => {
  const t = mount(el, opts());
  const btn = q<HTMLButtonElement>('.dt-locate')!;
  expect(btn.hidden).toBe(true);
  lastViewer().push(live(snapshot({ version: 1, courier: courier() })));
  expect(btn.hidden).toBe(false);
  expect(lastRenderer().calls.setFollow).toEqual([true]);
  t.destroy();
});

it('does not follow without a courier', () => {
  const t = mount(el, opts());
  lastViewer().push(live(snapshot({ version: 1, courier: null })));
  expect(lastRenderer().calls.setFollow).not.toContain(true);
  t.destroy();
});

it('a user move pauses follow; the locate button resumes it', () => {
  const t = mount(el, opts());
  lastViewer().push(live(snapshot({ version: 1, courier: courier() })));
  lastRenderer().options.onFollowChange!(false);
  const btn = q<HTMLButtonElement>('.dt-locate')!;
  expect(btn.getAttribute('data-paused')).toBe('true');
  expect(btn.getAttribute('aria-pressed')).toBe('false');
  btn.click();
  expect(lastRenderer().calls.setFollow.at(-1)).toBe(true);
  expect(btn.getAttribute('aria-pressed')).toBe('true');
  t.destroy();
});

it('a new delivery follows again after a pause', () => {
  const t = mount(el, opts());
  lastViewer().push(live(snapshot({ version: 1, delivery_id: 'del_1', courier: courier() })));
  lastRenderer().options.onFollowChange!(false);
  lastViewer().push(live(snapshot({ version: 2, delivery_id: 'del_2', courier: courier() })));
  expect(lastRenderer().calls.setFollow.at(-1)).toBe(true);
  t.destroy();
});

it('the help card explains the controls for the current mode and closes on Escape', () => {
  const t = mount(el, opts());
  const help = q<HTMLButtonElement>('.dt-help')!;
  help.click();
  const card = q<HTMLElement>('.dt-help-card')!;
  expect(card.hidden).toBe(false);
  expect(card.textContent).toContain('Drag to turn the map');
  t.setMode('2d');
  expect(card.textContent).toContain('Drag to move the map');
  shadow().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(card.hidden).toBe(true);
  t.destroy();
});
```

Notes for the implementer: the fake renderer needs `calls.setFollow: boolean[]` and `setFollow(on) { r.calls.setFollow.push(on) }`; add it to `fixtures.ts`. `t.setMode` is in the `Tracking` interface (`mount.ts:330`). If `mount` attaches the Escape handler to `document` rather than the shadow root, dispatch on `document` instead, and keep the listener removable in `destroy()`.

- [ ] **Step 2: Run to verify they fail**

Run: `cd web && pnpm --filter @dt/tracking exec vitest run src/mount.test.ts`
Expected: FAIL (no `.dt-locate`, no `.dt-help`, no `calls.setFollow`).

- [ ] **Step 3: Implement** in `mount.ts`, `styles.ts` and `fixtures.ts` as described under Behaviour.

- [ ] **Step 4: Run the tracking tests**

Run: `cd web && pnpm --filter @dt/tracking test`
Expected: PASS (67 before this change, plus the new ones).

- [ ] **Step 5: Commit**

```bash
git add web/packages/tracking/src/mount.ts web/packages/tracking/src/styles.ts web/packages/tracking/src/mount.test.ts web/packages/tracking/src/testing/fixtures.ts
git commit -m "feat(tracking): locate-courier button and map-control hint; follow the courier"
```

---

### Task 5: Verify the whole change

**Files:** none changed unless a check fails.

- [ ] **Step 1: Typecheck, lint, tests, build for the two packages**

Run: `cd web && pnpm --filter @dt/renderer --filter @dt/tracking run typecheck && pnpm --filter @dt/renderer --filter @dt/tracking run lint && pnpm --filter @dt/renderer --filter @dt/tracking test && pnpm --filter @dt/renderer --filter @dt/tracking run build`
Expected: all exit 0; the tracking bundle stays under its size limit (`scripts/size.mjs` prints `ok`).

- [ ] **Step 2: Check the behaviour in a browser** (dev page, `make dev` then the tracking dev page at the local CDN address). With the courier moving: the camera follows; a drag pauses it; "Locate courier" resumes it; the help card shows the right mode lines in 2D and 3D. Record a short GIF of this check.

- [ ] **Step 3: Commit only if Step 1 or 2 needed a fix**, with a message that says what was fixed.
