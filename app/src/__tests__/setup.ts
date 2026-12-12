import "@testing-library/jest-dom/vitest";

// jsdom has no canvas backend. Return null without invoking jsdom's noisy stub,
// so MoleculePreview can take its documented SVG fallback path.
if (typeof HTMLCanvasElement !== "undefined") {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    value: () => null,
    configurable: true,
  });
}
