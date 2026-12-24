/* Runs inside a copy of the page. Tests the finished rooms with the page's own walking rules, not the fitting step's. */
(async () => {
  const out = [], pre = document.createElement("pre");
  pre.id = "report";
  addEventListener("error", (e) => { out.push({ error: e.message }); });
  try {
    await new Promise((r) => setTimeout(r, 300));
    const T = window.RoomCheck, S = T.size, st = 0.25;
    const bath = T.bathPlan();
    const goals = { entrance: [S.COL + 2.2, 2.4], bathroom: bath.at(Math.min(bath.v0 + 1.2, bath.L / 2), bath.A - 1.3), shower: bath.at(bath.L - 1.1, bath.A - 1.2), };
    if (S.VD) goals.veranda = [S.PL / 2, S.FRONT + 1.4];
    const key = (x, z) => Math.round(x / st) + "," + Math.round(z / st);
    const walk = (sx, sz) => {
      const seen = new Set([key(sx, sz)]), q = [[sx, sz]];
      while (q.length) {
        const [x, z] = q.pop();
        for (const [a, b] of [[st, 0], [-st, 0], [0, st], [0, -st]]) { const k = key(x + a, z + b); if (!seen.has(k) && !T.blocked(x + a, z + b)) { seen.add(k); q.push([x + a, z + b]); } }
      }
      return ([x, z]) => { for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) if (seen.has(key(x + i * st, z + j * st))) return true; return false; };
    };
    const test = (label) => {
      const bad = [];
      for (const side of T.C.rooms === 1 ? [0] : [0, 1]) {
        T.doors(1);
        const flip = ([x, z]) => [side ? S.W - x : x, z], s = flip(goals.entrance);
        if (T.blocked(...s)) { bad.push("entrance blocked"); continue; }
        const at = walk(...s);
        for (const [n, g] of Object.entries(goals)) if (!at(flip(g))) bad.push(`cannot reach ${n}, room ${side + 1}`);
        if (![0.35, 0.5, 0.65].some((k) => at(flip([S.PL * k, S.FRONT - 1])))) bad.push(`cannot reach the glass doors, room ${side + 1}`);
      }
      const ps = T.pieces.filter((p) => !/rug|mat$|wall|lawn|stone|gravel|railing|mirror|picture|platform|shower/i.test(p.name));
      if (!T.pieces.some((p) => /^Queen/.test(p.name))) bad.push("no bed fits");
      for (const p of ps) {
        const v = (p.min.z + p.max.z) / 2 > S.FRONT;
        if (!/^Plant$|tree/.test(p.name)) if (p.min.x < -0.05 || p.max.x > S.HALF || p.min.z < -0.05 || p.max.z > (v ? S.D : S.FRONT) + 0.05) bad.push(p.name + " outside the walls");
      }
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j], o = (k) => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]);
        if (o("x") > 0.22 && o("z") > 0.22 && o("y") > 0 && !/chair|stool|chaise|Plant$|tree/i.test(a.name + b.name)) bad.push(`${a.name} overlaps ${b.name}`);
      }
      const moved = [...T.plan.values()].filter((p) => !p.drop && (p.sx !== 1 || p.sz !== 1 || Math.abs(p.dx) > 0.05 || Math.abs(p.dz) > 0.05)).map((p) => `${p.name} ${p.dx.toFixed(1)},${p.dz.toFixed(1)}${p.sx * p.sz !== 1 ? " cut" : ""}`);
      out.push({ label, beds: T.pieces.filter((p) => /^Queen/.test(p.name)).length, problems: bad, leftOut: T.leftOut(), moved });
    };
    const style = (id) => { const { name, ...m } = T.STYLES[id]; return m; };
    for (const id of Object.keys(T.STYLES)) { T.setMix(style(id)); test(`Style ${id}, ${T.STYLES[id].name}`); }
    T.setMix({ ...style(1), pillars: "flush" });
    if (S.VD) for (const v of Object.keys(T.PARTS.veranda.options)) { T.setMix({ veranda: v }); test("Classic with veranda: " + T.PARTS.veranda.options[v].name); }
    for (const v of ["plan", "front", "inside", "overview"]) T.go(v, true);
    for (const id of ["furniture", "furniture", "guess", "person", "points", "sizes", "dims", "evening"]) document.getElementById(id).click();
    for (let i = 0; i < 8; i++) document.getElementById("shuffle").click();
  } catch (e) { out.push({ error: e.stack }); }
  pre.textContent = "@@" + JSON.stringify(out) + "@@";
  document.body.append(pre);
})();
