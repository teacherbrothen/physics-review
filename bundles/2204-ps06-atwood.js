(function () {
  const K = window.PhysicsKit;
  const g = 9.81;

  function snapGen(val, sf) {
    return Number(Number(val).toPrecision(sf));
  }

  function fmtExactSum(a, b) {
    return String(Number((a + b).toFixed(6)));
  }

  function scaleForceLen(val, refVal, minL = 24, midL = 38, maxL = 56) {
    if (val <= 0 || refVal <= 0) return minL;
    const r = Math.min(1, val / refVal);
    if (r >= 0.5) {
      return midL + (maxL - midL) * ((r - 0.5) / 0.5);
    }
    return minL + (midL - minL) * Math.pow(r / 0.5, 0.65);
  }

  function makeArrowFn(X) {
    const headL = 7.5, headW = 4.2;
    return function arrow(x1, y1, x2, y2, color, width, dashed) {
      const ax1 = X(x1), ax2 = X(x2);
      const dx = ax2 - ax1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return "";
      const vx = dx / len, vy = dy / len;
      const bx = ax2 - vx * (headL - 1), by = y2 - vy * (headL - 1);
      const px1 = ax2 - vx * headL - vy * headW, py1 = y2 - vy * headL + vx * headW;
      const px2 = ax2 - vx * headL + vy * headW, py2 = y2 - vy * headL - vx * headW;
      const dashAttr = dashed ? `stroke-dasharray="4,3"` : "";
      return `
        <line x1="${ax1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${color}" stroke-width="${width}" ${dashAttr}/>
        <polygon points="${ax2.toFixed(1)},${y2.toFixed(1)} ${px1.toFixed(1)},${py1.toFixed(1)} ${px2.toFixed(1)},${py2.toFixed(1)}" fill="${color}"/>
      `;
    };
  }

  function drawQuestionSVG(p) {
    const sf = p.sigFigs;
    const W = 350, H = 225;
    const flipped = !!p.flipped;
    const X = (x) => flipped ? (W - x) : x;
    const arrow = makeArrowFn(X);

    const m1Disp = K.formatSigFigs(p.m1, sf);
    const m2Disp = K.formatSigFigs(p.m2, sf);
    const muDisp = K.formatSigFigs(p.mu, sf);

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="max-width:100%; height:auto;" xmlns="http://www.w3.org/2000/svg">`;

    if (p.setup === "atwood") {
      const cx = W / 2, py = 66, rP = 27, yCeil = 22;

      svg += `<line x1="${cx - 32}" y1="${yCeil}" x2="${cx + 32}" y2="${yCeil}" stroke="#000" stroke-width="2.2"/>`;
      for (let hx = cx - 26; hx <= cx + 26; hx += 10) {
        svg += `<line x1="${hx}" y1="${yCeil}" x2="${hx + 6}" y2="${yCeil - 8}" stroke="#000" stroke-width="1.3"/>`;
      }

      svg += `<circle cx="${cx}" cy="${py}" r="${rP}" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      svg += `<circle cx="${cx}" cy="${py}" r="${rP - 5}" fill="none" stroke="#cbd5e1" stroke-width="1.2"/>`;
      svg += `<rect x="${cx - 3.5}" y="${yCeil}" width="7" height="${py - yCeil + 3}" fill="#e2e8f0" stroke="#000" stroke-width="1.6"/>`;
      svg += `<circle cx="${cx}" cy="${py}" r="2.5" fill="#000"/>`;

      const x1 = cx - rP, x2 = cx + rP;
      const yTop1 = (p.m1 >= p.m2) ? 148 : 128;
      const yTop2 = (p.m2 > p.m1) ? 148 : 128;
      const bw = 48, bh = 38;

      svg += `<line x1="${X(x1)}" y1="${py}" x2="${X(x1)}" y2="${yTop1}" stroke="#000" stroke-width="1.7"/>`;
      svg += `<line x1="${X(x2)}" y1="${py}" x2="${X(x2)}" y2="${yTop2}" stroke="#000" stroke-width="1.7"/>`;

      svg += `<rect x="${X(x1) - bw/2}" y="${yTop1}" width="${bw}" height="${bh}" rx="6" fill="#ffffff" stroke="#000" stroke-width="2.1"/>`;
      svg += `<rect x="${X(x2) - bw/2}" y="${yTop2}" width="${bw}" height="${bh}" rx="6" fill="#ffffff" stroke="#000" stroke-width="2.1"/>`;

      svg += `<text x="${X(x1)}" y="${yTop1 + bh/2 + 5}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${m1Disp} kg</text>`;
      svg += `<text x="${X(x2)}" y="${yTop2 + bh/2 + 5}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${m2Disp} kg</text>`;

      svg += `<text x="${X(x1)}" y="${yTop1 + bh + 16}" font-family="-apple-system, Arial, sans-serif" font-size="12.5" font-weight="bold" text-anchor="middle">A (m₁)</text>`;
      svg += `<text x="${X(x2)}" y="${yTop2 + bh + 16}" font-family="-apple-system, Arial, sans-serif" font-size="12.5" font-weight="bold" text-anchor="middle">B (m₂)</text>`;

      const m1Down = (p.heavier === "m1");
      const mx1 = x1 - bw/2 - 14, mx2 = x2 + bw/2 + 14;
      svg += arrow(mx1, m1Down ? yTop1 + 4 : yTop1 + bh - 4, mx1, m1Down ? yTop1 + bh - 4 : yTop1 + 4, "#111827", 1.7, false);
      svg += arrow(mx2, m1Down ? yTop2 + bh - 4 : yTop2 + 4, mx2, m1Down ? yTop2 + 4 : yTop2 + bh - 4, "#111827", 1.7, false);
    } else {
      const yTable = 112, tableH = 9;
      const xTabL = 32, xTabR = 264;
      const rP = 16, px = 282;

      const isCart = (p.surfaceMode === "cart");
      const objW = 64, objH = isCart ? 32 : 36;
      const objCx = 130;
      const objYBot = isCart ? (yTable - 13) : yTable;
      const objYTop = objYBot - objH;
      const strY = objYTop + objH / 2;
      const py = strY + rP;

      const legL = flipped ? (W - xTabL - 12) : (xTabL + 10);
      const legR = flipped ? (W - xTabR + 10) : (xTabR - 18);
      svg += `<rect x="${legL}" y="${yTable + tableH}" width="9" height="84" fill="#cbd5e1" stroke="#000" stroke-width="1.6"/>`;
      svg += `<rect x="${legR}" y="${yTable + tableH}" width="9" height="84" fill="#cbd5e1" stroke="#000" stroke-width="1.6"/>`;

      const tabX = flipped ? (W - xTabR) : xTabL;
      svg += `<rect x="${tabX}" y="${yTable}" width="${xTabR - xTabL}" height="${tableH}" fill="#e2e8f0" stroke="#000" stroke-width="1.9"/>`;

      svg += `<line x1="${X(objCx + objW/2)}" y1="${strY}" x2="${X(px)}" y2="${strY}" stroke="#000" stroke-width="1.6"/>`;
      const hangX = px + rP, hangYTop = 148, hangW = 42, hangH = 34;
      svg += `<line x1="${X(hangX)}" y1="${py}" x2="${X(hangX)}" y2="${hangYTop}" stroke="#000" stroke-width="1.6"/>`;

      svg += `<circle cx="${X(px)}" cy="${py}" r="${rP}" fill="#ffffff" stroke="#000" stroke-width="2"/>`;
      svg += `<circle cx="${X(px)}" cy="${py}" r="${rP - 4}" fill="none" stroke="#cbd5e1" stroke-width="1.2"/>`;
      svg += `<line x1="${X(xTabR)}" y1="${yTable + 4}" x2="${X(px)}" y2="${py}" stroke="#000" stroke-width="3.2" stroke-linecap="round"/>`;
      svg += `<circle cx="${X(px)}" cy="${py}" r="2.2" fill="#000"/>`;

      const objX = flipped ? (W - objCx - objW/2) : (objCx - objW/2);
      svg += `<rect x="${objX}" y="${objYTop}" width="${objW}" height="${objH}" rx="${isCart ? 7 : 2}" fill="#ffffff" stroke="#000" stroke-width="2.1"/>`;
      if (isCart) {
        svg += `<circle cx="${X(objCx - 17)}" cy="${yTable - 7}" r="6.5" fill="#111827"/>`;
        svg += `<circle cx="${X(objCx + 17)}" cy="${yTable - 7}" r="6.5" fill="#111827"/>`;
      }
      svg += `<text x="${X(objCx)}" y="${objYTop + objH/2 + 5}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${m1Disp} kg</text>`;
      svg += `<text x="${X(objCx)}" y="${objYTop - 8}" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3" font-size="9" font-style="normal">1</tspan></text>`;

      svg += `<rect x="${X(hangX) - hangW/2}" y="${hangYTop}" width="${hangW}" height="${hangH}" rx="5" fill="#ffffff" stroke="#000" stroke-width="2.1"/>`;
      svg += `<text x="${X(hangX)}" y="${hangYTop + hangH/2 + 5}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" text-anchor="middle">${m2Disp} kg</text>`;
      svg += `<text x="${X(hangX)}" y="${hangYTop + hangH + 15}" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3" font-size="9" font-style="normal">2</tspan></text>`;

      if (p.mu > 0) {
        svg += `<text x="${X(148)}" y="${yTable + tableH + 20}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" text-anchor="middle"><tspan font-style="italic">μ</tspan> = ${muDisp}</text>`;
      }

      svg += arrow(objCx - 20, 34, objCx + 26, 34, "#111827", 1.7, false);
      svg += `<text x="${X(objCx + 3)}" y="26" font-family="Times New Roman, Georgia, serif" font-size="11.5" font-weight="bold" text-anchor="middle">motion</text>`;
    }

    svg += `</svg>`;
    return svg;
  }

  function drawFBDsSVG(p) {
    const W = 470, H = 240;
    const flipped = !!p.flipped;
    const X = (x) => flipped ? (W - x) : x;
    const anc = (a) => (!flipped || a === "middle") ? a : (a === "start" ? "end" : "start");
    const arrow = makeArrowFn(X);

    function fLabel(x, y, main, sub, color, align, italic = true) {
      const subHtml = sub ? `<tspan dy="3" font-size="9" font-style="normal">${sub}</tspan>` : "";
      return `<text x="${X(x).toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" font-style="${italic ? "italic" : "normal"}" fill="${color}" text-anchor="${anc(align)}">${main}${subHtml}</text>`;
    }

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="max-width:100%; height:auto;" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<line x1="${W/2}" y1="10" x2="${W/2}" y2="${H - 10}" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="4,4"/>`;

    const cx1 = 118, cx2 = 352, cy = 120;
    const bw = 42, bh = 32;

    if (p.setup === "atwood") {
      svg += `<text x="${X(cx1)}" y="20" font-family="-apple-system, Arial, sans-serif" font-size="11.5" font-weight="bold" fill="#334155" text-anchor="middle">FBD: Mass A (m₁)</text>`;
      svg += `<text x="${X(cx2)}" y="20" font-family="-apple-system, Arial, sans-serif" font-size="11.5" font-weight="bold" fill="#334155" text-anchor="middle">FBD: Mass B (m₂)</text>`;

      const refF = Math.max(p.Fg1, p.Fg2, p.FT, 1e-6);
      const lenT = scaleForceLen(p.FT, refF, 24, 38, 56);
      const lenG1 = scaleForceLen(p.Fg1, refF, 24, 38, 56);
      const lenG2 = scaleForceLen(p.Fg2, refF, 24, 38, 56);

      svg += `<rect x="${X(cx1) - bw/2}" y="${cy - bh/2}" width="${bw}" height="${bh}" rx="4" fill="#ffffff" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(cx1)}" y="${cy + 4}" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3" font-size="9" font-style="normal">1</tspan></text>`;

      svg += arrow(cx1, cy - bh/2, cx1, cy - bh/2 - lenT, "#1d4ed8", 2.0, false);
      svg += fLabel(cx1 + 8, cy - bh/2 - Math.max(20, lenT * 0.65), "F", "T", "#1d4ed8", "start");
      svg += arrow(cx1, cy + bh/2, cx1, cy + bh/2 + lenG1, "#000", 1.9, false);
      svg += fLabel(cx1 + 8, cy + bh/2 + Math.max(22, lenG1 - 6), "F", "g1", "#000", "start");

      svg += `<rect x="${X(cx2) - bw/2}" y="${cy - bh/2}" width="${bw}" height="${bh}" rx="4" fill="#ffffff" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(cx2)}" y="${cy + 4}" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3" font-size="9" font-style="normal">2</tspan></text>`;

      svg += arrow(cx2, cy - bh/2, cx2, cy - bh/2 - lenT, "#1d4ed8", 2.0, false);
      svg += fLabel(cx2 + 8, cy - bh/2 - Math.max(20, lenT * 0.65), "F", "T", "#1d4ed8", "start");
      svg += arrow(cx2, cy + bh/2, cx2, cy + bh/2 + lenG2, "#000", 1.9, false);
      svg += fLabel(cx2 + 8, cy + bh/2 + Math.max(22, lenG2 - 6), "F", "g2", "#000", "start");

      const m1Down = (p.heavier === "m1");
      svg += arrow(cx1 - bw/2 - 20, m1Down ? cy - 22 : cy + 22, cx1 - bw/2 - 20, m1Down ? cy + 22 : cy - 22, "#15803d", 1.7, false);
      svg += fLabel(cx1 - bw/2 - 27, cy + 4, "a", "", "#15803d", "end");
      svg += arrow(cx2 + bw/2 + 20, m1Down ? cy + 22 : cy - 22, cx2 + bw/2 + 20, m1Down ? cy - 22 : cy + 22, "#15803d", 1.7, false);
      svg += fLabel(cx2 + bw/2 + 27, cy + 4, "a", "", "#15803d", "start");
    } else {
      const tableLbl = (p.surfaceMode === "cart") ? "FBD: Cart (m₁)" : "FBD: Block (m₁)";
      svg += `<text x="${X(cx1)}" y="20" font-family="-apple-system, Arial, sans-serif" font-size="11.5" font-weight="bold" fill="#334155" text-anchor="middle">${tableLbl}</text>`;
      svg += `<text x="${X(cx2)}" y="20" font-family="-apple-system, Arial, sans-serif" font-size="11.5" font-weight="bold" fill="#334155" text-anchor="middle">FBD: Hanging Mass (m₂)</text>`;

      const refString = Math.max(p.Fg2, Math.abs(p.FT), p.Ff1, 1e-6);
      const lenT  = scaleForceLen(Math.abs(p.FT), refString, 24, 38, 54);
      const lenG2 = scaleForceLen(p.Fg2, refString, 24, 38, 54);
      const lenF1 = scaleForceLen(p.Ff1, refString, 24, 38, 54);
      const lenVert1 = scaleForceLen(p.Fg1, Math.max(p.Fg1, p.Fg2, 1e-6), 28, 42, 54);

      svg += `<rect x="${X(cx1) - bw/2}" y="${cy - bh/2}" width="${bw}" height="${bh}" rx="3" fill="#ffffff" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(cx1)}" y="${cy + 4}" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3" font-size="9" font-style="normal">1</tspan></text>`;

      svg += arrow(cx1, cy - bh/2, cx1, cy - bh/2 - lenVert1, "#000", 1.9, false);
      svg += fLabel(cx1 + 7, cy - bh/2 - Math.max(20, lenVert1 * 0.70), "F", "N1", "#000", "start");
      svg += arrow(cx1, cy + bh/2, cx1, cy + bh/2 + lenVert1, "#000", 1.9, false);
      svg += fLabel(cx1 + 7, cy + bh/2 + Math.max(22, lenVert1 - 6), "F", "g1", "#000", "start");

      svg += arrow(cx1 + bw/2, cy, cx1 + bw/2 + lenT, cy, "#1d4ed8", 2.0, false);
      svg += fLabel(cx1 + bw/2 + lenT * 0.52, cy - 9, "F", "T", "#1d4ed8", "middle");

      if (p.mu > 0) {
        const leftEdge1 = cx1 - bw/2;
        svg += arrow(leftEdge1, cy, leftEdge1 - lenF1, cy, "#b91c1c", 1.9, false);
        svg += fLabel(leftEdge1 - lenF1 * 0.54, cy - 9, "F", "f1", "#b91c1c", "middle");
      }

      svg += `<rect x="${X(cx2) - bw/2}" y="${cy - bh/2}" width="${bw}" height="${bh}" rx="4" fill="#ffffff" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(cx2)}" y="${cy + 4}" font-family="Times New Roman, Georgia, serif" font-size="13" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3" font-size="9" font-style="normal">2</tspan></text>`;

      svg += arrow(cx2, cy - bh/2, cx2, cy - bh/2 - lenT, "#1d4ed8", 2.0, false);
      svg += fLabel(cx2 + 8, cy - bh/2 - Math.max(20, lenT * 0.65), "F", "T", "#1d4ed8", "start");
      svg += arrow(cx2, cy + bh/2, cx2, cy + bh/2 + lenG2, "#000", 1.9, false);
      svg += fLabel(cx2 + 8, cy + bh/2 + Math.max(22, lenG2 - 6), "F", "g2", "#000", "start");

      svg += arrow(cx1 - 24, H - 22, cx1 + 26, H - 22, "#15803d", 1.7, false);
      svg += fLabel(cx1 + 32, H - 18, "a", "", "#15803d", "start");
      svg += arrow(cx2 + bw/2 + 22, cy - 22, cx2 + bw/2 + 22, cy + 22, "#15803d", 1.7, false);
      svg += fLabel(cx2 + bw/2 + 29, cy + 4, "a", "", "#15803d", "start");
    }

    svg += `</svg>`;
    return svg;
  }

  function computeSystem(p) {
    p.Fg1 = p.m1 * g;
    p.Fg2 = p.m2 * g;
    p.mTotal = p.m1 + p.m2;
    p.validMotion = true;

    if (p.setup === "atwood") {
      p.FN1 = 0; p.Ff1 = 0;
      if (p.m1 > p.m2) {
        p.heavier = "m1";
        p.Fnet = p.Fg1 - p.Fg2;
        p.a = p.Fnet / p.mTotal;
        p.FT = p.Fg2 + p.m2 * p.a;
      } else {
        p.heavier = "m2";
        p.Fnet = p.Fg2 - p.Fg1;
        p.a = p.Fnet / p.mTotal;
        p.FT = p.Fg1 + p.m1 * p.a;
      }
    } else {
      p.FN1 = p.Fg1;
      p.Ff1 = (p.mu > 0) ? p.mu * p.FN1 : 0;
      p.Fnet = p.Fg2 - p.Ff1;
      p.a = p.Fnet / p.mTotal;
      p.FT = p.Fg2 - p.m2 * p.a;
    }

    if (p.Fnet <= 0 || p.a < 0.45) p.validMotion = false;

    if (p.kinTarget !== "none" && p.validMotion) {
      const kg = p.kinGiven;
      if (p.kinTarget === "findV2") {
        p.v2 = (kg === "v1_t") ? (p.v1 + p.a * p.t) : Math.sqrt(p.v1 * p.v1 + 2 * p.a * p.d);
      } else if (p.kinTarget === "findV1") {
        if (kg === "v2_t") p.v1 = p.v2 - p.a * p.t;
        else if (kg === "v2_d") p.v1 = Math.sqrt(Math.max(0, p.v2 * p.v2 - 2 * p.a * p.d));
        else p.v1 = (p.d - 0.5 * p.a * p.t * p.t) / p.t;
      } else if (p.kinTarget === "findDist") {
        if (kg === "v1_t") p.d = p.v1 * p.t + 0.5 * p.a * p.t * p.t;
        else if (kg === "v1_v2") p.d = (p.v2 * p.v2 - p.v1 * p.v1) / (2 * p.a);
        else p.d = p.v2 * p.t - 0.5 * p.a * p.t * p.t;
      } else if (p.kinTarget === "findTime") {
        p.t = (kg === "v1_v2")
          ? (p.v2 - p.v1) / p.a
          : (p.v1 === 0 ? Math.sqrt((2 * p.d) / p.a) : (-p.v1 + Math.sqrt(p.v1 * p.v1 + 2 * p.a * p.d)) / p.a);
      }
    }
    return p;
  }

  function buildSolutionHtml(p) {
    const sf = p.sigFigs;
    const m1Str = K.formatSigFigs(p.m1, sf), m2Str = K.formatSigFigs(p.m2, sf);
    const m1Tex = K.texSigFigs(p.m1, sf), m2Tex = K.texSigFigs(p.m2, sf);
    const mTotStr = fmtExactSum(p.m1, p.m2);
    const fg1Mid = K.fmtMid(p.Fg1), fg2Mid = K.fmtMid(p.Fg2), ff1Mid = K.fmtMid(p.Ff1);
    const fnetMid = K.fmtMid(p.Fnet);
    const aMid = K.fmtMid(p.a), aStr = K.formatSigFigs(p.a, sf), aTex = K.texSigFigs(p.a, sf);
    const ftMid = K.fmtMid(p.FT), ftStr = K.formatSigFigs(p.FT, sf), ftTex = K.texSigFigs(p.FT, sf);

    let tableRows = (p.setup === "atwood")
      ? `<tr><td>Mass A (m<sub>1</sub>):</td><td>${m1Str} kg</td></tr><tr><td>Mass B (m<sub>2</sub>):</td><td>${m2Str} kg</td></tr><tr><td>Heavier Mass:</td><td>${p.heavier === "m1" ? "m₁ (moves down)" : "m₂ (moves down)"}</td></tr>`
      : `<tr><td>Table Mass (m<sub>1</sub>):</td><td>${m1Str} kg</td></tr><tr><td>Hanging Mass (m<sub>2</sub>):</td><td>${m2Str} kg</td></tr><tr><td>Table Friction (&mu;):</td><td>${p.mu > 0 ? K.formatSigFigs(p.mu, sf) : "0 (frictionless)"}</td></tr>`;

    if (p.kinTarget !== "none") {
      const kg = p.kinGiven;
      if (kg.includes("v1")) tableRows += `<tr><td>Initial Speed (v<sub>1</sub>):</td><td>${p.v1 === 0 ? "0 m/s (rest)" : K.formatSigFigs(p.v1, sf) + " m/s"}</td></tr>`;
      if (kg.includes("v2")) tableRows += `<tr><td>Final Speed (v<sub>2</sub>):</td><td>${K.formatSigFigs(p.v2, sf)} m/s</td></tr>`;
      if (kg.includes("d"))  tableRows += `<tr><td>Distance (d):</td><td>${K.formatSigFigs(p.d, sf)} m</td></tr>`;
      if (kg.includes("t"))  tableRows += `<tr><td>Time (t):</td><td>${K.formatSigFigs(p.t, sf)} s</td></tr>`;
    }
    tableRows += `<tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;

    let mathHtml = `<div class="part-heading">Part (a) &mdash; Acceleration of the System</div>`;

    if (p.setup === "atwood") {
      const bigSym = (p.heavier === "m1") ? "F_{g1}" : "F_{g2}";
      const smlSym = (p.heavier === "m1") ? "F_{g2}" : "F_{g1}";
      const bigNum = (p.heavier === "m1") ? fg1Mid : fg2Mid;
      const smlNum = (p.heavier === "m1") ? fg2Mid : fg1Mid;

      const upIdx = (p.heavier === "m1") ? "2" : "1";
      const upMass = (p.heavier === "m1") ? "m_2" : "m_1";
      const upMassVal = (p.heavier === "m1") ? p.m2 : p.m1;
      const upMassTex = (p.heavier === "m1") ? m2Tex : m1Tex;
      const upFgSym = (p.heavier === "m1") ? "F_{g2}" : "F_{g1}";
      const upFgMid = (p.heavier === "m1") ? fg2Mid : fg1Mid;
      const upNetMid = K.fmtMid(upMassVal * p.a);

      mathHtml += `
        <div class="step-box"><strong>Step 1 — Gravitational Force on Each Hanging Mass:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{g1} = m_1 g = (${m1Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right) = ${fg1Mid}\\text{ N}`)}</span>
            <span class="math-line">${K.tex(`F_{g2} = m_2 g = (${m2Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right) = ${fg2Mid}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — System Net Force &amp; Acceleration (${K.tex("m_{\\text{total}} = m_1 + m_2")}):</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = ${bigSym} - ${smlSym} = ${bigNum}\\text{ N} - ${smlNum}\\text{ N} = ${fnetMid}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`a = \\frac{F_{\\text{net}}}{m_{\\text{total}}} = \\frac{${fnetMid}\\text{ N}}{${m1Tex}\\text{ kg} + ${m2Tex}\\text{ kg}} = \\frac{${fnetMid}\\text{ N}}{${mTotStr}\\text{ kg}} = ${aMid}\\frac{\\text{m}}{\\text{s}^2} \\approx ${aTex}\\frac{\\text{m}}{\\text{s}^2}`)}</span>
          </div>
        </div>
        <div class="final-box">Acceleration (a) = ${aStr} m/s&sup2;</div>
        <div class="extension-divider"></div>
        <div class="part-heading">Part (b) &mdash; Tension in the String (${K.tex("F_T")})</div>
        <div class="step-box"><strong>Isolate the Lighter Mass (${K.tex(upMass)}) &mdash; Accelerating Upward:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net},${upIdx}} = ${upMass} a = (${upMassTex}\\text{ kg})\\left(${aMid}\\frac{\\text{m}}{\\text{s}^2}\\right) = ${upNetMid}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{net},${upIdx}} = F_{\\text{larger}} - F_{\\text{smaller}} = F_T - ${upFgSym}`)}</span>
            <span class="math-line math-gap">${K.tex(`${upNetMid}\\text{ N} = F_T - ${upFgMid}\\text{ N} \\implies F_T = ${ftMid}\\text{ N} \\approx ${ftTex}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="final-box">Tension (F<sub>T</sub>) = ${ftStr} N</div>
      `;
    } else {
      const muTex = K.texSigFigs(p.mu, sf);
      const oppSym = p.mu > 0 ? ` - F_{f1}` : ``;
      const oppNum = p.mu > 0 ? ` - ${ff1Mid}\\text{ N}` : ``;
      const fnet2Mid = K.fmtMid(p.m2 * p.a);

      mathHtml += `
        <div class="step-box"><strong>Step 1 — Weight of Hanging Mass (${K.tex("m_2")})${p.mu > 0 ? ` &amp; Friction on Table Mass (${K.tex("m_1")})` : ""}:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{g2} = m_2 g = (${m2Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right) = ${fg2Mid}\\text{ N}`)}</span>
            ${p.mu > 0 ? `<span class="math-line math-gap">${K.tex(`F_{N1} = F_{g1} = m_1 g = (${m1Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right) = ${fg1Mid}\\text{ N}`)}</span>
            <span class="math-line">${K.tex(`F_{f1} = \\mu F_{N1} = (${muTex})(${fg1Mid}\\text{ N}) = ${ff1Mid}\\text{ N}`)}</span>` : ""}
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — System Net Force &amp; Acceleration (${K.tex("m_{\\text{total}} = m_1 + m_2")}):</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = ${p.mu > 0 ? "F_{\\text{larger}} - F_{\\text{smaller}}" : "F_{g2}"}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{net}} = F_{g2}${oppSym} = ${fg2Mid}\\text{ N}${oppNum} = ${fnetMid}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`a = \\frac{F_{\\text{net}}}{m_{\\text{total}}} = \\frac{${fnetMid}\\text{ N}}{${m1Tex}\\text{ kg} + ${m2Tex}\\text{ kg}} = \\frac{${fnetMid}\\text{ N}}{${mTotStr}\\text{ kg}} = ${aMid}\\frac{\\text{m}}{\\text{s}^2} \\approx ${aTex}\\frac{\\text{m}}{\\text{s}^2}`)}</span>
          </div>
        </div>
        <div class="final-box">Acceleration (a) = ${aStr} m/s&sup2;</div>
        <div class="extension-divider"></div>
        <div class="part-heading">Part (b) &mdash; Tension in the String (${K.tex("F_T")})</div>
        <div class="step-box"><strong>Isolate Hanging Mass (${K.tex("m_2")}) &mdash; Accelerating Downward:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net},2} = m_2 a = (${m2Tex}\\text{ kg})\\left(${aMid}\\frac{\\text{m}}{\\text{s}^2}\\right) = ${fnet2Mid}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{net},2} = F_{\\text{larger}} - F_{\\text{smaller}} = F_{g2} - F_T`)}</span>
            <span class="math-line math-gap">${K.tex(`${fnet2Mid}\\text{ N} = ${fg2Mid}\\text{ N} - F_T \\implies F_T = ${ftMid}\\text{ N} \\approx ${ftTex}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="final-box">Tension (F<sub>T</sub>) = ${ftStr} N</div>
      `;
    }

    if (p.kinTarget !== "none") {
      const kg = p.kinGiven;
      const aKin = aStr;
      const v1Str = K.formatSigFigs(p.v1, sf), v1Tex = K.texSigFigs(p.v1, sf);
      const v2Str = K.formatSigFigs(p.v2, sf), v2Tex = K.texSigFigs(p.v2, sf);
      const dStr  = K.formatSigFigs(p.d, sf),  dTex  = K.texSigFigs(p.d, sf);
      const tStr  = K.formatSigFigs(p.t, sf),  tTex  = K.texSigFigs(p.t, sf);

      let kinBody = "", kinBox = "";
      if (p.kinTarget === "findV2") {
        const v2Mid = K.fmtMid(p.v2);
        kinBody = (kg === "v1_t")
          ? `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`v_2 = v_1 + a t = ${v1Tex}\\text{ m/s} + (${aMid}\\text{ m/s}^2)(${tTex}\\text{ s}) = ${v2Mid}\\text{ m/s} \\approx ${v2Tex}\\text{ m/s}`)}</div>`
          : `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ?</span></div><div class="math-callout">${K.tex(`v_2 = \\sqrt{v_1^2 + 2 a d} = \\sqrt{(${v1Tex}\\text{ m/s})^2 + 2(${aMid}\\text{ m/s}^2)(${dTex}\\text{ m})} = ${v2Mid}\\text{ m/s} \\approx ${v2Tex}\\text{ m/s}`)}</div>`;
        kinBox = `Final Speed (v<sub>2</sub>) = ${v2Str} m/s`;
      } else if (p.kinTarget === "findV1") {
        const v1Mid = K.fmtMid(p.v1);
        if (kg === "v2_t") {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`v_1 = v_2 - a t = ${v2Tex}\\text{ m/s} - (${aMid}\\text{ m/s}^2)(${tTex}\\text{ s}) = ${v1Mid}\\text{ m/s} \\approx ${v1Tex}\\text{ m/s}`)}</div>`;
        } else if (kg === "v2_d") {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ?</span></div><div class="math-callout">${K.tex(`v_1 = \\sqrt{v_2^2 - 2 a d} = \\sqrt{(${v2Tex}\\text{ m/s})^2 - 2(${aMid}\\text{ m/s}^2)(${dTex}\\text{ m})} = ${v1Mid}\\text{ m/s} \\approx ${v1Tex}\\text{ m/s}`)}</div>`;
        } else {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`v_1 = \\frac{d - \\frac{1}{2} a t^2}{t} = \\frac{${dTex}\\text{ m} - \\frac{1}{2}(${aMid}\\text{ m/s}^2)(${tTex}\\text{ s})^2}{${tTex}\\text{ s}} = ${v1Mid}\\text{ m/s} \\approx ${v1Tex}\\text{ m/s}`)}</div>`;
        }
        kinBox = `Initial Speed (v<sub>1</sub>) = ${v1Str} m/s`;
      } else if (p.kinTarget === "findDist") {
        const dMid = K.fmtMid(p.d);
        if (kg === "v1_t") {
          kinBody = `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`d = v_1 t + \\frac{1}{2} a t^2 = (${v1Tex}\\text{ m/s})(${tTex}\\text{ s}) + \\frac{1}{2}(${aMid}\\text{ m/s}^2)(${tTex}\\text{ s})^2 = ${dMid}\\text{ m} \\approx ${dTex}\\text{ m}`)}</div>`;
        } else if (kg === "v1_v2") {
          kinBody = `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ?</span></div><div class="math-callout">${K.tex(`d = \\frac{v_2^2 - v_1^2}{2 a} = \\frac{(${v2Tex}\\text{ m/s})^2 - (${v1Tex}\\text{ m/s})^2}{2(${aMid}\\text{ m/s}^2)} = ${dMid}\\text{ m} \\approx ${dTex}\\text{ m}`)}</div>`;
        } else {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`d = v_2 t - \\frac{1}{2} a t^2 = (${v2Tex}\\text{ m/s})(${tTex}\\text{ s}) - \\frac{1}{2}(${aMid}\\text{ m/s}^2)(${tTex}\\text{ s})^2 = ${dMid}\\text{ m} \\approx ${dTex}\\text{ m}`)}</div>`;
        }
        kinBox = `Distance Moved (d) = ${dStr} m`;
      } else {
        const tMid = K.fmtMid(p.t);
        kinBody = (kg === "v1_v2")
          ? `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ?</span></div><div class="math-callout">${K.tex(`t = \\frac{v_2 - v_1}{a} = \\frac{${v2Tex}\\text{ m/s} - ${v1Tex}\\text{ m/s}}{${aMid}\\text{ m/s}^2} = ${tMid}\\text{ s} \\approx ${tTex}\\text{ s}`)}</div>`
          : `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ?</span></div><div class="math-callout">${p.v1 === 0 ? K.tex(`d = \\frac{1}{2} a t^2 \\implies t = \\sqrt{\\frac{2d}{a}} = \\sqrt{\\frac{2(${dTex}\\text{ m})}{${aMid}\\text{ m/s}^2}} = ${tMid}\\text{ s} \\approx ${tTex}\\text{ s}`) : K.tex(`t = \\frac{-v_1 + \\sqrt{v_1^2 + 2 a d}}{a} = ${tMid}\\text{ s} \\approx ${tTex}\\text{ s}`)}</div>`;
        kinBox = `Time Required (t) = ${tStr} s`;
      }

      mathHtml += `
        <div class="extension-divider"></div>
        <div class="part-heading">Part (c) &mdash; Kinematics Extension</div>
        <div class="step-box">${kinBody}</div>
        <div class="final-box">${kinBox}</div>
      `;
    }

    return `
      <div class="diagram-summary-row">
        <div class="panel">
          <span class="panel-label">Free-Body Diagrams</span>
          <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawFBDsSVG(p)}</div>
        </div>
        <div class="panel">
          <span class="panel-label">Given &amp; Identified Quantities</span>
          <table class="data-table">${tableRows}</table>
        </div>
      </div>
      <div>${mathHtml}</div>
    `;
  }

  function buildPrompt(p) {
    const sf = p.sigFigs;
    const m1Str = `${K.formatSigFigs(p.m1, sf)} kg`;
    const m2Str = `${K.formatSigFigs(p.m2, sf)} kg`;
    const muStr = K.formatSigFigs(p.mu, sf);

    let base = "";
    if (p.setup === "atwood") {
      base = `A frictionless Atwood machine is set up with two hanging masses, A (${m1Str}) and B (${m2Str}), as shown. Calculate (a) the magnitude of the acceleration of the system and (b) the tension in the string.`;
    } else {
      const objWord = (p.surfaceMode === "cart") ? "dynamics cart" : "block";
      const fricWord = (p.mu > 0)
        ? `The coefficient of kinetic friction between the ${objWord} and the table is ${muStr}.`
        : `Friction and air resistance are negligible as the ${objWord} moves across the table.`;
      base = `A ${objWord} with a mass of ${m1Str} (m₁) is attached to a ${m2Str} hanging mass (m₂) using a light string running over a frictionless pulley, as shown. ${fricWord} Calculate (a) the acceleration of the system and (b) the tension in the string.`;
    }

    if (p.kinTarget !== "none") {
      const kg = p.kinGiven;
      const v1Str = K.formatSigFigs(p.v1, sf);
      const v2Str = K.formatSigFigs(p.v2, sf);
      const dStr  = K.formatSigFigs(p.d, sf);
      const tStr  = K.formatSigFigs(p.t, sf);
      if (p.kinTarget === "findV2") {
        const v1Part = (p.v1 === 0) ? "Starting from rest" : `Starting at ${v1Str} m/s`;
        base += (kg === "v1_t") ? ` (c) ${v1Part}, what is the speed of the masses after ${tStr} s?` : ` (c) ${v1Part}, what is the speed of the masses after moving ${dStr} m?`;
      } else if (p.kinTarget === "findV1") {
        if (kg === "v2_t") base += ` (c) If the masses reach ${v2Str} m/s after ${tStr} s, what was their initial speed?`;
        else if (kg === "v2_d") base += ` (c) If the masses reach ${v2Str} m/s after moving ${dStr} m, what was their initial speed?`;
        else base += ` (c) If the masses move ${dStr} m in ${tStr} s, what was their initial speed?`;
      } else if (p.kinTarget === "findDist") {
        if (kg === "v1_t") base += ` (c) Starting ${p.v1 === 0 ? "from rest" : "at " + v1Str + " m/s"}, how far do the masses move in ${tStr} s?`;
        else if (kg === "v1_v2") base += ` (c) How far do the masses move while accelerating ${p.v1 === 0 ? "from rest" : "from " + v1Str + " m/s"} to ${v2Str} m/s?`;
        else base += ` (c) If the masses reach ${v2Str} m/s after ${tStr} s, how far do they move?`;
      } else {
        const v1Part = (p.v1 === 0) ? "from rest" : `from ${v1Str} m/s`;
        base += (kg === "v1_v2") ? ` (c) How long does it take the masses to accelerate ${v1Part} to ${v2Str} m/s?` : ` (c) Starting ${v1Part}, how long does it take the masses to move ${dStr} m?`;
      }
    }
    return base;
  }

  function createProblem(setup, surfaceMode, kinTarget, kinGiven) {
    const sf = K.pickRand([2, 3, 3]);
    const p = { setup, surfaceMode, kinTarget, kinGiven, mu: 0, sigFigs: sf, flipped: Math.random() < 0.35 };

    if (setup === "atwood") {
      const mBig = snapGen(K.randBetween(4.5, 12.0), sf);
      const mSmall = snapGen(K.randBetween(2.0, mBig * 0.72), sf);
      if (Math.random() < 0.55) { p.m1 = mBig; p.m2 = mSmall; }
      else { p.m1 = mSmall; p.m2 = mBig; }
    } else {
      p.m1 = snapGen(K.randBetween(10.0, 36.0), sf);
      if (surfaceMode === "blockFriction") {
        p.mu = snapGen(K.randBetween(0.11, 0.30), sf);
        const m2Min = p.mu * p.m1 + 2.2;
        p.m2 = snapGen(K.randBetween(m2Min * 1.15, m2Min * 2.1), sf);
      } else {
        p.mu = 0;
        p.m2 = snapGen(K.randBetween(3.5, 14.0), sf);
      }
    }

    computeSystem(p);

    if (kinTarget !== "none") {
      const trueA = Math.max(0.5, p.a);
      if (kinTarget === "findV2") {
        p.v1 = (Math.random() < 0.65) ? 0 : snapGen(K.randBetween(1.0, 3.2), sf);
        if (kinGiven === "v1_t") p.t = snapGen(K.randBetween(1.8, 4.5), sf);
        else p.d = snapGen(K.randBetween(1.8, 9.0), sf);
      } else if (kinTarget === "findV1") {
        const v1True = K.randBetween(1.2, 3.8);
        if (kinGiven === "v2_t") { p.t = snapGen(K.randBetween(1.5, 3.8), sf); p.v2 = snapGen(v1True + trueA * p.t, sf); }
        else if (kinGiven === "v2_d") { p.d = snapGen(K.randBetween(2.0, 8.0), sf); p.v2 = snapGen(Math.sqrt(v1True * v1True + 2 * trueA * p.d), sf); }
        else { p.t = snapGen(K.randBetween(1.5, 3.8), sf); p.d = snapGen(v1True * p.t + 0.5 * trueA * p.t * p.t, sf); }
      } else if (kinTarget === "findDist") {
        p.v1 = (Math.random() < 0.65) ? 0 : snapGen(K.randBetween(1.0, 3.0), sf);
        if (kinGiven === "v1_t") p.t = snapGen(K.randBetween(1.5, 4.0), sf);
        else if (kinGiven === "v1_v2") p.v2 = snapGen(p.v1 + K.randBetween(3.0, 9.5), sf);
        else { const v1True = K.randBetween(1.0, 3.0); p.t = snapGen(K.randBetween(1.5, 3.8), sf); p.v2 = snapGen(v1True + trueA * p.t, sf); }
      } else {
        p.v1 = (Math.random() < 0.7) ? 0 : snapGen(K.randBetween(1.0, 2.8), sf);
        if (kinGiven === "v1_v2") p.v2 = snapGen(p.v1 + K.randBetween(3.0, 9.5), sf);
        else p.d = snapGen(K.randBetween(2.0, 9.0), sf);
      }
      computeSystem(p);
    }

    const targets = [
      { id: "a", label: "(a) Acceleration (a)", expected: p.a, unit: "m/s²", hasDirection: false, sigFigs: sf },
      { id: "FT", label: "(b) Tension (F_T)", expected: p.FT, unit: "N", hasDirection: false, sigFigs: sf }
    ];
    if (kinTarget === "findV2") targets.push({ id: "kin", label: "(c) Final Speed (v₂)", expected: p.v2, unit: "m/s", hasDirection: false, sigFigs: sf });
    else if (kinTarget === "findV1") targets.push({ id: "kin", label: "(c) Initial Speed (v₁)", expected: p.v1, unit: "m/s", hasDirection: false, sigFigs: sf });
    else if (kinTarget === "findDist") targets.push({ id: "kin", label: "(c) Distance (d)", expected: p.d, unit: "m", hasDirection: false, sigFigs: sf });
    else if (kinTarget === "findTime") targets.push({ id: "kin", label: "(c) Time (t)", expected: p.t, unit: "s", hasDirection: false, sigFigs: sf });

    let hint1 = "", hint2 = "";
    if (setup === "atwood") {
      hint1 = `Find both weights first (${K.tex("F_{g1} = m_1 g")} and ${K.tex("F_{g2} = m_2 g")}). Because they pull on opposite sides of the pulley, ${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}.`;
      hint2 = `Divide ${K.tex("F_{\\text{net}}")} by the total mass ${K.tex("(m_1 + m_2)")} to find ${K.tex("a")}. For (b), isolate the <strong>lighter</strong> mass (accelerating upward): ${K.tex("F_T - F_{g,\\text{lighter}} = m_{\\text{lighter}} a")}.`;
    } else {
      hint1 = `Only the hanging weight ${K.tex("F_{g2} = m_2 g")} pulls the system along the string${p.mu > 0 ? `, opposed by table friction ${K.tex("F_{f1} = \\mu m_1 g")}` : " (and table friction is 0 N)"}. Remember total accelerating mass is ${K.tex("m_1 + m_2")}.`;
      hint2 = `Find ${K.tex(`a = \\frac{F_{g2}${p.mu > 0 ? " - F_{f1}" : ""}}{m_1 + m_2}`)}. For (b), isolate the hanging mass ${K.tex("m_2")} (accelerating downward): ${K.tex("F_{g2} - F_T = m_2 a")}.`;
    }

    return {
      subtypeKey: `${setup}:${surfaceMode}:${kinTarget}:${kinGiven}`,
      prompt: buildPrompt(p),
      sigFigs: sf,
      svgQuestion: drawQuestionSVG(p),
      targets,
      hints: [hint1, hint2],
      diagnose(inputs) {
        const tolA = Math.max(p.a * 0.03, 0.02);
        const tolFT = Math.max(p.FT * 0.03, 0.1);
        const aOk = Math.abs(inputs.a.val - p.a) <= tolA;
        const ftOk = Math.abs(inputs.FT.val - p.FT) <= tolFT;

        if (!aOk) {
          const onlyM1 = p.Fnet / p.m1, onlyM2 = p.Fnet / p.m2;
          if (Math.abs(inputs.a.val - onlyM1) <= Math.max(onlyM1 * 0.03, 0.04) || Math.abs(inputs.a.val - onlyM2) <= Math.max(onlyM2 * 0.03, 0.04)) {
            return "Check part (a): Both masses accelerate together, so divide F_net by the total mass (m₁ + m₂)!";
          }
          if (setup === "atwood") {
            const wrongAdd = (p.Fg1 + p.Fg2) / p.mTotal;
            if (Math.abs(inputs.a.val - wrongAdd) <= 0.08) {
              return "Check part (a): The two hanging masses pull in opposite directions, so subtract F_larger − F_smaller (don't add them)!";
            }
          } else if (p.mu > 0) {
            const forgotFric = p.Fg2 / p.mTotal;
            if (Math.abs(inputs.a.val - forgotFric) <= 0.06) {
              return "Check part (a): Don't forget kinetic friction F_f1 = μ m₁ g opposing the motion on the table!";
            }
          }
          return "Check part (a) first—your acceleration affects parts (b) and (c).";
        }

        if (!ftOk) {
          if (setup === "atwood") {
            const upMass = (p.heavier === "m1") ? p.m2 : p.m1;
            const upFg = upMass * g;
            if (Math.abs(inputs.FT.val - (upFg - upMass * p.a)) <= tolFT) {
              return "Part (a) is right! For part (b), the lighter mass accelerates UPWARD, so F_T must be larger than its weight (F_T = F_g + m a).";
            }
          } else {
            if (Math.abs(inputs.FT.val - (p.Fg2 + p.m2 * p.a)) <= tolFT) {
              return "Part (a) is right! For part (b), the hanging mass accelerates DOWNWARD, so its weight is larger than tension (F_T = F_g2 − m₂a).";
            }
          }
          return "Part (a) is right! Re-check part (b) by isolating one mass and writing F_net = F_larger − F_smaller.";
        }

        if (kinTarget !== "none") {
          return "Parts (a) and (b) are right! Double-check your kinematics calculation in part (c).";
        }
        return null;
      },
      solutionHtml: buildSolutionHtml(p)
    };
  }

  function genAtwood(opts) {
    if (opts && opts.subtypeKey) {
      const [s, sm, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, sm, kt, kg);
    }
    return createProblem("atwood", "cart", "none", "");
  }

  function genHalfFrictionless(opts) {
    if (opts && opts.subtypeKey) {
      const [s, sm, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, sm, kt, kg);
    }
    return createProblem("halfAtwood", K.pickRand(["cart", "blockFrictionless"]), "none", "");
  }

  function genHalfFriction(opts) {
    if (opts && opts.subtypeKey) {
      const [s, sm, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, sm, kt, kg);
    }
    return createProblem("halfAtwood", "blockFriction", "none", "");
  }

  function genAtwoodKinematics(opts) {
    if (opts && opts.subtypeKey) {
      const [s, sm, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, sm, kt, kg);
    }
    const setup = K.pickRand(["atwood", "halfAtwood"]);
    const sm = (setup === "atwood") ? "cart" : K.pickRand(["cart", "blockFrictionless", "blockFriction"]);
    const kinChoices = [
      ["findV2", "v1_t"],
      ["findV2", "v1_d"],
      ["findV1", "v2_t"],
      ["findDist", "v1_t"],
      ["findDist", "v1_v2"],
      ["findTime", "v1_v2"],
      ["findTime", "v1_d"]
    ];
    const [kt, kg] = K.pickRand(kinChoices);
    return createProblem(setup, sm, kt, kg);
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps06-atwood",
    setCode: "ps06",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 06: Atwood & Half-Atwood",
    topics: [
      { id: "atwood-machine", label: "Atwood Machine", targetCount: 2, generate: genAtwood },
      { id: "half-atwood-frictionless", label: "Half-Atwood (Frictionless)", targetCount: 2, generate: genHalfFrictionless },
      { id: "half-atwood-friction", label: "Half-Atwood (With Friction)", targetCount: 2, generate: genHalfFriction },
      { id: "atwood-kinematics", label: "Pulley + Kinematics Extensions", targetCount: 2, generate: genAtwoodKinematics }
    ]
  });
})();
