/* Fits furniture into a room of any size.
   Every piece is drawn at true size where it stands in a 16'6" x 17'4" reference room. This file works out how far
   each piece moves in the real room, and leaves out what would block a door, overlap, or close off the way through.
   Nothing here touches the 3D scene, so it can be run on its own. All numbers are feet. */
window.RoomFit = (function () {
  "use strict";
  const CLEAR = 0.8;     // half the width a person needs to pass
  const CELL = 0.25;
  const SLACK = 0.21;    // soft furnishings may touch

  // Large and essential pieces choose their place first
  const ORDER = [/^(Basin|Toilet|Shower|Light post|Veranda railing)/, /^Queen bed|^Bed platform/, /mattress$|^Bedside/, /^Entrance bench|^Wardrobe/, /^TV/,
    /^(Sofa|Corner sofa|Outdoor sofa|Armchair|Window seat|Fire bowl|Garden table|Swing seat|Lounger|Built-in bench|Floor mat|Lawn)$/,
    /^(Wall desk|Desk|Long counter|Low bench|Bistro table)$/, /table$|chaise|^Foot bench|^Sofa console|^Garden bench/, /chair$|^Stool|cushion$|^Pouffe|stone$/, /./, /^Planter|^Plant$/];
  // A piece that belongs with another moves with it, and is left out if the other one is
  const BELONGS = [[/^Bedside|^Foot bench/, /^Queen bed|mattress$/], [/^Queen mattress/, /^Bed platform/], [/^Desk chair/, /desk$/i], [/^Stool/, /counter$/],
    [/^Bistro chair/, /^Bistro table/], [/^Garden chair/, /^(Garden|Bistro) table/], [/chaise$/, /^Corner sofa/], [/^Low tea table/, /^Floor mat/], [/^Floor cushion/, /^Low tea table/],
    [/coffee table$/i, /sofa$/i], [/^Round table|^Sofa console/, /^Sofa$/], [/^Side table/, /^Window seat/], [/^Tea table/, /^Armchair/], [/^Pouffe/, /^Round table|coffee table/i],
    [/^Armchair/, /^Fire bowl/], [/^Gravel/, /^Fire bowl/], [/^Outdoor rug/, /^Outdoor coffee/], [/stone$|^Small tree/, /^Lawn/]];
  const MAY_MEET = /^(Stool|Desk chair|Queen mattress|Sofa chaise|Bistro chair|Garden chair|Low tea table|Small tree)/;
  const CUT = /console$|counter$|^Low bench|^Planter|bench$|^TV unit/;     // made to measure, so these can be shorter
  const FLAT = /^Rug|rug$|mat$|^Lawn|^Gravel/;                            // trimmed to the floor there is
  const FIXED = /^(Basin|Toilet|Shower|Light post|Veranda railing)/;
  const rank = (name) => ORDER.findIndex((r) => r.test(name));
  const mid = (b) => [(b[0] + b[1]) / 2, (b[4] + b[5]) / 2];

  /* Which cells a person can stand in, starting from the entrance */
  function reach(env, rects) {
    const nx = Math.ceil(env.width / CELL) + 1, nz = Math.ceil(env.depth / CELL) + 1, grid = new Uint8Array(nx * nz);
    const mark = (x0, x1, z0, z1, r) => {
      const a = Math.max(0, Math.floor((x0 - r) / CELL) + 1), b = Math.min(nx - 1, Math.ceil((x1 + r) / CELL) - 1);
      const c = Math.max(0, Math.floor((z0 - r) / CELL) + 1), d = Math.min(nz - 1, Math.ceil((z1 + r) / CELL) - 1);
      for (let j = c; j <= d; j++) grid.fill(1, j * nx + a, j * nx + b + 1);
    };
    for (const w of env.walls) mark(w[0], w[1], w[2], w[3], CLEAR);
    for (const w of rects) mark(w[0], w[1], w[2], w[3], CLEAR);
    const near = (x, z, want, r) => {
      const n = Math.round(r / CELL), ci = Math.round(x / CELL), cj = Math.round(z / CELL);
      for (let q = 0; q <= n; q++) for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== q) continue;
        const X = ci + i, Z = cj + j;
        if (X >= 0 && Z >= 0 && X < nx && Z < nz && grid[Z * nx + X] === want) return Z * nx + X;
      }
      return -1;
    };
    const first = near(env.start[0], env.start[1], 0, 1);
    if (first < 0) return null;
    const queue = [first];
    grid[first] = 2;
    while (queue.length) {
      const k = queue.pop(), x = k % nx;
      for (const n of [x ? k - 1 : -1, x < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (n >= 0 && n < grid.length && grid[n] === 0) { grid[n] = 2; queue.push(n); }
    }
    return { at: (x, z, r) => near(x, z, 2, r) >= 0, beside(b) {
      const r = CLEAR + 0.6;
      for (let z = b[4]; z <= b[5]; z += CELL) for (const x of [b[0] - r, b[1] + r]) if (near(x, z, 2, CELL) >= 0) return true;
      for (let x = b[0]; x <= b[1]; x += CELL) for (const z of [b[4] - r, b[5] + r]) if (near(x, z, 2, CELL) >= 0) return true;
      return false;
    } };
  }
  const open = (env, rects, beds) => {
    const f = reach(env, rects);
    return !!f && env.goals.every((spots) => spots.some(([x, z]) => f.at(x, z, 0.5))) && beds.every((b) => f.beside(b));
  };

  /* Small moves to try, nearest first */
  function moves(slideX, slideZ, far) {
    const list = [];
    for (let i = -far * 2; i <= far * 2; i++) for (let j = -far * 2; j <= far * 2; j++) if ((slideX || !i) && (slideZ || !j)) list.push([i / 2, j / 2]);
    return list.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  }

  /* items: { id, name, box: [x0, x1, y0, y1, z0, z1], core: footprint or null, zone: "room" | "veranda" | "set" }
     "set" pieces are already drawn in their real place. Returns a Map of id to { dx, dz, sx, sz, cx, cz } or { drop }. */
  function solve(items, env) {
    const plan = new Map(), placed = [], solid = [], beds = [];
    const base = (it) => {
      const [x, z] = mid(it.box);
      if (it.zone === "set") return [0, 0];
      if (it.zone === "veranda") {
        const dx = x < 2.6 ? 0 : x > 15.4 ? env.dx : env.dx / 2;
        return [dx, z > 33.8 ? env.dzEdge : (env.dzFront + env.dzEdge) / 2];
      }
      return [x >= 8.5 ? env.dx : 0, z >= 19 ? env.dzFront : env.dzBack];
    };
    const leave = (it) => plan.set(it.id, { drop: true, name: it.name });
    const list = items.map((it, i) => ({ it, i })).sort((a, b) => rank(a.it.name) - rank(b.it.name) || a.i - b.i).map((q) => q.it);
    for (const it of list) {
      const flat = FLAT.test(it.name), rule = BELONGS.find(([a]) => a.test(it.name));
      let shift = base(it), kin = null, kids = false;
      if (rule && it.zone !== "set") {
        const [x, z] = mid(it.box), away = (q) => Math.hypot(mid(q.box)[0] - x, mid(q.box)[1] - z);
        const all = items.filter((q) => q.zone === it.zone && rule[1].test(q.name)).sort((a, b) => away(a) - away(b));
        if (all.length) {
          kids = true;
          // Two sofas or two beds: stay with the nearest one that found a place
          kin = all.find((q) => plan.has(q.id) && !plan.get(q.id).drop && away(q) < away(all[0]) + 0.6);
          if (!kin) { leave(it); continue; }
          shift = [plan.get(kin.id).dx, plan.get(kin.id).dz];
        }
      }
      const area = env.area[it.zone === "veranda" ? "veranda" : "room"], b = it.box;
      const left = it.zone === "room" && b[4] + shift[1] >= env.glassFrom ? 0.2 : area[0];
      const lim = [left, area[1], area[2], area[3]];
      if (flat) {
        const x0 = Math.max(b[0] + shift[0], lim[0] + 0.1), x1 = Math.min(b[1] + shift[0], lim[1] - 0.1), z0 = Math.max(b[4] + shift[1], lim[2] + 0.1), z1 = Math.min(b[5] + shift[1], lim[3] - 0.1);
        let sx = (x1 - x0) / (b[1] - b[0]), sz = (z1 - z0) / (b[5] - b[4]);
        if (x1 - x0 < 3 || z1 - z0 < 3) { leave(it); continue; }
        if (/^Gravel/.test(it.name)) sx = sz = Math.min(sx, sz);
        const c = mid(b);
        plan.set(it.id, { name: it.name, dx: (x0 + x1) / 2 - c[0], dz: (z0 + z1) / 2 - c[1], sx, sz, cx: c[0], cz: c[1] });
        continue;
      }
      if (!kids && it.zone !== "set") {
        // Pull a piece back inside before looking for a gap
        const pull = (lo, hi, a, z) => (z - a > hi - lo ? 0 : a < lo ? lo - a : z > hi ? hi - z : 0);
        const k = it.core || [b[0], b[1], b[4], b[5]];
        shift = [shift[0] + pull(lim[0], lim[1], k[0] + shift[0], k[1] + shift[0]), shift[1] + pull(lim[2], lim[3], k[2] + shift[1], k[3] + shift[1])];
      }
      const onWall = b[0] < 1.3 || b[1] > 16.8, bed = /^Queen bed|^Bed platform/.test(it.name);
      const tries = it.zone === "set" || /^Bedside|mattress$|stone$/.test(it.name) ? [[0, 0]]
        : kids ? moves(true, true, 1) : bed ? moves(false, true, 1.5) : moves(!onWall || it.zone === "veranda", true, 2.5);
      const along = b[5] - b[4] >= b[1] - b[0], len = Math.max(b[5] - b[4], b[1] - b[0]);
      let done = false, floods = 0;
      for (const s of CUT.test(it.name) ? [1, 0.85, 0.7, 0.55, 0.4] : [1]) {
        if (done || (s < 1 && len * s < 2.2)) break;
        for (const [mx, mz] of tries) {
          const c = mid(b), dx = shift[0] + mx, dz = shift[1] + mz, sx = along ? 1 : s, sz = along ? s : 1;
          const put = (q) => [c[0] + (q[0] - c[0]) * sx + dx, c[0] + (q[1] - c[0]) * sx + dx, c[1] + (q[2] - c[1]) * sz + dz, c[1] + (q[3] - c[1]) * sz + dz];
          const core = put(it.core || [b[0], b[1], b[4], b[5]]), now = [core[0], core[1], b[2], b[3], core[2], core[3]];
          if (!FIXED.test(it.name)) {
            const e = 0.12;
            if (it.zone !== "set" && (now[0] < lim[0] - e || now[1] > lim[1] + e || now[4] < lim[2] - e || now[5] > lim[3] + e)) continue;
            if (it.core && env.keep.some((k) => now[0] < k[1] && now[1] > k[0] && now[4] < k[3] && now[5] > k[2])) continue;
            if (placed.some((p) => !(MAY_MEET.test(it.name) && p.id === (kin && kin.id)) && now[0] < p.box[1] - SLACK && now[1] > p.box[0] + SLACK
              && now[4] < p.box[5] - SLACK && now[5] > p.box[4] + SLACK && now[2] < p.box[3] && now[3] > p.box[2])) continue;
            if (it.core) {
              if (floods++ > 40) break;
              if (!open(env, [...solid, core], bed ? [...beds, now] : beds)) continue;
            }
          }
          plan.set(it.id, { name: it.name, dx, dz, sx, sz, cx: c[0], cz: c[1] });
          if (!/^(Shower|Veranda railing)/.test(it.name)) { placed.push({ id: it.id, box: now }); if (it.core) solid.push(core); }
          if (bed) beds.push(now);
          done = true;
          break;
        }
      }
      if (!done) leave(it);
    }
    return plan;
  }
  return { solve, reach, CLEAR };
})();
