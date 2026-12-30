import assert from 'node:assert';
import test, {before} from 'node:test';

import type {PrimitiveCollection, Scene} from 'cesium';
import Feature from 'ol/Feature.js';
import Circle from 'ol/geom/Circle.js';
import type Geometry from 'ol/geom/Geometry.js';
import LineString from 'ol/geom/LineString.js';
import Polygon from 'ol/geom/Polygon.js';
import VectorLayer from 'ol/layer/Vector.js';
import VectorSource from 'ol/source/Vector.js';
import Fill from 'ol/style/Fill.js';
import Stroke from 'ol/style/Stroke.js';
import Style from 'ol/style/Style.js';

import type FeatureConverterClass from './FeatureConverter.js';

const fill = new Fill({color: 'blue'});
const stroke = new Stroke({color: 'blue', width: 2});

const geometries = {
  circle: new Circle([0, 0], 1),
  line: new LineString([
    [0, 0],
    [1, 1],
  ]),
  polygon: new Polygon([
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
    ],
  ]),
};

let FeatureConverter: typeof FeatureConverterClass;

before(async () => {
  Object.assign(globalThis, {
    HTMLCanvasElement: class {},
    HTMLImageElement: class {},
    ImageBitmap: class {},
    OffscreenCanvas: class {},
  });
  const Cesium = await import('cesium');
  Object.assign(Cesium.ContextLimits, {_maximumAliasedLineWidth: 1});
  Object.assign(globalThis, {Cesium});
  ({default: FeatureConverter} = await import('./FeatureConverter.js'));
});

function countLines(
  t: test.TestContext,
  geometry: Geometry,
  style: Style,
  altitudeMode?: string,
): number {
  // the primitives are never ready without a scene
  t.mock.method(globalThis, 'setInterval', () => 0);
  const layer = new VectorLayer({source: new VectorSource()});
  layer.set('altitudeMode', altitudeMode);
  const converted = new FeatureConverter({} as Scene).olFeatureToCesium(
    layer,
    new Feature(geometry),
    style,
    {
      projection: 'EPSG:4326',
      billboards: null,
      featureToCesiumMap: {},
      primitives: null,
    },
  );
  const count = (collection: PrimitiveCollection): number => {
    let lines = 0;
    for (let i = 0; i < collection.length; ++i) {
      const primitive = collection.get(i);
      if (primitive instanceof Cesium.PrimitiveCollection) {
        lines += count(primitive);
      } else if (
        primitive.appearance instanceof Cesium.PolylineMaterialAppearance
      ) {
        ++lines;
      }
    }
    return lines;
  };
  return count(converted);
}

for (const [name, geometry] of Object.entries(geometries)) {
  test(`clamped ${name} has a line with a stroke only`, (t) => {
    const mode = 'clampToGround';
    assert.equal(countLines(t, geometry, new Style({fill, stroke}), mode), 1);
    assert.equal(countLines(t, geometry, new Style({fill}), mode), 0);
  });
}

test('line that is not clamped has a line with a stroke only', (t) => {
  assert.equal(countLines(t, geometries.line, new Style({stroke})), 1);
  assert.equal(countLines(t, geometries.line, new Style({fill})), 0);
});
