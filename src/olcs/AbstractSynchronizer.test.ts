import assert from 'node:assert';
import test, {beforeEach} from 'node:test';

import type {ImageryLayer, Scene} from 'cesium';
import type Map from 'ol/Map.js';
import LayerGroup from 'ol/layer/Group.js';
import TileLayer from 'ol/layer/Tile.js';

import AbstractSynchronizer from './AbstractSynchronizer.js';

class SynchronizerWithoutCounterparts extends AbstractSynchronizer<ImageryLayer> {
  attempts = 0;

  constructor(mapLayerGroup: LayerGroup) {
    const map = {
      getView: () => undefined,
      getLayerGroup: () => mapLayerGroup,
    };
    super(map as unknown as Map, {} as Scene);
  }

  protected createSingleLayerCounterparts() {
    this.attempts++;
    return null;
  }

  protected addCesiumObject() {}
  protected destroyCesiumObject() {}
  protected removeSingleCesiumObject() {}
  protected removeAllCesiumObjects() {}
}

let mapLayerGroup: LayerGroup;
let layer: TileLayer;
let synchronizer: SynchronizerWithoutCounterparts;

beforeEach(() => {
  layer = new TileLayer();
  mapLayerGroup = new LayerGroup({layers: [layer]});
  synchronizer = new SynchronizerWithoutCounterparts(mapLayerGroup);
  synchronizer.synchronize();
});

function attemptsOnLayerChange(): number {
  synchronizer.attempts = 0;
  layer.changed();
  return synchronizer.attempts;
}

test('retries a layer without counterpart when it changes', () => {
  assert.strictEqual(attemptsOnLayerChange(), 1);
});

test('stops listening to a layer without counterpart once it is removed', () => {
  mapLayerGroup.getLayers().remove(layer);

  assert.strictEqual(attemptsOnLayerChange(), 0);
});

test('retries a layer that was removed and added again once per change', () => {
  mapLayerGroup.getLayers().remove(layer);
  mapLayerGroup.getLayers().push(layer);

  assert.strictEqual(attemptsOnLayerChange(), 1);
});

test('destroyAll stops listening to a layer that was removed and added again', () => {
  mapLayerGroup.getLayers().remove(layer);
  mapLayerGroup.getLayers().push(layer);

  synchronizer.destroyAll();

  assert.strictEqual(attemptsOnLayerChange(), 0);
});
