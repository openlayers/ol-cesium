import assert from 'node:assert';
import test from 'node:test';

import type {Cartesian2, Cartesian3, Scene} from 'cesium';

import {pickOnTerrainOrEllipsoid} from './core.js';

const pixel = {x: 0, y: 0} as Cartesian2;

test('returns undefined without picking on the globe when there is no ray', () => {
  // Camera.getPickRay() returns undefined when the canvas has no size, for
  // instance while the scene is hidden. Globe.pick() would in that case throw
  // a 'ray is required' DeveloperError.
  let globePickCalled = false;
  const scene = {
    camera: {
      getPickRay: () => undefined,
    },
    globe: {
      pick: () => {
        globePickCalled = true;
        return undefined;
      },
    },
  } as unknown as Scene;

  assert.strictEqual(pickOnTerrainOrEllipsoid(scene, pixel), undefined);
  assert.strictEqual(globePickCalled, false);
});

test('returns the point picked on the terrain', () => {
  const terrainPoint = {} as Cartesian3;
  const scene = {
    camera: {
      getPickRay: () => ({}),
    },
    globe: {
      pick: () => terrainPoint,
    },
  } as unknown as Scene;

  assert.strictEqual(pickOnTerrainOrEllipsoid(scene, pixel), terrainPoint);
});

test('falls back to the ellipsoid when nothing is picked on the terrain', () => {
  const ellipsoidPoint = {} as Cartesian3;
  const scene = {
    camera: {
      getPickRay: () => ({}),
      pickEllipsoid: () => ellipsoidPoint,
    },
    globe: {
      pick: () => undefined,
    },
  } as unknown as Scene;

  assert.strictEqual(pickOnTerrainOrEllipsoid(scene, pixel), ellipsoidPoint);
});
