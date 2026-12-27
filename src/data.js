// Models and sound come in small packs beside the page (assets/). The single-file copy of the game carries the same packs inside itself.
import { PACKS, SIZES } from './packs.js';
const q = new URLSearchParams(location.search);
// a computer whose graphics chip is off (the browser draws with the processor) gets the phone version too
const soft = () => { try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|softpipe|basic render/i.test(n); } catch (e) { return false; } };
export const LITE = q.get('lite') ? q.get('lite') === '1' : (matchMedia('(pointer:coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent) || soft());
const SIZE = LITE ? 'lo' : 'hi', got = {}, wait = ms => new Promise(r => setTimeout(r, ms));
// how much of what we are waiting for has really come down
const here = {}; let want = [], onLoad = null; const tell = () => { if (!onLoad) return; let a = 0, b = 0; for (const k of want) { a += SIZES[k] || 0; b += Math.min(here[k] || 0, SIZES[k] || 0); } onLoad(a ? b / a : 1); };
export function expect(names, on) { want = [...new Set(names.map(n => n + '.' + SIZE))]; onLoad = on; tell(); }
async function raw(name) { const el = document.getElementById('pack-' + name); if (el) { const s = atob(el.textContent), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); el.remove(); return u; }
  for (let t = 0; ; t++) try { const r = await fetch('assets/' + PACKS[name]); if (r.status === 404 && !sessionStorage.getItem('fresh')) { sessionStorage.setItem('fresh', '1'); location.reload(); await new Promise(() => {}); }   // an old page asking for files from before an update: get the new page
    if (!r.ok) throw new Error(name + ' ' + r.status); if (!r.body || !SIZES[name]) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), all = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; all.push(value); n += value.length; here[name] = n; tell(); } const u = new Uint8Array(n); let o = 0; for (const x of all) { u.set(x, o); o += x.length; } return u; } catch (e) { if (t >= 5) throw e; await wait(400 * 2 ** t); } }   // a weak signal gets a few more tries
export function pack(name, sized = true) { const k = sized ? name + '.' + SIZE : name; return got[k] || (got[k] = (async () => { const u = await raw(k), b = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true); return { meta: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), bin: b, at: 4 + n }; })()); }
export const idle = (ms = 0) => new Promise(r => setTimeout(r, ms));
