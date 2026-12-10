(function () {
  const K = window.PhysicsKit;

  function drawMotionSVG(p, isSolution) {
    const W = isSolution ? 440 : 350;
    const isSingleRow = (p.setup === "momentum") || (p.setup === "impulseForce" && p.variant === "directFdt");
    const H = isSingleRow
      ? (isSolution ? 172 : 140)
      : (isSolution ? 220 : 164);

    function arrow(x1, y1, x2, y2, color, width, dashed = false) {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return "";
      const hL = Math.min(8.5, len * 0.45);
      const hW = Math.min(4.6, len * 0.28);
      const vx = dx / len, vy = dy / len;
      const bx = x2 - vx * (hL - 1), by = y2 - vy * (hL - 1);
      const px1 = x2 - vx * hL - vy * hW, py1 = y2 - vy * hL + vx * hW;
      const px2 = x2 - vx * hL + vy * hW, py2 = y2 - vy * hL - vx * hW;
      const dash = dashed ? `stroke-dasharray="5,3.5"` : "";
      return `
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${color}" stroke-width="${width}" ${dash}/>
        <polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${px1.toFixed(1)},${py1.toFixed(1)} ${px2.toFixed(1)},${py2.toFixed(1)}" fill="${color}"/>
      `;
    }

    function speedLines(bx, bw, by, bh, dirSign) {
      if (dirSign === 0) return "";
      const lines = [0.24, 0.48, 0.72];
      let out = "";
      lines.forEach(frac => {
        const ly = by - bh * frac;
        if (dirSign > 0) {
          out += `<line x1="${(bx - bw/2 - 26).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(bx - bw/2 - 6).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#64748b" stroke-width="1.4"/>`;
        } else {
          out += `<line x1="${(bx + bw/2 + 6).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(bx + bw/2 + 26).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#64748b" stroke-width="1.4"/>`;
        }
      });
      return out;
    }

    function drawCart(cx, yTrack, bw, bh, lbl, hasWheels = true) {
      const x0 = cx - bw / 2;
      const yBody = hasWheels ? (yTrack - bh - 5) : (yTrack - bh);
      let s = `<rect x="${x0.toFixed(1)}" y="${yBody.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="4" ry="4" fill="#fff" stroke="#000" stroke-width="2.1"/>`;
      if (hasWheels) {
        const wOff = Math.min(16, bw * 0.22);
        s += `<circle cx="${(x0 + wOff).toFixed(1)}" cy="${(yTrack - 4).toFixed(1)}" r="4.5" fill="#111"/>`;
        s += `<circle cx="${(x0 + bw - wOff).toFixed(1)}" cy="${(yTrack - 4).toFixed(1)}" r="4.5" fill="#111"/>`;
      }
      s += `<text x="${cx.toFixed(1)}" y="${(yBody + bh / 2 + 4.5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isSolution ? 13 : 12.5}" font-weight="bold" text-anchor="middle">${lbl}</text>`;
      return { svg: s, topY: yBody };
    }

    function drawTrack(x1, x2, y) {
      return `
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#000" stroke-width="1.8"/>
        <line x1="${x1}" y1="${y + 5}" x2="${x2}" y2="${y + 5}" stroke="#94a3b8" stroke-width="1.1"/>
      `;
    }

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="max-width:100%; height:auto;" xmlns="http://www.w3.org/2000/svg">`;
    const wDir = K.getDirWords(p.dirPair);
    const sf = p.sigFigs;

    if (isSolution) {
      svg += arrow(18, 17, 56, 17, "#0f172a", 2.0);
      svg += `<text x="62" y="21" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="#0f172a">(+) ${wDir.pos}</text>`;
    }

    if (p.setup === "momentum") {
      const yTrack = isSolution ? 116 : 98;
      const cx = W / 2;
      const mLbl = (p.target === "findM" && !isSolution)
        ? "m = ?"
        : (p.convType === "massG" && !isSolution)
          ? `${K.formatSigFigs(p.m * 1000, sf)} g`
          : `${K.formatSigFigs(p.m, sf)} kg`;
      const bw = Math.max(isSolution ? 88 : 78, mLbl.length * 6.6 + 16);
      const bh = isSolution ? 38 : 34;
      svg += drawTrack(28, W - 28, yTrack);

      const cart = drawCart(cx, yTrack, bw, bh, mLbl, true);
      svg += cart.svg;

      const vSign = (p.v1 >= 0) ? 1 : -1;
      svg += speedLines(cx, bw, yTrack - 5, bh, vSign);

      const aY = cart.topY - 18;
      svg += arrow(cx - 23 * vSign, aY, cx + 23 * vSign, aY, "#000", 2.1);

      let vText = "";
      if (p.target === "findV" && !isSolution) {
        vText = "v = ?";
      } else if (p.convType === "velKmh" && !isSolution) {
        vText = `v = ${K.formatSigFigs(Math.abs(p.v1) * 3.6, sf)} km/h ${K.dirTag(p.v1, p.dirPair)}`;
      } else {
        vText = `v = ${K.formatSignedVec(p.v1, "m/s", p.dirPair, sf)}`;
      }
      svg += `<text x="${cx}" y="${aY - 9}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${vText}</text>`;

      if (isSolution) {
        const pSign = (p.pVal >= 0) ? 1 : -1;
        const pY = yTrack + 22;
        svg += arrow(cx - 28 * pSign, pY, cx + 28 * pSign, pY, "#1d4ed8", 2.3);
        svg += `<text x="${cx}" y="${pY + 17}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" fill="#1d4ed8" text-anchor="middle">p = ${K.formatSignedVec(p.pVal, "kg·m/s", p.dirPair, sf)}</text>`;
      }
    } else if (p.setup === "impulseForce" && p.variant === "directFdt") {
      const yRow = isSolution ? 114 : 98;
      const cx = W / 2;
      const mLbl = `${K.formatSigFigs(p.m, sf)} kg`;
      const bw = Math.max(isSolution ? 84 : 76, mLbl.length * 6.6 + 16);
      const bh = isSolution ? 36 : 32;

      svg += drawTrack(28, W - 28, yRow);
      const cart = drawCart(cx, yRow, bw, bh, mLbl, true);
      svg += cart.svg;

      const fSign = (p.F >= 0) ? 1 : -1;
      const fY = cart.topY + bh / 2;
      const fx1 = (fSign > 0) ? (cx - bw/2 - 58) : (cx + bw/2 + 58);
      const fx2 = (fSign > 0) ? (cx - bw/2 - 8) : (cx + bw/2 + 8);
      svg += arrow(fx1, fY, fx2, fY, "#1d4ed8", 2.5);
      const fLbl = (p.target === "findF" && !isSolution) ? "F = ?" : `F = ${K.formatSigFigs(Math.abs(p.F), sf)} N`;
      svg += `<text x="${((fx1 + fx2)/2).toFixed(1)}" y="${(fY - 10).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" fill="#1d4ed8" text-anchor="middle">${fLbl}</text>`;

      const dtLbl = (p.target === "findDt" && !isSolution) ? "Δt = ?" : `Δt = ${K.formatSigFigs(p.dt, sf)} s`;
      svg += `<text x="${cx}" y="${cart.topY - 12}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${dtLbl}</text>`;

      if (isSolution) {
        const impY = yRow + 22;
        svg += arrow(cx - 30 * fSign, impY, cx + 30 * fSign, impY, "#b91c1c", 2.3);
        svg += `<text x="${cx}" y="${impY + 17}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" fill="#b91c1c" text-anchor="middle">Impulse = ${K.formatSignedVec(p.impVal, "N·s", p.dirPair, sf)}</text>`;
      }
    } else {
      const isWall = (p.setup === "impulseForce" && p.variant === "reboundWall");
      const mLbl = (p.target === "findM" && !isSolution) ? "m = ?" : `${K.formatSigFigs(p.m, sf)} kg`;
      const bw = Math.max(isSolution ? 82 : 74, mLbl.length * 6.6 + 16);
      const bh = isSolution ? 32 : 30;
      const yBefore = isSolution ? 92 : 70;
      const yAfter = isSolution ? 168 : 146;

      const trackX1 = 76;
      const trackX2 = W - 20;
      const trackCx = (trackX1 + trackX2) / 2;

      svg += `<text x="12" y="${(yBefore - bh / 2).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#475569" text-anchor="start">BEFORE</text>`;
      svg += drawTrack(trackX1, trackX2, yBefore);

      svg += `<text x="12" y="${(yAfter - bh / 2).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#475569" text-anchor="start">AFTER</text>`;
      svg += drawTrack(trackX1, trackX2, yAfter);

      let wallOnRight = true;
      if (isWall) {
        wallOnRight = (p.v1 >= 0);
        const wx = wallOnRight ? (trackX2 - 30) : (trackX1 + 2);
        svg += `<rect x="${wx}" y="${yBefore - 44}" width="28" height="44" fill="#cbd5e1" stroke="#000" stroke-width="2"/>`;
        svg += `<rect x="${wx}" y="${yAfter - 44}" width="28" height="44" fill="#cbd5e1" stroke="#000" stroke-width="2"/>`;
      }

      const cxBefore = isWall ? (wallOnRight ? trackCx - 22 : trackCx + 22) : trackCx;
      const cxAfter  = isWall ? (wallOnRight ? trackCx - 10 : trackCx + 10) : trackCx;

      const c1 = drawCart(cxBefore, yBefore, bw, bh, mLbl, true);
      const c2 = drawCart(cxAfter, yAfter, bw, bh, mLbl, true);
      svg += c1.svg + c2.svg;

      const v1Sign = Math.abs(p.v1) < 1e-12 ? 0 : (p.v1 > 0 ? 1 : -1);
      if (v1Sign !== 0) {
        svg += speedLines(cxBefore, bw, yBefore - 5, bh, v1Sign);
        const ay1 = c1.topY - 13;
        svg += arrow(cxBefore - 24 * v1Sign, ay1, cxBefore + 24 * v1Sign, ay1, "#000", 2.0);
        const v1Lbl = (p.target === "findV1" && !isSolution) ? "v₁ = ?" : `v₁ = ${K.formatSignedVec(p.v1, "m/s", p.dirPair, sf)}`;
        svg += `<text x="${cxBefore}" y="${ay1 - 8}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" text-anchor="middle">${v1Lbl}</text>`;
      } else {
        svg += `<text x="${cxBefore}" y="${c1.topY - 10}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" fill="#475569" text-anchor="middle">v₁ = 0 m/s (at rest)</text>`;
      }

      const v2Sign = Math.abs(p.v2) < 1e-12 ? 0 : (p.v2 > 0 ? 1 : -1);
      if (v2Sign !== 0) {
        svg += speedLines(cxAfter, bw, yAfter - 5, bh, v2Sign);
        const ay2 = c2.topY - 13;
        svg += arrow(cxAfter - 24 * v2Sign, ay2, cxAfter + 24 * v2Sign, ay2, "#000", 2.0);
        const v2Lbl = (p.target === "findV2" && !isSolution) ? "v₂ = ?" : `v₂ = ${K.formatSignedVec(p.v2, "m/s", p.dirPair, sf)}`;
        svg += `<text x="${cxAfter}" y="${ay2 - 8}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" text-anchor="middle">${v2Lbl}</text>`;
      } else {
        svg += `<text x="${cxAfter}" y="${c2.topY - 10}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" fill="#475569" text-anchor="middle">v₂ = 0 m/s (stopped)</text>`;
      }

      if (isSolution) {
        const netSign = (p.impVal >= 0) ? 1 : -1;
        const bY = yAfter + 22;
        svg += arrow(trackCx - 32 * netSign, bY, trackCx + 32 * netSign, bY, "#1d4ed8", 2.3);
        const botText = (p.setup === "impulseForce")
          ? `F = ${K.formatSignedVec(p.F, "N", p.dirPair, sf)}   (Δt = ${K.formatSigFigs(p.dt, sf)} s)`
          : `Impulse = ${K.formatSignedVec(p.impVal, "N·s", p.dirPair, sf)}`;
        svg += `<text x="${trackCx}" y="${bY + 17}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" fill="#1d4ed8" text-anchor="middle">${botText}</text>`;
      }
    }
    svg += `</svg>`;
    return svg;
  }

  function niceAxisMax(val) {
    if (val <= 0) return 10;
    const exp = Math.floor(Math.log10(val));
    const base = Math.pow(10, exp);
    const frac = val / base;
    let niceFrac = 10;
    for (const f of [1.0, 1.2, 1.6, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0]) {
      if (frac <= f) { niceFrac = f; break; }
    }
    return niceFrac * base;
  }

  function drawFTGraphSVG(p, isSolution) {
    const W = isSolution ? 430 : 350;
    const H = isSolution ? 265 : 245;
    const padL = 50, padR = 26, padT = 26, padB = 44;
    const gW = W - padL - padR;
    const gH = H - padT - padB;

    const tMax = niceAxisMax(p.t2 * 1.15);
    const fMax = niceAxisMax(p.F1 * 1.2);
    const xOf = (t) => padL + (t / tMax) * gW;
    const yOf = (f) => padT + gH - (f / fMax) * gH;

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="max-width:100%; height:auto;" xmlns="http://www.w3.org/2000/svg">`;

    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const isMajor = (i % 2 === 0);
      const gx = padL + (i / steps) * gW;
      const gy = padT + gH - (i / steps) * gH;
      svg += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${padT + gH}" stroke="${isMajor ? "#94a3b8" : "#e2e8f0"}" stroke-width="${isMajor ? 1.1 : 0.7}"/>`;
      svg += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${padL + gW}" y2="${gy.toFixed(1)}" stroke="${isMajor ? "#94a3b8" : "#e2e8f0"}" stroke-width="${isMajor ? 1.1 : 0.7}"/>`;
      if (isMajor && i > 0) {
        const tTick = Number(((i / steps) * tMax).toPrecision(3));
        const fTick = Number(((i / steps) * fMax).toPrecision(3));
        svg += `<text x="${gx.toFixed(1)}" y="${padT + gH + 15}" font-family="Arial, sans-serif" font-size="10.5" fill="#334155" text-anchor="middle">${tTick}</text>`;
        svg += `<text x="${padL - 7}" y="${(gy + 3.5).toFixed(1)}" font-family="Arial, sans-serif" font-size="10.5" fill="#334155" text-anchor="end">${fTick}</text>`;
      }
    }
    svg += `<text x="${padL - 7}" y="${padT + gH + 14}" font-family="Arial, sans-serif" font-size="10.5" fill="#334155" text-anchor="end">0</text>`;

    const x0 = xOf(0), y0 = yOf(0);
    const x1 = xOf(p.t1), x2 = xOf(p.t2), yF = yOf(p.F1);

    if (isSolution) {
      if (p.variant === "constRect") {
        svg += `<polygon points="${x0},${y0} ${x0},${yF} ${x2},${yF} ${x2},${y0}" fill="rgba(37, 99, 235, 0.16)"/>`;
        svg += `<text x="${((x0 + x2)/2).toFixed(1)}" y="${((y0 + yF)/2 + 4).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#1e40af" text-anchor="middle">Area = ${K.fmtMid(p.area1)}</text>`;
      } else if (p.variant === "rampTri") {
        svg += `<polygon points="${x0},${y0} ${x2},${yF} ${x2},${y0}" fill="rgba(37, 99, 235, 0.16)"/>`;
        svg += `<text x="${(x0 + (x2 - x0)*0.65).toFixed(1)}" y="${(y0 - (y0 - yF)*0.28).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#1e40af" text-anchor="middle">Area = ${K.fmtMid(p.area1)}</text>`;
      } else if (p.variant === "peakTri") {
        svg += `<polygon points="${x0},${y0} ${x1},${yF} ${x2},${y0}" fill="rgba(37, 99, 235, 0.16)"/>`;
        svg += `<text x="${x1.toFixed(1)}" y="${(y0 - (y0 - yF)*0.33).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#1e40af" text-anchor="middle">Area = ${K.fmtMid(p.area1)}</text>`;
      } else if (p.variant === "rampConst") {
        svg += `<polygon points="${x0},${y0} ${x1},${yF} ${x1},${y0}" fill="rgba(37, 99, 235, 0.16)"/>`;
        svg += `<polygon points="${x1},${y0} ${x1},${yF} ${x2},${yF} ${x2},${y0}" fill="rgba(217, 119, 6, 0.16)"/>`;
        svg += `<line x1="${x1.toFixed(1)}" y1="${yF.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="#334155" stroke-width="1.3" stroke-dasharray="4,3"/>`;
        svg += `<text x="${(x0 + (x1 - x0)*0.65).toFixed(1)}" y="${(y0 - (y0 - yF)*0.25).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1e40af" text-anchor="middle">A₁</text>`;
        svg += `<text x="${((x1 + x2)/2).toFixed(1)}" y="${((y0 + yF)/2 + 4).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#b45309" text-anchor="middle">A₂</text>`;
      } else {
        svg += `<polygon points="${x0},${y0} ${x0},${yF} ${x1},${yF} ${x1},${y0}" fill="rgba(37, 99, 235, 0.16)"/>`;
        svg += `<polygon points="${x1},${y0} ${x1},${yF} ${x2},${y0}" fill="rgba(217, 119, 6, 0.16)"/>`;
        svg += `<line x1="${x1.toFixed(1)}" y1="${yF.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y0.toFixed(1)}" stroke="#334155" stroke-width="1.3" stroke-dasharray="4,3"/>`;
        svg += `<text x="${((x0 + x1)/2).toFixed(1)}" y="${((y0 + yF)/2 + 4).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#1e40af" text-anchor="middle">A₁</text>`;
        svg += `<text x="${(x1 + (x2 - x1)*0.35).toFixed(1)}" y="${(y0 - (y0 - yF)*0.25).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#b45309" text-anchor="middle">A₂</text>`;
      }
    }

    svg += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + gH}" stroke="#000" stroke-width="2"/>`;
    svg += `<line x1="${padL}" y1="${padT + gH}" x2="${padL + gW}" y2="${padT + gH}" stroke="#000" stroke-width="2"/>`;
    svg += `<text x="${-(padT + gH / 2)}" y="15" transform="rotate(-90)" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle">Force (N)</text>`;
    svg += `<text x="${padL + gW / 2}" y="${H - 8}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle">Time (s)</text>`;

    let pts = [], callouts = [];
    if (p.variant === "constRect") {
      pts = [[x0, yF], [x2, yF]];
      callouts = [{ x: x2, y: yF, lbl: `(${p.t2} s, ${p.F1} N)`, anc: "end", dy: -9 }];
    } else if (p.variant === "rampTri") {
      pts = [[x0, y0], [x2, yF]];
      callouts = [{ x: x2, y: yF, lbl: `(${p.t2} s, ${p.F1} N)`, anc: "end", dy: -9 }];
    } else if (p.variant === "peakTri") {
      pts = [[x0, y0], [x1, yF], [x2, y0]];
      callouts = [
        { x: x1, y: yF, lbl: `(${p.t1} s, ${p.F1} N)`, anc: "middle", dy: -10 },
        { x: x2, y: y0, lbl: `(${p.t2} s, 0 N)`, anc: "end", dy: -9 }
      ];
    } else if (p.variant === "rampConst") {
      pts = [[x0, y0], [x1, yF], [x2, yF]];
      callouts = [
        { x: x1, y: yF, lbl: `(${p.t1} s, ${p.F1} N)`, anc: "middle", dy: -10 },
        { x: x2, y: yF, lbl: `(${p.t2} s, ${p.F1} N)`, anc: "end", dy: -10 }
      ];
    } else {
      pts = [[x0, yF], [x1, yF], [x2, y0]];
      callouts = [
        { x: x1, y: yF, lbl: `(${p.t1} s, ${p.F1} N)`, anc: "middle", dy: -10 },
        { x: x2, y: y0, lbl: `(${p.t2} s, 0 N)`, anc: "end", dy: -9 }
      ];
    }

    svg += `<polyline points="${pts.map(pt => `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(" ")}" fill="none" stroke="#b91c1c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    pts.forEach(pt => { svg += `<circle cx="${pt[0].toFixed(1)}" cy="${pt[1].toFixed(1)}" r="3.8" fill="#111827"/>`; });
    callouts.forEach(c => { svg += `<text x="${c.x.toFixed(1)}" y="${(c.y + c.dy).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#111827" text-anchor="${c.anc}">${c.lbl}</text>`; });
    svg += `</svg>`;
    return svg;
  }

  function signedNumTex(val, sf) {
    if (Math.abs(val) < 1e-12) return "0";
    const s = K.texSigFigs(Math.abs(val), sf);
    return (val < 0) ? `-${s}` : `${s}`;
  }

  function signedMidTex(val) {
    if (Math.abs(val) < 1e-12) return "0";
    return (val < 0) ? `-${K.fmtMid(Math.abs(val))}` : `${K.fmtMid(Math.abs(val))}`;
  }

  function buildSolutionCard(diagramSvg, tableRows, signBanner, mathHtml) {
    return `
      <div class="diagram-summary-row">
        <div class="panel">
          <span class="panel-label">Diagram</span>
          <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${diagramSvg}</div>
        </div>
        <div class="panel">
          <span class="panel-label">Given &amp; Identified Quantities</span>
          <table class="data-table">${tableRows}</table>
          <div class="sign-conv-box">${signBanner}</div>
        </div>
      </div>
      <div>${mathHtml}</div>
    `;
  }

  // =========================================================================
  // TOPIC GENERATORS
  // =========================================================================

  function generateMomentum(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sign = K.pickRand([1, -1]);

    let target, convType;
    if (opts && opts.subtypeKey) {
      [target, convType] = opts.subtypeKey.split(":");
    } else {
      target = K.pickRand(["findP", "findV", "findM"]);
      convType = (Math.random() < 0.45)
        ? (target === "findV" ? "massG" : target === "findM" ? "velKmh" : K.pickRand(["massG", "velKmh"]))
        : "none";
    }

    const p = { setup: "momentum", target, convType, dirPair, sigFigs: sf };
    if (convType === "massG") {
      p.m = Math.round(K.randBetween(45, 450)) / 1000;
      p.v1 = sign * Math.round(K.randBetween(12, 48) * 10) / 10;
    } else if (convType === "velKmh") {
      p.m = Math.round(K.randBetween(45, 115) * 10) / 10;
      p.v1 = sign * (Math.round(K.randBetween(16, 72)) / 3.6);
    } else {
      p.m = Math.round(K.randBetween(3.0, 85.0) * 10) / 10;
      p.v1 = sign * Math.round(K.randBetween(3.0, 28.0) * 10) / 10;
    }
    p.pVal = p.m * p.v1;

    const mStr = (convType === "massG") ? `${K.formatSigFigs(p.m * 1000, sf)} g` : `${K.formatSigFigs(p.m, sf)} kg`;
    const vStr = (convType === "velKmh")
      ? `${K.formatSigFigs(Math.abs(p.v1) * 3.6, sf)} km/h ${K.dirTag(p.v1, dirPair)}`
      : K.formatSignedVec(p.v1, "m/s", dirPair, sf);
    const pStr = K.formatSignedVec(p.pVal, "kg·m/s", dirPair, sf);

    let prompt = "", tgtObj = {}, hint2 = "", solSteps = "", rows = "";
    const mTex = (convType === "massG") ? K.fmtMid(p.m) : K.texSigFigs(p.m, sf);
    const vTex = (convType === "velKmh") ? signedMidTex(p.v1) : signedNumTex(p.v1, sf);
    const pTex = signedNumTex(p.pVal, sf);

    let convHtml = "";
    if (convType === "massG" && target !== "findM") {
      convHtml = `<div class="step-box"><strong>Convert Mass to kg:</strong><div class="math-callout">${K.tex(`m = \\frac{${K.texSigFigs(p.m * 1000, sf)}\\text{ g}}{1000} = ${K.fmtMid(p.m)}\\text{ kg}`)}</div></div>`;
    } else if (convType === "velKmh" && target !== "findV") {
      convHtml = `<div class="step-box"><strong>Convert Velocity to m/s:</strong><div class="math-callout">${K.tex(`\\vec{v} = \\frac{${signedNumTex(p.v1 * 3.6, sf)}\\text{ km/h}}{3.6} = ${signedMidTex(p.v1)}\\text{ m/s}`)}</div></div>`;
    }

    if (target === "findP") {
      prompt = `An object with a mass of ${mStr} is moving at ${vStr}. What is the momentum of the object?`;
      tgtObj = { id: "p", label: "Momentum (p)", expected: p.pVal, unit: "kg·m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.pVal, dirPair), sigFigs: sf };
      rows = `<tr><td>Mass (m):</td><td>${mStr}</td></tr><tr><td>Velocity (v):</td><td>${vStr}</td></tr>`;
      hint2 = `Convert any non-SI units first (${convType === "massG" ? "g → kg by ÷ 1000" : convType === "velKmh" ? "km/h → m/s by ÷ 3.6" : "units are already SI"}), then multiply ${K.tex("m\\vec{v}")}.`;
      solSteps = `${convHtml}<div class="step-box"><strong>Calculate Momentum:</strong><div class="math-callout"><span class="math-line">${K.tex(`\\vec{p} = m\\vec{v} = (${mTex}\\text{ kg})\\left(${vTex}\\frac{\\text{m}}{\\text{s}}\\right) = ${signedMidTex(p.pVal)}\\text{ kg}\\cdot\\text{m/s} \\approx ${signedNumTex(p.pVal, sf)}\\text{ kg}\\cdot\\text{m/s}`)}</span></div></div><div class="final-box">Momentum = ${pStr}</div>`;
    } else if (target === "findV") {
      prompt = `An object has a mass of ${mStr} and a momentum of ${pStr}. What is the velocity of the object?`;
      tgtObj = { id: "v", label: "Velocity (v)", expected: p.v1, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.v1, dirPair), sigFigs: sf };
      rows = `<tr><td>Mass (m):</td><td>${mStr}</td></tr><tr><td>Momentum (p):</td><td>${pStr}</td></tr>`;
      hint2 = `Rearrange to ${K.tex(`\\vec{v} = \\frac{\\vec{p}}{m}`)}.${convType === "massG" ? " Remember to convert grams to kilograms (÷ 1000) first!" : ""}`;
      solSteps = `${convHtml}<div class="step-box"><strong>Solve for Velocity:</strong><div class="math-callout"><span class="math-line">${K.tex(`\\vec{v} = \\frac{\\vec{p}}{m} = \\frac{${pTex}\\text{ kg}\\cdot\\text{m/s}}{${mTex}\\text{ kg}} = ${signedMidTex(p.v1)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.v1, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span></div></div><div class="final-box">Velocity = ${K.formatSignedVec(p.v1, "m/s", dirPair, sf)}</div>`;
    } else {
      prompt = `An object moving at ${vStr} has a momentum of ${pStr}. What is the mass of the object?`;
      tgtObj = { id: "m", label: "Mass (m)", expected: p.m, unit: "kg", hasDirection: false, sigFigs: sf };
      rows = `<tr><td>Velocity (v):</td><td>${vStr}</td></tr><tr><td>Momentum (p):</td><td>${pStr}</td></tr>`;
      hint2 = `Rearrange to ${K.tex(`m = \\frac{\\vec{p}}{\\vec{v}}`)}.${convType === "velKmh" ? " Remember to convert km/h to m/s (÷ 3.6) first!" : ""}`;
      solSteps = `${convHtml}<div class="step-box"><strong>Solve for Mass:</strong><div class="math-callout"><span class="math-line">${K.tex(`m = \\frac{\\vec{p}}{\\vec{v}} = \\frac{${pTex}\\text{ kg}\\cdot\\text{m/s}}{${vTex}\\text{ m/s}} = ${K.fmtMid(p.m)}\\text{ kg} \\approx ${K.texSigFigs(p.m, sf)}\\text{ kg}`)}</span></div></div><div class="final-box">Mass = ${K.formatSigFigs(p.m, sf)} kg</div>`;
    }

    return {
      subtypeKey: `${target}:${convType}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawMotionSVG(p, false),
      targets: [tgtObj],
      hints: [
        `Use the momentum formula: ${K.tex("\\vec{p} = m\\vec{v}")}.`,
        hint2
      ],
      diagnose(inputs) {
        const val = Math.abs(inputs[tgtObj.id].val);
        const exp = Math.abs(tgtObj.expected);
        if (convType === "massG" && (Math.abs(val - exp * 1000) / (exp * 1000) < 0.05 || Math.abs(val - exp / 1000) / (exp / 1000) < 0.05)) {
          return "Check your mass unit conversion! Convert grams to kilograms by dividing by 1000.";
        }
        if (convType === "velKmh" && (Math.abs(val - exp * 3.6) / (exp * 3.6) < 0.05 || Math.abs(val - exp / 3.6) / (exp / 3.6) < 0.05)) {
          return "Check your speed conversion! Convert km/h to m/s by dividing by 3.6.";
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawMotionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  function generateImpulseVel(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sign = K.pickRand([1, -1]);

    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["sameDir", "rebound"]);
      target = K.pickRand(["findImp", "findV2", "findV1"]);
    }

    const p = { setup: "impulseVel", variant, target, dirPair, sigFigs: sf };
    p.m = Math.round(K.randBetween(0.25, 18.0) * 100) / 100;
    if (p.m >= 2) p.m = Math.round(p.m * 10) / 10;

    if (variant === "sameDir") {
      const a = Math.round(K.randBetween(2.0, 8.0) * 10) / 10;
      const b = Math.round((a + K.randBetween(3.5, 11.0)) * 10) / 10;
      const speedUp = Math.random() < 0.7;
      p.v1 = sign * (speedUp ? a : b);
      p.v2 = sign * (speedUp ? b : a);
    } else {
      p.v1 = -sign * (Math.round(K.randBetween(3.0, 12.0) * 10) / 10);
      p.v2 = sign * (Math.round(K.randBetween(3.5, 14.0) * 10) / 10);
    }
    p.impVal = p.m * (p.v2 - p.v1);

    const mStr = `${K.formatSigFigs(p.m, sf)} kg`;
    const v1Str = K.formatSignedVec(p.v1, "m/s", dirPair, sf);
    const v2Str = K.formatSignedVec(p.v2, "m/s", dirPair, sf);
    const impStr = K.formatSignedVec(p.impVal, "N·s", dirPair, sf);
    const mTex = K.texSigFigs(p.m, sf), v1Tex = signedNumTex(p.v1, sf), v2Tex = signedNumTex(p.v2, sf), impTex = signedNumTex(p.impVal, sf);

    let prompt = "", tgtObj = {}, hint2 = "", solSteps = "", rows = `<tr><td>Mass (m):</td><td>${mStr}</td></tr>`;

    if (target === "findImp") {
      prompt = `A ${mStr} object initially moving at ${v1Str} experiences an impulse so that it moves at ${v2Str}. What is the impulse given to the object?`;
      tgtObj = { id: "imp", label: "Impulse (Δp)", expected: p.impVal, unit: "N·s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.impVal, dirPair), sigFigs: sf };
      rows += `<tr><td>Initial Velocity (v₁):</td><td>${v1Str}</td></tr><tr><td>Final Velocity (v₂):</td><td>${v2Str}</td></tr>`;
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Substitute signed velocities: ${K.tex(`\\text{Impulse} = (${mTex})\\left((${v2Tex}) - (${v1Tex})\\right)`)}.`;
      solSteps = `<div class="step-box"><strong>Calculate Impulse:</strong><div class="math-callout"><span class="math-line">${K.tex(`\\text{Impulse} = m(\\vec{v}_2 - \\vec{v}_1) = (${mTex}\\text{ kg})\\left((${v2Tex}\\text{ m/s}) - (${v1Tex}\\text{ m/s})\\right)`)}</span><span class="math-line math-gap">${K.tex(`\\text{Impulse} = (${mTex}\\text{ kg})(${signedMidTex(p.v2 - p.v1)}\\text{ m/s}) = ${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s} \\approx ${signedNumTex(p.impVal, sf)}\\text{ N}\\cdot\\text{s}`)}</span></div></div><div class="final-box">Impulse = ${impStr}</div>`;
    } else if (target === "findV2") {
      prompt = `A ${mStr} object initially moving at ${v1Str} receives an impulse of ${impStr}. What is the final velocity of the object?`;
      tgtObj = { id: "v2", label: "Final Velocity (v₂)", expected: p.v2, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.v2, dirPair), sigFigs: sf };
      rows += `<tr><td>Initial Velocity (v₁):</td><td>${v1Str}</td></tr><tr><td>Impulse (Δp):</td><td>${impStr}</td></tr>`;
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Rearrange to ${K.tex(`\\vec{v}_2 = \\vec{v}_1 + \\frac{\\text{Impulse}}{m}`)}.`;
      solSteps = `<div class="step-box"><strong>Solve for Final Velocity:</strong><div class="math-callout"><span class="math-line">${K.tex(`\\vec{v}_2 = \\vec{v}_1 + \\frac{\\text{Impulse}}{m} = (${v1Tex}\\text{ m/s}) + \\frac{${impTex}\\text{ N}\\cdot\\text{s}}{${mTex}\\text{ kg}} = ${signedMidTex(p.v2)}\\text{ m/s} \\approx ${signedNumTex(p.v2, sf)}\\text{ m/s}`)}</span></div></div><div class="final-box">Final Velocity = ${v2Str}</div>`;
    } else {
      prompt = `A ${mStr} object receives an impulse of ${impStr} and ends up moving at ${v2Str}. What was its initial velocity?`;
      tgtObj = { id: "v1", label: "Initial Velocity (v₁)", expected: p.v1, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.v1, dirPair), sigFigs: sf };
      rows += `<tr><td>Final Velocity (v₂):</td><td>${v2Str}</td></tr><tr><td>Impulse (Δp):</td><td>${impStr}</td></tr>`;
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Rearrange to ${K.tex(`\\vec{v}_1 = \\vec{v}_2 - \\frac{\\text{Impulse}}{m}`)}.`;
      solSteps = `<div class="step-box"><strong>Solve for Initial Velocity:</strong><div class="math-callout"><span class="math-line">${K.tex(`\\vec{v}_1 = \\vec{v}_2 - \\frac{\\text{Impulse}}{m} = (${v2Tex}\\text{ m/s}) - \\frac{${impTex}\\text{ N}\\cdot\\text{s}}{${mTex}\\text{ kg}} = ${signedMidTex(p.v1)}\\text{ m/s} \\approx ${signedNumTex(p.v1, sf)}\\text{ m/s}`)}</span></div></div><div class="final-box">Initial Velocity = ${v1Str}</div>`;
    }

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawMotionSVG(p, false),
      targets: [tgtObj],
      hints: [
        `Use the impulse–velocity relationship: ${K.tex("\\text{Impulse} = \\Delta\\vec{p} = m(\\vec{v}_2 - \\vec{v}_1)")}.`,
        hint2
      ],
      diagnose(inputs) {
        if (target === "findImp" && variant === "rebound") {
          const wrongMag = Math.abs(p.m * (Math.abs(p.v2) - Math.abs(p.v1)));
          const stu = Math.abs(inputs.imp.val);
          if (Math.abs(stu - wrongMag) <= Math.max(wrongMag * 0.04, 0.05)) {
            return "Watch your direction signs! Because the object reversed direction, one velocity must be negative and the other positive before subtracting.";
          }
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawMotionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  function generateImpulseForce(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sign = K.pickRand([1, -1]);

    const variantTargets = {
      directFdt: ["findImp", "findF", "findDt"],
      fromRest: ["findF", "findDt", "findV2", "findM"],
      toRest: ["findF", "findDt", "findV1", "findM"],
      speedChange: ["findF", "findDt", "findV2"],
      reboundWall: ["findF", "findDt", "findV2"]
    };

    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["directFdt", "fromRest", "toRest", "speedChange", "reboundWall"]);
      target = K.pickRand(variantTargets[variant]);
    }

    const p = { setup: "impulseForce", variant, target, dirPair, sigFigs: sf };

    if (variant === "directFdt") {
      p.m = Math.round(K.randBetween(2.5, 14.0) * 10) / 10;
      p.F = sign * Math.round(K.randBetween(12.0, 65.0) * 10) / 10;
      p.dt = Math.round(K.randBetween(0.20, 4.5) * 100) / 100;
      p.impVal = p.F * p.dt;
    } else if (variant === "fromRest") {
      p.m = Math.round(K.randBetween(2.0, 25.0) * 10) / 10;
      p.v1 = 0;
      p.v2 = sign * Math.round(K.randBetween(5.0, 22.0) * 10) / 10;
      p.dt = Math.round(K.randBetween(0.8, 5.5) * 10) / 10;
      p.impVal = p.m * (p.v2 - p.v1);
      p.F = p.impVal / p.dt;
    } else if (variant === "toRest") {
      p.m = Math.round(K.randBetween(45.0, 95.0) * 10) / 10;
      p.v1 = sign * Math.round(K.randBetween(12.0, 30.0) * 10) / 10;
      p.v2 = 0;
      p.dt = Math.round(K.randBetween(0.6, 3.2) * 100) / 100;
      p.impVal = p.m * (p.v2 - p.v1);
      p.F = p.impVal / p.dt;
    } else if (variant === "speedChange") {
      p.m = Math.round(K.randBetween(4.0, 45.0) * 10) / 10;
      const a = Math.round(K.randBetween(2.5, 8.0) * 10) / 10;
      const b = Math.round((a + K.randBetween(4.0, 14.0)) * 10) / 10;
      p.v1 = sign * a;
      p.v2 = sign * b;
      p.dt = Math.round(K.randBetween(0.8, 4.5) * 10) / 10;
      p.impVal = p.m * (p.v2 - p.v1);
      p.F = p.impVal / p.dt;
    } else {
      p.m = Math.round(K.randBetween(600, 1800) / 10) * 10;
      p.v1 = sign * Math.round(K.randBetween(8.0, 18.0) * 10) / 10;
      p.v2 = -sign * Math.round(K.randBetween(1.2, 6.5) * 10) / 10;
      p.dt = Math.round(K.randBetween(0.8, 2.4) * 10) / 10;
      p.impVal = p.m * (p.v2 - p.v1);
      p.F = p.impVal / p.dt;
    }

    if (target === "findDt" && variant !== "directFdt") {
      p.F = Math.round(p.F * 10) / 10;
      if (Math.abs(p.F) < 1) p.F = sign * 15;
      p.dt = (p.m * (p.v2 - p.v1)) / p.F;
    } else if ((target === "findV2" || target === "findV1" || target === "findM") && variant !== "directFdt") {
      p.F = Math.round(p.F * 10) / 10;
      if (Math.abs(p.F) < 1) p.F = sign * 15;
      p.impVal = p.F * p.dt;
      if (target === "findV2") p.v2 = p.v1 + p.impVal / p.m;
      else if (target === "findV1") p.v1 = p.v2 - p.impVal / p.m;
      else p.m = p.impVal / (p.v2 - p.v1);
    }

    const mStr = `${K.formatSigFigs(p.m, sf)} kg`;
    const FStr = K.formatSignedVec(p.F, "N", dirPair, sf);
    const dtStr = `${K.formatSigFigs(p.dt, sf)} s`;
    const impStr = K.formatSignedVec(p.impVal, "N·s", dirPair, sf);
    const v1Str = K.formatSignedVec(p.v1 || 0, "m/s", dirPair, sf);
    const v2Str = K.formatSignedVec(p.v2 || 0, "m/s", dirPair, sf);

    const mTex = K.texSigFigs(p.m, sf), fTex = signedNumTex(p.F, sf), dtTex = K.texSigFigs(p.dt, sf);
    const v1Tex = signedNumTex(p.v1 || 0, sf), v2Tex = signedNumTex(p.v2 || 0, sf), impTex = signedNumTex(p.impVal, sf);

    let prompt = "", tgtObj = {}, hint1 = "", hint2 = "", solSteps = "", rows = "";

    if (variant === "directFdt") {
      hint1 = `Use ${K.tex("\\text{Impulse} = \\vec{F}\\Delta t")}.`;
      rows = `<tr><td>Mass (m):</td><td>${mStr}</td></tr>`;
      if (target === "findImp") {
        prompt = `A ${mStr} object experiences a constant net force of ${FStr} for ${dtStr}. What is the impulse given to the object?`;
        tgtObj = { id: "imp", label: "Impulse (Δp)", expected: p.impVal, unit: "N·s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.impVal, dirPair), sigFigs: sf };
        rows += `<tr><td>Force (F):</td><td>${FStr}</td></tr><tr><td>Time (Δt):</td><td>${dtStr}</td></tr>`;
        hint2 = `The mass is extra information here—simply multiply ${K.tex(`(${fTex}\\text{ N})(${dtTex}\\text{ s})`)}.`;
        solSteps = `<div class="step-box"><strong>Calculate Impulse:</strong><div class="math-callout">${K.tex(`\\text{Impulse} = \\vec{F}\\Delta t = (${fTex}\\text{ N})(${dtTex}\\text{ s}) = ${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s} \\approx ${signedNumTex(p.impVal, sf)}\\text{ N}\\cdot\\text{s}`)}</div></div><div class="final-box">Impulse = ${impStr}</div>`;
      } else if (target === "findF") {
        prompt = `A ${mStr} object receives an impulse of ${impStr} over ${dtStr}. What net force acted on the object?`;
        tgtObj = { id: "F", label: "Net Force (F)", expected: p.F, unit: "N", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.F, dirPair), sigFigs: sf };
        rows += `<tr><td>Impulse (Δp):</td><td>${impStr}</td></tr><tr><td>Time (Δt):</td><td>${dtStr}</td></tr>`;
        hint2 = `Rearrange to ${K.tex(`\\vec{F} = \\frac{\\text{Impulse}}{\\Delta t}`)}.`;
        solSteps = `<div class="step-box"><strong>Solve for Force:</strong><div class="math-callout">${K.tex(`\\vec{F} = \\frac{\\Delta\\vec{p}}{\\Delta t} = \\frac{${impTex}\\text{ N}\\cdot\\text{s}}{${dtTex}\\text{ s}} = ${signedMidTex(p.F)}\\text{ N} \\approx ${signedNumTex(p.F, sf)}\\text{ N}`)}</div></div><div class="final-box">Net Force = ${FStr}</div>`;
      } else {
        prompt = `A ${mStr} object experiences a constant net force of ${FStr}, resulting in an impulse of ${impStr}. For how long did the force act?`;
        tgtObj = { id: "dt", label: "Time (Δt)", expected: p.dt, unit: "s", hasDirection: false, sigFigs: sf };
        rows += `<tr><td>Force (F):</td><td>${FStr}</td></tr><tr><td>Impulse (Δp):</td><td>${impStr}</td></tr>`;
        hint2 = `Rearrange to ${K.tex(`\\Delta t = \\frac{\\text{Impulse}}{\\vec{F}}`)}.`;
        solSteps = `<div class="step-box"><strong>Solve for Time:</strong><div class="math-callout">${K.tex(`\\Delta t = \\frac{\\Delta\\vec{p}}{\\vec{F}} = \\frac{${impTex}\\text{ N}\\cdot\\text{s}}{${fTex}\\text{ N}} = ${K.fmtMid(p.dt)}\\text{ s} \\approx ${K.texSigFigs(p.dt, sf)}\\text{ s}`)}</div></div><div class="final-box">Time Duration = ${dtStr}</div>`;
      }
    } else {
      hint1 = `Use the Impulse–Momentum Theorem: ${K.tex("\\vec{F}\\Delta t = m(\\vec{v}_2 - \\vec{v}_1)")}.`;

      if (variant === "fromRest") {
        if (target === "findF") prompt = `A stationary ${mStr} cart on a frictionless track is pushed from rest to ${v2Str} in ${dtStr}. What constant net force acted on the cart?`;
        else if (target === "findDt") prompt = `A net force of ${FStr} acts on a stationary ${mStr} cart until it reaches ${v2Str}. How long was the force applied?`;
        else if (target === "findV2") prompt = `A constant net force of ${FStr} acts for ${dtStr} on a stationary ${mStr} cart. What is the final velocity of the cart?`;
        else prompt = `A stationary cart on a frictionless surface is pushed with a net force of ${FStr} for ${dtStr}, reaching ${v2Str}. What is the mass of the cart?`;
      } else if (variant === "toRest") {
        if (target === "findF") prompt = `A ${mStr} object traveling at ${v1Str} hits a safety barrier that brings it to a complete stop in ${dtStr}. What average force does the barrier apply?`;
        else if (target === "findDt") prompt = `A ${mStr} object traveling at ${v1Str} crashes into a safety barrier that exerts a stopping force of ${FStr}. How long does it take to stop?`;
        else if (target === "findV1") prompt = `A ${mStr} object is brought to rest in ${dtStr} by an average stopping force of ${FStr}. What was its initial velocity?`;
        else prompt = `An object traveling at ${v1Str} is brought to rest in ${dtStr} by an average stopping force of ${FStr}. What is its mass?`;
      } else if (variant === "speedChange") {
        if (target === "findF") prompt = `A ${mStr} object traveling at ${v1Str} experiences a net force for ${dtStr}, reaching ${v2Str}. What average net force acted on it?`;
        else if (target === "findDt") prompt = `A ${mStr} object traveling at ${v1Str} experiences a net force of ${FStr} until its velocity becomes ${v2Str}. How long did the force act?`;
        else prompt = `A ${mStr} object traveling at ${v1Str} experiences a net force of ${FStr} for ${dtStr}. What is its final velocity?`;
      } else {
        if (target === "findF") prompt = `A ${mStr} car traveling at ${v1Str} collides with a wall and rebounds at ${v2Str}. If the collision lasts for ${dtStr}, what average force does the wall apply to the car?`;
        else if (target === "findDt") prompt = `A ${mStr} car traveling at ${v1Str} collides with a wall and rebounds at ${v2Str}. If the wall applies an average force of ${FStr}, how long does the collision last?`;
        else prompt = `A ${mStr} car traveling at ${v1Str} collides with a wall for ${dtStr}. If the wall exerts an average force of ${FStr}, what is the rebound velocity of the car?`;
      }

      if (target !== "findM") rows += `<tr><td>Mass (m):</td><td>${mStr}</td></tr>`;
      if (target !== "findV1") rows += `<tr><td>Initial Velocity (v₁):</td><td>${p.v1 === 0 ? "0 m/s (rest)" : v1Str}</td></tr>`;
      if (target !== "findV2") rows += `<tr><td>Final Velocity (v₂):</td><td>${p.v2 === 0 ? "0 m/s (rest)" : v2Str}</td></tr>`;
      if (target !== "findF") rows += `<tr><td>Force (F):</td><td>${FStr}</td></tr>`;
      if (target !== "findDt") rows += `<tr><td>Time (Δt):</td><td>${dtStr}</td></tr>`;

      if (target === "findF") {
        tgtObj = { id: "F", label: "Force (F)", expected: p.F, unit: "N", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.F, dirPair), sigFigs: sf };
        hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Compute ${K.tex(`\\Delta\\vec{p} = m(\\vec{v}_2 - \\vec{v}_1)`)} carefully with signs, then divide by ${K.tex("\\Delta t")}.`;
        solSteps = `<div class="step-box"><strong>Step 1 — Change in Momentum:</strong><div class="math-callout">${K.tex(`\\Delta\\vec{p} = (${mTex}\\text{ kg})\\left((${v2Tex}\\text{ m/s}) - (${v1Tex}\\text{ m/s})\\right) = ${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}`)}</div></div><div class="step-box"><strong>Step 2 — Force:</strong><div class="math-callout">${K.tex(`\\vec{F} = \\frac{\\Delta\\vec{p}}{\\Delta t} = \\frac{${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}}{${dtTex}\\text{ s}} = ${signedMidTex(p.F)}\\text{ N} \\approx ${signedNumTex(p.F, sf)}\\text{ N}`)}</div></div><div class="final-box">Force = ${FStr}</div>`;
      } else if (target === "findDt") {
        tgtObj = { id: "dt", label: "Time (Δt)", expected: p.dt, unit: "s", hasDirection: false, sigFigs: sf };
        hint2 = `Rearrange to ${K.tex(`\\Delta t = \\frac{m(\\vec{v}_2 - \\vec{v}_1)}{\\vec{F}}`)}. Check that both numerator and denominator carry consistent (+) / (&minus;) signs.`;
        solSteps = `<div class="step-box"><strong>Solve for Time Duration:</strong><div class="math-callout"><span class="math-line">${K.tex(`\\Delta t = \\frac{m(\\vec{v}_2 - \\vec{v}_1)}{\\vec{F}} = \\frac{(${mTex}\\text{ kg})\\left((${v2Tex}\\text{ m/s}) - (${v1Tex}\\text{ m/s})\\right)}{${fTex}\\text{ N}}`)}</span><span class="math-line math-gap">${K.tex(`\\Delta t = \\frac{${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}}{${fTex}\\text{ N}} = ${K.fmtMid(p.dt)}\\text{ s} \\approx ${K.texSigFigs(p.dt, sf)}\\text{ s}`)}</span></div></div><div class="final-box">Time = ${dtStr}</div>`;
      } else if (target === "findV2") {
        tgtObj = { id: "v2", label: "Final Velocity (v₂)", expected: p.v2, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.v2, dirPair), sigFigs: sf };
        hint2 = `First find ${K.tex("\\text{Impulse} = \\vec{F}\\Delta t")}, then solve ${K.tex("\\vec{v}_2 = \\vec{v}_1 + \\frac{\\vec{F}\\Delta t}{m}")}.`;
        solSteps = `<div class="step-box"><strong>Step 1 — Impulse:</strong><div class="math-callout">${K.tex(`\\vec{F}\\Delta t = (${fTex}\\text{ N})(${dtTex}\\text{ s}) = ${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}`)}</div></div><div class="step-box"><strong>Step 2 — Final Velocity:</strong><div class="math-callout">${K.tex(`\\vec{v}_2 = (${v1Tex}\\text{ m/s}) + \\frac{${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}}{${mTex}\\text{ kg}} = ${signedMidTex(p.v2)}\\text{ m/s} \\approx ${signedNumTex(p.v2, sf)}\\text{ m/s}`)}</div></div><div class="final-box">Final Velocity = ${v2Str}</div>`;
      } else if (target === "findV1") {
        tgtObj = { id: "v1", label: "Initial Velocity (v₁)", expected: p.v1, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.v1, dirPair), sigFigs: sf };
        hint2 = `First find ${K.tex("\\text{Impulse} = \\vec{F}\\Delta t")}, then solve ${K.tex("\\vec{v}_1 = \\vec{v}_2 - \\frac{\\vec{F}\\Delta t}{m}")}.`;
        solSteps = `<div class="step-box"><strong>Step 1 — Impulse:</strong><div class="math-callout">${K.tex(`\\vec{F}\\Delta t = (${fTex}\\text{ N})(${dtTex}\\text{ s}) = ${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}`)}</div></div><div class="step-box"><strong>Step 2 — Initial Velocity:</strong><div class="math-callout">${K.tex(`\\vec{v}_1 = (${v2Tex}\\text{ m/s}) - \\frac{${signedMidTex(p.impVal)}\\text{ N}\\cdot\\text{s}}{${mTex}\\text{ kg}} = ${signedMidTex(p.v1)}\\text{ m/s} \\approx ${signedNumTex(p.v1, sf)}\\text{ m/s}`)}</div></div><div class="final-box">Initial Velocity = ${v1Str}</div>`;
      } else {
        tgtObj = { id: "m", label: "Mass (m)", expected: p.m, unit: "kg", hasDirection: false, sigFigs: sf };
        hint2 = `Rearrange to ${K.tex(`m = \\frac{\\vec{F}\\Delta t}{\\vec{v}_2 - \\vec{v}_1}`)}.`;
        solSteps = `<div class="step-box"><strong>Solve for Mass:</strong><div class="math-callout">${K.tex(`m = \\frac{(${fTex}\\text{ N})(${dtTex}\\text{ s})}{(${v2Tex}\\text{ m/s}) - (${v1Tex}\\text{ m/s})} = ${K.fmtMid(p.m)}\\text{ kg} \\approx ${K.texSigFigs(p.m, sf)}\\text{ kg}`)}</div></div><div class="final-box">Mass = ${mStr}</div>`;
      }
    }

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawMotionSVG(p, false),
      targets: [tgtObj],
      hints: [hint1, hint2],
      diagnose(inputs) {
        if (variant === "reboundWall" && target === "findF") {
          const wrongF = Math.abs(p.m * (Math.abs(p.v2) - Math.abs(p.v1)) / p.dt);
          if (Math.abs(Math.abs(inputs.F.val) - wrongF) <= Math.max(wrongF * 0.04, 1)) {
            return "Watch your rebound signs! Because the car reverses direction off the wall, v₁ and v₂ must have opposite signs in (v₂ − v₁).";
          }
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawMotionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  function generateFTGraph(opts) {
    const sf = K.pickRand([2, 3]);
    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["constRect", "rampTri", "peakTri", "rampConst", "constRamp"]);
      target = K.pickRand(["findImp", "findImp", "extFindV2", "extFindM"]);
    }

    const p = { setup: "ftGraph", variant, target, sigFigs: sf };
    p.F1 = K.pickRand([4, 6, 8, 10, 12, 16, 18, 20, 24, 28, 30]);

    if (variant === "peakTri") {
      if (Math.random() < 0.5) {
        const half = K.pickRand([0.04, 0.05, 0.06, 0.08, 0.10]);
        p.t1 = half;
        p.t2 = Number((half * 2).toFixed(2));
      } else {
        const half = K.pickRand([2, 3, 4, 5, 6]);
        p.t1 = half;
        p.t2 = half * 2;
      }
    } else if (variant === "rampConst" || variant === "constRamp") {
      p.t1 = K.pickRand([2, 3, 4, 5, 6]);
      p.t2 = p.t1 + K.pickRand([2, 3, 4, 5, 6]);
    } else {
      p.t1 = 0;
      p.t2 = K.pickRand([4, 5, 6, 8, 10, 12]);
    }

    if (variant === "constRect") { p.area1 = p.F1 * p.t2; p.area2 = 0; }
    else if (variant === "rampTri" || variant === "peakTri") { p.area1 = 0.5 * p.t2 * p.F1; p.area2 = 0; }
    else if (variant === "rampConst") { p.area1 = 0.5 * p.t1 * p.F1; p.area2 = (p.t2 - p.t1) * p.F1; }
    else { p.area1 = p.t1 * p.F1; p.area2 = 0.5 * (p.t2 - p.t1) * p.F1; }
    p.impVal = p.area1 + p.area2;

    p.v1 = (target === "extFindV2" && Math.random() < 0.6) ? 0 : Math.round(K.randBetween(1.5, 6.0) * 10) / 10;
    p.m = Math.round(K.randBetween(2.0, 12.0) * 10) / 10;
    if (target === "extFindV2") {
      p.v2 = p.v1 + p.impVal / p.m;
    } else if (target === "extFindM") {
      p.v2 = Math.round((p.v1 + Math.max(1.5, p.impVal / p.m)) * 10) / 10;
      p.m = p.impVal / (p.v2 - p.v1);
    }

    let prompt = `The Force vs. Time graph shows the net force acting on an object over ${p.t2} s. `;
    const targets = [{ id: "imp", label: (target === "findImp" ? "Impulse" : "(a) Impulse"), expected: p.impVal, unit: "N·s", hasDirection: false, sigFigs: sf }];

    if (target === "findImp") {
      prompt += `What is the impulse given to the object?`;
    } else if (target === "extFindV2") {
      const v1Text = (p.v1 === 0) ? "initially at rest" : `initially moving at ${K.formatSigFigs(p.v1, sf)} m/s`;
      prompt += `(a) What is the impulse given to the object? (b) If the object has a mass of ${K.formatSigFigs(p.m, sf)} kg and is ${v1Text}, what is its final speed?`;
      targets.push({ id: "v2", label: "(b) Final Speed (v₂)", expected: p.v2, unit: "m/s", hasDirection: false, sigFigs: sf });
    } else {
      const v1Text = (p.v1 === 0) ? "from rest" : `from ${K.formatSigFigs(p.v1, sf)} m/s`;
      prompt += `(a) What is the impulse given to the object? (b) If the object accelerates ${v1Text} to ${K.formatSigFigs(p.v2, sf)} m/s during this time, what is its mass?`;
      targets.push({ id: "m", label: "(b) Mass (m)", expected: p.m, unit: "kg", hasDirection: false, sigFigs: sf });
    }

    let rows = `<tr><td>Peak Force (F):</td><td>${p.F1} N</td></tr>`;
    if (variant === "peakTri" || variant === "rampConst" || variant === "constRamp") rows += `<tr><td>Breakpoint Time (t₁):</td><td>${p.t1} s</td></tr>`;
    rows += `<tr><td>Total Time (t<sub>end</sub>):</td><td>${p.t2} s</td></tr>`;
    if (target === "extFindV2") rows += `<tr><td>Mass (m):</td><td>${K.formatSigFigs(p.m, sf)} kg</td></tr><tr><td>Initial Speed (v₁):</td><td>${p.v1 === 0 ? "0 m/s (rest)" : K.formatSigFigs(p.v1, sf) + " m/s"}</td></tr>`;
    if (target === "extFindM") rows += `<tr><td>Initial Speed (v₁):</td><td>${p.v1 === 0 ? "0 m/s (rest)" : K.formatSigFigs(p.v1, sf) + " m/s"}</td></tr><tr><td>Final Speed (v₂):</td><td>${K.formatSigFigs(p.v2, sf)} m/s</td></tr>`;

    let areaHint = "", solSteps = "";
    if (variant === "constRect") {
      areaHint = `It is a rectangle: ${K.tex("\\text{Area} = \\text{base} \\times \\text{height}")}.`;
      solSteps = `<div class="step-box"><strong>Area of Rectangle:</strong><div class="math-callout">${K.tex(`\\text{Impulse} = (${p.t2}\\text{ s})(${p.F1}\\text{ N}) = ${K.fmtMid(p.impVal)}\\text{ N}\\cdot\\text{s} \\approx ${K.texSigFigs(p.impVal, sf)}\\text{ N}\\cdot\\text{s}`)}</div></div>`;
    } else if (variant === "rampTri" || variant === "peakTri") {
      areaHint = `It is a triangle: ${K.tex("\\text{Area} = \\frac{\\text{base} \\times \\text{height}}{2}")}.`;
      solSteps = `<div class="step-box"><strong>Area of Triangle:</strong><div class="math-callout">${K.tex(`\\text{Impulse} = \\frac{(${p.t2}\\text{ s})(${p.F1}\\text{ N})}{2} = ${K.fmtMid(p.impVal)}\\text{ N}\\cdot\\text{s} \\approx ${K.texSigFigs(p.impVal, sf)}\\text{ N}\\cdot\\text{s}`)}</div></div>`;
    } else if (variant === "rampConst") {
      const b2 = Number((p.t2 - p.t1).toPrecision(4));
      areaHint = `Split the graph at ${K.tex(`t = ${p.t1}\\text{ s}`)} into a triangle (${K.tex("A_1")}) plus a rectangle (${K.tex("A_2")}).`;
      solSteps = `
        <div class="step-box"><strong>Step 1 — Areas:</strong><div class="math-callout">
          <span class="math-line">${K.tex(`A_1 = \\frac{(${p.t1}\\text{ s})(${p.F1}\\text{ N})}{2} = ${K.fmtMid(p.area1)}\\text{ N}\\cdot\\text{s}`)}</span>
          <span class="math-line math-gap">${K.tex(`A_2 = (${p.t2}\\text{ s} - ${p.t1}\\text{ s})(${p.F1}\\text{ N}) = (${b2}\\text{ s})(${p.F1}\\text{ N}) = ${K.fmtMid(p.area2)}\\text{ N}\\cdot\\text{s}`)}</span>
        </div></div>
        <div class="step-box"><strong>Step 2 — Total Impulse:</strong><div class="math-callout">
          ${K.tex(`\\text{Impulse} = A_1 + A_2 = ${K.fmtMid(p.area1)}\\text{ N}\\cdot\\text{s} + ${K.fmtMid(p.area2)}\\text{ N}\\cdot\\text{s} = ${K.fmtMid(p.impVal)}\\text{ N}\\cdot\\text{s} \\approx ${K.texSigFigs(p.impVal, sf)}\\text{ N}\\cdot\\text{s}`)}
        </div></div>`;
    } else {
      const b2 = Number((p.t2 - p.t1).toPrecision(4));
      areaHint = `Split the graph at ${K.tex(`t = ${p.t1}\\text{ s}`)} into a rectangle (${K.tex("A_1")}) plus a triangle (${K.tex("A_2")}).`;
      solSteps = `
        <div class="step-box"><strong>Step 1 — Areas:</strong><div class="math-callout">
          <span class="math-line">${K.tex(`A_1 = (${p.t1}\\text{ s})(${p.F1}\\text{ N}) = ${K.fmtMid(p.area1)}\\text{ N}\\cdot\\text{s}`)}</span>
          <span class="math-line math-gap">${K.tex(`A_2 = \\frac{(${p.t2}\\text{ s} - ${p.t1}\\text{ s})(${p.F1}\\text{ N})}{2} = \\frac{(${b2}\\text{ s})(${p.F1}\\text{ N})}{2} = ${K.fmtMid(p.area2)}\\text{ N}\\cdot\\text{s}`)}</span>
        </div></div>
        <div class="step-box"><strong>Step 2 — Total Impulse:</strong><div class="math-callout">
          ${K.tex(`\\text{Impulse} = A_1 + A_2 = ${K.fmtMid(p.area1)}\\text{ N}\\cdot\\text{s} + ${K.fmtMid(p.area2)}\\text{ N}\\cdot\\text{s} = ${K.fmtMid(p.impVal)}\\text{ N}\\cdot\\text{s} \\approx ${K.texSigFigs(p.impVal, sf)}\\text{ N}\\cdot\\text{s}`)}
        </div></div>`;
    }

    solSteps += `<div class="final-box">Impulse = ${K.formatSigFigs(p.impVal, sf)} N·s</div>`;
    if (target === "extFindV2") {
      solSteps += `<div class="extension-divider"></div><div class="part-heading">Part (b) — Final Speed (${K.tex("v_2")})</div><div class="step-box"><div class="math-callout">${K.tex(`v_2 = v_1 + \\frac{\\text{Impulse}}{m} = ${K.texSigFigs(p.v1, sf)}\\text{ m/s} + \\frac{${K.fmtMid(p.impVal)}\\text{ N}\\cdot\\text{s}}{${K.texSigFigs(p.m, sf)}\\text{ kg}} = ${K.fmtMid(p.v2)}\\text{ m/s} \\approx ${K.texSigFigs(p.v2, sf)}\\text{ m/s}`)}</div></div><div class="final-box">Final Speed = ${K.formatSigFigs(p.v2, sf)} m/s</div>`;
    } else if (target === "extFindM") {
      solSteps += `<div class="extension-divider"></div><div class="part-heading">Part (b) — Mass (${K.tex("m")})</div><div class="step-box"><div class="math-callout">${K.tex(`m = \\frac{\\text{Impulse}}{v_2 - v_1} = \\frac{${K.fmtMid(p.impVal)}\\text{ N}\\cdot\\text{s}}{${K.texSigFigs(p.v2, sf)}\\text{ m/s} - ${K.texSigFigs(p.v1, sf)}\\text{ m/s}} = ${K.fmtMid(p.m)}\\text{ kg} \\approx ${K.texSigFigs(p.m, sf)}\\text{ kg}`)}</div></div><div class="final-box">Mass = ${K.formatSigFigs(p.m, sf)} kg</div>`;
    }

    const hints = [
      `On a Force vs. Time graph, ${K.tex("\\text{Impulse} = \\text{Area under the graph}")}.`,
      target === "findImp"
        ? areaHint
        : `${areaHint} Then use ${K.tex("\\text{Impulse} = m(v_2 - v_1)")} for part (b).`
    ];

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawFTGraphSVG(p, false),
      targets,
      hints,
      diagnose(inputs) {
        if ((variant === "rampTri" || variant === "peakTri") && Math.abs(inputs.imp.val - p.impVal * 2) <= Math.max(p.impVal * 0.08, 0.05)) {
          return "Remember that the area of a triangle is (base × height) ÷ 2, not base × height!";
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawFTGraphSVG(p, true), rows, "Impulse = Area under the Force–Time graph.", solSteps)
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps07-momentum",
    setCode: "ps07",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 07: Momentum & Impulse",
    topics: [
      { id: "momentum-basic", label: "Momentum (p = mv)", targetCount: 2, generate: generateMomentum },
      { id: "impulse-vel", label: "Impulse & Rebounds (mΔv)", targetCount: 2, generate: generateImpulseVel },
      { id: "impulse-force", label: "Force, Time & Impacts (FΔt)", targetCount: 2, generate: generateImpulseForce },
      { id: "ft-graphs", label: "F–t Graphs (Area)", targetCount: 2, generate: generateFTGraph }
    ]
  });
})();
