// Decodes a HEIC photo OFF the main thread, shrinks it, and hands back a JPEG Blob.
// The page never freezes while this runs (libheif's decode of a 12 MP photo takes 1-3 s of pure CPU).
importScripts('/vendor/libheif-bundle.js');
let L;
self.onmessage = async ({ data: { id, u, max } }) => {
  try {
    const buf = await (await fetch(u, { credentials: 'same-origin' })).arrayBuffer();
    L ??= await (typeof libheif === 'function' ? libheif() : libheif);
    const im = new L.HeifDecoder().decode(new Uint8Array(buf))[0], w = im.get_width(), h = im.get_height(), d = new ImageData(w, h);
    await new Promise((ok, no) => im.display(d, (r) => (r ? ok() : no(new Error('heic')))));
    const s = max && Math.max(w, h) > max ? max / Math.max(w, h) : 1, W = Math.round(w * s), H = Math.round(h * s);
    let cv = new OffscreenCanvas(w, h);
    cv.getContext('2d').putImageData(d, 0, 0);
    if (s < 1) { const o = new OffscreenCanvas(W, H), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, W, H); cv = o; }
    self.postMessage({ id, blob: await cv.convertToBlob({ type: 'image/jpeg', quality: 0.86 }) });
  } catch (e) {
    self.postMessage({ id, err: String((e && e.message) || e) });
  }
};
