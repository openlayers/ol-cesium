import assert from 'node:assert';
import test, {after, before} from 'node:test';

import ImageLayer from 'ol/layer/Image.js';
import {get as getProjection} from 'ol/proj.js';
import ImageWMS from 'ol/source/ImageWMS.js';
import type TileWMS from 'ol/source/TileWMS.js';

import {sourceToImageryProvider} from './core.js';

const EPSG_3857 = getProjection('EPSG:3857');

const globals = globalThis as Record<string, unknown>;
const previousGlobals = {Cesium: globals.Cesium, document: globals.document};

before(() => {
  // OLImageryProvider needs a canvas and a Cesium tiling scheme, only the
  // TileWMS source it wraps is under test.
  Object.assign(globalThis, {
    Cesium: {
      Event: class {},
      WebMercatorTilingScheme: class {
        rectangle = {};
      },
    },
    document: {createElement: () => ({})},
  });
});

after(() => {
  Object.assign(globalThis, previousGlobals);
});

function createImageSource(): ImageWMS {
  return new ImageWMS({
    url: 'https://example.com/wms',
    params: {LAYERS: 'layer', TIME: '2024-01-01'},
  });
}

function toTileSource(imageSource: ImageWMS): TileWMS {
  const provider = sourceToImageryProvider(
    undefined,
    imageSource,
    EPSG_3857,
    new ImageLayer({source: imageSource}),
  );
  return provider['source_'] as TileWMS;
}

function tileUrl(tileSource: TileWMS): URL {
  return new URL(tileSource.getTileUrlFunction()([0, 0, 0], 1, EPSG_3857));
}

test('ImageWMS is converted once to a TileWMS', () => {
  const imageSource = createImageSource();

  const tileSource = toTileSource(imageSource);

  assert.strictEqual(toTileSource(imageSource), tileSource);
  assert.strictEqual(tileSource.get('olcs.imagesource'), imageSource);
  assert.strictEqual(
    tileUrl(tileSource).searchParams.get('TIME'),
    '2024-01-01',
  );
});

test('ImageWMS updateParams is applied to the TileWMS', () => {
  const imageSource = createImageSource();
  const tileSource = toTileSource(imageSource);

  imageSource.updateParams({TIME: '2024-02-01'});

  assert.strictEqual(tileSource.getParams().TIME, '2024-02-01');
  assert.strictEqual(
    tileUrl(tileSource).searchParams.get('TIME'),
    '2024-02-01',
  );
  assert.strictEqual(tileUrl(tileSource).searchParams.get('LAYERS'), 'layer');
});

test('ImageWMS removed parameters are removed from the TileWMS', () => {
  const imageSource = createImageSource();
  const tileSource = toTileSource(imageSource);

  imageSource.updateParams({TIME: undefined});
  assert.strictEqual(tileUrl(tileSource).searchParams.has('TIME'), false);

  imageSource.updateParams({TIME: '2024-03-01'});
  imageSource.setParams({LAYERS: 'other'});
  assert.strictEqual(tileUrl(tileSource).searchParams.has('TIME'), false);
  assert.strictEqual(tileUrl(tileSource).searchParams.get('LAYERS'), 'other');
});
