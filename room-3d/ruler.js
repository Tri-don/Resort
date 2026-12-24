/* The ruler: gaps between objects, sizes of objects and point-to-point distances.
   Everything here is in feet on the plan. It draws over the canvas, so measurements never hide behind furniture. */
window.RoomRuler = function ({ THREE, M, camera, stage, feet, describe, meshes, targets, walled, isPlan, isInside, redraw, say }) {
  const $ = (id) => document.getElementById(id), svg = $("ruler"), tagBox = $("rulerTags");
  const NS = "http://www.w3.org/2000/svg", AX = [0, 1, 2];
  const ray = new THREE.Raycaster(), v = new THREE.Vector3();
  let on = false, mode = "gap", first = null, hover = null, items = [], serial = 0, last = null, queued = false;

  /* ---------- Finding things under the pointer ---------- */

  const box = (t) => {
    const dx = t.slider ? t.slider[0].position.x * t.slider[1] : 0;
    return { min: [t.min[0] + dx, t.min[1], t.min[2]], max: [t.max[0] + dx, t.max[1], t.max[2]] };
  };
  function aim(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    const hit = ray.intersectObjects(meshes(), false)[0];
    if (!hit) return null;
    let o = hit.object;
    while (o && !o.userData.t) o = o.parent;
    return { at: hit.point.clone().divideScalar(M), dist: hit.distance / M, t: o ? o.userData.t : null, hit };
  }
  function screen(p) {
    v.set(p[0] * M, p[1] * M, p[2] * M).applyMatrix4(camera.matrixWorldInverse);
    if (v.z > -0.06) return null;
    v.applyMatrix4(camera.projectionMatrix);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }
  const eye = () => camera.position.clone().divideScalar(M);
  const seen = (p) => {
    const from = camera.position, to = new THREE.Vector3(...p).multiplyScalar(M), d = to.distanceTo(from);
    ray.set(from, to.sub(from).normalize());
    const hit = ray.intersectObjects(meshes(), false)[0];
    return !hit || hit.distance > d - 0.05;
  };
  /* Corners, middles and edges of one straight or round part */
  function features(part, dx) {
    const lo = part.min.map((n, i) => n + (i ? 0 : dx)), hi = part.max.map((n, i) => n + (i ? 0 : dx)), mid = AX.map((i) => (lo[i] + hi[i]) / 2);
    const pts = [], edges = [];
    if (part.round) {
      for (const y of [lo[1], hi[1]]) {
        pts.push(["Centre", [mid[0], y, mid[2]]]);
        for (const [x, z] of [[lo[0], mid[2]], [hi[0], mid[2]], [mid[0], lo[2]], [mid[0], hi[2]]]) pts.push(["Edge", [x, y, z]]);
      }
      return { pts, edges };
    }
    for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) pts.push(["Corner", [x, y, z]]);
    for (const a of AX) {
      const [b, c] = AX.filter((i) => i !== a);
      for (const p of [lo[b], hi[b]]) for (const q of [lo[c], hi[c]]) {
        const s = [], e = [];
        s[a] = lo[a]; e[a] = hi[a]; s[b] = e[b] = p; s[c] = e[c] = q;
        edges.push([s, e, a]);
        if (hi[a] - lo[a] > 1) pts.push(["Middle", AX.map((i) => (s[i] + e[i]) / 2)]);
      }
    }
    pts.push(["Centre", [mid[0], hi[1], mid[2]]]);
    return { pts, edges };
  }
  const BONUS = { Corner: 7, Straight: 5, Middle: 3, Centre: 2, Edge: 0 };
  const inch = (n) => Math.round(n * 12) / 12;
  function snap(x, y, touch) {
    const found = aim(x, y);
    if (!found) return null;
    const reach = touch ? 26 : 15, at = found.at.toArray(), from = eye();
    const perPx = 2 * found.dist * Math.tan(camera.fov * Math.PI / 360) / innerHeight, near = reach * perPx + 0.05;
    const picks = [];
    const offer = (kind, p, t) => {
      const s = screen(p);
      if (!s) return;
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d <= reach) picks.push({ kind, p, t, score: d - BONUS[kind] });
    };
    for (const t of targets()) {
      if (t !== found.t && AX.some((i) => at[i] < t.min[i] - near || at[i] > t.max[i] + near)) continue;
      const dx = box(t).min[0] - t.min[0];
      for (const part of t.parts) {
        const { pts, edges } = features(part, dx);
        for (const [kind, p] of pts) offer(kind, p, t);
        ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
        for (const [a, b, axis] of edges) {
          const c = new THREE.Vector3();
          ray.ray.distanceSqToSegment(new THREE.Vector3(...a).multiplyScalar(M), new THREE.Vector3(...b).multiplyScalar(M), null, c);
          const p = a.slice();
          p[axis] = Math.min(a[axis] + inch(c.toArray()[axis] / M - a[axis]), b[axis]);   // whole inches along the edge
          offer("Edge", p, t);
          if (first && first.p[axis] > a[axis] && first.p[axis] < b[axis]) { const q = a.slice(); q[axis] = first.p[axis]; offer("Straight", q, t); }
        }
      }
    }
    // On open floor or a plain face: whole inches, and level with the first point when close to it
    const n = found.hit.face.normal.clone().transformDirection(found.hit.object.matrixWorld).toArray().map(Math.abs), face = n.indexOf(Math.max(...n));
    const flat = at.map((c, i) => (i === face ? c : inch(c)));
    if (first) for (const i of AX) if (i !== face) { const p = flat.slice(); p[i] = first.p[i]; offer("Straight", p, found.t); }
    picks.sort((a, b) => a.score - b.score);
    for (const c of picks.slice(0, 8)) {
      if (new THREE.Vector3(...c.p).distanceTo(from) > found.dist + near * 2 + 0.6) continue;
      if (seen(c.p)) return c;
    }
    return { kind: "Surface", p: flat, t: found.t };
  }
  const nameOf = (s) => {
    const on = s.t ? s.t.name.toLowerCase() : "floor";
    return { Surface: `On ${on}`, Straight: "Straight line", Centre: `Centre, ${on}`, Middle: `Middle of edge, ${on}` }[s.kind] || `${s.kind}, ${on}`;
  };

  /* ---------- Working out a measurement ---------- */

  function gap(a, b) {
    const p = [], q = [];
    for (const i of AX) {
      if (a.max[i] < b.min[i]) { p[i] = a.max[i]; q[i] = b.min[i]; }
      else if (b.max[i] < a.min[i]) { p[i] = a.min[i]; q[i] = b.max[i]; }
      else p[i] = q[i] = (Math.max(a.min[i], b.min[i]) + Math.min(a.max[i], b.max[i])) / 2;
    }
    // Side by side pieces are measured level; the height gap only counts when one is above the other
    if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.02) p[1] = q[1] = (p[1] + q[1]) / 2;
    return [p, q];
  }
  const span = (p, q) => Math.hypot(...AX.map((i) => p[i] - q[i]));
  const say2 = (p, q) => { const d = span(p, q); return d < 0.04 ? "Touching" : feet(d); };
  function parts(p, q) {
    const d = AX.map((i) => Math.abs(p[i] - q[i])), out = [];
    if (d.filter((n) => n > 0.08).length < 2) return "";
    if (d[0] > 0.08) out.push(feet(d[0]) + " across");
    if (d[2] > 0.08) out.push(feet(d[2]) + " front to back");
    if (d[1] > 0.08) out.push(feet(d[1]) + " up");
    return out.join(", ");
  }
  const cm = (n) => (n >= 3.28 ? (n * M).toFixed(2) + " m" : Math.round(n * 30.48) + " cm");
  function sizeSegs(t) {
    const b = box(t), y0 = b.min[1] < 2.3 ? 0 : b.min[1], [x0, , z0] = b.min, [x1, y1, z1] = b.max, out = [];
    if (x1 - x0 > 0.12) out.push([[x0, y1, z1], [x1, y1, z1]]);
    if (z1 - z0 > 0.12) out.push([[x0, y1, z0], [x0, y1, z1]]);
    if (y1 - y0 > 0.12 && !isPlan()) out.push([[x0, y0, z1], [x0, y1, z1]]);
    return out;
  }
  const keyOf = (t) => ({ name: t.name, x: (t.min[0] + t.max[0]) / 2, z: (t.min[2] + t.max[2]) / 2, w: t.max[0] - t.min[0], d: t.max[2] - t.min[2] });
  function add(item) {
    items.push({ id: ++serial, ...item });
    list(); redraw();
  }

  /* ---------- Pointer ---------- */

  const HINTS = {
    gap: ["Pick the first object.", "Now pick the second object."],
    size: ["Pick an object to see its size."],
    points: ["Pick the first point. The dot jumps to the nearest corner, edge or middle.", "Now pick the second point. It lines up straight when you are close."],
  };
  function hint() { $("hint").textContent = HINTS[mode][first ? 1 : 0]; }
  function look(x, y, touch) {
    if (mode === "points") { 
      hover = snap(x, y, touch);
      if (hover && first && isPlan()) hover.p = [hover.p[0], first.p[1], hover.p[2]];   // a plan is flat, so heights stay out of it
      return;
    }
    const f = aim(x, y);
    hover = f && f.t ? { t: f.t } : null;
  }
  function click() {
    if (!hover) { say(mode === "points" ? "Pick a spot in the room or on the veranda." : "Pick a piece of furniture, a wall or a door."); return; }
    if (mode === "size") {
      add({ kind: "size", title: hover.t.name, detail: () => "", total: describe(hover.t), segs: sizeSegs(hover.t), t: hover.t, keys: [keyOf(hover.t)] });
    } else if (!first) first = hover;
    else if (mode === "gap") {
      if (first.t === hover.t) { say("That is the same object. Pick a different one."); return; }
      const [p, q] = gap(box(first.t), box(hover.t)), d = span(p, q);
      add({ kind: "gap", title: `${first.t.name} to ${hover.t.name.toLowerCase()}`, total: say2(p, q) + (d < 0.04 ? "" : ` (${cm(d)})`), extra: parts(p, q), segs: [[p, q]], keys: [keyOf(first.t), keyOf(hover.t)] });
      first = null;
    } else {
      const p = first.p, q = hover.p, d = span(p, q);
      if (d < 0.04) { say("Both points are in the same place. Pick another spot."); return; }
      add({ kind: "points", title: "Point to point", total: `${feet(d)} (${cm(d)})`, extra: parts(p, q), segs: [[p, q]], keys: [first.t, hover.t].filter(Boolean).map(keyOf) });
      first = null;
    }
    hint(); redraw();
  }
  let down = null;
  stage.addEventListener("pointerdown", (e) => { down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null; });
  stage.addEventListener("pointermove", (e) => {
    if (!on || e.pointerType === "touch") return;
    if (e.buttons) { if (hover) { hover = null; redraw(); } return; }
    last = [e.clientX, e.clientY];
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (on && last) { look(...last); redraw(); } });
  });
  stage.addEventListener("pointerleave", () => { last = null; if (hover) { hover = null; redraw(); } });
  // A drag still turns the model; only a click that stays put measures
  stage.addEventListener("pointerup", (e) => {
    if (!on || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 700) return;
    const touch = e.pointerType === "touch";
    look(e.clientX, e.clientY, touch);
    click();
    if (touch) hover = null;
    redraw();
  });
  addEventListener("keydown", (e) => { if (on && e.key === "Escape" && first) { first = null; hint(); redraw(); e.stopImmediatePropagation(); } }, true);

  /* ---------- Drawing ---------- */

  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const near = -0.08;
  /* Projects a line, trimmed where it passes behind the viewer */
  function line(p, q) {
    const [a, b] = [p, q].map((c) => new THREE.Vector3(c[0] * M, c[1] * M, c[2] * M).applyMatrix4(camera.matrixWorldInverse));
    if (a.z > near && b.z > near) return null;
    if (a.z > near) a.lerp(b, (near - a.z) / (b.z - a.z)); else if (b.z > near) b.lerp(a, (near - b.z) / (a.z - b.z));
    return [a, b].map((c) => { c.applyMatrix4(camera.projectionMatrix); return [(c.x + 1) / 2 * innerWidth, (1 - c.y) / 2 * innerHeight]; });
  }
  function draw() {
    const out = [], tags = [], taken = [];
    const path = (cls, d) => out.push([cls, d]);
    const outline = (t, cls) => {
      const b = box(t), c = [];
      for (const x of [b.min[0], b.max[0]]) for (const y of [Math.max(b.min[1], 0.02), b.max[1]]) for (const z of [b.min[2], b.max[2]]) c.push([x, y, z]);
      path(cls, EDGES.map(([i, j]) => line(c[i], c[j])).filter(Boolean).map(([a, e]) => `M${a}L${e}`).join(""));
    };
    const measure = (p, q, live, text) => {
      const l = line(p, q);
      if (!l) return;
      const [a, b] = l, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / len * 6, (b[0] - a[0]) / len * 6];
      const d = `M${a}L${b}` + [a, b].map((c) => `M${c[0] - n[0]},${c[1] - n[1]}L${c[0] + n[0]},${c[1] + n[1]}`).join("");
      path("halo", d); path(live ? "live" : "line", d);
      tags.push([text || say2(p, q), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ""]);
    };
    const eyeAt = eye(), inside = isInside();
    for (const it of items) {
      const segs = it.kind === "size" ? sizeSegs(it.t) : it.segs;
      const m = segs[0] && AX.map((i) => (segs[0][0][i] + segs[0][1][i]) / 2);
      if (inside && m && walled(m[0], m[2], eyeAt)) continue;
      for (const [p, q] of segs) measure(p, q);
    }
    if (on) {
      if (mode !== "points") {
        if (first) outline(first.t, "picked");
        if (hover && hover.t && (!first || hover.t !== first.t)) outline(hover.t, "over");
        if (first && hover && hover.t !== first.t) measure(...gap(box(first.t), box(hover.t)), true);
        if (hover) {
          const b = box(hover.t), s = last || screen([(b.min[0] + b.max[0]) / 2, b.max[1], (b.min[2] + b.max[2]) / 2]);
          if (s) tags.push([hover.t.name, s[0], s[1] + 30, "name"]);
        }
      } else {
        const dot = (s, cls) => { const c = screen(s.p); if (c) path(cls, s.kind === "Corner" ? `M${c[0] - 6},${c[1] - 6}h12v12h-12z` : `M${c[0] - 6},${c[1]}a6,6 0 1,0 12,0a6,6 0 1,0 -12,0z`); return c; };
        if (first && hover && span(first.p, hover.p) > 0.04) measure(first.p, hover.p, true);
        if (first) dot(first, "dot fixed");
        if (hover) { const c = dot(hover, "dot"); if (c) tags.push([nameOf(hover), c[0], c[1] + 30, "name"]); }
      }
    }
    while (svg.children.length > out.length) svg.lastChild.remove();
    while (svg.children.length < out.length) svg.append(document.createElementNS(NS, "path"));
    out.forEach(([cls, d], i) => { svg.children[i].setAttribute("class", cls); svg.children[i].setAttribute("d", d); });
    while (tagBox.children.length > tags.length) tagBox.lastChild.remove();
    while (tagBox.children.length < tags.length) tagBox.append(document.createElement("span"));
    tags.forEach(([text, x, y, cls], i) => {
      const el = tagBox.children[i];
      if (el.textContent !== text) el.textContent = text;
      el.className = cls;
      const w = el.offsetWidth, h = el.offsetHeight;
      let left = Math.min(Math.max(x - w / 2, 4), innerWidth - w - 4), top = y - h / 2;
      const mid = top;
      for (let k = 1; k < 8 && taken.some((q) => left < q[2] && left + w > q[0] && top < q[3] && top + h > q[1]); k++) top = mid + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (h + 2);
      taken.push([left, top, left + w, top + h]);
      el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    });
  }

  /* ---------- List ---------- */

  function list() {
    $("measures").replaceChildren(...items.map((it) => {
      const li = document.createElement("li"), text = document.createElement("span"), b = document.createElement("b"), x = document.createElement("button");
      b.textContent = it.total;
      text.append(it.title, b, ...(it.extra ? [it.extra] : []));
      x.type = "button"; x.setAttribute("aria-label", `Remove ${it.title}`);
      x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
      x.addEventListener("click", () => { items = items.filter((o) => o !== it); list(); redraw(); });
      li.append(text, x);
      return li;
    }));
    $("measuresHead").hidden = $("clear").hidden = !items.length;
  }
  $("clear").addEventListener("click", () => { items = []; first = null; hint(); list(); redraw(); });
  function setMode(m) {
    mode = m; first = hover = null;
    document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
    hint(); redraw();
  }
  document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  setMode(mode);

  /* After a rebuild, measurements follow the same piece; those of furniture that moved away are dropped */
  function rebuilt(changed) {
    const all = targets(), find = (k) => all.find((t) => { const o = keyOf(t); return o.name === k.name && ["x", "z", "w", "d"].every((n) => Math.abs(o[n] - k[n]) < 0.1); });
    first = hover = null;
    let gone = 0;
    items = items.filter((it) => {
      const now = it.keys.map(find);
      if (now.every(Boolean)) { if (it.kind === "size") { it.t = now[0]; it.total = describe(it.t); } return true; }
      if (!changed) return true;
      gone++;
      return false;
    });
    if (gone) say(gone === 1 ? "Removed 1 measurement, because its furniture moved." : `Removed ${gone} measurements, because their furniture moved.`);
    hint(); list();
  }
  return {
    draw, rebuilt,
    get on() { return on; },
    set on(is) { on = is; first = hover = last = null; stage.classList.toggle("measuring", is); hint(); redraw(); },
  };
};
