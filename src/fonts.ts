// Files are optional; only supplied fonts are registered.
const files = import.meta.glob('/public/fonts/persian/*.{woff2,woff}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const weights: Record<string, string> = {
  thin: '100', extralight: '200', light: '300', regular: '400',
  normal: '400', medium: '500', demibold: '600', semibold: '600',
  bold: '700', extrabold: '800', black: '900',
};
const faces = Object.entries(files).flatMap(([path, url]) => {
  const name = path.split('/').pop()!.replace(/\.woff2?$/i, '').replace(/[-_\s]/g, '').toLowerCase();
  const suffix = name.startsWith('danafanum') ? name.slice('danafanum'.length)
    : name.startsWith('persian') ? name.slice('persian'.length) : null;
  if (suffix === null) return [];
  const weight = ['variable', 'vf'].includes(suffix) ? '100 900' : weights[suffix];
  if (!weight) return [];
  return [{ url, weight, format: path.endsWith('.woff2') ? 'woff2' : 'woff' }];
});
// Prefer WOFF2 when both formats of the same weight are supplied.
faces.sort((a, b) => Number(b.format === 'woff2') - Number(a.format === 'woff2'));
const registered = new Set<string>();
for (const { url, weight, format } of faces) {
  if (registered.has(weight)) continue;
  registered.add(weight);
  document.fonts.add(new FontFace('DanaFaNum', 'url("' + url + '") format("' + format + '")', {
    weight,
    style: 'normal',
    display: 'swap',
  }));
}
