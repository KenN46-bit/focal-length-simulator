import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePhotography,
  calculateRequiredFocalLength,
  calculateMinimumDistance,
  formatDisplayNumber,
  getFaceCompositionLabel,
  getPreviewFraming,
  parseUrlState
} from '../script.js';

const fullFrameInput = {
  sensorWidthMm: 36,
  sensorHeightMm: 24,
  focalMm: 200,
  distanceM: 20,
  subjectHeightCm: 165,
  orientation: 'landscape'
};

test('フルサイズ・200mm・20mの撮影範囲が妥当', () => {
  const result = calculatePhotography(fullFrameInput);
  assert.ok(Math.abs(result.frameWidthM - 3.6) < 1e-12);
  assert.ok(Math.abs(result.frameHeightM - 2.4) < 1e-12);
  assert.ok(Math.abs(result.horizontalFovDeg - 10.285529) < 1e-5);
});

test('横位置と縦位置で撮影範囲が入れ替わる', () => {
  const landscape = calculatePhotography(fullFrameInput);
  const portrait = calculatePhotography({ ...fullFrameInput, orientation: 'portrait' });
  assert.ok(Math.abs(landscape.frameWidthM - portrait.frameHeightM) < 1e-12);
  assert.ok(Math.abs(landscape.frameHeightM - portrait.frameWidthM) < 1e-12);
});

test('35mm判換算焦点距離を対角線基準で計算する', () => {
  const fullFrame = calculatePhotography(fullFrameInput);
  assert.ok(Math.abs(fullFrame.equivalentFocalMm - 200) < 1e-12);
  const mft = calculatePhotography({ ...fullFrameInput, sensorWidthMm: 17.3, sensorHeightMm: 13 });
  assert.ok(mft.equivalentFocalMm > 398 && mft.equivalentFocalMm < 400);
});

test('被写体占有率を正しく計算し100%を超えても打ち切らない', () => {
  const result = calculatePhotography(fullFrameInput);
  assert.ok(Math.abs(result.occupancyPercent - 68.75) < 1e-12);
  assert.ok(Math.abs(result.faceHeightM - 0.22) < 1e-12);
  assert.ok(Math.abs(result.faceOccupancyPercent - 9.166666666666666) < 1e-12);
  assert.ok(Math.abs(result.maximumFocalMmForFace - 2181.8181818181815) < 1e-10);
  const close = calculatePhotography({ ...fullFrameInput, distanceM: 5 });
  assert.ok(Math.abs(close.occupancyPercent - 275) < 1e-12);
});

test('顔アップの目安を顔の画面占有率から表示する', () => {
  assert.equal(getFaceCompositionLabel(9.9), '顔はかなり小さめ');
  assert.equal(getFaceCompositionLabel(35), '顔アップの目安');
  assert.equal(getFaceCompositionLabel(100), '顔の一部が切れる可能性');
});

test('希望占有率から必要焦点距離を逆算する', () => {
  const focalMm = calculateRequiredFocalLength({
    sensorWidthMm: 36, sensorHeightMm: 24, distanceM: 20,
    subjectHeightCm: 165, desiredOccupancyPercent: 50, orientation: 'landscape'
  });
  assert.ok(Math.abs(focalMm - 145.4545454545) < 1e-9);
  const result = calculatePhotography({ ...fullFrameInput, focalMm });
  assert.ok(Math.abs(result.occupancyPercent - 50) < 1e-10);
});

test('全身に必要な最短撮影距離を逆算する', () => {
  const distanceM = calculateMinimumDistance({ sensorHeightMm: 24, focalMm: 200, subjectHeightCm: 165 });
  assert.ok(Math.abs(distanceM - 13.75) < 1e-12);
  const result = calculatePhotography({ ...fullFrameInput, distanceM });
  assert.ok(Math.abs(result.occupancyPercent - 100) < 1e-10);
});

test('0・負数・非有限値にはエラーを返す', () => {
  assert.throws(() => calculatePhotography({ ...fullFrameInput, focalMm: 0 }), RangeError);
  assert.throws(() => calculatePhotography({ ...fullFrameInput, distanceM: -1 }), RangeError);
  assert.throws(() => calculatePhotography({ ...fullFrameInput, sensorWidthMm: Number.NaN }), RangeError);
  assert.throws(() => calculatePhotography({ ...fullFrameInput, subjectHeightCm: Number.POSITIVE_INFINITY }), RangeError);
});

test('NaNやInfinityを表示用文字列に変換しない', () => {
  assert.equal(formatDisplayNumber(Number.NaN), '—');
  assert.equal(formatDisplayNumber(Number.POSITIVE_INFINITY), '—');
  assert.doesNotMatch(formatDisplayNumber(123.45, 1), /NaN|Infinity/);
});

test('高い占有率では顔を画面内の一定位置に保つ', () => {
  const fullBody = getPreviewFraming(68.75);
  assert.ok(Math.abs(fullBody.topPercent - 15.625) < 1e-12);

  const closeUp = getPreviewFraming(275);
  const headCenterPercent = closeUp.topPercent + closeUp.visualOccupancyPercent * 0.075;
  assert.ok(Math.abs(headCenterPercent - 38) < 1e-12);

  const extreme = getPreviewFraming(2000);
  assert.equal(extreme.visualOccupancyPercent, 1200);
  assert.ok(Number.isFinite(extreme.topPercent));
});

test('不正なURLパラメータは安全な初期値へ戻す', () => {
  const state = parseUrlState('?camera=unknown&focal=Infinity&distance=-5&height=abc&orientation=sideways');
  assert.equal(state.camera, 'fullframe');
  assert.equal(state.focalMm, 200);
  assert.equal(state.distanceM, 20);
  assert.equal(state.subjectHeightCm, 165);
  assert.equal(state.orientation, 'landscape');
});
