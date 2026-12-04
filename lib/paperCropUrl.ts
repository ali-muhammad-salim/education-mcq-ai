// Public question images can stay in browser caches after the underlying crop is corrected.
export function paperCropUrl(src: string): string {
  if (/^\/paper-crops\/BIO-IX-2023-P2\/q(?:2_population|4_breathing)_graph\.png$/.test(src)
    || /^\/materials\/ssc\/biology\/biology-model-paper-(?:ix-paper-i-q16|x-paper-i-q29)\.png$/.test(src)
    || /^\/materials\/ssc\/biology\/ssc-2\/biology-x-(?:2017-paper-ii-q5|2018-paper-(?:i-q7|ii-q[12]))\.png$/.test(src)) {
    return src + '?v=20261203';
  }
  return /^\/paper-crops\/MTH-(?:IX|X)-(?:201[789]|202[1-5])-P[12]\/[^?#]+$/.test(src)
    ? src + '?v=20261128'
    : src;
}
