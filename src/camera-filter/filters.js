// The looks. Every number is neutral in "Original", which must show the camera picture unchanged.
//   threshold, knee   how bright a place must be before it glows, and how softly that starts.
//                     A camera picture ends at 1.0, so unlike in Sakura Sekai (1.2) this has to stay below 1.
//   film, deep        0..1, how much of the filmic curve and of the deeper shadows is mixed in
//   shade             colour added to the darkest places
//   low, high         what dark and light places are multiplied by
const plain = {
  exposure: 1, contrast: 1, saturation: 1, bloom: 0, threshold: 0.7, knee: 0.2,
  film: 0, deep: 0, vignette: 0, grain: 0, shade: [0, 0, 0], low: [1, 1, 1], high: [1, 1, 1],
};

export const FILTERS = [
  { id: "original", label: "Original", ...plain },
  { id: "glow", label: "Soft glow", ...plain, exposure: 1.05, contrast: 0.95, saturation: 1.05, bloom: 1.1, threshold: 0.5, knee: 0.3 },
  { id: "golden", label: "Golden", ...plain, exposure: 1.12, contrast: 1.05, saturation: 1.12, bloom: 0.6, film: 0.6, deep: 0.2, vignette: 0.25, low: [0.98, 0.94, 0.96], high: [1.12, 1.01, 0.82] },
  { id: "moonlight", label: "Moonlight", ...plain, exposure: 0.85, contrast: 1.1, saturation: 0.75, bloom: 0.8, threshold: 0.55, film: 1, deep: 0.3, vignette: 0.32, grain: 0.022, shade: [0.02, 0.02, 0.07], low: [0.72, 0.88, 1.25], high: [0.94, 0.98, 1.1] },
  { id: "mono", label: "Mono", ...plain, contrast: 1.15, saturation: 0, bloom: 0.3, film: 0.5, deep: 0.3, vignette: 0.25, grain: 0.05 },
];
