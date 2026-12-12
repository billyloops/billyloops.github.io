// The quick slider advances by 0.018. Keep its exact temperature across
// controls, links, saved comparisons and exported images.
export function temperatureLabel(value) {
  return value.toFixed(3).replace(/0$/, '');
}

export function clampTemperature(value) {
  return Math.max(.1, Math.min(2, Math.round(value * 1000) / 1000));
}
