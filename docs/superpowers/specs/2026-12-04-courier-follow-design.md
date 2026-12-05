# Courier follow on the tracking map: design

Status: approved by the owner on 2026-12-04 (option B, with the owner's additions: a visible "Locate courier" button and an in-page "how to move the map" hint).

## Why

During a delivery the courier is the most important thing on the map. Today the hosted page frames store, courier and home only when the status changes, so the courier can leave the view between changes.

## Behaviour

- **Follow starts** once the courier is on the map. The camera stays on the courier while it moves.
- **A user move stops following.** Any drag (left, right, middle), wheel scroll, pinch or two-finger move takes the camera. The map then stays where the customer put it.
- **"Locate courier" resumes following.** A prominent button in the top-right corner, under the 2D/3D button, is shown whenever the courier is on the map. Pressing it glides the camera back to the courier and resumes following. While following, it reads "Following courier" (pressed state).
- **Before the courier appears**, the page keeps the current overview (store, courier and home).
- **Stores and other places** are not part of this change. Panning to other stores is the later stores-availability feature.
- **Each delivery starts fresh**: a new delivery follows the courier again.

## Help: how to move the map

- A "How to move the map" button sits under "Locate courier". It opens a small card with the controls, mode-aware:
  - 3D: drag to turn the map; right-drag to move it; scroll or pinch to zoom; one finger drags to turn, two fingers move and pinch to zoom.
  - 2D: drag (or one finger) to move the map; scroll or pinch to zoom.
  - A line: moving the map stops following the courier; "Locate courier" brings it back.
- The card closes with the same button or Escape. Copy in English and Dutch.

## 2D controls

In 2D rotation is off. Left-drag and one-finger drag pan the map, so the 2D hint can say "drag to move". (Today left-drag does nothing in 2D.)

## Constraints

- Reduced motion: the glide to the courier snaps, as the renderer does for every other move.
- Keyboard: both buttons are focusable and have visible focus; the card is reachable and labelled.
- The renderer's existing rule stays: no panning while following. Panning is only enabled after the user has paused following.

## Out of scope

- Store availability and map panning to stores.
- Changing the framing before the courier appears.
- Any new backend data: the courier position already arrives in the snapshot.
