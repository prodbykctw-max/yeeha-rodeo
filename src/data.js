// Models and sound come in small packs beside the page (assets/). The single-file copy of the game carries the same packs inside itself.
import { PACKS, SIZES } from './packs.js';
const q = new URLSearchParams(location.search);
// a computer whose graphics chip is off (the browser draws with the processor), or is the small kind built into cheap laptops, gets the phone version too
const soft = () => { try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|softpipe|basic render|Intel|UHD|Iris|Vega \d|Radeon\(TM\) Graphics/i.test(n) && !/\bArc\b/i.test(n); } catch (e) { return false; } };
const PHONE = matchMedia('(pointer:coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
export const WEAK = !PHONE && soft();   // such a computer cannot get the next riders ready and draw a smooth picture at the same time
export const LITE = q.get('lite') ? q.get('lite') === '1' : (PHONE || WEAK);
const SIZE = LITE ? 'lo' : 'hi', got = {}, wait = ms => new Promise(r => setTimeout(r, ms));
// how much of what we are waiting for has really come down
const here = {}; let want = [], onLoad = null; const tell = () => { if (!onLoad) return; let a = 0, b = 0; for (const k of want) { a += SIZES[k] || 0; b += Math.min(here[k] || 0, SIZES[k] || 0); } onLoad(a ? b / a : 1); };
export function expect(names, on) { want = [...new Set(names.map(n => n + '.' + SIZE))]; onLoad = on; tell(); }
async function raw(name) { const el = document.getElementById('pack-' + name); if (el) { const s = atob(el.textContent), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); el.remove(); return u; }
  for (let t = 0; ; t++) try { const f = PACKS[name], early = window.__early && window.__early[f]; if (early) delete window.__early[f]; const r = (early && await early) || await fetch('assets/' + f); if (r.status === 404 && !sessionStorage.getItem('fresh')) { sessionStorage.setItem('fresh', '1'); location.reload(); await new Promise(() => {}); }   // an old page asking for files from before an update: get the new page
    if (!r.ok) throw new Error(name + ' ' + r.status); if (!r.body || !SIZES[name]) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), all = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; all.push(value); n += value.length; here[name] = n; tell(); } const u = new Uint8Array(n); let o = 0; for (const x of all) { u.set(x, o); o += x.length; } return u; } catch (e) { if (t >= 5) throw e; await wait(400 * 2 ** t); } }   // a weak signal gets a few more tries
export function pack(name, sized = true) { const k = sized ? name + '.' + SIZE : name; return got[k] || (got[k] = (async () => { const u = await raw(k), b = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true); return { meta: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), bin: b, at: 4 + n }; })().catch(e => { delete got[k]; throw e; })); }   // a download that gave up may be tried again later
export const idle = (ms = 0) => new Promise(r => setTimeout(r, ms));
// Pictures are unpacked away from the main thread, already the right way up, so putting one on the graphics chip never holds up the game.
// Every browser is asked first, with a tiny two-colour picture, whether it really does that. One that does not gets the ordinary way.
const flips = (async () => { try { const b = await createImageBitmap(await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAACCAIAAAAW4yFwAAAADUlEQVR4XmP4zwAC/wEIAAH/ZQ/9ugAAAABJRU5ErkJggg==')).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = 1; c.height = 2; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const p = x.getImageData(0, 0, 1, 2).data; return b.height === 2 && p[0] < 40 && p[2] > 215 && p[4] > 215 && p[6] < 40; } catch (e) { return false; } })();
const kept = [];
async function open(buf, at, n, flip) { const u = new Uint8Array(buf, at, n), type = String.fromCharCode(u[12], u[13], u[14], u[15]), solid = type === 'VP8 ' || (type === 'VP8X' && !(u[20] & 16)), blob = new Blob([u], { type: 'image/webp' });
  if (solid && await flips) try { return await createImageBitmap(blob, { ...(flip ? { imageOrientation: 'flipY' } : {}), premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { /* the ordinary way, below */ }
  const im = new Image(), url = URL.createObjectURL(blob); im.src = url; await im.decode(); URL.revokeObjectURL(url); return im; }
// Fills a texture from a pack. Once the graphics chip has its own copy, the unpacked one is let go: that is about 100 MB on a phone.
export async function picture(t, buf, at, n) { const flip = t.flipY, put = async () => { const im = await open(buf, at, n, flip), bit = typeof ImageBitmap === 'function' && im instanceof ImageBitmap; t.image = im; t.flipY = flip && !bit; t.onUpdate = bit ? () => { if (t.image === im) { t.image = null; im.close(); } } : null; t.needsUpdate = true; }; kept.push([t, put]); await put(); return t; }
export const pictureAgain = () => Promise.all(kept.map(([t, put]) => t.image ? 0 : put().catch(() => {})));   // the phone took the graphics chip away and gave it back: fill everything again
