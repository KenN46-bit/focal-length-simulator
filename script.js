export const SENSOR_PRESETS = Object.freeze({
  fullframe: { widthMm: 36.0, heightMm: 24.0, label: 'フルサイズ' },
  'canon-apsc': { widthMm: 22.3, heightMm: 14.9, label: 'Canon APS-C' },
  apsc: { widthMm: 23.5, heightMm: 15.6, label: 'Sony／Nikon／Fujifilm APS-C' },
  mft: { widthMm: 17.3, heightMm: 13.0, label: 'マイクロフォーサーズ' },
  'one-inch': { widthMm: 13.2, heightMm: 8.8, label: '1インチ' }
});

export const LIMITS = Object.freeze({
  focalMm: { min: 10, max: 1200 },
  distanceM: { min: 0.5, max: 500 },
  subjectHeightCm: { min: 50, max: 250 },
  sensorMm: { min: 1, max: 100 },
  desiredOccupancy: { min: 1, max: 1000 }
});

export const DEFAULTS = Object.freeze({
  camera: 'fullframe',
  focalMm: 200,
  distanceM: 20,
  subjectHeightCm: 165,
  orientation: 'landscape',
  sensorWidthMm: 36,
  sensorHeightMm: 24,
  desiredOccupancy: 70
});

export const COMMERCIAL_FOCAL_LENGTHS = Object.freeze([24, 35, 50, 85, 100, 135, 200, 300, 400, 500, 600, 800]);
const FULL_FRAME_DIAGONAL_MM = Math.hypot(36, 24);
const RAD_TO_DEG = 180 / Math.PI;
const FACE_HEIGHT_TO_BODY_HEIGHT_RATIO = 7.5;
const PREVIEW_MAX_OCCUPANCY_PERCENT = 1200;
const PREVIEW_PERSON_WIDTH_RATIO = 0.3;
const PREVIEW_HEAD_CENTER_RATIO = 0.075;
const PREVIEW_FACE_GUIDE_PERCENT = 38;
const FACE_FRAMING_START_PERCENT = 100;
const FACE_FRAMING_END_PERCENT = 140;

function assertPositiveFinite(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name}は0より大きい有限の数値で指定してください。`);
  }
}

function getOrientedSensor(sensorWidthMm, sensorHeightMm, orientation) {
  if (orientation !== 'landscape' && orientation !== 'portrait') {
    throw new RangeError('orientationはlandscapeまたはportraitで指定してください。');
  }
  return orientation === 'portrait'
    ? { frameSensorWidthMm: sensorHeightMm, frameSensorHeightMm: sensorWidthMm }
    : { frameSensorWidthMm: sensorWidthMm, frameSensorHeightMm: sensorHeightMm };
}

export function calculatePhotography({ sensorWidthMm, sensorHeightMm, focalMm, distanceM, subjectHeightCm, orientation = 'landscape' }) {
  assertPositiveFinite(sensorWidthMm, 'センサー横幅');
  assertPositiveFinite(sensorHeightMm, 'センサー縦幅');
  assertPositiveFinite(focalMm, '焦点距離');
  assertPositiveFinite(distanceM, '撮影距離');
  assertPositiveFinite(subjectHeightCm, '被写体の身長');

  const { frameSensorWidthMm, frameSensorHeightMm } = getOrientedSensor(sensorWidthMm, sensorHeightMm, orientation);
  const horizontalFovRad = 2 * Math.atan(frameSensorWidthMm / (2 * focalMm));
  const verticalFovRad = 2 * Math.atan(frameSensorHeightMm / (2 * focalMm));
  const frameWidthM = 2 * distanceM * Math.tan(horizontalFovRad / 2);
  const frameHeightM = 2 * distanceM * Math.tan(verticalFovRad / 2);
  const subjectHeightM = subjectHeightCm / 100;
  const occupancyPercent = (subjectHeightM / frameHeightM) * 100;
  const faceHeightM = subjectHeightM / FACE_HEIGHT_TO_BODY_HEIGHT_RATIO;
  const faceOccupancyPercent = (faceHeightM / frameHeightM) * 100;
  const sensorDiagonalMm = Math.hypot(sensorWidthMm, sensorHeightMm);
  const equivalentFocalMm = focalMm * (FULL_FRAME_DIAGONAL_MM / sensorDiagonalMm);
  const minimumDistanceM = calculateMinimumDistance({ sensorHeightMm: frameSensorHeightMm, focalMm, subjectHeightCm });
  const maximumFocalMmForFullBody = (distanceM * frameSensorHeightMm) / subjectHeightM;
  const maximumFocalMmForFace = (distanceM * frameSensorHeightMm) / faceHeightM;

  const result = {
    horizontalFovDeg: horizontalFovRad * RAD_TO_DEG,
    verticalFovDeg: verticalFovRad * RAD_TO_DEG,
    frameWidthM,
    frameHeightM,
    occupancyPercent,
    faceHeightM,
    faceOccupancyPercent,
    equivalentFocalMm,
    minimumDistanceM,
    maximumFocalMmForFullBody,
    maximumFocalMmForFace,
    fullBodyFits: occupancyPercent <= 100,
    verticalMarginM: frameHeightM - subjectHeightM,
    frameSensorWidthMm,
    frameSensorHeightMm
  };

  if (Object.values(result).some((value) => typeof value === 'number' && !Number.isFinite(value))) {
    throw new RangeError('計算結果が有効な範囲を超えました。入力値を見直してください。');
  }
  return result;
}

export function calculateRequiredFocalLength({ sensorWidthMm, sensorHeightMm, distanceM, subjectHeightCm, desiredOccupancyPercent, orientation = 'landscape' }) {
  assertPositiveFinite(sensorWidthMm, 'センサー横幅');
  assertPositiveFinite(sensorHeightMm, 'センサー縦幅');
  assertPositiveFinite(distanceM, '撮影距離');
  assertPositiveFinite(subjectHeightCm, '被写体の身長');
  assertPositiveFinite(desiredOccupancyPercent, '希望する占有率');
  const { frameSensorHeightMm } = getOrientedSensor(sensorWidthMm, sensorHeightMm, orientation);
  const subjectHeightM = subjectHeightCm / 100;
  const focalMm = (desiredOccupancyPercent / 100) * distanceM * frameSensorHeightMm / subjectHeightM;
  if (!Number.isFinite(focalMm)) throw new RangeError('必要焦点距離を計算できませんでした。');
  return focalMm;
}

export function calculateMinimumDistance({ sensorHeightMm, focalMm, subjectHeightCm }) {
  assertPositiveFinite(sensorHeightMm, '画面上のセンサー縦幅');
  assertPositiveFinite(focalMm, '焦点距離');
  assertPositiveFinite(subjectHeightCm, '被写体の身長');
  return ((subjectHeightCm / 100) * focalMm) / sensorHeightMm;
}

export function getLensSuggestions(requiredFocalMm, candidates = COMMERCIAL_FOCAL_LENGTHS) {
  assertPositiveFinite(requiredFocalMm, '必要焦点距離');
  const sorted = [...candidates].filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  return {
    shorter: [...sorted].reverse().find((value) => value < requiredFocalMm) ?? null,
    longer: sorted.find((value) => value > requiredFocalMm) ?? null
  };
}

export function getCompositionLabel(occupancyPercent) {
  if (!Number.isFinite(occupancyPercent)) return '判定できません';
  if (occupancyPercent < 25) return 'かなり小さく写る';
  if (occupancyPercent < 40) return '周囲を含めた全身';
  if (occupancyPercent < 65) return '全身を大きめに撮影';
  if (occupancyPercent < 90) return '膝上程度';
  if (occupancyPercent < 120) return 'ほぼ全身～一部が切れる可能性';
  if (occupancyPercent < 180) return '上半身中心';
  return '顔やバストアップ中心';
}

export function getFaceCompositionLabel(faceOccupancyPercent) {
  if (!Number.isFinite(faceOccupancyPercent)) return '判定できません';
  if (faceOccupancyPercent < 10) return '顔はかなり小さめ';
  if (faceOccupancyPercent < 20) return '顔が確認できる程度';
  if (faceOccupancyPercent < 35) return '顔を大きめに撮影';
  if (faceOccupancyPercent < 60) return '顔アップの目安';
  if (faceOccupancyPercent < 100) return 'かなり寄った顔アップ';
  return '顔の一部が切れる可能性';
}

export function getPreviewFraming(occupancyPercent) {
  assertPositiveFinite(occupancyPercent, '画面占有率');

  const visualOccupancyPercent = Math.min(occupancyPercent, PREVIEW_MAX_OCCUPANCY_PERCENT);
  const centeredTopPercent = (100 - visualOccupancyPercent) / 2;
  const faceAnchoredTopPercent = PREVIEW_FACE_GUIDE_PERCENT
    - visualOccupancyPercent * PREVIEW_HEAD_CENTER_RATIO;
  const transitionProgress = Math.min(Math.max(
    (visualOccupancyPercent - FACE_FRAMING_START_PERCENT)
      / (FACE_FRAMING_END_PERCENT - FACE_FRAMING_START_PERCENT),
    0
  ), 1);
  const easedProgress = transitionProgress * transitionProgress * (3 - 2 * transitionProgress);
  const topPercent = centeredTopPercent
    + (faceAnchoredTopPercent - centeredTopPercent) * easedProgress;

  return {
    visualOccupancyPercent,
    personWidthPercent: visualOccupancyPercent * PREVIEW_PERSON_WIDTH_RATIO,
    topPercent
  };
}

export function formatDisplayNumber(value, maximumFractionDigits = 1) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('ja-JP', { maximumFractionDigits, minimumFractionDigits: 0 }).format(value);
}

export function formatLength(valueM) {
  if (!Number.isFinite(valueM)) return '—';
  if (Math.abs(valueM) < 1) return `${formatDisplayNumber(valueM * 100, 1)}cm`;
  const digits = Math.abs(valueM) < 10 ? 2 : Math.abs(valueM) < 100 ? 1 : 0;
  return `${formatDisplayNumber(valueM, digits)}m`;
}

function parseNumberInRange(raw, fallback, limits) {
  if (raw === null || raw.trim() === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= limits.min && value <= limits.max ? value : fallback;
}

export function parseUrlState(search) {
  const params = new URLSearchParams(search);
  const camera = Object.hasOwn(SENSOR_PRESETS, params.get('camera')) || params.get('camera') === 'custom'
    ? params.get('camera')
    : DEFAULTS.camera;
  const orientation = ['landscape', 'portrait'].includes(params.get('orientation')) ? params.get('orientation') : DEFAULTS.orientation;
  return {
    camera,
    focalMm: parseNumberInRange(params.get('focal'), DEFAULTS.focalMm, LIMITS.focalMm),
    distanceM: parseNumberInRange(params.get('distance'), DEFAULTS.distanceM, LIMITS.distanceM),
    subjectHeightCm: parseNumberInRange(params.get('height'), DEFAULTS.subjectHeightCm, LIMITS.subjectHeightCm),
    orientation,
    sensorWidthMm: parseNumberInRange(params.get('sensorWidth'), DEFAULTS.sensorWidthMm, LIMITS.sensorMm),
    sensorHeightMm: parseNumberInRange(params.get('sensorHeight'), DEFAULTS.sensorHeightMm, LIMITS.sensorMm),
    desiredOccupancy: parseNumberInRange(params.get('occupancy'), DEFAULTS.desiredOccupancy, LIMITS.desiredOccupancy)
  };
}

function initCalculator() {
  const elements = {
    form: document.querySelector('#calculator-form'), sensor: document.querySelector('#sensor-select'),
    customFields: document.querySelector('#custom-sensor-fields'), sensorWidth: document.querySelector('#sensor-width'),
    sensorHeight: document.querySelector('#sensor-height'), focal: document.querySelector('#focal-input'),
    focalRange: document.querySelector('#focal-range'), distance: document.querySelector('#distance-input'),
    subjectHeight: document.querySelector('#subject-height-input'), desiredOccupancy: document.querySelector('#desired-occupancy-input'),
    desiredOccupancyRange: document.querySelector('#desired-occupancy-range'), cameraFrame: document.querySelector('#camera-frame'),
    previewPerson: document.querySelector('#preview-person'), frameLabel: document.querySelector('#frame-label'),
    occupancy: document.querySelector('#occupancy-value'), composition: document.querySelector('#composition-value'),
    equivalent: document.querySelector('#equivalent-result'), horizontalFov: document.querySelector('#horizontal-fov-result'),
    verticalFov: document.querySelector('#vertical-fov-result'), frameWidth: document.querySelector('#frame-width-result'),
    frameHeight: document.querySelector('#frame-height-result'), fullBody: document.querySelector('#full-body-result'),
    fullBodyDetail: document.querySelector('#full-body-detail'), fitCard: document.querySelector('#fit-result-card'),
    faceOccupancy: document.querySelector('#face-occupancy-result'), faceComposition: document.querySelector('#face-composition-result'),
    maximumFaceFocal: document.querySelector('#maximum-face-focal-result'),
    minimumDistance: document.querySelector('#minimum-distance-result'), maximumFocal: document.querySelector('#maximum-focal-result'),
    requiredFocal: document.querySelector('#required-focal-result'), shorterLens: document.querySelector('#shorter-lens-result'),
    longerLens: document.querySelector('#longer-lens-result'), share: document.querySelector('#share-button'),
    shareMessage: document.querySelector('#share-message'), reset: document.querySelector('#reset-button')
  };

  const errorMap = {
    sensorWidth: document.querySelector('#sensor-width-error'), sensorHeight: document.querySelector('#sensor-height-error'),
    focal: document.querySelector('#focal-error'), distance: document.querySelector('#distance-error'),
    subjectHeight: document.querySelector('#subject-height-error'), desiredOccupancy: document.querySelector('#desired-occupancy-error')
  };

  const inputMap = {
    sensorWidth: elements.sensorWidth, sensorHeight: elements.sensorHeight, focal: elements.focal,
    distance: elements.distance, subjectHeight: elements.subjectHeight, desiredOccupancy: elements.desiredOccupancy
  };

  function getOrientation() {
    return elements.form.elements.orientation.value;
  }

  function getSensorDimensions() {
    if (elements.sensor.value === 'custom') {
      return { sensorWidthMm: Number(elements.sensorWidth.value), sensorHeightMm: Number(elements.sensorHeight.value) };
    }
    const preset = SENSOR_PRESETS[elements.sensor.value] ?? SENSOR_PRESETS.fullframe;
    return { sensorWidthMm: preset.widthMm, sensorHeightMm: preset.heightMm };
  }

  function validateField(key, rawValue, limits, label) {
    const error = errorMap[key];
    const input = inputMap[key];
    const trimmed = rawValue.trim();
    let message = '';
    if (trimmed === '') message = `${label}を入力してください。`;
    else {
      const value = Number(trimmed);
      if (!Number.isFinite(value)) message = `${label}は数値で入力してください。`;
      else if (value <= 0) message = `${label}は0より大きい値を入力してください。`;
      else if (value < limits.min || value > limits.max) message = `${label}は${limits.min}～${limits.max}の範囲で入力してください。`;
    }
    error.textContent = message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
    const borderTarget = input.closest('.unit-input') ?? input;
    borderTarget.classList.toggle('has-error', Boolean(message));
    return !message;
  }

  function validateAll() {
    const valid = [
      validateField('focal', elements.focal.value, LIMITS.focalMm, '焦点距離'),
      validateField('distance', elements.distance.value, LIMITS.distanceM, '撮影距離'),
      validateField('subjectHeight', elements.subjectHeight.value, LIMITS.subjectHeightCm, '被写体の身長'),
      validateField('desiredOccupancy', elements.desiredOccupancy.value, LIMITS.desiredOccupancy, '希望する画面占有率')
    ];
    if (elements.sensor.value === 'custom') {
      valid.push(validateField('sensorWidth', elements.sensorWidth.value, LIMITS.sensorMm, 'センサー横幅'));
      valid.push(validateField('sensorHeight', elements.sensorHeight.value, LIMITS.sensorMm, 'センサー縦幅'));
    } else {
      ['sensorWidth', 'sensorHeight'].forEach((key) => {
        errorMap[key].textContent = '';
        inputMap[key].removeAttribute('aria-invalid');
        inputMap[key].closest('.unit-input').classList.remove('has-error');
      });
    }
    return valid.every(Boolean);
  }

  function showUnavailableResults() {
    [elements.equivalent, elements.horizontalFov, elements.verticalFov, elements.frameWidth, elements.frameHeight,
      elements.occupancy, elements.faceOccupancy, elements.maximumFaceFocal, elements.minimumDistance, elements.maximumFocal, elements.requiredFocal,
      elements.shorterLens, elements.longerLens].forEach((element) => { element.textContent = '—'; });
    elements.composition.textContent = '入力値を確認してください';
    elements.faceComposition.textContent = '入力値を確認してください';
    elements.fullBody.textContent = '判定できません';
    elements.fullBodyDetail.textContent = '有効な値を入力してください';
    elements.frameLabel.textContent = '— × —';
  }

  function render() {
    elements.customFields.hidden = elements.sensor.value !== 'custom';
    if (!validateAll()) {
      showUnavailableResults();
      return;
    }

    try {
      const sensor = getSensorDimensions();
      const input = {
        ...sensor,
        focalMm: Number(elements.focal.value), distanceM: Number(elements.distance.value),
        subjectHeightCm: Number(elements.subjectHeight.value), orientation: getOrientation()
      };
      const result = calculatePhotography(input);
      const composition = getCompositionLabel(result.occupancyPercent);

      elements.equivalent.textContent = `${formatDisplayNumber(result.equivalentFocalMm, 0)}mm`;
      elements.horizontalFov.textContent = `${formatDisplayNumber(result.horizontalFovDeg, result.horizontalFovDeg < 1 ? 2 : 1)}°`;
      elements.verticalFov.textContent = `${formatDisplayNumber(result.verticalFovDeg, result.verticalFovDeg < 1 ? 2 : 1)}°`;
      elements.frameWidth.textContent = formatLength(result.frameWidthM);
      elements.frameHeight.textContent = formatLength(result.frameHeightM);
      elements.occupancy.replaceChildren(document.createTextNode(formatDisplayNumber(result.occupancyPercent, 1)), Object.assign(document.createElement('small'), { textContent: '%' }));
      elements.faceOccupancy.replaceChildren(document.createTextNode(formatDisplayNumber(result.faceOccupancyPercent, 1)), Object.assign(document.createElement('small'), { textContent: '%' }));
      elements.composition.textContent = composition;
      elements.faceComposition.textContent = `${getFaceCompositionLabel(result.faceOccupancyPercent)}（顔高 約${formatLength(result.faceHeightM)}で計算）`;
      elements.maximumFaceFocal.textContent = `${formatDisplayNumber(result.maximumFocalMmForFace, 0)}mm`;
      elements.minimumDistance.textContent = formatLength(result.minimumDistanceM);
      elements.maximumFocal.textContent = `${formatDisplayNumber(result.maximumFocalMmForFullBody, 0)}mm`;
      elements.frameLabel.textContent = `${formatLength(result.frameWidthM)} × ${formatLength(result.frameHeightM)}`;

      elements.fullBody.textContent = result.fullBodyFits ? '全身が入ります' : '全身は入りません';
      elements.fullBodyDetail.textContent = result.fullBodyFits
        ? `上下合計で約 ${formatLength(result.verticalMarginM)} の余裕`
        : `上下合計で約 ${formatLength(Math.abs(result.verticalMarginM))} はみ出します`;
      elements.fitCard.classList.toggle('is-not-fit', !result.fullBodyFits);

      const aspectRatio = result.frameSensorWidthMm / result.frameSensorHeightMm;
      elements.cameraFrame.style.aspectRatio = `${result.frameSensorWidthMm} / ${result.frameSensorHeightMm}`;
      elements.cameraFrame.style.width = aspectRatio < 1 ? `${Math.max(48, Math.min(75, aspectRatio * 92))}%` : '100%';
      const previewFraming = getPreviewFraming(result.occupancyPercent);
      elements.previewPerson.style.height = `${previewFraming.visualOccupancyPercent}%`;
      elements.previewPerson.style.width = `${previewFraming.personWidthPercent}%`;
      elements.previewPerson.style.top = `${previewFraming.topPercent}%`;
      elements.cameraFrame.setAttribute('aria-label', `被写体の画面占有率 ${formatDisplayNumber(result.occupancyPercent, 1)}パーセント。${composition}。高倍率時は顔を優先して表示します`);

      const requiredFocal = calculateRequiredFocalLength({ ...sensor, distanceM: input.distanceM, subjectHeightCm: input.subjectHeightCm, desiredOccupancyPercent: Number(elements.desiredOccupancy.value), orientation: input.orientation });
      const suggestions = getLensSuggestions(requiredFocal);
      elements.requiredFocal.replaceChildren(document.createTextNode(formatDisplayNumber(requiredFocal, 0)), Object.assign(document.createElement('small'), { textContent: 'mm' }));
      elements.shorterLens.textContent = suggestions.shorter === null ? '該当なし' : `${suggestions.shorter}mm`;
      elements.longerLens.textContent = suggestions.longer === null ? '該当なし' : `${suggestions.longer}mm`;

      document.querySelectorAll('[data-focal]').forEach((button) => button.classList.toggle('active', Number(button.dataset.focal) === input.focalMm));
    } catch (error) {
      showUnavailableResults();
      errorMap.focal.textContent = error instanceof Error ? error.message : '計算できませんでした。';
    }
  }

  function applyState(state) {
    elements.sensor.value = state.camera;
    elements.focal.value = state.focalMm;
    elements.focalRange.value = state.focalMm;
    elements.distance.value = state.distanceM;
    elements.subjectHeight.value = state.subjectHeightCm;
    elements.sensorWidth.value = state.sensorWidthMm;
    elements.sensorHeight.value = state.sensorHeightMm;
    elements.desiredOccupancy.value = state.desiredOccupancy;
    elements.desiredOccupancyRange.value = Math.min(250, Math.max(10, state.desiredOccupancy));
    const orientationInput = elements.form.querySelector(`input[name="orientation"][value="${state.orientation}"]`);
    if (orientationInput) orientationInput.checked = true;
    render();
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    const params = new URLSearchParams();
    params.set('camera', elements.sensor.value);
    params.set('focal', elements.focal.value);
    params.set('distance', elements.distance.value);
    params.set('height', elements.subjectHeight.value);
    params.set('orientation', getOrientation());
    params.set('occupancy', elements.desiredOccupancy.value);
    if (elements.sensor.value === 'custom') {
      params.set('sensorWidth', elements.sensorWidth.value);
      params.set('sensorHeight', elements.sensorHeight.value);
    }
    url.search = params.toString();
    return url;
  }

  async function writeClipboardText(value) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch {
        // Permission policies can block the modern API even on HTTPS.
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  }

  async function copyShareUrl() {
    if (!validateAll()) {
      elements.shareMessage.textContent = '入力エラーを修正してから共有してください。';
      return;
    }
    const url = buildShareUrl();
    window.history.replaceState(null, '', url);
    try {
      const copied = await writeClipboardText(url.href);
      if (!copied) throw new Error('copy failed');
      elements.shareMessage.textContent = '共有URLをクリップボードにコピーしました。';
    } catch {
      elements.shareMessage.textContent = 'コピーできませんでした。アドレスバーのURLをコピーしてください。';
    }
  }

  elements.form.addEventListener('input', (event) => {
    if (event.target === elements.focal) elements.focalRange.value = elements.focal.value;
    if (event.target === elements.focalRange) elements.focal.value = elements.focalRange.value;
    render();
  });
  elements.form.addEventListener('change', render);
  elements.desiredOccupancy.addEventListener('input', () => {
    const value = Number(elements.desiredOccupancy.value);
    if (Number.isFinite(value)) elements.desiredOccupancyRange.value = Math.min(250, Math.max(10, value));
    render();
  });
  elements.desiredOccupancyRange.addEventListener('input', () => {
    elements.desiredOccupancy.value = elements.desiredOccupancyRange.value;
    render();
  });
  document.querySelectorAll('[data-focal]').forEach((button) => button.addEventListener('click', () => {
    elements.focal.value = button.dataset.focal;
    elements.focalRange.value = button.dataset.focal;
    render();
  }));
  elements.share.addEventListener('click', copyShareUrl);
  elements.reset.addEventListener('click', () => {
    window.history.replaceState(null, '', window.location.pathname);
    applyState(DEFAULTS);
    elements.shareMessage.textContent = '';
  });

  applyState(parseUrlState(window.location.search));
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCalculator);
  else initCalculator();
}
