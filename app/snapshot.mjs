// Render only the selected rectangle, plus a small margin. Use the live
// same-origin preview or, for older engines, an inert copy. Never request screen sharing or upload HTML.
const margin = 24;
// Copy layout and paint, skipping hundreds of browser-specific, interactive
// and duplicate logical properties. Keep the complete set for SVG drawings.
const paint = `display position top right bottom left float clear z-index isolation
  visibility opacity box-sizing width min-width max-width height min-height max-height
  margin padding border-top border-right border-bottom border-left border-radius
  border-image outline outline-offset box-shadow background background-blend-mode
  background-clip color color-scheme -webkit-text-fill-color -webkit-text-stroke
  font-family font-size font-weight font-style font-stretch font-variant font-kerning
  font-feature-settings font-variation-settings line-height letter-spacing word-spacing
  text-align text-align-last text-decoration text-indent text-overflow text-shadow
  text-transform text-underline-offset text-rendering white-space vertical-align
  direction writing-mode unicode-bidi word-break overflow-wrap hyphens tab-size
  list-style counter-increment counter-reset border-collapse border-spacing table-layout
  overflow overflow-clip-margin object-fit object-position aspect-ratio box-decoration-break
  transform transform-origin transform-style perspective perspective-origin translate
  rotate scale backface-visibility clip clip-path filter backdrop-filter mix-blend-mode
  flex flex-flow order gap align-content align-items align-self justify-content
  justify-items justify-self grid-template-columns grid-template-rows grid-auto-flow
  grid-auto-rows grid-auto-columns grid-column grid-row grid-template-areas
  columns column-rule column-fill appearance accent-color -webkit-font-smoothing
  -webkit-box-orient -webkit-line-clamp fill stroke`.split(/\s+/);
function pixels(el) {
  const c = document.createElement('canvas');
  c.width = el.naturalWidth || el.width;
  c.height = el.naturalHeight || el.height;
  if (!c.width || !c.height || c.width * c.height > 16e6) throw Error('Image unavailable');
  c.getContext('2d').drawImage(el, 0, 0);
  return c.toDataURL();
}

// SVG text runs keep the measured advances, including mixed-size labels.
// Leave complex scripts, transforms and editable controls to native layout.
function fixText(el, clone, cs, range, metrics) {
  if (cs.whiteSpace !== 'normal' || cs.writingMode !== 'horizontal-tb' ||
      cs.direction !== 'ltr' || cs.transform !== 'none' || cs.textOverflow === 'ellipsis' ||
      el.matches('textarea,select,option,script,style') || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
  const doc = clone.ownerDocument;
  const svg = tag => doc.createElementNS('http://www.w3.org/2000/svg', tag);
  const children = [...clone.childNodes];
  for (let i=0; i<el.childNodes.length; i++) {
    const src = el.childNodes[i];
    if (src.nodeType !== 3 || !src.data.trim() || /[\u0590-\u08ff]/.test(src.data)) continue;
    range.selectNodeContents(src);
    const lines = [...range.getClientRects()].filter(r => r.width && r.height);
    if (!lines.length || lines.length > 100 || lines.some((r,j) => j && r.top <= lines[j-1].top + 1)) continue;
    const dest = children[i], result = doc.createDocumentFragment();
    let start = 0;
    metrics.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const font = metrics.measureText('Hg');
    for (let j = 0; j < lines.length; j++) {
      const r = lines[j];
      let end = src.length;
      if (j + 1 < lines.length) {
        let lo = start, hi = src.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          range.setStart(src, mid); range.setEnd(src, mid+1);
          if (range.getBoundingClientRect().top < lines[j+1].top - 0.5) lo = mid + 1;
          else hi = mid;
        }
        end = lo;
      }
      let value = src.data.slice(start,end).replace(/[\t\r\n ]+/g,' ');
      if (j || !src.previousSibling) value = value.trimStart();
      if (j < lines.length-1 || !src.nextSibling) value = value.trimEnd();
      start = end;
      const run = svg('svg'), text = svg('text');
      const descent = font.fontBoundingBoxDescent || parseFloat(cs.fontSize)*0.22;
      run.setAttribute('width', Math.max(0,r.width-0.02));
      run.setAttribute('height', r.height);
      run.style.cssText = 'display:inline-block;overflow:visible;vertical-align:-' + descent + 'px';
      text.setAttribute('y',r.height-descent);
      text.setAttribute('fill',cs.color);
      text.setAttribute('lengthAdjust','spacingAndGlyphs');
      text.setAttribute('textLength',r.width);
      text.style.whiteSpace = 'pre';
      text.textContent = value;
      run.appendChild(text);
      if (j) result.appendChild(doc.createElement('br'));
      result.appendChild(run);
    }
    dest.replaceWith(result);
  }
}

function inertPage(doc, bounds) {
  const win = doc.defaultView;
  const inert = doc.implementation.createHTMLDocument('');
  const root = inert.importNode(doc.documentElement, true);
  const copies = [root, ...root.querySelectorAll('*')];
  const originals = [doc.documentElement, ...doc.querySelectorAll('html *')];
  const sheet = inert.createElement('style');
  const styles = new Map(), rules = [];
  const topLayer = [];
  const range = doc.createRange(), metrics = document.createElement('canvas').getContext('2d');
  const inside = r => r.right > bounds.l && r.bottom > bounds.t && r.left < bounds.r && r.top < bounds.b;
  const css = (cs, svg = false) => {
    const declarations = [];
    for (const key of svg ? cs : paint) {
      if (key.startsWith('--') || key.startsWith('animation') || key.startsWith('transition')) continue;
      const value = cs.getPropertyValue(key);
      if (value && !value.includes('url(') && key !== 'content') declarations.push(key + ':' + value);
    }
    return declarations.join(';');
  };
  if (copies.length > 20000) throw Error('Page too large');
  for (let i = 0; i < copies.length; i++) {
    const clone = copies[i], el = originals[i];
    if (!root.contains(clone)) continue;
    if (el.matches('head,script,style,link,meta,noscript,template,source')) { clone.remove(); continue; }
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none') { clone.remove(); continue; }
    const rect = el.getBoundingClientRect(), visible = inside(rect) && cs.visibility === 'visible';
    if (visible && (el.matches('iframe,video,object,embed') || el.shadowRoot)) throw Error('Embedded content');
    for (const attr of Array.from(clone.attributes)) {
      if (/^(on|src|href|value|action|poster|style|formaction|xlink:href)/i.test(attr.name)) clone.removeAttribute(attr.name);
    }
    if (el.matches('input,textarea')) {
      const value = el.type === 'password' ? '' : el.value;
      if (el.matches('textarea')) clone.textContent = value;
      else clone.setAttribute('value', value);
      clone.toggleAttribute('checked', !!el.checked);
    }
    if (el.matches('option')) clone.toggleAttribute('selected', el.selected);
    let node = clone;
    if (visible && el.matches('img,canvas')) {
      node = inert.createElement('img'); node.src = pixels(el); clone.replaceWith(node);
    }
    const style = css(cs, el.namespaceURI === 'http://www.w3.org/2000/svg');
    if (!styles.has(style)) {
      styles.set(style, styles.size);
      rules.push('[data-fk-style="' + styles.get(style) + '"]{' + style + '}');
    }
    node.setAttribute('data-fk-style', styles.get(style));
    if (node === clone && rect.bottom > bounds.t - 150 && rect.top < bounds.b + 150)
      fixText(el, clone, cs, range, metrics);
    if (visible && cs.backgroundImage.includes('url(')) {
      const m = cs.backgroundImage.match(/^url\("(.+)"\)$/);
      const img = m && [...doc.images].find(x => x.currentSrc === m[1]);
      if (!img) throw Error('Background image unavailable');
      node.style.backgroundImage = 'url(' + pixels(img) + ')';
    }
    if (visible) for (const type of ['::before','::after']) {
      const ps = win.getComputedStyle(el, type);
      if (ps.content === 'none' || ps.content === 'normal') continue;
      node.setAttribute('data-fk', i);
      if (ps.content.includes('url(')) throw Error('Generated image unavailable');
      rules.push('[data-fk="' + i + '"]' + type + '{content:' + ps.content + ';' + css(ps) + '}');
    }
    if ((el.matches('dialog[open]') && el.matches(':modal')) ||
        (el.hasAttribute('popover') && el.matches(':popover-open'))) {
      // Serialized HTML has no modal top layer or ::backdrop of its own.
      const shade = inert.createElement('div');
      shade.style.cssText = css(win.getComputedStyle(el, '::backdrop'));
      Object.assign(shade.style, { position:'fixed', inset:'0', zIndex:'2147483647' });
      topLayer.push(shade, node);
      node.removeAttribute('popover');
      Object.assign(node.style, { position:'fixed', inset:'auto', left:rect.x+'px', top:rect.y+'px',
        transform:'none', margin:'0', zIndex:'2147483647' });
    } else if (cs.position !== 'fixed') {
      const p = el.parentElement;
      const x = el === doc.body ? win.scrollX : p?.scrollLeft;
      const y = el === doc.body ? win.scrollY : p?.scrollTop;
      if (x || y) node.style.translate = (-x || 0) + 'px ' + (-y || 0) + 'px';
    }
  }
  sheet.textContent = rules.join('\n');
  root.append(sheet, ...topLayer);
  return new XMLSerializer().serializeToString(root);
}

// The preview is a same-origin iframe. Move it atomically, without navigating
// or cloning the live document. A temporary canvas takes its place for one paint.
function nativeFrame(doc, w, h) {
  const frame = doc.defaultView.frameElement;
  const canvas = document.createElement('canvas');
  if (!frame || !canvas.moveBefore || !canvas.requestPaint || !('onpaint' in canvas) ||
      !('content' in canvas) || !CanvasRenderingContext2D.prototype.drawElementImage ||
      w*h > 16000000 || frame.parentElement?.localName === 'canvas') return null;
  const parent = frame.parentElement;
  const saved = frame.getAttribute('drawable');
  canvas.setAttribute('content', 'drawable');
  canvas.width = w; canvas.height = h;
  Object.assign(canvas.style, { position:'absolute', left:frame.offsetLeft+'px', top:frame.offsetTop+'px',
    width:w+'px', height:h+'px', transformOrigin:'0 0', transform:frame.style.transform, pointerEvents:'none' });
  const ctx = canvas.getContext('2d');
  return new Promise(resolve => {
    const timer = setTimeout(() => finish(null), 450);
    function finish(image) {
      clearTimeout(timer);
      canvas.onpaint = null;
      if (frame.parentNode === canvas) parent.moveBefore(frame,canvas);
      if (saved == null) frame.removeAttribute('drawable');
      else frame.setAttribute('drawable', saved);
      canvas.remove();
      resolve(image);
    }
    canvas.onpaint = () => {
      try {
        ctx.drawElementImage(frame, 0, 0, w, h);
        ctx.getImageData(0,0,1,1); // verify that this frame is readable
      } catch { return finish(null); }
      finish(canvas);
    };
    try {
      parent.insertBefore(canvas, frame);
      frame.setAttribute('drawable','');
      canvas.moveBefore(frame,null);
      canvas.requestPaint();
    } catch { finish(null); }
  });
}

async function copyImage(doc,b,w,h,width,height) {
  const page = inertPage(doc, b);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' +
    '<foreignObject x="-' + b.l + '" y="-' + b.t + '" width="' + w + '" height="' + h + '">' + page + '</foreignObject></svg>';
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  return image;
}

// Readable on light and dark pages alike.
export const INK = { red: '#ef4444', yellow: '#eab308', green: '#22c55e', blue: '#3b82f6', violet: '#a855f7' };
/* Freehand marks, in page pixels from the top left corner of the commented place. */
export function inkPath({ k, p, w = 3 }) {
  const [a, b] = [p[0], p.at(-1)];
  if (k === 'box') return `M${a[0]} ${a[1]}H${b[0]}V${b[1]}H${a[0]}Z`;
  if (k === 'arrow') {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), size = Math.min(14 * w / 3, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    const wing = s => `${(b[0] - size * Math.cos(angle + s)).toFixed(1)} ${(b[1] - size * Math.sin(angle + s)).toFixed(1)}`;
    return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${wing(.5)}L${b[0]} ${b[1]}L${wing(-.5)}`;
  }
  // Midpoints as curve ends smooth the hand's jitter.
  let d = `M${a[0]} ${a[1]}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0]} ${p[i][1]} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`;
  return d + `L${b[0]} ${b[1]}`;
}
// A picture opened in the panel: marks in its own pixels, line width kept per mark.
export async function drawMarks(img, marks, type) {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0, c.width, c.height); ctx.lineCap = ctx.lineJoin = 'round';
  for (const s of marks) { ctx.strokeStyle = INK[s.c] || INK.red; ctx.lineWidth = s.w; ctx.stroke(new Path2D(inkPath(s))); }
  const blob = await new Promise(done => c.toBlob(done, type, .92));
  if (!blob) throw Error('Image unavailable');
  return blob;
}
export async function drawInk(shot, ink) {
  const image = new Image(); image.src = 'data:image/png;base64,' + shot.png; await image.decode();
  const c = document.createElement('canvas'); c.width = image.naturalWidth; c.height = image.naturalHeight;
  const ctx = c.getContext('2d'); ctx.drawImage(image, 0, 0);
  ctx.scale(shot.scale, shot.scale); ctx.translate(shot.x, shot.y);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  for (const s of ink) { ctx.strokeStyle = INK[s.c] || INK.red; ctx.stroke(new Path2D(inkPath(s))); }
  return { ...shot, png: c.toDataURL().split(',')[1] };
}

export async function snapshot(doc, box, meta = {}, cover = box) {
  const w = doc.defaultView.innerWidth, h = doc.defaultView.innerHeight;
  const b = { l:Math.max(0, Math.floor(cover.l - margin)), t:Math.max(0, Math.floor(cover.t - margin)),
    r:Math.min(w, Math.ceil(cover.r + margin)), b:Math.min(h, Math.ceil(cover.b + margin)) };
  const width = b.r-b.l, height = b.b-b.t;
  if (width <= 0 || height <= 0) throw Error('Selection outside viewport');
  const win = doc.defaultView, url = doc.URL, {scrollX,scrollY} = win;
  const native = await nativeFrame(doc,w,h);
  if (win.document !== doc || doc.URL !== url || scrollX !== win.scrollX || scrollY !== win.scrollY ||
      win.innerWidth !== w || win.innerHeight !== h) throw Error('Preview changed');
  const image = native || await copyImage(doc,b,w,h,width,height);
  const c = document.createElement('canvas'), scale = Math.min(1, 1500/width, 1200/height);
  c.width = Math.ceil(width*scale); c.height = Math.ceil(height*scale);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,c.width,c.height);
  ctx.scale(scale,scale);
  if (native) ctx.drawImage(image,b.l,b.t,width,height,0,0,width,height);
  else ctx.drawImage(image,0,0);
  Object.assign(meta, { scale, x: box.l - b.l, y: box.t - b.t });
  meta.method = native ? 'browser' : 'approximate';
  const rgba = ctx.getImageData(0,0,c.width,c.height).data;
  if (rgba.every(v => v === 255)) throw Error('Blank snapshot');
  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2/scale;
  ctx.setLineDash([6/scale, 4/scale]);
  ctx.beginPath();
  ctx.roundRect(box.l-b.l, box.t-b.t, box.r-box.l, box.b-box.t, 6);
  ctx.stroke();
  const png = c.toDataURL().split(',')[1];
  if (!png || png.length > 3900000) throw Error('Snapshot too large');
  return png;
}
