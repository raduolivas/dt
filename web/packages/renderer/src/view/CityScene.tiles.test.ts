import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TrackingSnapshot } from '@dt/contract';
import { installFakeDom, mockWebGL } from '../testing/fakeDom';

// The tile city itself is not under test: a stub stands in for the tiles that load after the first snapshot.
vi.mock('../tiles/source', () => ({ openTileSource: () => Promise.resolve({ zoom: 14 }) }));
vi.mock('../tiles/workerPool', () => ({ createWorkerBuilder: () => ({}) }));
vi.mock('./city', () => ({
  TileCity: class {
    projection: unknown;
    loadedTiles = 1;
    constructor(_group: unknown, _source: unknown, projection: unknown) {
      this.projection = projection;
    }
    setNight() {}
    loadFirst() {
      return Promise.resolve({ bytes: 1 });
    }
    addRoute() {}
    dispose() {}
  },
  placeSites: () => ({
    store: { object: new THREE.Group(), center: { x: 0, z: 0 }, top: 10, stop: { x: 0, z: 0 } },
    home: { object: new THREE.Group(), house: { parcel: { visible: false } }, center: { x: 40, z: 40 }, top: 10, stop: { x: 40, z: 40 } },
  }),
}));

const { CityScene } = await import('./CityScene');

const snap = {
  delivery_id: 'del_tiles',
  delivery_model: 'end_to_end',
  status: 'picked_up',
  courier: {
    display_name: 'Lucas M.',
    vehicle: 'bicycle',
    photo_url: null,
    position: { lat: 52.3725, lng: 4.892 },
    heading_deg: 90,
    speed_kmh: 15,
    position_at: null,
    signal: 'live',
  },
  pickup: { location: { lat: 52.3731, lng: 4.8926 }, name: 'Food Hub' },
  dropoff: { location: { lat: 52.3705, lng: 4.8895 }, label: null },
  route: { to_pickup: null, to_dropoff: [[52.3731, 4.8926], [52.3705, 4.8895]] },
  eta_seconds: 240,
  eta_window: null,
  eta_state: 'live',
  eta_quality: 'estimated',
  distance_remaining_m: 400,
  progress: 0.4,
  timeline: [],
  updated_at: '2026-10-29T10:00:00Z',
  version: 1,
} as unknown as TrackingSnapshot;

afterEach(() => vi.unstubAllGlobals());

describe('CityScene with tiles', () => {
  it('uses up the intro when follow starts before the tiles load, so later reframes still work', async () => {
    const dom = installFakeDom();
    const gl = mockWebGL();
    const city = new CityScene(dom.container as unknown as HTMLElement, {
      webgl: () => gl,
      reducedMotion: true,
      tiles: { kind: 'pmtiles', url: 'https://tiles.example/x.pmtiles' },
    });
    city.onSnapshot(snap);
    city.frame(1 / 60);
    city.setFollow(true); // the mount follows on the first live snapshot, before the tiles arrive
    const rig = (city as unknown as { rig: { introPending: boolean } }).rig;
    expect(rig.introPending).toBe(true);
    await vi.waitFor(() => expect((city as unknown as { store: unknown }).store).not.toBeNull());
    expect(rig.introPending).toBe(false);
    city.setFollow(false);
    const reframes = vi.spyOn(city as unknown as { frameAll: () => void }, 'frameAll');
    city.setInsets({ top: 0, right: 0, bottom: 400, left: 0 });
    expect(reframes).toHaveBeenCalled();
    reframes.mockClear();
    city.setMode('2d');
    expect(reframes).toHaveBeenCalled();
    city.dispose();
  });
});
