(function () {
  const K = window.PhysicsKit;
  const g = 9.81;

  function roundToSig(val, sf) {
    if (val === 0) return 0;
    return Number(Number(val).toPrecision(sf));
  }

  function getMotionRotDir(p) {
    let unflippedDir = "CW";
    if (p.setup === "inclineHanging") {
      unflippedDir = (p.motionDir === "downIncline") ? "CCW" : "CW";
    } else {
      unflippedDir = "CW";
    }
    if (!p.flipped) return unflippedDir;
    return (unflippedDir === "CW") ? "CCW" : "CW";
  }

  function scaleForceLen(val, refVal, minL = 17, midL = 27, maxL = 40) {
    if (val <= 0 || refVal <= 0) return minL;
    const r = Math.min(1, val / refVal);
    if (r >= 0.5) {
      return midL + (maxL - midL) * ((r - 0.5) / 0.5);
    }
    return minL + (midL - minL) * Math.pow(r / 0.5, 0.65);
  }

  function drawPulleySVG(p, isFBD) {
    const sf = p.sigFigs;
    const W = isFBD ? 490 : 360;
    const H = isFBD ? 335 : 262;
    const flipped = !!p.flipped;
    const X = (x) => flipped ? (W - x) : x;
    const anc = (a) => {
      if (!flipped || a === "middle") return a;
      return (a === "start") ? "end" : "start";
    };

    function arrow(x1, y1, x2, y2, color, width, dashed) {
      const ax1 = X(x1), ax2 = X(x2);
      const dx = ax2 - ax1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return "";
      const maxHL = isFBD ? 9.0 : 7.5;
      const maxHW = isFBD ? 5.0 : 4.2;
      const hL = Math.min(maxHL, len * 0.52);
      const hW = Math.min(maxHW, len * 0.30);
      const vx = dx / len, vy = dy / len;
      const bx = ax2 - vx * (hL - 1), by = y2 - vy * (hL - 1);
      const px1 = ax2 - vx * hL - vy * hW, py1 = y2 - vy * hL + vx * hW;
      const px2 = ax2 - vx * hL + vy * hW, py2 = y2 - vy * hL - vx * hW;
      const dashAttr = dashed ? `stroke-dasharray="5,3.5"` : "";
      return `
        <line x1="${ax1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${color}" stroke-width="${width}" ${dashAttr}/>
        <polygon points="${ax2.toFixed(1)},${y2.toFixed(1)} ${px1.toFixed(1)},${py1.toFixed(1)} ${px2.toFixed(1)},${py2.toFixed(1)}" fill="${color}"/>
      `;
    }

    function pulleyCurvedArrow(cx, cy, rArc, startDeg, endDeg, rotLabel) {
      const toRad = (d) => (d * Math.PI) / 180;
      const sRad = toRad(startDeg), eRad = toRad(endDeg);
      const x1 = cx + rArc * Math.cos(sRad), y1 = cy + rArc * Math.sin(sRad);
      const x2 = cx + rArc * Math.cos(eRad), y2 = cy + rArc * Math.sin(eRad);

      const sweepUnflipped = (endDeg > startDeg) ? 1 : 0;
      const sweep = flipped ? (1 - sweepUnflipped) : sweepUnflipped;

      const ux = (endDeg > startDeg) ? -Math.sin(eRad) : Math.sin(eRad);
      const uy = (endDeg > startDeg) ? Math.cos(eRad) : -Math.cos(eRad);
      const rx = Math.cos(eRad), ry = Math.sin(eRad);

      const tipX = x2 + 5.5 * ux, tipY = y2 + 5.5 * uy;
      const backX = x2 - 4.0 * ux, backY = y2 - 4.0 * uy;
      const w1X = backX + 4.8 * rx, w1Y = backY + 4.8 * ry;
      const w2X = backX - 4.8 * rx, w2Y = backY - 4.8 * ry;

      const color = "#374151";
      return `
        <path d="M ${X(x1).toFixed(1)},${y1.toFixed(1)} A ${rArc},${rArc} 0 0,${sweep} ${X(x2).toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
        <polygon points="${X(tipX).toFixed(1)},${tipY.toFixed(1)} ${X(w1X).toFixed(1)},${w1Y.toFixed(1)} ${X(w2X).toFixed(1)},${w2Y.toFixed(1)}" fill="${color}"/>
        <text x="${X(cx).toFixed(1)}" y="${(cy - rArc - 7).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="${color}" text-anchor="middle">${rotLabel}</text>
      `;
    }

    function fLabel(x, y, main, sub, color, align, italic = true) {
      const fSize = isFBD ? 14 : 12.5;
      const subSize = isFBD ? 10 : 9;
      const subHtml = sub ? `<tspan dy="3.5" font-size="${subSize}" font-style="normal">${sub}</tspan>` : "";
      return `<text x="${X(x).toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${fSize}" font-weight="bold" font-style="${italic ? "italic" : "normal"}" fill="${color}" text-anchor="${anc(align)}">${main}${subHtml}</text>`;
    }

    const visDeg = isFBD ? Math.max(25, Math.min(42, p.theta)) : Math.max(24, Math.min(42, p.theta));
    const rad = (visDeg * Math.PI) / 180;
    const cosA = Math.cos(rad), sinA = Math.sin(rad);

    const refForce = Math.max(p.Fg1, p.Fg2, Math.abs(p.FT), 1e-6);
    const getLen = (forceVal) => scaleForceLen(forceVal, refForce, 24, 38, 56);

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="max-width:100%; height:auto;" xmlns="http://www.w3.org/2000/svg">`;

    if (p.setup === "inclineHanging") {
      const xA = isFBD ? 58 : 26;
      const yA = isFBD ? 300 : 225;
      const L = isFBD ? 315 : 235;
      const xB = xA + L * cosA;
      const yB = yA - L * sinA;

      const ux = cosA, uy = -sinA;
      const nx = -sinA, ny = -cosA;

      const bw1 = isFBD ? 60 : 54;
      const bh1 = isFBD ? 36 : 33;
      const hs1 = isFBD ? 24 : 22;
      const rP = isFBD ? 13.5 : 12;
      const dc = hs1 - rP;
      const xStr2 = xB + (isFBD ? 34 : 30);
      const px = xStr2 - rP;
      const py = yB - (dc + (px - xB) * sinA) / cosA;

      svg += `<polygon points="${X(xA)},${yA} ${X(xB).toFixed(1)},${yB.toFixed(1)} ${X(xB).toFixed(1)},${yA}" fill="#ffffff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>`;

      const arcR = isFBD ? 36 : 30;
      const arcX = xA + arcR * cosA, arcY = yA - arcR * sinA;
      svg += `<path d="M ${X(xA + arcR)},${yA} A ${arcR},${arcR} 0 0,${flipped ? 1 : 0} ${X(arcX).toFixed(1)},${arcY.toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;

      if (isFBD) {
        svg += `<text x="${X(xA + 43).toFixed(1)}" y="${yA - 8}" font-family="Times New Roman, Georgia, serif" font-size="14" font-style="italic" font-weight="bold" text-anchor="${anc("start")}">θ</text>`;
        svg += `<text x="${X(xA + 2).toFixed(1)}" y="${yA + 22}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="${anc("start")}"><tspan font-style="italic">θ</tspan> = ${K.formatSigFigs(p.theta, sf)}°</text>`;
      } else {
        svg += `<text x="${X(xA + 37).toFixed(1)}" y="${yA - 8}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="${anc("start")}">${K.formatSigFigs(p.theta, sf)}°</text>`;
      }

      const s1 = isFBD ? (0.61 * L) : (0.49 * L);
      const b1x = xA + s1 * ux, b1y = yA + s1 * uy;

      const hyTop = isFBD ? (yB + 52) : (yB + 42);
      const bw2 = isFBD ? 46 : 42;
      const bh2 = isFBD ? 40 : 36;

      svg += `<line x1="${X(xB).toFixed(1)}" y1="${yB.toFixed(1)}" x2="${X(px).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#000" stroke-width="2.4"/>`;

      const st1StartX = b1x + (bw1 / 2) * ux + hs1 * nx;
      const st1StartY = b1y + (bw1 / 2) * uy + hs1 * ny;
      const st1EndX = px + rP * nx;
      const st1EndY = py + rP * ny;
      svg += `<line x1="${X(st1StartX).toFixed(1)}" y1="${st1StartY.toFixed(1)}" x2="${X(st1EndX).toFixed(1)}" y2="${st1EndY.toFixed(1)}" stroke="#000" stroke-width="1.7"/>`;
      svg += `<line x1="${X(xStr2).toFixed(1)}" y1="${py.toFixed(1)}" x2="${X(xStr2).toFixed(1)}" y2="${hyTop.toFixed(1)}" stroke="#000" stroke-width="1.7"/>`;

      svg += `<circle cx="${X(px).toFixed(1)}" cy="${py.toFixed(1)}" r="${rP}" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      svg += `<circle cx="${X(px).toFixed(1)}" cy="${py.toFixed(1)}" r="2.6" fill="#000"/>`;

      const rot1 = flipped ? visDeg : -visDeg;
      svg += `<rect x="${-bw1/2}" y="${-bh1}" width="${bw1}" height="${bh1}" transform="translate(${X(b1x).toFixed(1)}, ${b1y.toFixed(1)}) rotate(${rot1})" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      const m1Cx = b1x + (bh1 / 2) * nx, m1Cy = b1y + (bh1 / 2) * ny;
      svg += `<text x="${X(m1Cx).toFixed(1)}" y="${(m1Cy + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 15 : 14}" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3.5" font-size="10" font-style="normal">1</tspan></text>`;

      svg += `<rect x="${(X(xStr2) - bw2/2).toFixed(1)}" y="${hyTop.toFixed(1)}" width="${bw2}" height="${bh2}" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      svg += `<text x="${X(xStr2).toFixed(1)}" y="${(hyTop + bh2/2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 15 : 14}" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3.5" font-size="10" font-style="normal">2</tspan></text>`;

      if (!isFBD) {
        const m1LblX = b1x + (bh1 + 15) * nx - 6 * ux;
        const m1LblY = b1y + (bh1 + 15) * ny - 6 * uy;
        svg += `<text x="${X(m1LblX).toFixed(1)}" y="${m1LblY.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="${anc("end")}">${K.formatSigFigs(p.m1, sf)} kg</text>`;
        svg += `<text x="${X(xStr2 + bw2/2 + 8).toFixed(1)}" y="${(hyTop + bh2/2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="${anc("start")}">${K.formatSigFigs(p.m2, sf)} kg</text>`;

        if (p.mu1 > 0) {
          svg += `<text x="${X(xA + L * cosA * 0.58).toFixed(1)}" y="${(yA - 18).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle"><tspan font-style="italic">μ</tspan><tspan dy="3" font-size="9">1</tspan><tspan dy="-3"> = ${K.formatSigFigs(p.mu1, sf)}</tspan></text>`;
        }

        const m2Bot = hyTop + bh2;
        const m2MovingUp = (p.motionDir === "downIncline");
        const yStart = m2MovingUp ? (m2Bot + 36) : (m2Bot + 10);
        const yEnd   = m2MovingUp ? (m2Bot + 10) : (m2Bot + 36);
        svg += arrow(xStr2, yStart, xStr2, yEnd, "#111827", 1.9, false);
        svg += `<text x="${X(xStr2).toFixed(1)}" y="${(m2Bot + 50).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="12" font-weight="bold" text-anchor="middle">motion</text>`;
      } else {
        const Lg1 = getLen(p.Fg1);
        svg += arrow(b1x, b1y, b1x, b1y + Lg1, "#000", 2.2, false);
        svg += fLabel(b1x - 8, b1y + Lg1 - 2, "F", "g1", "#000", "end");

        const fpX = b1x + Lg1 * cosA * (-nx), fpY = b1y + Lg1 * cosA * (-ny);
        svg += arrow(b1x, b1y, fpX, fpY, "#555", 1.7, true);
        svg += fLabel(fpX + 9, (b1y + fpY)/2 + 5, "F", "⊥1", "#444", "start");
        svg += arrow(fpX, fpY, b1x, b1y + Lg1, "#555", 1.7, true);
        svg += fLabel((fpX + b1x)/2 + 2, (fpY + b1y + Lg1)/2 + 12, "F", "||1", "#444", "start");

        const t1x = b1x + bh1 * nx, t1y = b1y + bh1 * ny;
        const fnLen = getLen(p.FN1);
        svg += arrow(t1x, t1y, t1x + fnLen * nx, t1y + fnLen * ny, "#000", 2.1, false);
        svg += fLabel(t1x + fnLen * nx - 8, t1y + fnLen * ny + 4, "F", "N1", "#000", "end");

        const ft1Len = getLen(p.FT);
        svg += arrow(st1StartX, st1StartY, st1StartX + ft1Len * ux, st1StartY + ft1Len * uy, "#1d4ed8", 2.3, false);
        svg += fLabel(st1StartX + (ft1Len * 0.62) * ux + 14 * nx, st1StartY + (ft1Len * 0.62) * uy + 14 * ny, "F", "T", "#1d4ed8", "end");

        if (p.mu1 > 0) {
          const fSign = (p.motionDir === "downIncline") ? 1 : -1;
          const ff1Len = getLen(p.Ff1);
          const fNormOff = (fSign < 0) ? (bh1 * 0.44) : 8;
          const fStartX = b1x + (bw1 / 2) * fSign * ux + fNormOff * nx;
          const fStartY = b1y + (bw1 / 2) * fSign * uy + fNormOff * ny;
          const fEndX = fStartX + ff1Len * fSign * ux;
          const fEndY = fStartY + ff1Len * fSign * uy;
          const fMidX = (fStartX + fEndX) / 2;
          const fMidY = (fStartY + fEndY) / 2;
          svg += arrow(fStartX, fStartY, fEndX, fEndY, "#b91c1c", 2.2, false);
          if (fSign < 0) {
            svg += fLabel(fMidX + 10 * nx, fMidY + 10 * ny, "F", "f1", "#b91c1c", "end");
          } else {
            svg += fLabel(fMidX - 22 * nx, fMidY - 22 * ny, "F", "f1", "#b91c1c", "start");
          }
        }

        const Lg2 = getLen(p.Fg2);
        const ft2Len = getLen(p.FT);
        svg += arrow(xStr2, hyTop + bh2, xStr2, hyTop + bh2 + Lg2, "#000", 2.2, false);
        svg += fLabel(xStr2 + 9, hyTop + bh2 + Lg2 - 4, "F", "g2", "#000", "start");
        svg += arrow(xStr2, hyTop, xStr2, hyTop - ft2Len, "#1d4ed8", 2.3, false);
        svg += fLabel(xStr2 + 9, hyTop - Math.max(18, ft2Len * 0.60), "F", "T", "#1d4ed8", "start");

        const rotLabel = getMotionRotDir(p);
        if (p.motionDir === "downIncline") {
          svg += pulleyCurvedArrow(px, py, 23.5, -22, -142, rotLabel);
        } else {
          svg += pulleyCurvedArrow(px, py, 23.5, -142, -22, rotLabel);
        }
      }
    } else {
      const xL = isFBD ? 36 : 18;
      const xCorner = isFBD ? 222 : 158;
      const yTop = isFBD ? 112 : 88;
      const slopeL = isFBD ? 280 : 200;
      const xR = xCorner + slopeL * cosA;
      const yBase = yTop + slopeL * sinA;

      svg += `<polygon points="${X(xL)},${yTop} ${X(xCorner)},${yTop} ${X(xR).toFixed(1)},${yBase.toFixed(1)} ${X(xL)},${yBase.toFixed(1)}" fill="#ffffff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>`;

      const arcR = isFBD ? 34 : 28;
      const arcX = xR - arcR * cosA, arcY = yBase - arcR * sinA;
      svg += `<path d="M ${X(xR - arcR).toFixed(1)},${yBase.toFixed(1)} A ${arcR},${arcR} 0 0,${flipped ? 0 : 1} ${X(arcX).toFixed(1)},${arcY.toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;

      if (isFBD) {
        svg += `<text x="${X(xR - 41).toFixed(1)}" y="${(yBase - 8).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="14" font-style="italic" font-weight="bold" text-anchor="${anc("end")}">θ</text>`;
        svg += `<text x="${X(xR - 2).toFixed(1)}" y="${(yBase + 22).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="${anc("end")}"><tspan font-style="italic">θ</tspan> = ${K.formatSigFigs(p.theta, sf)}°</text>`;
      } else {
        svg += `<text x="${X(xR - 35).toFixed(1)}" y="${(yBase - 8).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="${anc("end")}">${K.formatSigFigs(p.theta, sf)}°</text>`;
      }

      const bw2 = isFBD ? 56 : 48;
      const bh2 = isFBD ? 40 : 35;
      const bw1 = isFBD ? 56 : 48;
      const bh1 = isFBD ? 38 : 33;
      const hs = isFBD ? 26 : 23;
      const rP = isFBD ? 13 : 11;
      const dc = hs - rP;
      const px = xCorner + dc * Math.tan(rad / 2);
      const py = yTop - dc;

      const b2x = xL + (xCorner - xL) * 0.44;
      const b2y = yTop;

      const ux = -cosA, uy = -sinA;
      const nx = sinA, ny = -cosA;
      const s1 = isFBD ? (0.39 * slopeL) : (0.46 * slopeL);
      const b1x = xCorner + s1 * cosA, b1y = yTop + s1 * sinA;

      const st2StartX = b2x + bw2 / 2, st2StartY = yTop - hs;
      const st2EndX = px, st2EndY = py - rP;
      svg += `<line x1="${X(st2StartX).toFixed(1)}" y1="${st2StartY.toFixed(1)}" x2="${X(st2EndX).toFixed(1)}" y2="${st2EndY.toFixed(1)}" stroke="#000" stroke-width="1.7"/>`;

      const st1StartX = b1x + (bw1 / 2) * ux + hs * nx;
      const st1StartY = b1y + (bw1 / 2) * uy + hs * ny;
      const st1EndX = px + rP * nx;
      const st1EndY = py + rP * ny;
      svg += `<line x1="${X(st1StartX).toFixed(1)}" y1="${st1StartY.toFixed(1)}" x2="${X(st1EndX).toFixed(1)}" y2="${st1EndY.toFixed(1)}" stroke="#000" stroke-width="1.7"/>`;

      svg += `<line x1="${X(xCorner)}" y1="${yTop}" x2="${X(px).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#000" stroke-width="2.4"/>`;
      svg += `<circle cx="${X(px).toFixed(1)}" cy="${py.toFixed(1)}" r="${rP}" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      svg += `<circle cx="${X(px).toFixed(1)}" cy="${py.toFixed(1)}" r="2.6" fill="#000"/>`;

      svg += `<rect x="${(X(b2x) - bw2/2).toFixed(1)}" y="${(b2y - bh2).toFixed(1)}" width="${bw2}" height="${bh2}" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      svg += `<text x="${X(b2x).toFixed(1)}" y="${(b2y - bh2/2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 15 : 14}" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3.5" font-size="10" font-style="normal">2</tspan></text>`;

      const rot1 = flipped ? -visDeg : visDeg;
      svg += `<rect x="${-bw1/2}" y="${-bh1}" width="${bw1}" height="${bh1}" transform="translate(${X(b1x).toFixed(1)}, ${b1y.toFixed(1)}) rotate(${rot1})" fill="#ffffff" stroke="#000" stroke-width="2.2"/>`;
      const m1Cx = b1x + (bh1 / 2) * nx, m1Cy = b1y + (bh1 / 2) * ny;
      svg += `<text x="${X(m1Cx).toFixed(1)}" y="${(m1Cy + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 15 : 14}" font-style="italic" font-weight="bold" text-anchor="middle">m<tspan dy="3.5" font-size="10" font-style="normal">1</tspan></text>`;

      if (!isFBD) {
        svg += `<text x="${X(b2x).toFixed(1)}" y="${(b2y - bh2 - 8).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="middle">${K.formatSigFigs(p.m2, sf)} kg</text>`;
        const m1LblX = b1x + (bh1 + 15) * nx + 12 * ux;
        const m1LblY = b1y + (bh1 + 15) * ny + 12 * uy;
        svg += `<text x="${X(m1LblX).toFixed(1)}" y="${m1LblY.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="${anc("start")}">${K.formatSigFigs(p.m1, sf)} kg</text>`;

        if (p.mu1 > 0 && p.mu2 > 0 && Math.abs(p.mu1 - p.mu2) < 1e-9) {
          svg += `<text x="${X((xL + xCorner) * 0.55).toFixed(1)}" y="${(yTop + (yBase - yTop)*0.55).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" text-anchor="middle"><tspan font-style="italic">μ</tspan> = ${K.formatSigFigs(p.mu1, sf)}</text>`;
        } else {
          if (p.mu2 > 0) {
            svg += `<text x="${X(b2x).toFixed(1)}" y="${(yTop + 20).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle"><tspan font-style="italic">μ</tspan><tspan dy="3" font-size="9">2</tspan><tspan dy="-3"> = ${K.formatSigFigs(p.mu2, sf)}</tspan></text>`;
          }
          if (p.mu1 > 0) {
            svg += `<text x="${X(b1x - 16 * nx).toFixed(1)}" y="${(b1y - 16 * ny + 10).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="${anc("end")}"><tspan font-style="italic">μ</tspan><tspan dy="3" font-size="9">1</tspan><tspan dy="-3"> = ${K.formatSigFigs(p.mu1, sf)}</tspan></text>`;
          }
        }

        svg += arrow(b2x - 26, 30, b2x + 30, 30, "#111827", 1.9, false);
        svg += `<text x="${X(b2x + 2).toFixed(1)}" y="21" font-family="Times New Roman, Georgia, serif" font-size="12" font-weight="bold" text-anchor="middle">motion</text>`;
      } else {
        const Lg2 = getLen(p.Fg2);
        svg += arrow(b2x, yTop, b2x, yTop + Lg2, "#000", 2.2, false);
        svg += fLabel(b2x - 8, yTop + Lg2 - 2, "F", "g2", "#000", "end");
        svg += arrow(b2x, yTop - bh2, b2x, yTop - bh2 - Lg2, "#000", 2.2, false);
        svg += fLabel(b2x - 8, yTop - bh2 - Lg2 + 11, "F", "N2", "#000", "end");

        const ft2Len = getLen(p.FT);
        svg += arrow(st2StartX, st2StartY, st2StartX + ft2Len, st2StartY, "#1d4ed8", 2.3, false);
        svg += fLabel(st2StartX + ft2Len * 0.52, st2StartY - 9, "F", "T", "#1d4ed8", "middle");

        if (p.mu2 > 0) {
          const ff2Len = getLen(p.Ff2);
          const ff2Y = yTop - bh2 * 0.44;
          svg += arrow(b2x - bw2/2, ff2Y, b2x - bw2/2 - ff2Len, ff2Y, "#b91c1c", 2.2, false);
          svg += fLabel(b2x - bw2/2 - ff2Len * 0.56, ff2Y - 10, "F", "f2", "#b91c1c", "middle");
        }

        const Lg1 = getLen(p.Fg1);
        svg += arrow(b1x, b1y, b1x, b1y + Lg1, "#000", 2.2, false);
        svg += fLabel(b1x + 9, b1y + Lg1 - 2, "F", "g1", "#000", "start");

        const fpX = b1x + Lg1 * cosA * (-nx), fpY = b1y + Lg1 * cosA * (-ny);
        svg += arrow(b1x, b1y, fpX, fpY, "#555", 1.7, true);
        svg += fLabel(fpX - 9, (b1y + fpY)/2 + 5, "F", "⊥1", "#444", "end");
        svg += arrow(fpX, fpY, b1x, b1y + Lg1, "#555", 1.7, true);
        svg += fLabel((fpX + b1x)/2 - 2, (fpY + b1y + Lg1)/2 + 12, "F", "||1", "#444", "end");

        const t1x = b1x + bh1 * nx, t1y = b1y + bh1 * ny;
        const fn1Len = getLen(p.FN1);
        svg += arrow(t1x, t1y, t1x + fn1Len * nx, t1y + fn1Len * ny, "#000", 2.1, false);
        svg += fLabel(t1x + fn1Len * nx + 8, t1y + fn1Len * ny + 4, "F", "N1", "#000", "start");

        const ft1Len = getLen(p.FT);
        svg += arrow(st1StartX, st1StartY, st1StartX + ft1Len * ux, st1StartY + ft1Len * uy, "#1d4ed8", 2.3, false);
        svg += fLabel(st1StartX + (ft1Len * 0.56) * ux + 14 * nx, st1StartY + (ft1Len * 0.56) * uy + 14 * ny, "F", "T", "#1d4ed8", "start");

        if (p.mu1 > 0) {
          const ff1Len = getLen(p.Ff1);
          const fStartX = b1x + (bw1 / 2) * ux + 8 * nx;
          const fStartY = b1y + (bw1 / 2) * uy + 8 * ny;
          const fEndX = fStartX + ff1Len * ux;
          const fEndY = fStartY + ff1Len * uy;
          const fMidX = (fStartX + fEndX) / 2;
          const fMidY = (fStartY + fEndY) / 2;
          svg += arrow(fStartX, fStartY, fEndX, fEndY, "#b91c1c", 2.2, false);
          svg += fLabel(fMidX - 22 * nx, fMidY - 22 * ny, "F", "f1", "#b91c1c", "end");
        }

        const rotLabel = getMotionRotDir(p);
        svg += pulleyCurvedArrow(px, py, 22.0, -125, -15, rotLabel);
      }
    }

    svg += `</svg>`;
    return svg;
  }

  function computeSystem(p) {
    const rad = (p.theta * Math.PI) / 180;
    p.Fg1 = p.m1 * g;
    p.Fperp1 = p.Fg1 * Math.cos(rad);
    p.FN1 = p.Fperp1;
    p.Fpar1 = p.Fg1 * Math.sin(rad);
    p.Ff1 = (p.mu1 > 0) ? p.mu1 * p.FN1 : 0;

    p.Fg2 = p.m2 * g;
    p.mTotal = p.m1 + p.m2;
    p.validMotion = true;

    if (p.setup === "inclineHanging") {
      p.FN2 = 0;
      p.Ff2 = 0;
      if (p.motionDir === "downIncline") {
        p.Fnet = p.Fpar1 - p.Fg2 - p.Ff1;
        p.a = p.Fnet / p.mTotal;
        p.FT = p.Fg2 + p.m2 * p.a;
      } else {
        p.Fnet = p.Fg2 - p.Fpar1 - p.Ff1;
        p.a = p.Fnet / p.mTotal;
        p.FT = p.Fg2 - p.m2 * p.a;
      }
    } else {
      p.FN2 = p.Fg2;
      p.Ff2 = (p.mu2 > 0) ? p.mu2 * p.FN2 : 0;
      p.Fnet = p.Fpar1 - p.Ff1 - p.Ff2;
      p.a = p.Fnet / p.mTotal;
      p.FT = p.Ff2 + p.m2 * p.a;
    }

    if (p.Fnet <= 0 || p.a < 0.55) p.validMotion = false;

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

  function buildForceGatherTable(p) {
    const sf = p.sigFigs;
    const m1Head = "m<sub>1</sub> (incline)";
    const m2Head = (p.setup === "inclineHanging") ? "m<sub>2</sub> (hanging)" : "m<sub>2</sub> (flat)";
    const hasFriction = (p.mu1 > 0 || p.mu2 > 0);

    let html = `
      <table class="gather-table">
        <thead>
          <tr><th></th><th>${m1Head}</th><th>${m2Head}</th></tr>
        </thead>
        <tbody>
          <tr><td>Mass</td><td>${K.formatSigFigs(p.m1, sf)} kg</td><td>${K.formatSigFigs(p.m2, sf)} kg</td></tr>
          <tr><td>Force of gravity (F<sub>g</sub>)</td><td>${K.fmtMid(p.Fg1)} N</td><td>${K.fmtMid(p.Fg2)} N</td></tr>
          <tr><td>Parallel force (F<sub>∥</sub>)</td><td>${K.fmtMid(p.Fpar1)} N</td><td>N/A</td></tr>
          <tr><td>Perp. / Normal (F<sub>⊥</sub>, F<sub>N</sub>)</td><td>${K.fmtMid(p.Fperp1)} N</td><td>${p.setup === "flatIncline" ? K.fmtMid(p.FN2) + " N" : "N/A"}</td></tr>
    `;
    if (hasFriction) {
      html += `<tr><td>Friction (F<sub>f</sub>)</td><td>${p.mu1 > 0 ? K.fmtMid(p.Ff1) + " N" : "0 N"}</td><td>${p.setup === "flatIncline" ? (p.mu2 > 0 ? K.fmtMid(p.Ff2) + " N" : "0 N") : "N/A"}</td></tr>`;
    }
    html += `</tbody></table>`;

    let meta = [`&theta; = ${K.formatSigFigs(p.theta, sf)}&deg;`];
    meta.push(`&mu;<sub>1</sub> = ${p.mu1 > 0 ? K.formatSigFigs(p.mu1, sf) : "0"}`);
    if (p.setup === "flatIncline") meta.push(`&mu;<sub>2</sub> = ${p.mu2 > 0 ? K.formatSigFigs(p.mu2, sf) : "0"}`);
    meta.push(`g = 9.81 N/kg`);

    if (p.kinTarget !== "none") {
      const kg = p.kinGiven;
      if (kg.includes("v1")) meta.push(`v<sub>1</sub> = ${p.v1 === 0 ? "0 m/s" : K.formatSigFigs(p.v1, sf) + " m/s"}`);
      if (kg.includes("v2")) meta.push(`v<sub>2</sub> = ${K.formatSigFigs(p.v2, sf)} m/s`);
      if (kg.includes("d")) meta.push(`d = ${K.formatSigFigs(p.d, sf)} m`);
      if (kg.includes("t")) meta.push(`t = ${K.formatSigFigs(p.t, sf)} s`);
    }

    html += `<div class="gather-meta">${meta.join(" &nbsp;&bull;&nbsp; ")}</div>`;
    return html;
  }

  function buildSolutionHtml(p) {
    const sf = p.sigFigs;
    const m1Tex = K.texSigFigs(p.m1, sf), m2Tex = K.texSigFigs(p.m2, sf), thTex = K.texSigFigs(p.theta, sf);
    const mu1Tex = K.texSigFigs(p.mu1, sf), mu2Tex = K.texSigFigs(p.mu2, sf);
    const mTotMid = K.fmtMid(p.mTotal);
    const fperp1Mid = K.fmtMid(p.Fperp1), fpar1Mid = K.fmtMid(p.Fpar1);
    const ff1Mid = K.fmtMid(p.Ff1), fg2Mid = K.fmtMid(p.Fg2), ff2Mid = K.fmtMid(p.Ff2);
    const fnetMid = K.fmtMid(p.Fnet);
    const aMid = K.fmtMid(p.a), aStr = K.formatSigFigs(p.a, sf), aTex = K.texSigFigs(p.a, sf);
    const ftMid = K.fmtMid(p.FT), ftStr = K.formatSigFigs(p.FT, sf), ftTex = K.texSigFigs(p.FT, sf);

    const rotDir = getMotionRotDir(p);
    const rotWord = (rotDir === "CCW") ? "counterclockwise (CCW)" : "clockwise (CW)";
    const rotOpp = (rotDir === "CCW") ? "CW" : "CCW";

    // Part (a)
    let calcLines = `<span class="math-line">${K.tex(`F_{\\parallel 1} = m_1 g \\sin\\theta = (${m1Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right)(\\sin ${thTex}^\\circ) = ${fpar1Mid}\\text{ N}`)}</span>`;
    if (p.mu1 > 0) {
      calcLines += `<span class="math-line math-gap">${K.tex(`F_{N1} = F_{\\perp 1} = m_1 g \\cos\\theta = (${m1Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right)(\\cos ${thTex}^\\circ) = ${fperp1Mid}\\text{ N} \\implies F_{f1} = \\mu_1 F_{N1} = (${mu1Tex})(${fperp1Mid}\\text{ N}) = ${ff1Mid}\\text{ N}`)}</span>`;
    }
    if (p.setup === "inclineHanging") {
      calcLines += `<span class="math-line math-gap">${K.tex(`F_{g2} = m_2 g = (${m2Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right) = ${fg2Mid}\\text{ N}`)}</span>`;
    } else if (p.mu2 > 0) {
      calcLines += `<span class="math-line math-gap">${K.tex(`F_{N2} = F_{g2} = m_2 g = (${m2Tex}\\text{ kg})\\left(9.81\\frac{\\text{N}}{\\text{kg}}\\right) = ${fg2Mid}\\text{ N} \\implies F_{f2} = \\mu_2 F_{N2} = (${mu2Tex})(${fg2Mid}\\text{ N}) = ${ff2Mid}\\text{ N}`)}</span>`;
    }

    let winSym = "", winVal = 0, oppSym = "", oppExpr = "", oppVal = 0;
    if (p.setup === "inclineHanging") {
      if (p.motionDir === "downIncline") {
        winSym = `F_{\\parallel 1}`; winVal = p.Fpar1;
        if (p.mu1 > 0) { oppSym = `F_{g2} + F_{f1}`; oppExpr = `${fg2Mid}\\text{ N} + ${ff1Mid}\\text{ N}`; oppVal = p.Fg2 + p.Ff1; }
        else { oppSym = `F_{g2}`; oppVal = p.Fg2; }
      } else {
        winSym = `F_{g2}`; winVal = p.Fg2;
        if (p.mu1 > 0) { oppSym = `F_{\\parallel 1} + F_{f1}`; oppExpr = `${fpar1Mid}\\text{ N} + ${ff1Mid}\\text{ N}`; oppVal = p.Fpar1 + p.Ff1; }
        else { oppSym = `F_{\\parallel 1}`; oppVal = p.Fpar1; }
      }
    } else {
      winSym = `F_{\\parallel 1}`; winVal = p.Fpar1;
      if (p.mu1 > 0 && p.mu2 > 0) { oppSym = `F_{f1} + F_{f2}`; oppExpr = `${ff1Mid}\\text{ N} + ${ff2Mid}\\text{ N}`; oppVal = p.Ff1 + p.Ff2; }
      else if (p.mu1 > 0) { oppSym = `F_{f1}`; oppVal = p.Ff1; }
      else if (p.mu2 > 0) { oppSym = `F_{f2}`; oppVal = p.Ff2; }
      else { oppSym = `0\\text{ N}`; oppVal = 0; }
    }

    const winMid = K.fmtMid(winVal), oppMid = K.fmtMid(oppVal);
    const winLine = `F_{\\text{${rotDir}}} = ${winSym} = ${winMid}\\text{ N}`;
    const oppLine = oppExpr
      ? `F_{\\text{${rotOpp}}} = ${oppSym} = ${oppExpr} = ${oppMid}\\text{ N}`
      : (oppVal > 0 ? `F_{\\text{${rotOpp}}} = ${oppSym} = ${oppMid}\\text{ N}` : `F_{\\text{${rotOpp}}} = 0\\text{ N}`);
    const netLine = (oppVal > 0)
      ? `F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = ${winMid}\\text{ N} - ${oppMid}\\text{ N} = ${fnetMid}\\text{ N}`
      : `F_{\\text{net}} = F_{\\text{${rotDir}}} = ${fnetMid}\\text{ N}`;

    let mathHtml = `
      <div class="part-heading">Part (a) &mdash; Acceleration of the System</div>
      <div class="step-box"><strong>Step 1 — Gather the Force Magnitudes:</strong><div class="math-callout">${calcLines}</div></div>
      <div class="step-box"><strong>Step 2 — Compare Opposing Pulls (${rotDir} vs. ${rotOpp}) &amp; Find Acceleration:</strong>
        <div class="math-callout">
          <span class="math-line">${K.tex(winLine)}</span>
          <span class="math-line math-gap">${K.tex(oppLine)}</span>
          <span class="math-line math-gap">${K.tex(netLine)}</span>
          <span class="math-line math-gap">${K.tex(`a = \\frac{F_{\\text{net}}}{m_{\\text{total}}} = \\frac{${fnetMid}\\text{ N}}{${m1Tex}\\text{ kg} + ${m2Tex}\\text{ kg}} = \\frac{${fnetMid}\\text{ N}}{${mTotMid}\\text{ kg}} = ${aMid}\\frac{\\text{m}}{\\text{s}^2} \\approx ${aTex}\\frac{\\text{m}}{\\text{s}^2}`)}</span>
        </div>
      </div>
      <div class="final-box">Acceleration (a) = ${aStr} m/s&sup2; ${rotWord}</div>
    `;

    // Part (b) Tension
    const fnet2Mid = K.fmtMid(p.m2 * p.a);
    let tensHtml = "";
    if (p.setup === "inclineHanging") {
      if (p.motionDir === "downIncline") {
        tensHtml = `
          <div class="step-box"><strong>Isolate Hanging Block (${K.tex("m_2")}) &mdash; Accelerating Upward:</strong>
            <div class="math-callout">
              <span class="math-line">${K.tex(`F_{\\text{net},2} = m_2 a = (${m2Tex}\\text{ kg})\\left(${aMid}\\frac{\\text{m}}{\\text{s}^2}\\right) = ${fnet2Mid}\\text{ N}`)}</span>
              <span class="math-line math-gap">${K.tex(`F_{\\text{net},2} = F_{\\text{larger}} - F_{\\text{smaller}} = F_T - F_{g2}`)}</span>
              <span class="math-line math-gap">${K.tex(`${fnet2Mid}\\text{ N} = F_T - ${fg2Mid}\\text{ N} \\implies F_T = ${ftMid}\\text{ N} \\approx ${ftTex}\\text{ N}`)}</span>
            </div>
          </div>
        `;
      } else {
        tensHtml = `
          <div class="step-box"><strong>Isolate Hanging Block (${K.tex("m_2")}) &mdash; Accelerating Downward:</strong>
            <div class="math-callout">
              <span class="math-line">${K.tex(`F_{\\text{net},2} = m_2 a = (${m2Tex}\\text{ kg})\\left(${aMid}\\frac{\\text{m}}{\\text{s}^2}\\right) = ${fnet2Mid}\\text{ N}`)}</span>
              <span class="math-line math-gap">${K.tex(`F_{\\text{net},2} = F_{\\text{larger}} - F_{\\text{smaller}} = F_{g2} - F_T`)}</span>
              <span class="math-line math-gap">${K.tex(`${fnet2Mid}\\text{ N} = ${fg2Mid}\\text{ N} - F_T \\implies F_T = ${ftMid}\\text{ N} \\approx ${ftTex}\\text{ N}`)}</span>
            </div>
          </div>
        `;
      }
    } else if (p.mu2 > 0) {
      tensHtml = `
        <div class="step-box"><strong>Isolate Flat Block (${K.tex("m_2")}) &mdash; Accelerating Toward Pulley:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net},2} = m_2 a = (${m2Tex}\\text{ kg})\\left(${aMid}\\frac{\\text{m}}{\\text{s}^2}\\right) = ${fnet2Mid}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{net},2} = F_{\\text{larger}} - F_{\\text{smaller}} = F_T - F_{f2}`)}</span>
            <span class="math-line math-gap">${K.tex(`${fnet2Mid}\\text{ N} = F_T - ${ff2Mid}\\text{ N} \\implies F_T = ${ftMid}\\text{ N} \\approx ${ftTex}\\text{ N}`)}</span>
          </div>
        </div>
      `;
    } else {
      tensHtml = `
        <div class="step-box"><strong>Isolate Flat Block (${K.tex("m_2")}) &mdash; Frictionless Surface:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net},2} = F_T = m_2 a = (${m2Tex}\\text{ kg})\\left(${aMid}\\frac{\\text{m}}{\\text{s}^2}\\right) = ${ftMid}\\text{ N} \\approx ${ftTex}\\text{ N}`)}</span>
          </div>
        </div>
      `;
    }

    mathHtml += `
      <div class="extension-divider"></div>
      <div class="part-heading">Part (b) &mdash; Tension in the String (${K.tex("F_T")})</div>
      ${tensHtml}
      <div class="final-box">Tension (F<sub>T</sub>) = ${ftStr} N</div>
    `;

    // Optional Part (c) Kinematics
    if (p.kinTarget !== "none") {
      const kg = p.kinGiven;
      const aKin = K.formatSigFigs(p.a, sf);
      const v1Str = K.formatSigFigs(p.v1, sf), v1Tex = K.texSigFigs(p.v1, sf);
      const v2Str = K.formatSigFigs(p.v2, sf), v2Tex = K.texSigFigs(p.v2, sf);
      const dStr = K.formatSigFigs(p.d, sf), dTex = K.texSigFigs(p.d, sf);
      const tStr = K.formatSigFigs(p.t, sf), tTex = K.texSigFigs(p.t, sf);

      let kinBody = "", kinBox = "";
      if (p.kinTarget === "findV2") {
        const v2Mid = K.fmtMid(p.v2);
        if (kg === "v1_t") {
          kinBody = `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`v_2 = v_1 + a t = ${v1Tex}\\text{ m/s} + (${aMid}\\text{ m/s}^2)(${tTex}\\text{ s}) = ${v2Mid}\\text{ m/s} \\approx ${v2Tex}\\text{ m/s}`)}</div>`;
        } else {
          kinBody = `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ?</span></div><div class="math-callout">${K.tex(`v_2 = \\sqrt{v_1^2 + 2 a d} = \\sqrt{(${v1Tex}\\text{ m/s})^2 + 2(${aMid}\\text{ m/s}^2)(${dTex}\\text{ m})} = ${v2Mid}\\text{ m/s} \\approx ${v2Tex}\\text{ m/s}`)}</div>`;
        }
        kinBox = `Final Speed (v<sub>2</sub>) = ${v2Str} m/s`;
      } else if (p.kinTarget === "findV1") {
        const v1Mid = K.fmtMid(p.v1);
        if (kg === "v2_t") {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ${tStr} s</span></div><div class="math-callout">${K.tex(`v_1 = v_2 - a t = ${v2Tex}\\text{ m/s} - (${aMid}\\text{ m/s}^2)(${tTex}\\text{ s}) = ${v1Mid}\\text{ m/s} \\approx ${v1Tex}\\text{ m/s}`)}</div>`;
        } else if (kg === "v2_d") {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ?</span></div><div class="math-callout">${K.tex(`v_1 = \\sqrt{v_2^2 - 2 a d} = \\sqrt{(${v2Tex}\\text{ m/s})^2 - 2(${aMid}\\text{ m/s}^2)(${dTex}\\text{ m})} = ${v1Mid}\\text{ m/s} \\approx ${v1Tex}\\text{ m/s}`)}</div>`;
        } else {
          kinBody = `<div class="kin-strip"><span>v₁ = ?</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ${tStr} s</span></div><div class="math-callout"><span class="math-line">${K.tex(`d = v_1 t + \\frac{1}{2} a t^2 \\implies v_1 = \\frac{d - \\frac{1}{2} a t^2}{t}`)}</span><span class="math-line math-gap">${K.tex(`v_1 = \\frac{${dTex}\\text{ m} - \\frac{1}{2}(${aMid}\\text{ m/s}^2)(${tTex}\\text{ s})^2}{${tTex}\\text{ s}} = ${v1Mid}\\text{ m/s} \\approx ${v1Tex}\\text{ m/s}`)}</span></div>`;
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
        kinBox = `Distance Traveled (d) = ${dStr} m`;
      } else {
        const tMid = K.fmtMid(p.t);
        if (kg === "v1_v2") {
          kinBody = `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ${v2Str} m/s</span><span>a = ${aKin} m/s²</span><span>d = ?</span><span>t = ?</span></div><div class="math-callout">${K.tex(`t = \\frac{v_2 - v_1}{a} = \\frac{${v2Tex}\\text{ m/s} - ${v1Tex}\\text{ m/s}}{${aMid}\\text{ m/s}^2} = ${tMid}\\text{ s} \\approx ${tTex}\\text{ s}`)}</div>`;
        } else {
          kinBody = `<div class="kin-strip"><span>v₁ = ${v1Str} m/s</span><span>v₂ = ?</span><span>a = ${aKin} m/s²</span><span>d = ${dStr} m</span><span>t = ?</span></div><div class="math-callout">${p.v1 === 0 ? K.tex(`d = \\frac{1}{2} a t^2 \\implies t = \\sqrt{\\frac{2d}{a}} = \\sqrt{\\frac{2(${dTex}\\text{ m})}{${aMid}\\text{ m/s}^2}} = ${tMid}\\text{ s} \\approx ${tTex}\\text{ s}`) : K.tex(`t = \\frac{-v_1 + \\sqrt{v_1^2 + 2 a d}}{a} = ${tMid}\\text{ s} \\approx ${tTex}\\text{ s}`)}</div>`;
        }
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
          <span class="panel-label">Force &amp; Component Diagram (FBD)</span>
          <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawPulleySVG(p, true)}</div>
        </div>
        <div class="panel">
          <span class="panel-label">Force-Gathering Table</span>
          <div style="display:flex; flex-direction:column; flex-grow:1;">${buildForceGatherTable(p)}</div>
        </div>
      </div>
      <div>${mathHtml}</div>
    `;
  }

  function buildPrompt(p) {
    const sf = p.sigFigs;
    const m1Str = `${K.formatSigFigs(p.m1, sf)} kg`;
    const m2Str = `${K.formatSigFigs(p.m2, sf)} kg`;
    const thStr = `${K.formatSigFigs(p.theta, sf)}°`;

    let fricPhrase = "";
    if (p.setup === "inclineHanging") {
      fricPhrase = (p.mu1 === 0)
        ? `frictionless incline angled at ${thStr} (μ₁ = 0)`
        : `incline angled at ${thStr} (μ₁ = ${K.formatSigFigs(p.mu1, sf)})`;
    } else {
      if (p.mu1 === 0 && p.mu2 === 0) fricPhrase = `frictionless horizontal surface and a frictionless ${thStr} incline (μ₁ = 0, μ₂ = 0)`;
      else if (p.mu1 === 0) fricPhrase = `horizontal surface (μ₂ = ${K.formatSigFigs(p.mu2, sf)}) and a frictionless ${thStr} incline (μ₁ = 0)`;
      else if (p.mu2 === 0) fricPhrase = `frictionless horizontal surface (μ₂ = 0) and a ${thStr} incline (μ₁ = ${K.formatSigFigs(p.mu1, sf)})`;
      else if (Math.abs(p.mu1 - p.mu2) < 1e-9) fricPhrase = `horizontal surface and ${thStr} incline with a coefficient of kinetic friction μ = ${K.formatSigFigs(p.mu1, sf)}`;
      else fricPhrase = `horizontal surface (μ₂ = ${K.formatSigFigs(p.mu2, sf)}) and ${thStr} incline (μ₁ = ${K.formatSigFigs(p.mu1, sf)})`;
    }

    let base = "";
    if (p.setup === "inclineHanging") {
      const dirWord = (p.motionDir === "downIncline") ? "slides down" : "is pulled up";
      base = `A ${m1Str} block (m₁) ${dirWord} a ${fricPhrase}, connected by a light string over a frictionless pulley to a hanging ${m2Str} block (m₂), as shown in the diagram. Find (a) the magnitude of the acceleration of the blocks and (b) the tension in the string.`;
    } else {
      base = `A ${m2Str} block (m₂) on a ${fricPhrase} is connected by a light string over a frictionless pulley to a ${m1Str} block (m₁) sliding down the incline, as shown in the diagram. Find (a) the magnitude of the acceleration of the blocks and (b) the tension in the string.`;
    }

    if (p.kinTarget !== "none") {
      const kg = p.kinGiven;
      if (p.kinTarget === "findV2") {
        const v1Part = (p.v1 === 0) ? "Starting from rest" : `Starting with an initial speed of ${K.formatSigFigs(p.v1, sf)} m/s`;
        base += (kg === "v1_t") ? ` (c) ${v1Part}, what is the speed of the blocks after ${K.formatSigFigs(p.t, sf)} s?` : ` (c) ${v1Part}, what is the speed of the blocks after traveling ${K.formatSigFigs(p.d, sf)} m?`;
      } else if (p.kinTarget === "findV1") {
        if (kg === "v2_t") base += ` (c) If the blocks reach a speed of ${K.formatSigFigs(p.v2, sf)} m/s after ${K.formatSigFigs(p.t, sf)} s, what was their initial speed?`;
        else if (kg === "v2_d") base += ` (c) If the blocks reach a speed of ${K.formatSigFigs(p.v2, sf)} m/s after traveling ${K.formatSigFigs(p.d, sf)} m, what was their initial speed?`;
        else base += ` (c) If the blocks travel ${K.formatSigFigs(p.d, sf)} m in ${K.formatSigFigs(p.t, sf)} s, what was their initial speed?`;
      } else if (p.kinTarget === "findDist") {
        if (kg === "v1_t") base += ` (c) Starting ${p.v1 === 0 ? "from rest" : `at ${K.formatSigFigs(p.v1, sf)} m/s`}, how far do the blocks travel in ${K.formatSigFigs(p.t, sf)} s?`;
        else if (kg === "v1_v2") base += ` (c) How far do the blocks travel while accelerating ${p.v1 === 0 ? "from rest" : `from ${K.formatSigFigs(p.v1, sf)} m/s`} to ${K.formatSigFigs(p.v2, sf)} m/s?`;
        else base += ` (c) If the blocks reach ${K.formatSigFigs(p.v2, sf)} m/s after ${K.formatSigFigs(p.t, sf)} s, how far do they travel during this time?`;
      } else if (p.kinTarget === "findTime") {
        const v1Part = (p.v1 === 0) ? "from rest" : `from ${K.formatSigFigs(p.v1, sf)} m/s`;
        base += (kg === "v1_v2") ? ` (c) How long does it take the blocks to accelerate ${v1Part} to ${K.formatSigFigs(p.v2, sf)} m/s?` : ` (c) Starting ${v1Part}, how long does it take the blocks to travel ${K.formatSigFigs(p.d, sf)} m?`;
      }
    }
    return base;
  }

  function createProblem(setup, motionDir, fricPreset, kinTarget, kinGiven) {
    const sf = K.pickRand([2, 3, 3]);
    const p = {
      setup,
      motionDir,
      fricPreset,
      kinTarget,
      kinGiven,
      mu1: 0,
      mu2: 0,
      sigFigs: sf,
      flipped: Math.random() < 0.35
    };

    for (let attempt = 0; attempt < 60; attempt++) {
      p.theta = roundToSig(K.randBetween(25.0, 56.0), sf);
      const rad = (p.theta * Math.PI) / 180;
      const sinT = Math.sin(rad), cosT = Math.cos(rad);

      if (setup === "inclineHanging") {
        p.mu2 = 0;
        p.mu1 = (fricPreset === "frictionless") ? 0 : roundToSig(K.randBetween(0.11, 0.34), sf);

        if (motionDir === "downIncline") {
          p.m1 = roundToSig(K.randBetween(12.0, 42.0), sf);
          const ratioMax = sinT - p.mu1 * cosT;
          if (ratioMax <= 0.16) continue;
          const m2Max = p.m1 * (ratioMax - 0.10);
          if (m2Max < 3.0) continue;
          p.m2 = roundToSig(K.randBetween(Math.max(2.5, m2Max * 0.40), m2Max * 0.85), sf);
        } else {
          p.m1 = roundToSig(K.randBetween(8.0, 28.0), sf);
          const m2Min = p.m1 * (sinT + p.mu1 * cosT + 0.14);
          p.m2 = roundToSig(K.randBetween(m2Min * 1.10, m2Min * 1.55), sf);
        }
      } else {
        p.m1 = roundToSig(K.randBetween(6.0, 22.0), sf);
        p.m2 = roundToSig(K.randBetween(4.0, 16.0), sf);

        if (fricPreset === "frictionless") {
          p.mu1 = 0; p.mu2 = 0;
        } else if (fricPreset === "flatOnly") {
          p.mu1 = 0; p.mu2 = roundToSig(K.randBetween(0.12, 0.34), sf);
        } else if (fricPreset === "inclineOnly") {
          p.mu1 = roundToSig(K.randBetween(0.12, 0.34), sf); p.mu2 = 0;
        } else if (fricPreset === "bothSame") {
          const mu = roundToSig(K.randBetween(0.12, 0.28), sf);
          p.mu1 = mu; p.mu2 = mu;
        } else {
          p.mu1 = roundToSig(K.randBetween(0.10, 0.26), sf);
          p.mu2 = roundToSig(K.randBetween(0.10, 0.26), sf);
        }
      }

      computeSystem(p);
      if (p.validMotion && p.a >= 0.65) break;
    }

    if (kinTarget !== "none") {
      const aEst = Math.max(0.65, p.a);
      if (kinTarget === "findV2") {
        p.v1 = (Math.random() < 0.65) ? 0 : roundToSig(K.randBetween(1.2, 3.5), sf);
        if (kinGiven === "v1_t") p.t = roundToSig(K.randBetween(1.8, 4.5), sf);
        else p.d = roundToSig(K.randBetween(2.0, 10.0), sf);
      } else if (kinTarget === "findV1") {
        const v1True = roundToSig(K.randBetween(1.5, 4.2), sf);
        if (kinGiven === "v2_t") {
          p.t = roundToSig(K.randBetween(1.5, 3.8), sf);
          p.v2 = roundToSig(v1True + aEst * p.t, sf);
        } else if (kinGiven === "v2_d") {
          p.d = roundToSig(K.randBetween(2.5, 9.0), sf);
          p.v2 = roundToSig(Math.sqrt(v1True * v1True + 2 * aEst * p.d), sf);
        } else {
          p.t = roundToSig(K.randBetween(1.5, 3.8), sf);
          p.d = roundToSig(v1True * p.t + 0.5 * aEst * p.t * p.t, sf);
        }
      } else if (kinTarget === "findDist") {
        p.v1 = (Math.random() < 0.65) ? 0 : roundToSig(K.randBetween(1.0, 3.2), sf);
        if (kinGiven === "v1_t") p.t = roundToSig(K.randBetween(1.8, 4.5), sf);
        else if (kinGiven === "v1_v2") p.v2 = roundToSig(p.v1 + K.randBetween(3.5, 9.5), sf);
        else {
          const v1True = roundToSig(K.randBetween(1.2, 3.2), sf);
          p.t = roundToSig(K.randBetween(1.8, 3.8), sf);
          p.v2 = roundToSig(v1True + aEst * p.t, sf);
        }
      } else if (kinTarget === "findTime") {
        p.v1 = (Math.random() < 0.7) ? 0 : roundToSig(K.randBetween(1.0, 3.0), sf);
        if (kinGiven === "v1_v2") p.v2 = roundToSig(p.v1 + K.randBetween(3.5, 9.5), sf);
        else p.d = roundToSig(K.randBetween(2.5, 11.0), sf);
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

    // Build hints
    const rotDir = getMotionRotDir(p);
    let hint1 = "", hint2 = "";
    if (setup === "inclineHanging") {
      hint1 = `Gather the forces first: ${K.tex("F_{\\parallel 1} = m_1 g \\sin\\theta")} and ${K.tex("F_{g2} = m_2 g")}${p.mu1 > 0 ? `, plus incline friction ${K.tex("F_{f1} = \\mu_1 m_1 g \\cos\\theta")}` : ""}. Remember the total accelerating mass is ${K.tex("m_1 + m_2")}.`;
      hint2 = (motionDir === "downIncline")
        ? `Compare opposing pulls (${rotDir} vs. opposite): ${K.tex(`F_{\\text{net}} = F_{\\parallel 1} - F_{g2}${p.mu1 > 0 ? " - F_{f1}" : ""}`)}. Then find ${K.tex("a = \\frac{F_{\\text{net}}}{m_1 + m_2}")}. For (b), isolate ${K.tex("m_2")} accelerating upward (${K.tex("F_T - F_{g2} = m_2 a")}).`
        : `Compare opposing pulls (${rotDir} vs. opposite): ${K.tex(`F_{\\text{net}} = F_{g2} - F_{\\parallel 1}${p.mu1 > 0 ? " - F_{f1}" : ""}`)}. Then find ${K.tex("a = \\frac{F_{\\text{net}}}{m_1 + m_2}")}. For (b), isolate ${K.tex("m_2")} accelerating downward (${K.tex("F_{g2} - F_T = m_2 a")}).`;
    } else {
      hint1 = `Gather the forces first: ${K.tex("F_{\\parallel 1} = m_1 g \\sin\\theta")}${p.mu1 > 0 ? `, ${K.tex("F_{f1} = \\mu_1 m_1 g \\cos\\theta")}` : ""}${p.mu2 > 0 ? `, and ${K.tex("F_{f2} = \\mu_2 m_2 g")}` : ""}. Notice ${K.tex("F_{g2}")} is balanced by ${K.tex("F_{N2}")}, so it does not drive the motion.`;
      hint2 = `Find ${K.tex(`F_{\\text{net}} = F_{\\parallel 1}${p.mu1 > 0 ? " - F_{f1}" : ""}${p.mu2 > 0 ? " - F_{f2}" : ""}`)} and divide by ${K.tex("(m_1 + m_2)")}. For (b), isolate flat block ${K.tex("m_2")}: ${K.tex(p.mu2 > 0 ? "F_T - F_{f2} = m_2 a" : "F_T = m_2 a")}.`;
    }

    const subtypeKey = `${setup}:${motionDir}:${fricPreset}:${kinTarget}:${kinGiven}`;

    return {
      subtypeKey,
      prompt: buildPrompt(p),
      sigFigs: sf,
      svgQuestion: drawPulleySVG(p, false),
      targets,
      hints: [hint1, hint2],
      diagnose(inputs) {
        const tolA = Math.max(p.a * 0.03, 0.02);
        const tolFT = Math.max(p.FT * 0.03, 0.1);
        const aOk = Math.abs(inputs.a.val - p.a) <= tolA;
        const ftOk = Math.abs(inputs.FT.val - p.FT) <= tolFT;

        if (!aOk) {
          const onlyM1 = p.Fnet / p.m1;
          const onlyM2 = p.Fnet / p.m2;
          if (Math.abs(inputs.a.val - onlyM1) <= Math.max(onlyM1 * 0.03, 0.03) || Math.abs(inputs.a.val - onlyM2) <= Math.max(onlyM2 * 0.03, 0.03)) {
            return "Check part (a): Remember both blocks accelerate together, so divide F_net by the total mass (m₁ + m₂)!";
          }
          if (setup === "inclineHanging") {
            const swapped = (motionDir === "downIncline")
              ? (p.Fg1 * Math.cos((p.theta * Math.PI) / 180) - p.Fg2 - p.Ff1) / p.mTotal
              : (p.Fg2 - p.Fg1 * Math.cos((p.theta * Math.PI) / 180) - p.Ff1) / p.mTotal;
            if (swapped > 0 && Math.abs(inputs.a.val - swapped) <= 0.06) {
              return "Check part (a): Remember F_∥1 uses sin θ, while F_⊥1 uses cos θ!";
            }
          }
          return "Check part (a) first—your acceleration affects parts (b) and (c). Double-check F_∥1 = m₁g sin θ, any friction forces, and F_net / (m₁ + m₂).";
        }

        if (!ftOk) {
          if (setup === "inclineHanging") {
            if (motionDir === "downIncline") {
              const wrongMinus = p.Fg2 - p.m2 * p.a;
              if (Math.abs(inputs.FT.val - wrongMinus) <= tolFT) {
                return "Part (a) is right! For part (b), since m₂ accelerates UPWARD, tension F_T must be larger than F_g2 (F_T = F_g2 + m₂a).";
              }
            } else {
              const wrongPlus = p.Fg2 + p.m2 * p.a;
              if (Math.abs(inputs.FT.val - wrongPlus) <= tolFT) {
                return "Part (a) is right! For part (b), since m₂ accelerates DOWNWARD, F_g2 is larger than tension (F_T = F_g2 − m₂a).";
              }
            }
          } else if (p.mu2 > 0) {
            const forgotFf2 = p.m2 * p.a;
            if (Math.abs(inputs.FT.val - forgotFf2) <= tolFT) {
              return "Part (a) is right! For part (b), don't forget friction F_f2 on the flat block: F_T = F_f2 + m₂a.";
            }
          }
          return "Part (a) is right! Re-check part (b) by isolating block m₂ and using F_net,2 = m₂a = F_larger − F_smaller.";
        }

        if (kinTarget !== "none") {
          return "Parts (a) and (b) are right! Double-check your kinematics formula and values in part (c).";
        }
        return null;
      },
      solutionHtml: buildSolutionHtml(p)
    };
  }

  // =========================================================================
  // TOPIC GENERATORS
  // =========================================================================
  function genInclineHangingFrictionless(opts) {
    if (opts && opts.subtypeKey) {
      const [s, m, f, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, m, f, kt, kg);
    }
    const motionDir = K.pickRand(["downIncline", "downIncline", "upIncline"]);
    return createProblem("inclineHanging", motionDir, "frictionless", "none", "");
  }

  function genInclineHangingFriction(opts) {
    if (opts && opts.subtypeKey) {
      const [s, m, f, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, m, f, kt, kg);
    }
    const motionDir = K.pickRand(["downIncline", "downIncline", "upIncline"]);
    return createProblem("inclineHanging", motionDir, "frictionIncline", "none", "");
  }

  function genFlatIncline(opts) {
    if (opts && opts.subtypeKey) {
      const [s, m, f, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, m, f, kt, kg);
    }
    const fric = K.pickRand(["frictionless", "flatOnly", "inclineOnly", "bothSame", "bothDiff"]);
    return createProblem("flatIncline", "downIncline", fric, "none", "");
  }

  function genPulleyKinematics(opts) {
    if (opts && opts.subtypeKey) {
      const [s, m, f, kt, kg] = opts.subtypeKey.split(":");
      return createProblem(s, m, f, kt, kg);
    }
    const setup = K.pickRand(["inclineHanging", "flatIncline"]);
    const motionDir = (setup === "inclineHanging") ? K.pickRand(["downIncline", "upIncline"]) : "downIncline";
    const fric = (setup === "inclineHanging")
      ? K.pickRand(["frictionless", "frictionIncline"])
      : K.pickRand(["frictionless", "bothSame", "flatOnly"]);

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
    return createProblem(setup, motionDir, fric, kt, kg);
  }

  window.PHYSICS_BUNDLES.push({
    id: "3204-ps07-inclines",
    setCode: "ps07",
    course: "Physics 3204",
    courseCode: "3204",
    unit: "Unit 1: Dynamics",
    practiceSet: "PS 07: Inclined Planes & Pulleys",
    topics: [
      { id: "incline-hanging-frictionless", label: "Incline + Hanging (Frictionless)", targetCount: 2, generate: genInclineHangingFrictionless },
      { id: "incline-hanging-friction", label: "Incline + Hanging (With Friction)", targetCount: 2, generate: genInclineHangingFriction },
      { id: "flat-incline", label: "Flat Surface + Incline", targetCount: 2, generate: genFlatIncline },
      { id: "pulley-kinematics", label: "Pulley + Kinematics Extensions", targetCount: 2, generate: genPulleyKinematics }
    ]
  });
})();
