(function () {
  const K = window.PhysicsKit;

  function drawCollisionSVG(p, isSolution) {
    const isDropIn = (p.setup === "stickRest" && p.variant === "dropIn");
    const W = isSolution ? 450 : 360;
    const H = isDropIn
      ? (isSolution ? 235 : 196)
      : (isSolution ? 212 : 168);
    const sf = p.sigFigs;

    function arrow(x1, y1, x2, y2, color, width, dashed = false) {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return "";
      const hL = Math.min(8.0, len * 0.45);
      const hW = Math.min(4.4, len * 0.28);
      const vx = dx / len, vy = dy / len;
      const bx = x2 - vx * (hL - 1), by = y2 - vy * (hL - 1);
      const px1 = x2 - vx * hL - vy * hW, py1 = y2 - vy * hL + vx * hW;
      const px2 = x2 - vx * hL + vy * hW, py2 = y2 - vy * hL - vx * hW;
      const dash = dashed ? `stroke-dasharray="4,3"` : "";
      return `
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${color}" stroke-width="${width}" ${dash}/>
        <polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${px1.toFixed(1)},${py1.toFixed(1)} ${px2.toFixed(1)},${py2.toFixed(1)}" fill="${color}"/>
      `;
    }

    function speedLines(cx, bw, yBodyBot, bh, dirSign) {
      if (dirSign === 0) return "";
      const lines = [0.24, 0.50, 0.76];
      let out = "";
      lines.forEach(frac => {
        const ly = yBodyBot - bh * frac;
        if (dirSign > 0) {
          out += `<line x1="${(cx - bw/2 - 22).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(cx - bw/2 - 5).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#64748b" stroke-width="1.35"/>`;
        } else {
          out += `<line x1="${(cx + bw/2 + 5).toFixed(1)}" y1="${ly.toFixed(1)}" x2="${(cx + bw/2 + 22).toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#64748b" stroke-width="1.35"/>`;
        }
      });
      return out;
    }

    function drawTrack(x1, x2, y) {
      return `
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#000" stroke-width="1.8"/>
        <line x1="${x1}" y1="${y + 5}" x2="${x2}" y2="${y + 5}" stroke="#94a3b8" stroke-width="1.1"/>
      `;
    }

    function drawCartBox(cx, yTrack, bw, bh, lbl, fill = "#fff", strokeCol = "#000", txtCol = "#000", floatingY = null) {
      const x0 = cx - bw / 2;
      const yBody = (floatingY !== null) ? floatingY : (yTrack - bh - 5);
      let s = `<rect x="${x0.toFixed(1)}" y="${yBody.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="4" ry="4" fill="${fill}" stroke="${strokeCol}" stroke-width="2.0"/>`;
      if (floatingY === null) {
        const wOff = Math.min(15, bw * 0.22);
        s += `<circle cx="${(x0 + wOff).toFixed(1)}" cy="${(yTrack - 4).toFixed(1)}" r="4.2" fill="#111"/>`;
        s += `<circle cx="${(x0 + bw - wOff).toFixed(1)}" cy="${(yTrack - 4).toFixed(1)}" r="4.2" fill="#111"/>`;
      }
      s += `<text x="${cx.toFixed(1)}" y="${(yBody + bh / 2 + 4.2).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isSolution ? 12.5 : 12}" font-weight="bold" fill="${txtCol}" text-anchor="middle">${lbl}</text>`;
      return { svg: s, topY: yBody, botY: yBody + bh };
    }

    function drawVelAbove(cx, topY, vVal, labelPrefix, isUnknown, isSolvedTarget) {
      const col = isSolvedTarget ? "#1d4ed8" : "#000";
      if (isUnknown && !isSolution) {
        return `<text x="${cx.toFixed(1)}" y="${(topY - 12).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="14" font-weight="bold" fill="#b91c1c" text-anchor="middle">${labelPrefix} = ?</text>`;
      }
      const vSign = Math.abs(vVal) < 1e-12 ? 0 : (vVal > 0 ? 1 : -1);
      if (vSign === 0) {
        return `<text x="${cx.toFixed(1)}" y="${(topY - 10).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="11.5" font-weight="bold" fill="#475569" text-anchor="middle">${labelPrefix} = 0 m/s</text>`;
      }
      const ay = topY - 12;
      const len = isSolution ? 23 : 20;
      let out = arrow(cx - len * vSign, ay, cx + len * vSign, ay, col, 1.95);
      const vTxt = `${K.formatSigFigs(Math.abs(vVal), sf)} m/s ${K.dirTag(vVal, p.dirPair)}`;
      out += `<text x="${cx.toFixed(1)}" y="${(ay - 8).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isSolution ? 12 : 11.5}" font-weight="bold" fill="${col}" text-anchor="middle">${vTxt}</text>`;
      return out;
    }

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="max-width:100%; height:auto;" xmlns="http://www.w3.org/2000/svg">`;
    const wDir = K.getDirWords(p.dirPair);

    if (isSolution) {
      svg += arrow(18, 16, 54, 16, "#0f172a", 2.0);
      svg += `<text x="60" y="20" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="#0f172a">(+) ${wDir.pos}</text>`;
    }

    const trackX1 = 70;
    const trackX2 = W - 16;
    const trackW = trackX2 - trackX1;
    const trackCx = (trackX1 + trackX2) / 2;

    const bh = isSolution ? 30 : 28;
    const yBefore = isDropIn
      ? (isSolution ? 115 : 94)
      : (isSolution ? 92 : 70);
    const yAfter = isDropIn
      ? (isSolution ? 196 : 172)
      : (isSolution ? 172 : 148);

    svg += `<text x="10" y="${(yBefore - bh / 2).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#475569" text-anchor="start">BEFORE</text>`;
    svg += drawTrack(trackX1, trackX2, yBefore);

    svg += `<text x="10" y="${(yAfter - bh / 2).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#475569" text-anchor="start">AFTER</text>`;
    svg += drawTrack(trackX1, trackX2, yAfter);

    const mALbl = (p.target === "findMA" && !isSolution) ? "A: ?" : `A: ${K.formatSigFigs(p.mA, sf)} kg`;
    const mBLbl = (p.target === "findMB" && !isSolution) ? "B: ?" : `B: ${K.formatSigFigs(p.mB, sf)} kg`;
    const bwA = Math.max(isSolution ? 78 : 70, mALbl.length * 6.3 + 14);
    const bwB = Math.max(isSolution ? 78 : 70, mBLbl.length * 6.3 + 14);

    const mAColor = (p.target === "findMA" && isSolution) ? "#1d4ed8" : "#000";
    const mBColor = (p.target === "findMB" && isSolution) ? "#1d4ed8" : "#000";

    function drawJoined(cx, yTr, vVal, labelPrefix, isUnknown, isSolvedTarget) {
      const totalW = bwA + bwB;
      const cxA = cx - totalW / 2 + bwA / 2;
      const cxB = cx + totalW / 2 - bwB / 2;
      const cA = drawCartBox(cxA, yTr, bwA, bh, mALbl, "#fff", mAColor, mAColor);
      const cB = drawCartBox(cxB, yTr, bwB, bh, mBLbl, "#fff", mBColor, mBColor);
      let out = cA.svg + cB.svg;
      const vSign = Math.abs(vVal) < 1e-12 ? 0 : (vVal > 0 ? 1 : -1);
      out += speedLines(cx, totalW, yTr - 5, bh, vSign);
      out += drawVelAbove(cx, cA.topY, vVal, labelPrefix, isUnknown, isSolvedTarget);
      return out;
    }

    // BEFORE state
    if (p.setup === "explosion") {
      const aOnLeft = (p.vpA <= p.vpB);
      const totalW = bwA + bwB;
      const cxLeft = trackCx - totalW / 2 + (aOnLeft ? bwA : bwB) / 2;
      const cxRight = trackCx + totalW / 2 - (aOnLeft ? bwB : bwA) / 2;
      const cL = drawCartBox(cxLeft, yBefore, aOnLeft ? bwA : bwB, bh, aOnLeft ? mALbl : mBLbl, "#fff", aOnLeft ? mAColor : mBColor, aOnLeft ? mAColor : mBColor);
      const cR = drawCartBox(cxRight, yBefore, aOnLeft ? bwB : bwA, bh, aOnLeft ? mBLbl : mALbl, "#fff", aOnLeft ? mBColor : mAColor, aOnLeft ? mBColor : mAColor);
      svg += cL.svg + cR.svg;
      if (p.variant === "movingTogether") {
        const vSign = Math.abs(p.vBefore) < 1e-12 ? 0 : (p.vBefore > 0 ? 1 : -1);
        svg += speedLines(trackCx, totalW, yBefore - 5, bh, vSign);
        svg += drawVelAbove(trackCx, cL.topY, p.vBefore, "v", false, false);
      } else {
        svg += `<text x="${trackCx}" y="${(cL.topY - 10).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="11.5" font-weight="bold" fill="#475569" text-anchor="middle">at rest (v = 0 m/s)</text>`;
      }
    } else if (isDropIn) {
      const cA = drawCartBox(trackCx, yBefore, bwA, bh, mALbl, "#fff", mAColor, mAColor);
      svg += cA.svg;
      const vSignA = Math.abs(p.vA) < 1e-12 ? 0 : (p.vA > 0 ? 1 : -1);
      svg += speedLines(trackCx, bwA, yBefore - 5, bh, vSignA);

      const bTop = cA.topY - bh - 26;
      const bX = trackCx + (vSignA >= 0 ? 48 : -48);
      const cB = drawCartBox(bX, yBefore, bwB, bh - 4, mBLbl, "#f1f5f9", mBColor, mBColor, bTop);
      svg += cB.svg;
      svg += arrow(bX, cB.botY + 3, bX, cB.botY + 19, "#475569", 1.8, true);

      svg += drawVelAbove(trackCx - (vSignA >= 0 ? 22 : -22), cA.topY, p.vA, "vA", p.target === "findVA", p.target === "findVA" && isSolution);
    } else {
      const aOnLeft = (p.vA >= p.vB);
      const xLeft = trackX1 + trackW * 0.25;
      const xRight = trackX1 + trackW * 0.75;
      const cxA = aOnLeft ? xLeft : xRight;
      const cxB = aOnLeft ? xRight : xLeft;

      const cA = drawCartBox(cxA, yBefore, bwA, bh, mALbl, "#fff", mAColor, mAColor);
      const cB = drawCartBox(cxB, yBefore, bwB, bh, mBLbl, "#fff", mBColor, mBColor);
      svg += cA.svg + cB.svg;

      const vSignA = Math.abs(p.vA) < 1e-12 ? 0 : (p.vA > 0 ? 1 : -1);
      const vSignB = Math.abs(p.vB) < 1e-12 ? 0 : (p.vB > 0 ? 1 : -1);
      svg += speedLines(cxA, bwA, yBefore - 5, bh, vSignA);
      svg += speedLines(cxB, bwB, yBefore - 5, bh, vSignB);

      svg += drawVelAbove(cxA, cA.topY, p.vA, "vA", p.target === "findVA", p.target === "findVA" && isSolution);
      svg += drawVelAbove(cxB, cB.topY, p.vB, "vB", p.target === "findVB", p.target === "findVB" && isSolution);
    }

    // AFTER state
    if (p.setup === "stickRest" || p.setup === "stickBoth") {
      svg += drawJoined(trackCx, yAfter, p.vp, "v'", p.target === "findVp", p.target === "findVp" && isSolution);
    } else {
      const aOnLeftAfter = (p.vpA <= p.vpB);
      const xLeft = trackX1 + trackW * 0.25;
      const xRight = trackX1 + trackW * 0.75;
      const cxA = aOnLeftAfter ? xLeft : xRight;
      const cxB = aOnLeftAfter ? xRight : xLeft;

      const cA = drawCartBox(cxA, yAfter, bwA, bh, mALbl, "#fff", mAColor, mAColor);
      const cB = drawCartBox(cxB, yAfter, bwB, bh, mBLbl, "#fff", mBColor, mBColor);
      svg += cA.svg + cB.svg;

      const vSignAp = Math.abs(p.vpA) < 1e-12 ? 0 : (p.vpA > 0 ? 1 : -1);
      const vSignBp = Math.abs(p.vpB) < 1e-12 ? 0 : (p.vpB > 0 ? 1 : -1);
      svg += speedLines(cxA, bwA, yAfter - 5, bh, vSignAp);
      svg += speedLines(cxB, bwB, yAfter - 5, bh, vSignBp);

      svg += drawVelAbove(cxA, cA.topY, p.vpA, "v'A", p.target === "findVpA", p.target === "findVpA" && isSolution);
      svg += drawVelAbove(cxB, cB.topY, p.vpB, "v'B", p.target === "findVpB", p.target === "findVpB" && isSolution);
    }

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
          <span class="panel-label">Before / After Momentum Diagram</span>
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
  // TOPIC 1: EXPLOSIONS & RECOIL
  // =========================================================================
  function generateExplosion(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sFlip = K.pickRand([1, -1]);

    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["atRestEqual", "atRestUnequal", "atRestUnequal", "movingTogether"]);
      target = (variant === "atRestEqual")
        ? K.pickRand(["findVpB", "findVpA"])
        : K.pickRand(["findVpB", "findVpA", "findMB"]);
    }

    const p = { setup: "explosion", variant, target, dirPair, sigFigs: sf };

    if (variant === "atRestEqual") {
      p.mA = Math.round(K.randBetween(2.0, 12.0) * 10) / 10;
      p.mB = p.mA;
      p.vBefore = 0;
      const vMag = Math.round(K.randBetween(2.5, 9.5) * 10) / 10;
      p.vpA = -sFlip * vMag;
      p.vpB = sFlip * vMag;
    } else if (variant === "atRestUnequal") {
      p.mA = Math.round(K.randBetween(2.5, 8.5) * 10) / 10;
      p.mB = Math.round(K.randBetween(9.0, 22.0) * 10) / 10;
      p.vBefore = 0;
      p.vpA = -sFlip * (Math.round(K.randBetween(4.0, 14.0) * 10) / 10);
      p.vpB = -(p.mA * p.vpA) / p.mB;
      if (target === "findVpA" || target === "findMB") {
        p.vpB = sFlip * (Math.round(K.randBetween(1.8, 5.5) * 10) / 10);
        if (target === "findVpA") p.vpA = -(p.mB * p.vpB) / p.mA;
        else p.mB = -(p.mA * p.vpA) / p.vpB;
      }
    } else {
      p.mA = Math.round(K.randBetween(3.0, 10.0) * 10) / 10;
      p.mB = Math.round(K.randBetween(4.0, 14.0) * 10) / 10;
      p.vBefore = sFlip * (Math.round(K.randBetween(2.5, 6.5) * 10) / 10);
      p.vpA = sFlip * (Math.round((Math.abs(p.vBefore) - K.randBetween(3.5, 6.0)) * 10) / 10);
      if (Math.abs(p.vpA) < 0.6) p.vpA = -sFlip * 1.5;
      p.vpB = ((p.mA + p.mB) * p.vBefore - p.mA * p.vpA) / p.mB;
      if (Math.abs(p.vpB) < 0.5) p.vpB = sFlip * 2.5;
      if (target === "findVpA" || target === "findMB") {
        p.vpB = sFlip * (Math.round((Math.abs(p.vBefore) + K.randBetween(2.2, 5.5)) * 10) / 10);
        if (target === "findVpA") {
          p.vpA = ((p.mA + p.mB) * p.vBefore - p.mB * p.vpB) / p.mA;
          if (Math.abs(p.vpA) < 0.4) { p.vpB += sFlip * 1.5; p.vpA = ((p.mA + p.mB) * p.vBefore - p.mB * p.vpB) / p.mA; }
        } else {
          p.mB = (p.mA * (p.vBefore - p.vpA)) / (p.vpB - p.vBefore);
        }
      }
    }

    const mAStr = `${K.formatSigFigs(p.mA, sf)} kg`, mBStr = `${K.formatSigFigs(p.mB, sf)} kg`;
    const vBefStr = K.formatSignedVec(p.vBefore, "m/s", dirPair, sf);
    const vpAStr = K.formatSignedVec(p.vpA, "m/s", dirPair, sf);
    const vpBStr = K.formatSignedVec(p.vpB, "m/s", dirPair, sf);
    const mATex = K.texSigFigs(p.mA, sf), mBTex = K.texSigFigs(p.mB, sf);
    const vBefTex = signedNumTex(p.vBefore, sf), vpATex = signedNumTex(p.vpA, sf), vpBTex = signedNumTex(p.vpB, sf);

    let prompt = "", tgtObj = {}, hint2 = "", subLines = "", finalBox = "";
    let rows = (target !== "findMB")
      ? `<tr><td>Mass A (m<sub>A</sub>):</td><td>${mAStr}</td></tr><tr><td>Mass B (m<sub>B</sub>):</td><td>${mBStr}</td></tr>`
      : `<tr><td>Mass A (m<sub>A</sub>):</td><td>${mAStr}</td></tr>`;
    rows += `<tr><td>Initial Velocity (v<sub>before</sub>):</td><td>${p.vBefore === 0 ? "0 m/s (at rest)" : vBefStr}</td></tr>`;
    if (target !== "findVpA") rows += `<tr><td>Final Velocity A (v'<sub>A</sub>):</td><td>${vpAStr}</td></tr>`;
    if (target !== "findVpB") rows += `<tr><td>Final Velocity B (v'<sub>B</sub>):</td><td>${vpBStr}</td></tr>`;

    if (variant === "atRestEqual") {
      if (target === "findVpB") {
        prompt = `Two ${mAStr} masses (A and B) are initially at rest together and explode apart. If Mass A moves at ${vpAStr} after the explosion, what is the velocity of Mass B?`;
      } else {
        prompt = `Two ${mAStr} masses (A and B) are initially at rest together and explode apart. If Mass B moves at ${vpBStr} after the explosion, what is the velocity of Mass A?`;
      }
    } else if (variant === "atRestUnequal") {
      if (target === "findVpB") prompt = `A ${mAStr} mass (A) and a ${mBStr} mass (B) are initially at rest together and explode apart. If Mass A moves at ${vpAStr}, what is the velocity of Mass B?`;
      else if (target === "findVpA") prompt = `A ${mAStr} mass (A) and a ${mBStr} mass (B) are initially at rest together and explode apart. If Mass B moves at ${vpBStr}, what is the velocity of Mass A?`;
      else prompt = `A ${mAStr} launcher (A) initially at rest fires a projectile (B) at ${vpBStr}. If the launcher recoils at ${vpAStr}, calculate the mass of the projectile (m<sub>B</sub>).`;
    } else {
      if (target === "findVpB") prompt = `A ${mAStr} cart (A) and a ${mBStr} cart (B) are coupled together and moving at ${vBefStr} when a spring pushes them apart. If Cart A ends up moving at ${vpAStr}, what is the final velocity of Cart B?`;
      else if (target === "findVpA") prompt = `A ${mAStr} cart (A) and a ${mBStr} cart (B) are coupled together and moving at ${vBefStr} when a spring pushes them apart. If Cart B ends up moving at ${vpBStr}, what is the final velocity of Cart A?`;
      else prompt = `A ${mAStr} cart (A) and a second cart (B) are moving together at ${vBefStr} when a spring pushes them apart. After separating, Cart A moves at ${vpAStr} and Cart B moves at ${vpBStr}. Find the mass of Cart B.`;
    }

    const pBefVal = (p.mA + p.mB) * p.vBefore;
    if (target === "findVpB") {
      const pAVal = p.mA * p.vpA;
      const rem = pBefVal - pAVal;
      tgtObj = { id: "vpB", label: "Final Velocity B (v'B)", expected: p.vpB, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vpB, dirPair), sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Expand to ${K.tex(`(m_A + m_B)\\vec{v}_{\\text{before}} = m_A\\vec{v}'_A + m_B\\vec{v}'_B`)}${p.vBefore === 0 ? " (total momentum before is 0)" : ""}.`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg} + ${mBTex}\\text{ kg})\\left(${vBefTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg})\\left(${vpATex}\\frac{\\text{m}}{\\text{s}}\\right) + (${mBTex}\\text{ kg})\\vec{v}'_B`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pBefVal)}\\text{ kg}\\cdot\\text{m/s} = ${signedMidTex(pAVal)}\\text{ kg}\\cdot\\text{m/s} + (${mBTex}\\text{ kg})\\vec{v}'_B`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(rem)}\\text{ kg}\\cdot\\text{m/s} = (${mBTex}\\text{ kg})\\vec{v}'_B`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}'_B = ${signedMidTex(p.vpB)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vpB, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Final Velocity of Mass B = ${vpBStr}`;
    } else if (target === "findVpA") {
      const pBVal = p.mB * p.vpB;
      const rem = pBefVal - pBVal;
      tgtObj = { id: "vpA", label: "Final Velocity A (v'A)", expected: p.vpA, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vpA, dirPair), sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Expand to ${K.tex(`(m_A + m_B)\\vec{v}_{\\text{before}} = m_A\\vec{v}'_A + m_B\\vec{v}'_B`)}${p.vBefore === 0 ? " (total momentum before is 0)" : ""}.`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg} + ${mBTex}\\text{ kg})\\left(${vBefTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg})\\vec{v}'_A + (${mBTex}\\text{ kg})\\left(${vpBTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pBefVal)}\\text{ kg}\\cdot\\text{m/s} = (${mATex}\\text{ kg})\\vec{v}'_A + (${signedMidTex(pBVal)}\\text{ kg}\\cdot\\text{m/s})`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(rem)}\\text{ kg}\\cdot\\text{m/s} = (${mATex}\\text{ kg})\\vec{v}'_A`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}'_A = ${signedMidTex(p.vpA)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vpA, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Final Velocity of Mass A = ${vpAStr}`;
    } else {
      const pAVal = p.mA * p.vpA;
      const lhsA = p.mA * p.vBefore;
      const coeff = p.vpB - p.vBefore;
      const rhs = lhsA - pAVal;
      tgtObj = { id: "mB", label: "Mass B (mB)", expected: p.mB, unit: "kg", hasDirection: false, sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Remember A and B move in opposite directions if starting from rest, so check their signs in ${K.tex(`(m_A + m_B)\\vec{v}_{\\text{before}} = m_A\\vec{v}'_A + m_B\\vec{v}'_B`)}.`;
      if (p.vBefore === 0) {
        subLines = `
          <span class="math-line">${K.tex(`(${mATex}\\text{ kg} + m_B)\\left(0\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg})\\left(${vpATex}\\frac{\\text{m}}{\\text{s}}\\right) + m_B\\left(${vpBTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
          <span class="math-line math-gap">${K.tex(`0\\text{ kg}\\cdot\\text{m/s} = ${signedMidTex(pAVal)}\\text{ kg}\\cdot\\text{m/s} + m_B\\left(${vpBTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
          <span class="math-line math-gap">${K.tex(`${signedMidTex(-pAVal)}\\text{ kg}\\cdot\\text{m/s} = m_B\\left(${vpBTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
          <span class="math-line math-gap">${K.tex(`m_B = ${K.fmtMid(p.mB)}\\text{ kg} \\approx ${K.texSigFigs(p.mB, sf)}\\text{ kg}`)}</span>
        `;
      } else {
        subLines = `
          <span class="math-line">${K.tex(`(${mATex}\\text{ kg} + m_B)\\left(${vBefTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg})\\left(${vpATex}\\frac{\\text{m}}{\\text{s}}\\right) + m_B\\left(${vpBTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
          <span class="math-line math-gap">${K.tex(`${signedMidTex(rhs)}\\text{ kg}\\cdot\\text{m/s} = m_B\\left(${signedMidTex(coeff)}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
          <span class="math-line math-gap">${K.tex(`m_B = ${K.fmtMid(p.mB)}\\text{ kg} \\approx ${K.texSigFigs(p.mB, sf)}\\text{ kg}`)}</span>
        `;
      }
      finalBox = `Mass of B = ${mBStr}`;
    }

    const solSteps = `
      <div class="part-heading">Conservation of Momentum (${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")})</div>
      <div class="step-box"><strong>Step 1 — Expand System:</strong><div class="math-callout">${K.tex(`\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}} \\implies (m_A + m_B)\\vec{v}_{\\text{before}} = m_A\\vec{v}'_A + m_B\\vec{v}'_B`)}</div></div>
      <div class="step-box"><strong>Step 2 — Substitute &amp; Solve:</strong><div class="math-callout">${subLines}</div></div>
      <div class="final-box">${finalBox}</div>
    `;

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawCollisionSVG(p, false),
      targets: [tgtObj],
      hints: [
        `Start with the Law of Conservation of Momentum: ${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")}. Because A and B start joined together and separate, use ${K.tex("(m_A + m_B)\\vec{v}_{\\text{before}} = m_A\\vec{v}'_A + m_B\\vec{v}'_B")}.`,
        hint2
      ],
      diagnose(inputs) {
        if (target === "findVpB" && variant !== "movingTogether") {
          const pOnly = Math.abs(p.mA * p.vpA);
          if (Math.abs(Math.abs(inputs.vpB.val) - pOnly) <= Math.max(pOnly * 0.04, 0.2) && Math.abs(p.mB - 1) > 0.1) {
            return "You calculated the momentum of A, which is equal in magnitude to B's momentum—don't forget to divide by m_B to get velocity!";
          }
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawCollisionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  // =========================================================================
  // TOPIC 2: STICK TOGETHER — ONE INITIALLY AT REST
  // =========================================================================
  function generateStickRest(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sFlip = K.pickRand([1, -1]);

    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["hitRest", "dropIn"]);
      target = K.pickRand(["findVp", "findVp", "findVA", "findMB"]);
    }

    const p = { setup: "stickRest", variant, target, dirPair, sigFigs: sf };
    p.mA = Math.round(K.randBetween(18.0, 85.0) * 10) / 10;
    p.mB = Math.round(K.randBetween(12.0, 95.0) * 10) / 10;
    p.vB = 0;
    p.vA = sFlip * (Math.round(K.randBetween(3.5, 12.0) * 10) / 10);
    p.vp = (p.mA * p.vA) / (p.mA + p.mB);

    if (target === "findVA" || target === "findMB") {
      p.vp = sFlip * (Math.round(K.randBetween(1.5, 4.2) * 10) / 10);
      if (target === "findVA") {
        p.vA = ((p.mA + p.mB) * p.vp) / p.mA;
      } else {
        p.vA = sFlip * (Math.round((Math.abs(p.vp) + K.randBetween(2.5, 6.5)) * 10) / 10);
        p.mB = (p.mA * (p.vA - p.vp)) / p.vp;
      }
    }

    const mAStr = `${K.formatSigFigs(p.mA, sf)} kg`, mBStr = `${K.formatSigFigs(p.mB, sf)} kg`;
    const vAStr = K.formatSignedVec(p.vA, "m/s", dirPair, sf);
    const vpStr = K.formatSignedVec(p.vp, "m/s", dirPair, sf);
    const mATex = K.texSigFigs(p.mA, sf), mBTex = K.texSigFigs(p.mB, sf);
    const vATex = signedNumTex(p.vA, sf), vpTex = signedNumTex(p.vp, sf);

    let prompt = "", tgtObj = {}, hint2 = "", subLines = "", finalBox = "";
    let rows = "";
    if (target !== "findMB") rows += `<tr><td>Mass A (m<sub>A</sub>):</td><td>${mAStr}</td></tr><tr><td>Mass B (m<sub>B</sub>):</td><td>${mBStr}</td></tr>`;
    else rows += `<tr><td>Mass A (m<sub>A</sub>):</td><td>${mAStr}</td></tr>`;
    if (target !== "findVA") rows += `<tr><td>Initial Velocity A (v<sub>A</sub>):</td><td>${vAStr}</td></tr>`;
    rows += `<tr><td>Initial Velocity B (v<sub>B</sub>):</td><td>0 m/s (at rest)</td></tr>`;
    if (target !== "findVp") rows += `<tr><td>Combined Velocity (v'):</td><td>${vpStr}</td></tr>`;

    if (variant === "dropIn") {
      if (target === "findVp") prompt = `A ${mAStr} utility cart (A) is rolling at ${vAStr} on a frictionless track when a ${mBStr} block of cargo (B) is dropped directly into it from above. What is their combined velocity after the cargo lands?`;
      else if (target === "findVA") prompt = `An empty ${mAStr} utility cart (A) is rolling along a frictionless track when a ${mBStr} block of cargo (B) is dropped directly into it from above. The cart and cargo then move together at ${vpStr}. What was the initial velocity of the cart?`;
      else prompt = `A ${mAStr} utility cart (A) rolling at ${vAStr} has a block of cargo (B) dropped directly into it from above. They then move together at ${vpStr}. What is the mass of the cargo (m<sub>B</sub>)?`;
    } else {
      if (target === "findVp") prompt = `A ${mAStr} object (A) moving at ${vAStr} collides with and sticks to a stationary ${mBStr} object (B). What is their final velocity as they move together?`;
      else if (target === "findVA") prompt = `A ${mAStr} object (A) collides with and sticks to a stationary ${mBStr} object (B). After the collision, they move together at ${vpStr}. What was the initial velocity of A?`;
      else prompt = `A ${mAStr} object (A) moving at ${vAStr} collides with and sticks to a stationary object (B). Together they move at ${vpStr}. What is the mass of B (m<sub>B</sub>)?`;
    }

    const dropNote = (variant === "dropIn") ? " The dropped cargo has zero horizontal momentum before landing (v_B = 0 m/s)." : "";

    if (target === "findVp") {
      const pAVal = p.mA * p.vA;
      const mTot = K.fmtMid(p.mA + p.mB);
      tgtObj = { id: "vp", label: "Combined Velocity (v')", expected: p.vp, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vp, dirPair), sigFigs: sf };
      hint2 = `Set ${K.tex("v_B = 0\\text{ m/s}")} and divide the initial momentum by the combined mass ${K.tex("(m_A + m_B)")}.${dropNote}`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\left(${vATex}\\frac{\\text{m}}{\\text{s}}\\right) + (${mBTex}\\text{ kg})\\left(0\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg} + ${mBTex}\\text{ kg})\\vec{v}'`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pAVal)}\\text{ kg}\\cdot\\text{m/s} = (${mTot}\\text{ kg})\\vec{v}'`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}' = ${signedMidTex(p.vp)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vp, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Combined Final Velocity = ${vpStr}`;
    } else if (target === "findVA") {
      const mTot = K.fmtMid(p.mA + p.mB);
      const pTot = (p.mA + p.mB) * p.vp;
      tgtObj = { id: "vA", label: "Initial Velocity A (vA)", expected: p.vA, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vA, dirPair), sigFigs: sf };
      hint2 = `Find the total momentum after (${K.tex("(m_A + m_B)\\vec{v}'")}), set it equal to ${K.tex("m_A\\vec{v}_A")}, and solve for ${K.tex("\\vec{v}_A")}.${dropNote}`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\vec{v}_A + (${mBTex}\\text{ kg})\\left(0\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg} + ${mBTex}\\text{ kg})\\left(${vpTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`(${mATex}\\text{ kg})\\vec{v}_A = (${mTot}\\text{ kg})\\left(${vpTex}\\frac{\\text{m}}{\\text{s}}\\right) = ${signedMidTex(pTot)}\\text{ kg}\\cdot\\text{m/s}`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}_A = ${signedMidTex(p.vA)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vA, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Initial Velocity of A = ${vAStr}`;
    } else {
      const pAVal = p.mA * p.vA;
      const rhsA = p.mA * p.vp;
      const num = pAVal - rhsA;
      tgtObj = { id: "mB", label: "Mass B (mB)", expected: p.mB, unit: "kg", hasDirection: false, sigFigs: sf };
      hint2 = `Set ${K.tex("v_B = 0\\text{ m/s}")}, expand ${K.tex("(m_A + m_B)\\vec{v}' = m_A\\vec{v}' + m_B\\vec{v}'")}, and solve for ${K.tex("m_B")}.${dropNote}`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\left(${vATex}\\frac{\\text{m}}{\\text{s}}\\right) + m_B\\left(0\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg} + m_B)\\left(${vpTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pAVal)}\\text{ kg}\\cdot\\text{m/s} = ${signedMidTex(rhsA)}\\text{ kg}\\cdot\\text{m/s} + m_B\\left(${vpTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(num)}\\text{ kg}\\cdot\\text{m/s} = m_B\\left(${vpTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`m_B = ${K.fmtMid(p.mB)}\\text{ kg} \\approx ${K.texSigFigs(p.mB, sf)}\\text{ kg}`)}</span>
      `;
      finalBox = `Mass of B = ${mBStr}`;
    }

    const solSteps = `
      <div class="part-heading">Conservation of Momentum (${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")})</div>
      <div class="step-box"><strong>Step 1 — Expand System:</strong><div class="math-callout">${K.tex(`\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}} \\implies m_A\\vec{v}_A + m_B\\vec{v}_B = (m_A + m_B)\\vec{v}'`)}</div></div>
      <div class="step-box"><strong>Step 2 — Substitute &amp; Solve:</strong><div class="math-callout">${subLines}</div></div>
      <div class="final-box">${finalBox}</div>
    `;

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawCollisionSVG(p, false),
      targets: [tgtObj],
      hints: [
        `Start with ${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")}. Since the two masses stick together, use ${K.tex("m_A\\vec{v}_A + m_B\\vec{v}_B = (m_A + m_B)\\vec{v}'")}.`,
        hint2
      ],
      diagnose(inputs) {
        if (target === "findVp") {
          const forgotB = Math.abs(p.vA);
          const divByB = Math.abs((p.mA * p.vA) / p.mB);
          const stu = Math.abs(inputs.vp.val);
          if (Math.abs(stu - divByB) <= Math.max(divByB * 0.04, 0.05) || Math.abs(stu - forgotB) <= 0.05) {
            return "Remember: after sticking together, both masses move as one combined mass (m_A + m_B)!";
          }
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawCollisionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  // =========================================================================
  // TOPIC 3: STICK TOGETHER — BOTH INITIALLY MOVING
  // =========================================================================
  function generateStickBoth(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sFlip = K.pickRand([1, -1]);

    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["headOn", "headOn", "sameDir"]);
      target = K.pickRand(["findVp", "findVp", "findVA"]);
    }

    const p = { setup: "stickBoth", variant, target, dirPair, sigFigs: sf };
    p.mA = Math.round(K.randBetween(45.0, 95.0) * 10) / 10;
    p.mB = Math.round(K.randBetween(40.0, 85.0) * 10) / 10;

    if (variant === "headOn") {
      p.vA = sFlip * (Math.round(K.randBetween(3.0, 8.5) * 10) / 10);
      p.vB = -sFlip * (Math.round(K.randBetween(2.5, 8.0) * 10) / 10);
      p.vp = (p.mA * p.vA + p.mB * p.vB) / (p.mA + p.mB);
      if (Math.abs(p.vp) < 0.35) {
        p.vA += sFlip * 1.4;
        p.vp = (p.mA * p.vA + p.mB * p.vB) / (p.mA + p.mB);
      }
      if (target === "findVA") {
        p.vp = sFlip * (Math.random() < 0.5 ? 1 : -1) * (Math.round(K.randBetween(0.5, 2.2) * 10) / 10);
        p.vA = ((p.mA + p.mB) * p.vp - p.mB * p.vB) / p.mA;
      }
    } else {
      const vbMag = Math.round(K.randBetween(1.5, 4.5) * 10) / 10;
      const vaMag = Math.round((vbMag + K.randBetween(3.0, 7.0)) * 10) / 10;
      p.vA = sFlip * vaMag;
      p.vB = sFlip * vbMag;
      p.vp = (p.mA * p.vA + p.mB * p.vB) / (p.mA + p.mB);
      if (target === "findVA") {
        p.vp = sFlip * (Math.round(((vbMag + vaMag) * 0.52) * 10) / 10);
        p.vA = ((p.mA + p.mB) * p.vp - p.mB * p.vB) / p.mA;
      }
    }

    const mAStr = `${K.formatSigFigs(p.mA, sf)} kg`, mBStr = `${K.formatSigFigs(p.mB, sf)} kg`;
    const vAStr = K.formatSignedVec(p.vA, "m/s", dirPair, sf);
    const vBStr = K.formatSignedVec(p.vB, "m/s", dirPair, sf);
    const vpStr = K.formatSignedVec(p.vp, "m/s", dirPair, sf);
    const mATex = K.texSigFigs(p.mA, sf), mBTex = K.texSigFigs(p.mB, sf);
    const vATex = signedNumTex(p.vA, sf), vBTex = signedNumTex(p.vB, sf), vpTex = signedNumTex(p.vp, sf);

    let prompt = "", tgtObj = {}, hint2 = "", subLines = "", finalBox = "";
    let rows = `<tr><td>Mass A (m<sub>A</sub>):</td><td>${mAStr}</td></tr><tr><td>Mass B (m<sub>B</sub>):</td><td>${mBStr}</td></tr>`;
    if (target !== "findVA") rows += `<tr><td>Initial Velocity A (v<sub>A</sub>):</td><td>${vAStr}</td></tr>`;
    rows += `<tr><td>Initial Velocity B (v<sub>B</sub>):</td><td>${vBStr}</td></tr>`;
    if (target !== "findVp") rows += `<tr><td>Combined Velocity (v'):</td><td>${vpStr}</td></tr>`;

    const collWord = (variant === "headOn") ? "head-on " : "";
    if (target === "findVp") {
      prompt = `A ${mAStr} object (A) moving at ${vAStr} collides ${collWord}with a ${mBStr} object (B) moving at ${vBStr}, and they stick together. What is their final velocity immediately after the collision?`;
      const pAVal = p.mA * p.vA, pBVal = p.mB * p.vB, pTot = pAVal + pBVal, mTot = K.fmtMid(p.mA + p.mB);
      tgtObj = { id: "vp", label: "Combined Velocity (v')", expected: p.vp, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vp, dirPair), sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). ${variant === "headOn" ? "Make sure the opposing velocities have opposite signs, then divide total momentum by " : "Add both initial momenta, then divide by "}${K.tex("(m_A + m_B)")}.`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\left(${vATex}\\frac{\\text{m}}{\\text{s}}\\right) + (${mBTex}\\text{ kg})\\left(${vBTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg} + ${mBTex}\\text{ kg})\\vec{v}'`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pAVal)}\\text{ kg}\\cdot\\text{m/s} + (${signedMidTex(pBVal)}\\text{ kg}\\cdot\\text{m/s}) = (${mTot}\\text{ kg})\\vec{v}'`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pTot)}\\text{ kg}\\cdot\\text{m/s} = (${mTot}\\text{ kg})\\vec{v}'`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}' = ${signedMidTex(p.vp)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vp, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Combined Final Velocity = ${vpStr}`;
    } else {
      prompt = `A ${mAStr} object (A) collides ${collWord}with a ${mBStr} object (B) moving at ${vBStr}. They stick together and move at ${vpStr}. What was the initial velocity of A?`;
      const pBVal = p.mB * p.vB, pTot = (p.mA + p.mB) * p.vp, rem = pTot - pBVal;
      tgtObj = { id: "vA", label: "Initial Velocity A (vA)", expected: p.vA, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vA, dirPair), sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Calculate ${K.tex("p_{\\text{after}} = (m_A + m_B)\\vec{v}'")}, subtract ${K.tex("m_B\\vec{v}_B")}, and divide by ${K.tex("m_A")}.`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\vec{v}_A + (${mBTex}\\text{ kg})\\left(${vBTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg} + ${mBTex}\\text{ kg})\\left(${vpTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`(${mATex}\\text{ kg})\\vec{v}_A + (${signedMidTex(pBVal)}\\text{ kg}\\cdot\\text{m/s}) = ${signedMidTex(pTot)}\\text{ kg}\\cdot\\text{m/s}`)}</span>
        <span class="math-line math-gap">${K.tex(`(${mATex}\\text{ kg})\\vec{v}_A = ${signedMidTex(rem)}\\text{ kg}\\cdot\\text{m/s}`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}_A = ${signedMidTex(p.vA)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vA, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Initial Velocity of A = ${vAStr}`;
    }

    const solSteps = `
      <div class="part-heading">Conservation of Momentum (${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")})</div>
      <div class="step-box"><strong>Step 1 — Expand System:</strong><div class="math-callout">${K.tex(`\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}} \\implies m_A\\vec{v}_A + m_B\\vec{v}_B = (m_A + m_B)\\vec{v}'`)}</div></div>
      <div class="step-box"><strong>Step 2 — Substitute &amp; Solve:</strong><div class="math-callout">${subLines}</div></div>
      <div class="final-box">${finalBox}</div>
    `;

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawCollisionSVG(p, false),
      targets: [tgtObj],
      hints: [
        `Start with ${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")}. Because both move before and stick together after, use ${K.tex("m_A\\vec{v}_A + m_B\\vec{v}_B = (m_A + m_B)\\vec{v}'")}.`,
        hint2
      ],
      diagnose(inputs) {
        if (variant === "headOn" && target === "findVp") {
          const wrongSameSign = (p.mA * Math.abs(p.vA) + p.mB * Math.abs(p.vB)) / (p.mA + p.mB);
          if (Math.abs(Math.abs(inputs.vp.val) - wrongSameSign) <= Math.max(wrongSameSign * 0.04, 0.08)) {
            return "Watch your direction signs! In a head-on collision, one initial velocity must be positive and the other negative.";
          }
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawCollisionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  // =========================================================================
  // TOPIC 4: SEPARATE BEFORE & AFTER (BOUNCE / REBOUND)
  // =========================================================================
  function generateBounce(opts) {
    const sf = K.pickRand([2, 3]);
    const dirPair = K.pickRand(["RL", "EW"]);
    const w = K.getDirWords(dirPair);
    const sFlip = K.pickRand([1, -1]);

    let variant, target;
    if (opts && opts.subtypeKey) {
      [variant, target] = opts.subtypeKey.split(":");
    } else {
      variant = K.pickRand(["headOnRebound", "headOnRebound", "sameDirOvertake", "hitRestSeparate"]);
      target = K.pickRand(["findVpA", "findVpA", "findVpB"]);
    }

    const p = { setup: "bounce", variant, target, dirPair, sigFigs: sf };

    for (let attempt = 0; attempt < 50; attempt++) {
      p.mA = Math.round(K.randBetween(1.0, 6.0) * 100) / 100;
      p.mB = Math.round(K.randBetween(0.8, 5.0) * 100) / 100;
      if (variant === "headOnRebound") {
        p.vA = sFlip * (Math.round(K.randBetween(1.5, 6.0) * 10) / 10);
        p.vB = -sFlip * (Math.round(K.randBetween(0.8, 4.5) * 10) / 10);
      } else if (variant === "sameDirOvertake") {
        const vbMag = Math.round(K.randBetween(0.8, 3.0) * 10) / 10;
        const vaMag = Math.round((vbMag + K.randBetween(2.0, 5.5)) * 10) / 10;
        p.vA = sFlip * vaMag;
        p.vB = sFlip * vbMag;
      } else {
        p.vA = sFlip * (Math.round(K.randBetween(2.0, 7.5) * 10) / 10);
        p.vB = 0;
      }

      const e = K.randBetween(0.55, 0.92);
      const vpBExact = (p.mA * p.vA + p.mB * p.vB + p.mA * e * (p.vA - p.vB)) / (p.mA + p.mB);
      p.vpB = Math.round(vpBExact * 10) / 10;
      if (Math.abs(p.vpB) < 0.35) continue;

      p.vpA = (p.mA * p.vA + p.mB * p.vB - p.mB * p.vpB) / p.mA;
      if (Math.abs(p.vpA) < 0.35) continue;

      const keBefore = 0.5 * p.mA * p.vA * p.vA + 0.5 * p.mB * p.vB * p.vB;
      const keAfter = 0.5 * p.mA * p.vpA * p.vpA + 0.5 * p.mB * p.vpB * p.vpB;
      const noPassThrough = sFlip > 0 ? (p.vpA <= p.vpB + 0.01) : (p.vpA >= p.vpB - 0.01);
      if (keAfter <= keBefore + 1e-6 && noPassThrough) break;
    }

    if (target === "findVpB") {
      p.vpA = Math.round(p.vpA * 10) / 10;
      if (Math.abs(p.vpA) < 0.3) p.vpA = sFlip * 0.4;
      p.vpB = (p.mA * p.vA + p.mB * p.vB - p.mA * p.vpA) / p.mB;
    }

    const mAStr = `${K.formatSigFigs(p.mA, sf)} kg`, mBStr = `${K.formatSigFigs(p.mB, sf)} kg`;
    const vAStr = K.formatSignedVec(p.vA, "m/s", dirPair, sf);
    const vBStr = K.formatSignedVec(p.vB, "m/s", dirPair, sf);
    const vpAStr = K.formatSignedVec(p.vpA, "m/s", dirPair, sf);
    const vpBStr = K.formatSignedVec(p.vpB, "m/s", dirPair, sf);
    const mATex = K.texSigFigs(p.mA, sf), mBTex = K.texSigFigs(p.mB, sf);
    const vATex = signedNumTex(p.vA, sf), vBTex = signedNumTex(p.vB, sf);
    const vpATex = signedNumTex(p.vpA, sf), vpBTex = signedNumTex(p.vpB, sf);

    const bInitPhrase = (variant === "hitRestSeparate") ? `stationary ${mBStr} cart (B)` : `${mBStr} cart (B) travelling at ${vBStr}`;
    let prompt = "", tgtObj = {}, hint2 = "", subLines = "", finalBox = "";

    let rows = `<tr><td>Mass A (m<sub>A</sub>):</td><td>${mAStr}</td></tr><tr><td>Mass B (m<sub>B</sub>):</td><td>${mBStr}</td></tr>`;
    rows += `<tr><td>Initial Velocity A (v<sub>A</sub>):</td><td>${vAStr}</td></tr>`;
    rows += `<tr><td>Initial Velocity B (v<sub>B</sub>):</td><td>${p.vB === 0 ? "0 m/s (at rest)" : vBStr}</td></tr>`;
    if (target !== "findVpA") rows += `<tr><td>Final Velocity A (v'<sub>A</sub>):</td><td>${vpAStr}</td></tr>`;
    if (target !== "findVpB") rows += `<tr><td>Final Velocity B (v'<sub>B</sub>):</td><td>${vpBStr}</td></tr>`;

    const pA = p.mA * p.vA, pB = p.mB * p.vB, pBef = pA + pB;
    if (target === "findVpA") {
      prompt = `Cart A (${mAStr}) is initially travelling at ${vAStr} and collides with a ${bInitPhrase}. After they collide, Cart B moves at ${vpBStr}. Calculate the velocity of Cart A after the collision.`;
      const pBp = p.mB * p.vpB, rem = pBef - pBp;
      tgtObj = { id: "vpA", label: "Final Velocity A (v'A)", expected: p.vpA, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vpA, dirPair), sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Find total momentum before (${K.tex("m_A\\vec{v}_A + m_B\\vec{v}_B")}), subtract ${K.tex("m_B\\vec{v}'_B")}, and divide by ${K.tex("m_A")}.`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\left(${vATex}\\frac{\\text{m}}{\\text{s}}\\right) + (${mBTex}\\text{ kg})\\left(${vBTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg})\\vec{v}'_A + (${mBTex}\\text{ kg})\\left(${vpBTex}\\frac{\\text{m}}{\\text{s}}\\right)`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pA)}\\text{ kg}\\cdot\\text{m/s} + (${signedMidTex(pB)}\\text{ kg}\\cdot\\text{m/s}) = (${mATex}\\text{ kg})\\vec{v}'_A + (${signedMidTex(pBp)}\\text{ kg}\\cdot\\text{m/s})`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pBef)}\\text{ kg}\\cdot\\text{m/s} = (${mATex}\\text{ kg})\\vec{v}'_A + (${signedMidTex(pBp)}\\text{ kg}\\cdot\\text{m/s})`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(rem)}\\text{ kg}\\cdot\\text{m/s} = (${mATex}\\text{ kg})\\vec{v}'_A`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}'_A = ${signedMidTex(p.vpA)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vpA, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Final Velocity of Cart A = ${vpAStr}`;
    } else {
      prompt = `Cart A (${mAStr}) is initially travelling at ${vAStr} and collides with a ${bInitPhrase}. After they collide, Cart A moves at ${vpAStr}. Calculate the velocity of Cart B after the collision.`;
      const pAp = p.mA * p.vpA, rem = pBef - pAp;
      tgtObj = { id: "vpB", label: "Final Velocity B (v'B)", expected: p.vpB, unit: "m/s", hasDirection: true, dirOptions: [w.pos, w.neg], expectedDir: K.dirTag(p.vpB, dirPair), sigFigs: sf };
      hint2 = `Let ${w.pos} be (+) and ${w.neg} be (&minus;). Find total momentum before (${K.tex("m_A\\vec{v}_A + m_B\\vec{v}_B")}), subtract ${K.tex("m_A\\vec{v}'_A")}, and divide by ${K.tex("m_B")}.`;
      subLines = `
        <span class="math-line">${K.tex(`(${mATex}\\text{ kg})\\left(${vATex}\\frac{\\text{m}}{\\text{s}}\\right) + (${mBTex}\\text{ kg})\\left(${vBTex}\\frac{\\text{m}}{\\text{s}}\\right) = (${mATex}\\text{ kg})\\left(${vpATex}\\frac{\\text{m}}{\\text{s}}\\right) + (${mBTex}\\text{ kg})\\vec{v}'_B`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(pBef)}\\text{ kg}\\cdot\\text{m/s} = ${signedMidTex(pAp)}\\text{ kg}\\cdot\\text{m/s} + (${mBTex}\\text{ kg})\\vec{v}'_B`)}</span>
        <span class="math-line math-gap">${K.tex(`${signedMidTex(rem)}\\text{ kg}\\cdot\\text{m/s} = (${mBTex}\\text{ kg})\\vec{v}'_B`)}</span>
        <span class="math-line math-gap">${K.tex(`\\vec{v}'_B = ${signedMidTex(p.vpB)}\\frac{\\text{m}}{\\text{s}} \\approx ${signedNumTex(p.vpB, sf)}\\frac{\\text{m}}{\\text{s}}`)}</span>
      `;
      finalBox = `Final Velocity of Cart B = ${vpBStr}`;
    }

    const solSteps = `
      <div class="part-heading">Conservation of Momentum (${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")})</div>
      <div class="step-box"><strong>Step 1 — Expand System:</strong><div class="math-callout">${K.tex(`\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}} \\implies m_A\\vec{v}_A + m_B\\vec{v}_B = m_A\\vec{v}'_A + m_B\\vec{v}'_B`)}</div></div>
      <div class="step-box"><strong>Step 2 — Substitute &amp; Solve:</strong><div class="math-callout">${subLines}</div></div>
      <div class="final-box">${finalBox}</div>
    `;

    return {
      subtypeKey: `${variant}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawCollisionSVG(p, false),
      targets: [tgtObj],
      hints: [
        `Start with ${K.tex("\\vec{p}_{\\text{before}} = \\vec{p}_{\\text{after}}")}. Since both carts remain separate before and after, use ${K.tex("m_A\\vec{v}_A + m_B\\vec{v}_B = m_A\\vec{v}'_A + m_B\\vec{v}'_B")}.`,
        hint2
      ],
      diagnose(inputs) {
        if (variant === "headOnRebound" && target === "findVpA") {
          const stu = Math.abs(inputs.vpA.val);
          const wrongSignVB = Math.abs((p.mA * p.vA + p.mB * (-p.vB) - p.mB * p.vpB) / p.mA);
          const wrongSignVpB = Math.abs((p.mA * p.vA + p.mB * p.vB - p.mB * (-p.vpB)) / p.mA);
          if (Math.abs(stu - wrongSignVB) <= 0.08 || Math.abs(stu - wrongSignVpB) <= 0.08) {
            return "Watch your direction signs! Double-check which velocities point [Left] (−) vs [Right] (+) before substituting.";
          }
        }
        return null;
      },
      solutionHtml: buildSolutionCard(drawCollisionSVG(p, true), rows, `Let ${w.pos} be (+) and ${w.neg} be (&minus;).`, solSteps)
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps07-collisions",
    setCode: "ps07",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 07: Conservation of Momentum",
    topics: [
      { id: "explosions", label: "Explosions & Recoil", targetCount: 2, generate: generateExplosion },
      { id: "stick-rest", label: "Stick Together (One at Rest)", targetCount: 2, generate: generateStickRest },
      { id: "stick-both", label: "Stick Together (Both Moving)", targetCount: 2, generate: generateStickBoth },
      { id: "bounce", label: "Separate After (Bounce)", targetCount: 2, generate: generateBounce }
    ]
  });
})();
