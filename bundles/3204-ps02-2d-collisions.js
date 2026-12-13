(function () {
  "use strict";

  const SIG_FIGS = 2;

  function roundToSF(val, sigFigs = SIG_FIGS) {
    if (!isFinite(val) || val === 0) return 0;
    return Number(Number(val).toPrecision(sigFigs));
  }

  function fmtGiven(val) {
    if (!isFinite(val)) return "—";
    if (val === 0) return "0";
    return String(val);
  }

  function fmtMid(val) {
    if (!isFinite(val)) return "—";
    if (Math.abs(val) < 1e-12) return "0";
    const midSF = SIG_FIGS === 2 ? 4 : 5;
    const abs = Math.abs(val);
    const threshold = Math.pow(10, midSF);
    if (abs >= threshold) return String(Math.round(val));
    const rounded = Number(val.toPrecision(midSF));
    if (Math.abs(rounded) < 1e-4) {
      return rounded.toFixed(7).replace(/\.?0+$/, "");
    }
    return String(rounded);
  }

  function approxMatch(userVal, targetVal, relTol = 0.05) {
    if (isNaN(userVal) || isNaN(targetVal)) return false;
    if (targetVal === 0) return Math.abs(userVal) < 0.05;
    return Math.abs(userVal - targetVal) <= Math.max(0.05, Math.abs(targetVal) * relTol);
  }

  function cBadge(lbl) {
    return `<span style="display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;border-radius:50%;border:1.4px solid #111;font-size:11.5px;font-weight:700;margin:0 2px;vertical-align:middle;">${lbl}</span>`;
  }

  // =========================================================================
  // COMPASS & VECTOR GEOMETRY HELPERS
  // =========================================================================
  const DIR_VEC = {
    E: { x: 1, y: 0 },
    W: { x: -1, y: 0 },
    N: { x: 0, y: 1 },
    S: { x: 0, y: -1 }
  };

  const DIR_WORD = { E: "east", W: "west", N: "north", S: "south" };
  const OPP_DIR = { E: "W", W: "E", N: "S", S: "N" };

  function isHoriz(d) {
    return d === "E" || d === "W";
  }

  function orthoDirs(d) {
    return isHoriz(d) ? ["N", "S"] : ["E", "W"];
  }

  function formatAngleBracket(angObj, isComputed = false) {
    const degStr = isComputed ? fmtMid(angObj.deg) : fmtGiven(angObj.deg);
    return `[${degStr}° ${angObj.toward} of ${angObj.of}]`;
  }

  function vecFromCardinal(mag, dir) {
    const u = DIR_VEC[dir];
    return { x: mag * u.x, y: mag * u.y };
  }

  function vecFromCompass(mag, deg, toward, of) {
    const rad = (deg * Math.PI) / 180;
    const adjMag = mag * Math.cos(rad);
    const oppMag = mag * Math.sin(rad);
    const uOf = DIR_VEC[of];
    const uTow = DIR_VEC[toward];
    return {
      x: adjMag * uOf.x + oppMag * uTow.x,
      y: adjMag * uOf.y + oppMag * uTow.y,
      adjMag,
      oppMag
    };
  }

  function compassFromXY(vx, vy) {
    const mag = Math.hypot(vx, vy);
    if (mag < 1e-12) return { mag: 0, deg: 0, toward: "N", of: "E" };
    const of = vx >= 0 ? "E" : "W";
    const toward = vy >= 0 ? "N" : "S";
    const deg = (Math.atan2(Math.abs(vy), Math.abs(vx)) * 180) / Math.PI;
    return { mag, deg, toward, of };
  }

  // =========================================================================
  // PHYSICS SOLVER
  // =========================================================================
  function computeDerived(p) {
    if (p.scenario === "sticking") {
      if (p.variation === "findVab") {
        const pA = p.mA * p.vA;
        const pB = p.mB * p.vB;
        const vA_xy = vecFromCardinal(pA, p.dirA);
        const vB_xy = vecFromCardinal(pB, p.dirB);
        const pABx = vA_xy.x + vB_xy.x;
        const pABy = vA_xy.y + vB_xy.y;
        const pAB = Math.hypot(pABx, pABy);
        const mTot = p.mA + p.mB;
        const vAB = pAB / mTot;
        const c = compassFromXY(pABx, pABy);
        p.d = {
          pA, pB, pABx, pABy, pAB, mTot, vAB,
          angAB: { deg: c.deg, toward: c.toward, of: c.of },
          pAx: vA_xy.x, pAy: vA_xy.y, pBx: vB_xy.x, pBy: vB_xy.y
        };
      } else if (p.variation === "findMb" || p.variation === "findVb") {
        const pA = p.mA * p.vA;
        const vA_xy = vecFromCardinal(pA, p.dirA);
        const rad = (p.degAB * Math.PI) / 180;
        let pB, formulaType;
        if (p.ofAB === p.dirA) {
          pB = pA * Math.tan(rad);
          formulaType = "oppFromAdj";
        } else {
          pB = pA / Math.tan(rad);
          formulaType = "adjFromOpp";
        }
        const vB_xy = vecFromCardinal(pB, p.dirB);
        const pABx = vA_xy.x + vB_xy.x;
        const pABy = vA_xy.y + vB_xy.y;
        const pAB = Math.hypot(pABx, pABy);
        const mB_calc = p.variation === "findMb" ? pB / p.vB : p.mB;
        const vB_calc = p.variation === "findVb" ? pB / p.mB : p.vB;
        const mTot = p.mA + mB_calc;
        const vAB = pAB / mTot;
        p.d = {
          pA, pB, pABx, pABy, pAB, mTot, vAB,
          mB_calc, vB_calc, formulaType,
          angAB: { deg: p.degAB, toward: p.towardAB, of: p.ofAB },
          pAx: vA_xy.x, pAy: vA_xy.y, pBx: vB_xy.x, pBy: vB_xy.y
        };
      } else if (p.variation === "findVa") {
        const pB = p.mB * p.vB;
        const mTot = p.mA + p.mB;
        const pAB = mTot * p.vAB;
        const pA = Math.sqrt(Math.max(0, pAB * pAB - pB * pB));
        const vA_calc = pA / p.mA;
        const vA_xy = vecFromCardinal(pA, p.dirA);
        const vB_xy = vecFromCardinal(pB, p.dirB);
        const pABx = vA_xy.x + vB_xy.x;
        const pABy = vA_xy.y + vB_xy.y;
        const c = compassFromXY(pABx, pABy);
        p.d = {
          pA, pB, pABx, pABy, pAB, mTot, vA_calc,
          angAB: { deg: c.deg, toward: c.toward, of: c.of },
          pAx: vA_xy.x, pAy: vA_xy.y, pBx: vB_xy.x, pBy: vB_xy.y
        };
      }
    } else if (p.scenario === "glancing") {
      if (p.variation === "findVaf") {
        const pAi = p.mA * p.vAi;
        const pAi_xy = vecFromCardinal(pAi, p.dirAi);
        const pBf = p.mB * p.vBf;
        const pBf_xy = vecFromCompass(pBf, p.degBf, p.towardBf, p.ofBf);
        const pAfx = pAi_xy.x - pBf_xy.x;
        const pAfy = pAi_xy.y - pBf_xy.y;
        const pAf = Math.hypot(pAfx, pAfy);
        const vAf = pAf / p.mA;
        const c = compassFromXY(pAfx, pAfy);
        p.d = {
          pAi, pAix: pAi_xy.x, pAiy: pAi_xy.y,
          pBf, pBfx: pBf_xy.x, pBfy: pBf_xy.y,
          pBf_adj: pBf_xy.adjMag, pBf_opp: pBf_xy.oppMag,
          pAfx, pAfy, pAf, vAf,
          angAf: { deg: c.deg, toward: c.toward, of: c.of }
        };
      } else {
        const pBf = p.mB * p.vBf;
        const pBf_xy = vecFromCompass(pBf, p.degBf, p.towardBf, p.ofBf);
        const uAi = DIR_VEC[p.dirAi];
        const uPerp = isHoriz(p.dirAi) ? { x: 0, y: 1 } : { x: 1, y: 0 };
        const pBf_par = pBf_xy.x * uAi.x + pBf_xy.y * uAi.y;
        const pBf_perp = pBf_xy.x * uPerp.x + pBf_xy.y * uPerp.y;
        const reqPerpVec = { x: -pBf_perp * uPerp.x, y: -pBf_perp * uPerp.y };
        const pAf_perp_mag = Math.abs(pBf_perp);
        const radAf = (p.degAf * Math.PI) / 180;
        let pAf_par_mag, afFormulaType;
        if (isHoriz(p.ofAf) === isHoriz(p.dirAi)) {
          pAf_par_mag = pAf_perp_mag / Math.tan(radAf);
          afFormulaType = "adjFromOpp";
        } else {
          pAf_par_mag = pAf_perp_mag * Math.tan(radAf);
          afFormulaType = "oppFromAdj";
        }
        const pAfx = pAf_par_mag * uAi.x + reqPerpVec.x;
        const pAfy = pAf_par_mag * uAi.y + reqPerpVec.y;
        const pAf = Math.hypot(pAfx, pAfy);
        const pAi = pBf_par + pAf_par_mag;
        const pAi_xy = vecFromCardinal(pAi, p.dirAi);
        p.d = {
          pBf, pBfx: pBf_xy.x, pBfy: pBf_xy.y,
          pBf_adj: pBf_xy.adjMag, pBf_opp: pBf_xy.oppMag,
          pBf_par, pBf_perp, pAf_par_mag, pAf_perp_mag,
          afFormulaType,
          pAfx, pAfy, pAf, vAf_calc: pAf / p.mA,
          pAi, pAix: pAi_xy.x, pAiy: pAi_xy.y, vAi_calc: pAi / p.mA
        };
      }
    } else if (p.scenario === "explosion") {
      if (p.variation === "findVc") {
        const mC = p.mTotal - p.mA - p.mB;
        const pA = p.mA * p.vA;
        const pB = p.mB * p.vB;
        const vA_xy = vecFromCardinal(pA, p.dirA);
        const vB_xy = vecFromCardinal(pB, p.dirB);
        const pCx = -(vA_xy.x + vB_xy.x);
        const pCy = -(vA_xy.y + vB_xy.y);
        const pC = Math.hypot(pCx, pCy);
        const vC = pC / mC;
        const c = compassFromXY(pCx, pCy);
        p.d = {
          mC, pA, pB, pC, vC,
          pAx: vA_xy.x, pAy: vA_xy.y,
          pBx: vB_xy.x, pBy: vB_xy.y,
          pCx, pCy,
          angC: { deg: c.deg, toward: c.toward, of: c.of }
        };
      } else {
        const pC = p.mC * p.vC;
        const pC_xy = vecFromCompass(pC, p.degC, p.towardC, p.ofC);
        const pA = isHoriz(p.dirA) ? Math.abs(pC_xy.x) : Math.abs(pC_xy.y);
        const pB = isHoriz(p.dirB) ? Math.abs(pC_xy.x) : Math.abs(pC_xy.y);
        const vA_xy = vecFromCardinal(pA, p.dirA);
        const vB_xy = vecFromCardinal(pB, p.dirB);
        p.d = {
          pC, pCx: pC_xy.x, pCy: pC_xy.y,
          pC_adj: pC_xy.adjMag, pC_opp: pC_xy.oppMag,
          pA, pB, vA_calc: pA / p.mA, vB_calc: pB / p.mB,
          pAx: vA_xy.x, pAy: vA_xy.y,
          pBx: vB_xy.x, pBy: vB_xy.y
        };
      }
    }
    return p;
  }

  // =========================================================================
  // AUTO-BOUNDING-BOX 2D VECTOR SVG RENDERER
  // =========================================================================
  function drawVectorSVG(p, isSolution) {
    const elements = [];
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    const haloStyle = `style="paint-order:stroke; stroke:#ffffff; stroke-width:4.5px; stroke-linejoin:round;"`;

    function trackPt(x, y, padX = 26, padY = 22) {
      if (x - padX < minX) minX = x - padX;
      if (x + padX > maxX) maxX = x + padX;
      if (y - padY < minY) minY = y - padY;
      if (y + padY > maxY) maxY = y + padY;
    }

    function toSVG(px, py) {
      return { x: px, y: -py };
    }

    function addArrow(x1, y1, x2, y2, color, width = 2.5, dashed = false) {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return;
      const hL = 9.5, hW = 5.2;
      const vx = dx / len, vy = dy / len;
      const bx = x2 - vx * (hL - 1.2), by = y2 - vy * (hL - 1.2);
      const px1 = x2 - vx * hL - vy * hW, py1 = y2 - vy * hL + vx * hW;
      const px2 = x2 - vx * hL + vy * hW, py2 = y2 - vy * hL - vx * hW;
      const dash = dashed ? `stroke-dasharray="6,4.5"` : "";
      elements.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${color}" stroke-width="${width}" ${dash}/>`);
      elements.push(`<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${px1.toFixed(1)},${py1.toFixed(1)} ${px2.toFixed(1)},${py2.toFixed(1)}" fill="${color}"/>`);
      trackPt(x1, y1, 18, 18);
      trackPt(x2, y2, 18, 18);
    }

    function addCircle(cx, cy, r, fill, stroke, letter, textColor = "#fff") {
      elements.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.9"/>`);
      elements.push(`<text x="${cx.toFixed(1)}" y="${(cy + 4.8).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="13.5" font-weight="700" fill="${textColor}" text-anchor="middle">${letter}</text>`);
      trackPt(cx, cy, r + 14, r + 14);
    }

    function addCircledNum(cx, cy, numChar) {
      elements.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" fill="#fff" stroke="#334155" stroke-width="1.4"/>`);
      elements.push(`<text x="${cx.toFixed(1)}" y="${(cy + 3.9).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="#111" text-anchor="middle">${numChar}</text>`);
      trackPt(cx, cy, 14, 14);
    }

    function addText(x, y, txt, anchor = "middle", color = "#111", size = 12, bold = false) {
      const fw = bold ? "700" : "500";
      elements.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${fw}" fill="${color}" text-anchor="${anchor}" ${haloStyle}>${txt}</text>`);
      const estW = txt.length * size * 0.58;
      let padL = estW * 0.5 + 10, padR = estW * 0.5 + 10;
      if (anchor === "start") { padL = 10; padR = estW + 12; }
      if (anchor === "end") { padL = estW + 12; padR = 10; }
      if (x - padL < minX) minX = x - padL;
      if (x + padR > maxX) maxX = x + padR;
      if (y - size - 6 < minY) minY = y - size - 6;
      if (y + 10 > maxY) maxY = y + 10;
    }

    function addTextBlock(x, y, lines, alignSide = "start", color = "#111", size = isSolution ? 13 : 12) {
      const lineH = isSolution ? 17.5 : 15.5;
      const startY = y - ((lines.length - 1) * lineH) / 2;
      const eqOffset = size * 1.05;
      const estW = Math.max(...lines.map((ln) => ln.length)) * size * 0.56 + 10;

      let xStart = x;
      if (alignSide === "end") xStart = x - estW;
      else if (alignSide === "middle") xStart = x - estW / 2;

      lines.forEach((ln, idx) => {
        const ly = startY + idx * lineH;
        const eqIdx = ln.indexOf(" = ");
        if (eqIdx > 0 && eqIdx <= 3) {
          const lhs = ln.slice(0, eqIdx);
          const rhs = ln.slice(eqIdx + 1);
          elements.push(`<text x="${xStart.toFixed(1)}" y="${ly.toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="600" fill="${color}" text-anchor="start" ${haloStyle}>${lhs}</text>`);
          elements.push(`<text x="${(xStart + eqOffset).toFixed(1)}" y="${ly.toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="500" fill="${color}" text-anchor="start" ${haloStyle}>${rhs}</text>`);
        } else {
          elements.push(`<text x="${xStart.toFixed(1)}" y="${ly.toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="500" fill="${color}" text-anchor="start" ${haloStyle}>${ln}</text>`);
        }
      });

      if (xStart - 10 < minX) minX = xStart - 10;
      if (xStart + estW + 12 > maxX) maxX = xStart + estW + 12;
      if (startY - size - 6 < minY) minY = startY - size - 6;
      if (startY + (lines.length - 1) * lineH + 10 > maxY) maxY = startY + (lines.length - 1) * lineH + 10;
    }

    function addAngleArc(cx, cy, uAdjSvg, uResSvg, degLabel) {
      const rArc = 26;
      const ax1 = cx + rArc * uAdjSvg.x, ay1 = cy + rArc * uAdjSvg.y;
      const ax2 = cx + rArc * uResSvg.x, ay2 = cy + rArc * uResSvg.y;
      const cross = uAdjSvg.x * uResSvg.y - uAdjSvg.y * uResSvg.x;
      const sweep = cross >= 0 ? 1 : 0;
      elements.push(`<path d="M ${ax1.toFixed(1)},${ay1.toFixed(1)} A ${rArc},${rArc} 0 0,${sweep} ${ax2.toFixed(1)},${ay2.toFixed(1)}" fill="none" stroke="#334155" stroke-width="1.3"/>`);
      const bx = uAdjSvg.x + uResSvg.x, by = uAdjSvg.y + uResSvg.y;
      const bLen = Math.hypot(bx, by) || 1;
      const dot = Math.max(-1, Math.min(1, uAdjSvg.x * uResSvg.x + uAdjSvg.y * uResSvg.y));
      const angRad = Math.acos(dot);
      const rTxt = angRad < 0.55 ? rArc + 25 : rArc + 15;
      addText(cx + (bx / bLen) * rTxt, cy + (by / bLen) * rTxt + 4, degLabel, "middle", "#111", 12, true);
    }

    function clampLegLengths(rawAdj, rawOpp) {
      const minLeg = 52;
      const maxLeg = 135;
      const big = Math.max(rawAdj, rawOpp, 1);
      return {
        adj: Math.max(minLeg, Math.min(maxLeg, rawAdj * (maxLeg / big))),
        opp: Math.max(minLeg, Math.min(maxLeg, rawOpp * (maxLeg / big)))
      };
    }

    function drawTriangle(ox, oy, adjLen, oppLen, ofDir, towardDir, adjLabel, oppLabel, resDashed = true, degLabel = null, resColor = "#111") {
      const uOf = toSVG(DIR_VEC[ofDir].x, DIR_VEC[ofDir].y);
      const uTow = toSVG(DIR_VEC[towardDir].x, DIR_VEC[towardDir].y);
      const cornerX = ox + adjLen * uOf.x, cornerY = oy + adjLen * uOf.y;
      const tipX = cornerX + oppLen * uTow.x, tipY = cornerY + oppLen * uTow.y;

      addArrow(ox, oy, cornerX, cornerY, "#737373", 2.0, false);
      addArrow(cornerX, cornerY, tipX, tipY, "#737373", 2.0, false);
      addArrow(ox, oy, tipX, tipY, resColor, 2.5, resDashed);

      const adjMidX = (ox + cornerX) / 2, adjMidY = (oy + cornerY) / 2;
      const adjOff = 17;
      const adjAnchor = Math.abs(uTow.x) > 0.5 ? (uTow.x > 0 ? "end" : "start") : "middle";
      const adjLx = adjMidX - uTow.x * adjOff;
      const adjLy = adjMidY - uTow.y * adjOff + (Math.abs(uTow.y) > 0.5 ? (uTow.y > 0 ? -3 : 12) : 4);
      if (adjLabel) {
        if (adjLabel.badge) addCircledNum(adjLx, adjLy - 3, adjLabel.badge);
        else addText(adjLx, adjLy, adjLabel.text, adjAnchor, "#334155", 12, false);
      }

      const oppMidX = (cornerX + tipX) / 2, oppMidY = (cornerY + tipY) / 2;
      const oppOff = 15;
      const oppAnchor = Math.abs(uOf.x) > 0.5 ? (uOf.x > 0 ? "start" : "end") : "middle";
      const oppLx = oppMidX + uOf.x * oppOff;
      const oppLy = oppMidY + uOf.y * oppOff + (Math.abs(uOf.y) > 0.5 ? (uOf.y > 0 ? 12 : -3) : 4);
      if (oppLabel) {
        if (oppLabel.badge) addCircledNum(oppLx, oppLy - 3, oppLabel.badge);
        else addText(oppLx, oppLy, oppLabel.text, oppAnchor, "#334155", 12, false);
      }

      if (degLabel) {
        const rVecLen = Math.hypot(tipX - ox, tipY - oy) || 1;
        addAngleArc(ox, oy, uOf, { x: (tipX - ox) / rVecLen, y: (tipY - oy) / rVecLen }, degLabel);
      }
      return { tipX, tipY };
    }

    function placeInfoShifted(midX, midY, uShift, lines, color = "#111") {
      const dist = isSolution ? 22 : 18;
      const lx = midX + uShift.x * dist;
      const ly = midY + uShift.y * dist;
      const anchor = Math.abs(uShift.x) > 0.5 ? (uShift.x > 0 ? "start" : "end") : "middle";
      const yOff = Math.abs(uShift.y) > 0.5 ? (uShift.y > 0 ? (isSolution ? 22 : 18) : (isSolution ? -22 : -18)) : 0;
      addTextBlock(lx, ly + yOff, lines, anchor, color);
    }

    if (p.scenario === "sticking") {
      const d = p.d;
      const gap = 26;
      const maxP = Math.max(d.pA || 1, d.pB || 1, 1);
      const scaleLen = (val) => Math.max(68, Math.min(118, 74 + 44 * (val / maxP)));
      const lenA = isSolution ? scaleLen(d.pA) : 84;
      const lenB = isSolution ? scaleLen(d.pB) : 84;
      const uA = toSVG(DIR_VEC[p.dirA].x, DIR_VEC[p.dirA].y);
      const uB = toSVG(DIR_VEC[p.dirB].x, DIR_VEC[p.dirB].y);

      const aTipX = -gap * uA.x, aTipY = -gap * uA.y;
      const aTailX = -(gap + lenA) * uA.x, aTailY = -(gap + lenA) * uA.y;
      addArrow(aTailX, aTailY, aTipX, aTipY, "#dc2626", 2.6, false);
      addCircle(aTailX - 18 * uA.x, aTailY - 18 * uA.y, 14, "#dc2626", "#991b1b", "A");

      const bTipX = -gap * uB.x, bTipY = -gap * uB.y;
      const bTailX = -(gap + lenB) * uB.x, bTailY = -(gap + lenB) * uB.y;
      addArrow(bTailX, bTailY, bTipX, bTipY, "#16a34a", 2.6, false);
      addCircle(bTailX - 18 * uB.x, bTailY - 18 * uB.y, 14, "#16a34a", "#14532d", "B");

      if (!isSolution) {
        placeInfoShifted((aTailX + aTipX) / 2, (aTailY + aTipY) / 2, uB, [
          `m = ${fmtGiven(p.mA)} kg`,
          p.variation === "findVa" ? `v = ?` : `v = ${fmtGiven(p.vA)} m/s`
        ]);
        placeInfoShifted((bTailX + bTipX) / 2, (bTailY + bTipY) / 2, uA, [
          p.variation === "findMb" ? `m = ?` : `m = ${fmtGiven(p.mB)} kg`,
          p.variation === "findVb" ? `v = ?` : `v = ${fmtGiven(p.vB)} m/s`
        ]);

        const ox = 24 * (uA.x + uB.x), oy = 24 * (uA.y + uB.y);
        const ang = d.angAB;
        const uOf = toSVG(DIR_VEC[ang.of].x, DIR_VEC[ang.of].y);
        const uTow = toSVG(DIR_VEC[ang.toward].x, DIR_VEC[ang.toward].y);
        const rad = ((ang.deg || 45) * Math.PI) / 180;
        const rLen = 86;
        const dx = Math.cos(rad) * uOf.x + Math.sin(rad) * uTow.x;
        const dy = Math.cos(rad) * uOf.y + Math.sin(rad) * uTow.y;
        const tx = ox + rLen * dx, ty = oy + rLen * dy;
        addArrow(ox, oy, tx, ty, "#334155", 2.2, true);
        addCircle(tx + 24 * dx, ty + 24 * dy - 11, 12.5, "#fecaca", "#333", "A", "#111");
        addCircle(tx + 24 * dx, ty + 24 * dy + 14, 12.5, "#86efac", "#333", "B", "#111");

        if (p.variation === "findMb" || p.variation === "findVb") {
          addAngleArc(ox, oy, uOf, { x: dx, y: dy }, `${fmtGiven(p.degAB)}°`);
        } else if (p.variation === "findVa") {
          addText((ox + tx) / 2 - 14 * uTow.x, (oy + ty) / 2 - 14 * uTow.y, `v = ${fmtGiven(p.vAB)} m/s`, "middle", "#111", 12, true);
        } else {
          addText((ox + tx) / 2 - 14 * uTow.x, (oy + ty) / 2 - 14 * uTow.y, `v = ?`, "middle", "#111", 12, true);
        }
      } else {
        const mBdisp = p.variation === "findMb" ? `${fmtMid(d.mB_calc)} kg` : `${fmtGiven(p.mB)} kg`;
        const vAdisp = p.variation === "findVa" ? `${fmtMid(d.vA_calc)} m/s` : `${fmtGiven(p.vA)} m/s`;
        const vBdisp = p.variation === "findVb" ? `${fmtMid(d.vB_calc)} m/s` : `${fmtGiven(p.vB)} m/s`;

        placeInfoShifted((aTailX + aTipX) / 2, (aTailY + aTipY) / 2, uB, [
          `m = ${fmtGiven(p.mA)} kg`,
          `v = ${vAdisp}`,
          `p = ${fmtMid(d.pA)} kg·m/s`
        ]);
        placeInfoShifted((bTailX + bTipX) / 2, (bTailY + bTipY) / 2, uA, [
          `m = ${mBdisp}`,
          `v = ${vBdisp}`,
          `p = ${fmtMid(d.pB)} kg·m/s`
        ]);

        const ox = 26 * (uA.x + uB.x), oy = 26 * (uA.y + uB.y);
        const ang = d.angAB;
        const adjVal = ang.of === p.dirA ? d.pA : d.pB;
        const oppVal = ang.toward === p.dirA ? d.pA : d.pB;
        const legs = clampLegLengths(adjVal, oppVal);

        let adjLbl, oppLbl;
        if (p.variation === "findMb" || p.variation === "findVb") {
          adjLbl = ang.of === p.dirA ? { text: `${fmtMid(adjVal)} kg·m/s` } : { badge: "②" };
          oppLbl = ang.toward === p.dirA ? { text: `${fmtMid(oppVal)} kg·m/s` } : { badge: "①" };
        } else {
          adjLbl = { text: `${fmtMid(adjVal)} kg·m/s` };
          oppLbl = { text: `${fmtMid(oppVal)} kg·m/s` };
        }

        const degTxt = (p.variation === "findMb" || p.variation === "findVb")
          ? `${fmtGiven(ang.deg)}°`
          : `${PhysicsKit.formatSigFigs(ang.deg, SIG_FIGS)}°`;
        const { tipX, tipY } = drawTriangle(ox, oy, legs.adj, legs.opp, ang.of, ang.toward, adjLbl, oppLbl, true, degTxt, "#111");

        const rLen = Math.hypot(tipX - ox, tipY - oy) || 1;
        const rx = (tipX - ox) / rLen, ry = (tipY - oy) / rLen;
        addCircle(tipX + 25 * rx, tipY + 25 * ry - 12, 12.5, "#fecaca", "#991b1b", "A", "#111");
        addCircle(tipX + 25 * rx, tipY + 25 * ry + 13, 12.5, "#86efac", "#14532d", "B", "#111");

        if (p.variation === "findVa") {
          const uOf = toSVG(DIR_VEC[ang.of].x, DIR_VEC[ang.of].y);
          const uTow = toSVG(DIR_VEC[ang.toward].x, DIR_VEC[ang.toward].y);
          addText((ox + tipX) / 2 - 22 * uOf.x + 22 * uTow.x, (oy + tipY) / 2 - 22 * uOf.y + 22 * uTow.y, `p = ${fmtMid(d.pAB)} kg·m/s`, "middle", "#111", 13, true);
        }
      }
    } else if (p.scenario === "glancing") {
      const d = p.d;
      const uAi = toSVG(DIR_VEC[p.dirAi].x, DIR_VEC[p.dirAi].y);
      const uPerpB = toSVG(
        isHoriz(p.dirAi) ? 0 : (p.ofBf === p.dirAi ? DIR_VEC[p.towardBf].x : DIR_VEC[p.ofBf].x),
        isHoriz(p.dirAi) ? (p.ofBf === p.dirAi ? DIR_VEC[p.towardBf].y : DIR_VEC[p.ofBf].y) : 0
      );
      const uPerpA = { x: -uPerpB.x, y: -uPerpB.y };

      const lenAi = 104;
      addCircle(0, 0, 15, "#dc2626", "#991b1b", "B");
      const aTipX = -28 * uAi.x, aTipY = -28 * uAi.y;
      const aTailX = -(28 + lenAi) * uAi.x, aTailY = -(28 + lenAi) * uAi.y;
      addArrow(aTailX, aTailY, aTipX, aTipY, "#16a34a", 2.6, false);
      addCircle(aTailX - 18 * uAi.x, aTailY - 18 * uAi.y, 14, "#16a34a", "#14532d", "A");

      if (!isSolution) {
        placeInfoShifted((aTailX + aTipX) / 2, (aTailY + aTipY) / 2, uPerpA, [
          `m = ${fmtGiven(p.mA)} kg`,
          p.variation === "findVaf" ? `v = ${fmtGiven(p.vAi)} m/s` : `v = ?`
        ]);
        const restAnchor = uPerpA.x > 0.5 ? "start" : (uPerpA.x < -0.5 ? "end" : "middle");
        addText(24 * uPerpA.x, 24 * uPerpA.y + 4, `(at rest)`, restAnchor, "#991b1b", 11.5, true);

        const uBof = toSVG(DIR_VEC[p.ofBf].x, DIR_VEC[p.ofBf].y);
        const uBtow = toSVG(DIR_VEC[p.towardBf].x, DIR_VEC[p.towardBf].y);
        const radB = (p.degBf * Math.PI) / 180;
        const bOx = 32 * uAi.x + 34 * uPerpB.x, bOy = 32 * uAi.y + 34 * uPerpB.y;
        const bLen = 90;
        const bDx = Math.cos(radB) * uBof.x + Math.sin(radB) * uBtow.x;
        const bDy = Math.cos(radB) * uBof.y + Math.sin(radB) * uBtow.y;
        const bTx = bOx + bLen * bDx, bTy = bOy + bLen * bDy;
        addArrow(bOx, bOy, bTx, bTy, "#f87171", 2.5, false);
        const bCircX = bTx + 20 * bDx, bCircY = bTy + 20 * bDy;
        addCircle(bCircX, bCircY, 13.5, "#fecaca", "#991b1b", "B", "#111");
        addAngleArc(bOx, bOy, uBof, { x: bDx, y: bDy }, `${fmtGiven(p.degBf)}°`);
        placeInfoShifted(bCircX, bCircY, uPerpB, [
          `m = ${fmtGiven(p.mB)} kg`,
          `v = ${fmtGiven(p.vBf)} m/s`
        ], "#7f1d1d");

        const angA = p.variation === "findVaf" ? d.angAf : { deg: p.degAf, toward: p.towardAf, of: p.ofAf };
        const uAof = toSVG(DIR_VEC[angA.of].x, DIR_VEC[angA.of].y);
        const uAtow = toSVG(DIR_VEC[angA.toward].x, DIR_VEC[angA.toward].y);
        const radA = ((angA.deg || 40) * Math.PI) / 180;
        const aOx = 32 * uAi.x + 34 * uPerpA.x, aOy = 32 * uAi.y + 34 * uPerpA.y;
        const aLen = 90;
        const aDx = Math.cos(radA) * uAof.x + Math.sin(radA) * uAtow.x;
        const aDy = Math.cos(radA) * uAof.y + Math.sin(radA) * uAtow.y;
        const aTx = aOx + aLen * aDx, aTy = aOy + aLen * aDy;
        addArrow(aOx, aOy, aTx, aTy, "#4ade80", 2.5, true);
        const aCircX = aTx + 20 * aDx, aCircY = aTy + 20 * aDy;
        addCircle(aCircX, aCircY, 13.5, "#86efac", "#14532d", "A", "#111");

        if (p.variation === "findVai") {
          addAngleArc(aOx, aOy, uAof, { x: aDx, y: aDy }, `${fmtGiven(p.degAf)}°`);
        }
        placeInfoShifted(aCircX, aCircY, uPerpA, [`v = ?`], "#14532d");
      } else {
        const vAiTxt = p.variation === "findVai" ? `${fmtMid(d.vAi_calc)} m/s` : `${fmtGiven(p.vAi)} m/s`;
        placeInfoShifted((aTailX + aTipX) / 2, (aTailY + aTipY) / 2, uPerpA, [
          `m = ${fmtGiven(p.mA)} kg`,
          `v = ${vAiTxt}`,
          `p = ${fmtMid(d.pAi)} kg·m/s`
        ]);
        const restAnchor = uPerpA.x > 0.5 ? "start" : (uPerpA.x < -0.5 ? "end" : "middle");
        addText(24 * uPerpA.x, 24 * uPerpA.y + 4, `(at rest)`, restAnchor, "#991b1b", 12, true);

        const bOx = 38 * uAi.x + 56 * uPerpB.x, bOy = 38 * uAi.y + 56 * uPerpB.y;
        const bLegs = clampLegLengths(d.pBf_adj, d.pBf_opp);
        const { tipX: bTx, tipY: bTy } = drawTriangle(
          bOx, bOy, bLegs.adj, bLegs.opp, p.ofBf, p.towardBf,
          { text: `${fmtMid(d.pBf_adj)} kg·m/s` },
          { text: `${fmtMid(d.pBf_opp)} kg·m/s` },
          true, `${fmtGiven(p.degBf)}°`, "#b91c1c"
        );
        const bR = Math.hypot(bTx - bOx, bTy - bOy) || 1;
        const bCircX = bTx + 20 * (bTx - bOx) / bR, bCircY = bTy + 20 * (bTy - bOy) / bR;
        addCircle(bCircX, bCircY, 13.5, "#fecaca", "#991b1b", "B", "#111");
        placeInfoShifted(bCircX, bCircY, uPerpB, [
          `m = ${fmtGiven(p.mB)} kg`,
          `v = ${fmtGiven(p.vBf)} m/s`,
          `p = ${fmtMid(d.pBf)} kg·m/s`
        ], "#7f1d1d");

        const angA = p.variation === "findVaf" ? d.angAf : { deg: p.degAf, toward: p.towardAf, of: p.ofAf };
        const aComp = vecFromCompass(d.pAf, angA.deg, angA.toward, angA.of);
        const aOx = 38 * uAi.x + 56 * uPerpA.x, aOy = 38 * uAi.y + 56 * uPerpA.y;
        const aLegs = clampLegLengths(aComp.adjMag, aComp.oppMag);
        const aDegTxt = p.variation === "findVai"
          ? `${fmtGiven(angA.deg)}°`
          : `${PhysicsKit.formatSigFigs(angA.deg, SIG_FIGS)}°`;
        const { tipX: aTx, tipY: aTy } = drawTriangle(
          aOx, aOy, aLegs.adj, aLegs.opp, angA.of, angA.toward,
          { text: `${fmtMid(aComp.adjMag)} kg·m/s` },
          { text: `${fmtMid(aComp.oppMag)} kg·m/s` },
          true, aDegTxt, "#15803d"
        );
        const aR = Math.hypot(aTx - aOx, aTy - aOy) || 1;
        const aCircX = aTx + 20 * (aTx - aOx) / aR, aCircY = aTy + 20 * (aTy - aOy) / aR;
        addCircle(aCircX, aCircY, 13.5, "#86efac", "#14532d", "A", "#111");
        placeInfoShifted(aCircX, aCircY, uPerpA, [
          `m = ${fmtGiven(p.mA)} kg`,
          `v = ${fmtMid(p.variation === "findVaf" ? d.vAf : d.vAf_calc)} m/s`,
          `p = ${fmtMid(d.pAf)} kg·m/s`
        ], "#14532d");
      }
    } else if (p.scenario === "explosion") {
      const d = p.d;
      const uA = toSVG(DIR_VEC[p.dirA].x, DIR_VEC[p.dirA].y);
      const uB = toSVG(DIR_VEC[p.dirB].x, DIR_VEC[p.dirB].y);
      const negUA = { x: -uA.x, y: -uA.y };
      const negUB = { x: -uB.x, y: -uB.y };

      addCircle(-10, -8, 13.5, "#15803d", "#052e16", "A");
      addCircle(10, -4, 13.5, "#b91c1c", "#450a0a", "B");
      addCircle(-2, 10, 13.5, "#1d4ed8", "#172554", "C");

      const maxP = Math.max(d.pA || 1, d.pB || 1, 1);
      const sLen = (v) => Math.max(68, Math.min(118, 72 + 44 * (v / maxP)));
      const lenA = isSolution ? sLen(d.pA) : 84;
      const lenB = isSolution ? sLen(d.pB) : 84;

      const aOx = 22 * uA.x, aOy = 22 * uA.y;
      const aTx = (22 + lenA) * uA.x, aTy = (22 + lenA) * uA.y;
      addArrow(aOx, aOy, aTx, aTy, "#22c55e", 2.6, false);
      addCircle(aTx + 18 * uA.x, aTy + 18 * uA.y, 13.5, "#86efac", "#14532d", "A", "#111");

      const bOx = 22 * uB.x, bOy = 22 * uB.y;
      const bTx = (22 + lenB) * uB.x, bTy = (22 + lenB) * uB.y;
      addArrow(bOx, bOy, bTx, bTy, "#f87171", 2.6, false);
      addCircle(bTx + 18 * uB.x, bTy + 18 * uB.y, 13.5, "#fecaca", "#991b1b", "B", "#111");

      if (!isSolution) {
        placeInfoShifted((aOx + aTx) / 2, (aOy + aTy) / 2, negUB, [
          `m = ${fmtGiven(p.mA)} kg`,
          p.variation === "findVc" ? `v = ${fmtGiven(p.vA)} m/s` : `v = ?`
        ]);
        placeInfoShifted((bOx + bTx) / 2, (bOy + bTy) / 2, negUA, [
          `m = ${fmtGiven(p.mB)} kg`,
          p.variation === "findVc" ? `v = ${fmtGiven(p.vB)} m/s` : `v = ?`
        ]);

        const angC = p.variation === "findVc" ? d.angC : { deg: p.degC, toward: p.towardC, of: p.ofC };
        const uCof = toSVG(DIR_VEC[angC.of].x, DIR_VEC[angC.of].y);
        const uCtow = toSVG(DIR_VEC[angC.toward].x, DIR_VEC[angC.toward].y);
        const radC = ((angC.deg || 45) * Math.PI) / 180;
        const cOx = 22 * (uCof.x + uCtow.x), cOy = 22 * (uCof.y + uCtow.y);
        const cLen = 88;
        const cDx = Math.cos(radC) * uCof.x + Math.sin(radC) * uCtow.x;
        const cDy = Math.cos(radC) * uCof.y + Math.sin(radC) * uCtow.y;
        const cTx = cOx + cLen * cDx, cTy = cOy + cLen * cDy;
        addArrow(cOx, cOy, cTx, cTy, "#6366f1", 2.5, true);
        const cCircX = cTx + 18 * cDx, cCircY = cTy + 18 * cDy;
        addCircle(cCircX, cCircY, 13.5, "#a5b4fc", "#1e1b4b", "C", "#111");

        if (p.variation === "findVaVb") {
          addAngleArc(cOx, cOy, uCof, { x: cDx, y: cDy }, `${fmtGiven(p.degC)}°`);
          placeInfoShifted(cCircX, cCircY, negUA, [
            `m = ${fmtGiven(p.mC)} kg`,
            `v = ${fmtGiven(p.vC)} m/s`
          ], "#1e1b4b");
        } else {
          addText(cCircX, cCircY + 26, `m_total = ${fmtGiven(p.mTotal)} kg`, "middle", "#1e1b4b", 12, true);
        }
      } else {
        const vAd = p.variation === "findVaVb" ? `${fmtMid(d.vA_calc)} m/s` : `${fmtGiven(p.vA)} m/s`;
        const vBd = p.variation === "findVaVb" ? `${fmtMid(d.vB_calc)} m/s` : `${fmtGiven(p.vB)} m/s`;
        placeInfoShifted((aOx + aTx) / 2, (aOy + aTy) / 2, negUB, [
          `m = ${fmtGiven(p.mA)} kg`,
          `v = ${vAd}`,
          `p = ${fmtMid(d.pA)} kg·m/s`
        ]);
        placeInfoShifted((bOx + bTx) / 2, (bOy + bTy) / 2, negUA, [
          `m = ${fmtGiven(p.mB)} kg`,
          `v = ${vBd}`,
          `p = ${fmtMid(d.pB)} kg·m/s`
        ]);

        const angC = p.variation === "findVc" ? d.angC : { deg: p.degC, toward: p.towardC, of: p.ofC };
        const cComp = vecFromCompass(d.pC, angC.deg, angC.toward, angC.of);
        const cLegs = clampLegLengths(cComp.adjMag, cComp.oppMag);
        const uCof = toSVG(DIR_VEC[angC.of].x, DIR_VEC[angC.of].y);
        const uCtow = toSVG(DIR_VEC[angC.toward].x, DIR_VEC[angC.toward].y);
        const cOx = 26 * (uCof.x + uCtow.x), cOy = 26 * (uCof.y + uCtow.y);
        const cDegTxt = p.variation === "findVaVb"
          ? `${fmtGiven(angC.deg)}°`
          : `${PhysicsKit.formatSigFigs(angC.deg, SIG_FIGS)}°`;
        const { tipX: cTx, tipY: cTy } = drawTriangle(
          cOx, cOy, cLegs.adj, cLegs.opp, angC.of, angC.toward,
          { text: `${fmtMid(cComp.adjMag)} kg·m/s` },
          { text: `${fmtMid(cComp.oppMag)} kg·m/s` },
          true, cDegTxt, "#4f46e5"
        );
        const cR = Math.hypot(cTx - cOx, cTy - cOy) || 1;
        const cCircX = cTx + 20 * (cTx - cOx) / cR, cCircY = cTy + 20 * (cTy - cOy) / cR;
        addCircle(cCircX, cCircY, 13.5, "#a5b4fc", "#1e1b4b", "C", "#111");
        if (p.variation === "findVaVb") {
          addTextBlock(
            (cOx + cTx) / 2 - 24 * uCof.x + 24 * uCtow.x,
            (cOy + cTy) / 2 - 24 * uCof.y + 24 * uCtow.y,
            [`m = ${fmtGiven(p.mC)} kg`, `v = ${fmtGiven(p.vC)} m/s`, `p = ${fmtMid(d.pC)} kg·m/s`],
            "middle", "#1e1b4b"
          );
        }
      }
    }

    const pad = 18;
    const vx = minX - pad, vy = minY - pad;
    const vw = Math.max(260, maxX - minX + 2 * pad);
    const vh = Math.max(200, maxY - minY + 2 * pad);
    return `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" style="width:100%; max-height:${isSolution ? 360 : 270}px; height:auto;" xmlns="http://www.w3.org/2000/svg">${elements.join("")}</svg>`;
  }

  // =========================================================================
  // SUMMARY TABLE BUILDER
  // =========================================================================
  function renderSummaryTableHtml(p) {
    const d = p.d;
    let rows = "";
    let meta = "";

    if (p.scenario === "sticking") {
      const mBVal = p.variation === "findMb" ? fmtMid(d.mB_calc) + " kg" : fmtGiven(p.mB) + " kg";
      const vAVal = p.variation === "findVa" ? fmtMid(d.vA_calc) + " m/s" : fmtGiven(p.vA) + " m/s";
      const vBVal = p.variation === "findVb" ? fmtMid(d.vB_calc) + " m/s" : fmtGiven(p.vB) + " m/s";
      const vABVal = p.variation === "findVa" ? fmtGiven(p.vAB) + " m/s" : fmtMid(d.vAB) + " m/s";
      const dirABStr = formatAngleBracket(d.angAB, p.variation === "findVab" || p.variation === "findVa");
      meta = `Combined Direction: ${dirABStr}`;
      rows = `
        <tr><td>A (before)</td><td>${fmtGiven(p.mA)} kg</td><td>${vAVal}</td><td>${p.dirA}</td><td>${fmtMid(d.pA)} kg·m/s</td></tr>
        <tr><td>B (before)</td><td>${mBVal}</td><td>${vBVal}</td><td>${p.dirB}</td><td>${fmtMid(d.pB)} kg·m/s</td></tr>
        <tr><td>AB (after)</td><td>${fmtMid(d.mTot)} kg</td><td>${vABVal}</td><td>${dirABStr}</td><td>${fmtMid(d.pAB)} kg·m/s</td></tr>
      `;
      return `
        <div class="panel">
          <div class="panel-label">Momentum Summary Table <span style="float:right;text-transform:none;font-weight:600;">${meta}</span></div>
          <table class="gather-table">
            <thead><tr><th>Object / State</th><th>Mass (m)</th><th>Velocity (v)</th><th>Direction</th><th>Momentum (p)</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    if (p.scenario === "glancing") {
      const vAiVal = p.variation === "findVai" ? fmtMid(d.vAi_calc) + " m/s" : fmtGiven(p.vAi) + " m/s";
      const vAfVal = p.variation === "findVaf" ? fmtMid(d.vAf) + " m/s" : fmtMid(d.vAf_calc) + " m/s";
      const dirAfStr = p.variation === "findVaf" ? formatAngleBracket(d.angAf, true) : `[${fmtGiven(p.degAf)}° ${p.towardAf} of ${p.ofAf}]`;
      const dirBfStr = `[${fmtGiven(p.degBf)}° ${p.towardBf} of ${p.ofBf}]`;
      meta = `B after: ${dirBfStr}`;
      rows = `
        <tr><td>A (before)</td><td>${fmtGiven(p.mA)} kg</td><td>${vAiVal}</td><td>${p.dirAi}</td><td>${fmtMid(d.pAi)} kg·m/s</td></tr>
        <tr><td>B (before)</td><td>${fmtGiven(p.mB)} kg</td><td>0 m/s</td><td>at rest</td><td>0 kg·m/s</td></tr>
        <tr><td>B (after)</td><td>${fmtGiven(p.mB)} kg</td><td>${fmtGiven(p.vBf)} m/s</td><td>${dirBfStr}</td><td>${fmtMid(d.pBf)} kg·m/s</td></tr>
        <tr><td>A (after)</td><td>${fmtGiven(p.mA)} kg</td><td>${vAfVal}</td><td>${dirAfStr}</td><td>${fmtMid(d.pAf)} kg·m/s</td></tr>
      `;
      return `
        <div class="panel">
          <div class="panel-label">Momentum Summary Table <span style="float:right;text-transform:none;font-weight:600;">${meta}</span></div>
          <table class="gather-table">
            <thead><tr><th>Object / State</th><th>Mass (m)</th><th>Velocity (v)</th><th>Direction</th><th>Momentum (p)</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    // Explosion
    const mCVal = p.variation === "findVc" ? fmtMid(d.mC) + " kg" : fmtGiven(p.mC) + " kg";
    const vAVal = p.variation === "findVaVb" ? fmtMid(d.vA_calc) + " m/s" : fmtGiven(p.vA) + " m/s";
    const vBVal = p.variation === "findVaVb" ? fmtMid(d.vB_calc) + " m/s" : fmtGiven(p.vB) + " m/s";
    const vCVal = p.variation === "findVc" ? fmtMid(d.vC) + " m/s" : fmtGiven(p.vC) + " m/s";
    const angC = p.variation === "findVc" ? d.angC : { deg: p.degC, toward: p.towardC, of: p.ofC };
    const dirCStr = formatAngleBracket(angC, p.variation === "findVc");
    return `
      <div class="panel">
        <div class="panel-label">Momentum Summary Table <span style="float:right;text-transform:none;font-weight:600;">Initial Σp = 0 (at rest)</span></div>
        <table class="gather-table">
          <thead><tr><th>Piece</th><th>Mass (m)</th><th>Velocity (v)</th><th>Direction</th><th>Momentum (p)</th></tr></thead>
          <tbody>
            <tr><td>A</td><td>${fmtGiven(p.mA)} kg</td><td>${vAVal}</td><td>${p.dirA}</td><td>${fmtMid(d.pA)} kg·m/s</td></tr>
            <tr><td>B</td><td>${fmtGiven(p.mB)} kg</td><td>${vBVal}</td><td>${p.dirB}</td><td>${fmtMid(d.pB)} kg·m/s</td></tr>
            <tr><td>C (oblique)</td><td>${mCVal}</td><td>${vCVal}</td><td>${dirCStr}</td><td>${fmtMid(d.pC)} kg·m/s</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  // =========================================================================
  // PROBLEM BUILDER (ALL 8 VARIATIONS)
  // =========================================================================
  function buildProblem(scenario, variation) {
    const tex = (s) => PhysicsKit.tex(s);
    const sf = (x) => roundToSF(x, SIG_FIGS);
    const cardinals = ["N", "S", "E", "W"];
    const p = { scenario, variation };

    if (scenario === "sticking") {
      p.dirA = PhysicsKit.pickRand(cardinals);
      p.dirB = PhysicsKit.pickRand(orthoDirs(p.dirA));

      if (variation === "findVab") {
        p.mA = sf(PhysicsKit.randBetween(2.0, 12.0));
        p.vA = sf(PhysicsKit.randBetween(6.0, 22.0));
        p.mB = sf(PhysicsKit.randBetween(2.0, 12.0));
        p.vB = sf(PhysicsKit.randBetween(6.0, 22.0));
      } else if (variation === "findMb") {
        p.mA = sf(PhysicsKit.randBetween(5.0, 24.0));
        p.vA = sf(PhysicsKit.randBetween(8.0, 22.0));
        p.vB = sf(PhysicsKit.randBetween(8.0, 24.0));
        p.degAB = sf(PhysicsKit.randBetween(26, 64));
        if (isHoriz(p.dirA)) {
          p.ofAB = p.dirA; p.towardAB = p.dirB;
        } else {
          p.ofAB = p.dirB; p.towardAB = p.dirA;
        }
        if (Math.random() < 0.35) {
          const tmp = p.ofAB; p.ofAB = p.towardAB; p.towardAB = tmp;
        }
      } else if (variation === "findVa") {
        p.mA = sf(PhysicsKit.randBetween(1.2, 6.5));
        p.mB = sf(PhysicsKit.randBetween(1.8, 7.5));
        p.vB = sf(PhysicsKit.randBetween(12, 30));
        const vA_true = PhysicsKit.randBetween(15, 45);
        const pA_true = p.mA * vA_true;
        const pB_true = p.mB * p.vB;
        const vAB_raw = Math.hypot(pA_true, pB_true) / (p.mA + p.mB);
        p.vAB = sf(vAB_raw);
        if ((p.mA + p.mB) * p.vAB <= pB_true * 1.1) {
          p.vAB = sf(vAB_raw * 1.25 + 2);
        }
      } else if (variation === "findVb") {
        p.mA = sf(PhysicsKit.randBetween(2.5, 9.0));
        p.vA = sf(PhysicsKit.randBetween(8, 22));
        p.mB = sf(PhysicsKit.randBetween(2.5, 9.0));
        p.degAB = sf(PhysicsKit.randBetween(26, 64));
        if (isHoriz(p.dirA)) {
          p.ofAB = p.dirA; p.towardAB = p.dirB;
        } else {
          p.ofAB = p.dirB; p.towardAB = p.dirA;
        }
      }
    } else if (scenario === "glancing") {
      p.dirAi = PhysicsKit.pickRand(cardinals);
      const perpB = PhysicsKit.pickRand(orthoDirs(p.dirAi));
      const perpA = OPP_DIR[perpB];

      if (variation === "findVaf") {
        for (let attempt = 0; attempt < 40; attempt++) {
          p.mA = sf(PhysicsKit.randBetween(4.0, 20.0));
          p.vAi = sf(PhysicsKit.randBetween(4.0, 12.0));
          p.mB = sf(PhysicsKit.randBetween(4.0, 20.0));
          p.degBf = sf(PhysicsKit.randBetween(24, 48));
          p.ofBf = p.dirAi;
          p.towardBf = perpB;

          const pAi = p.mA * p.vAi;
          const maxPBf = (pAi * 0.78) / Math.cos((p.degBf * Math.PI) / 180);
          const vBfMax = maxPBf / p.mB;
          if (vBfMax < 2.2) continue;
          p.vBf = sf(PhysicsKit.randBetween(Math.max(1.8, vBfMax * 0.45), vBfMax * 0.90));

          computeDerived(p);
          const ki = 0.5 * p.mA * p.vAi * p.vAi;
          const kf = 0.5 * p.mB * p.vBf * p.vBf + 0.5 * p.mA * p.d.vAf * p.d.vAf;
          if (kf <= ki && p.d.vAf >= 1.2) break;
        }
      } else {
        p.mA = sf(PhysicsKit.randBetween(3.0, 12.0));
        p.mB = sf(PhysicsKit.randBetween(3.0, 12.0));
        p.vBf = sf(PhysicsKit.randBetween(3.0, 8.0));
        p.degBf = sf(PhysicsKit.randBetween(25, 52));
        p.degAf = sf(PhysicsKit.randBetween(28, 60));

        if (Math.random() < 0.5) {
          p.ofBf = p.dirAi; p.towardBf = perpB;
          p.ofAf = p.dirAi; p.towardAf = perpA;
        } else {
          p.ofBf = perpB; p.towardBf = p.dirAi;
          p.ofAf = perpA; p.towardAf = p.dirAi;
        }
      }
    } else if (scenario === "explosion") {
      p.dirA = PhysicsKit.pickRand(["N", "S"]);
      p.dirB = PhysicsKit.pickRand(["E", "W"]);
      if (Math.random() < 0.5) {
        const tmp = p.dirA; p.dirA = p.dirB; p.dirB = tmp;
      }

      if (variation === "findVc") {
        p.mA = sf(PhysicsKit.randBetween(0.15, 0.45));
        p.mB = sf(PhysicsKit.randBetween(0.15, 0.45));
        const mC = sf(PhysicsKit.randBetween(0.20, 0.55));
        p.mTotal = sf(p.mA + p.mB + mC);
        if (p.mTotal <= p.mA + p.mB) {
          p.mTotal = Number((p.mA + p.mB + 0.25).toFixed(3));
        }
        p.vA = sf(PhysicsKit.randBetween(8, 26));
        p.vB = sf(PhysicsKit.randBetween(8, 26));
      } else {
        p.mA = sf(PhysicsKit.randBetween(0.20, 0.90));
        p.mB = sf(PhysicsKit.randBetween(0.20, 0.90));
        p.mC = sf(PhysicsKit.randBetween(0.25, 0.85));
        p.vC = sf(PhysicsKit.randBetween(30, 140));
        p.degC = sf(PhysicsKit.randBetween(22, 62));
        const horizOpp = isHoriz(p.dirA) ? OPP_DIR[p.dirA] : OPP_DIR[p.dirB];
        const vertOpp = !isHoriz(p.dirA) ? OPP_DIR[p.dirA] : OPP_DIR[p.dirB];
        p.ofC = horizOpp;
        p.towardC = vertOpp;
      }
    }

    computeDerived(p);
    const d = p.d;
    const svgQuestion = drawVectorSVG(p, false);
    const solHeaderHtml = `
      <div style="display:flex; flex-direction:column; gap:12px; margin-bottom:16px;">
        <div class="panel">
          <div class="panel-label">Momentum Vector Diagram</div>
          <div style="display:flex; justify-content:center; align-items:center;">${drawVectorSVG(p, true)}</div>
        </div>
        ${renderSummaryTableHtml(p)}
      </div>
    `;

    const uP = `\\text{ kg}\\cdot\\text{m/s}`;
    const uM = `\\text{ kg}`;
    const uV = `\\text{ m/s}`;

    // -------------------------------------------------------------------------
    // SCENARIO 1: STICKING TOGETHER
    // -------------------------------------------------------------------------
    if (scenario === "sticking") {
      if (variation === "findVab") {
        const pAMid = fmtMid(d.pA), pBMid = fmtMid(d.pB), pABMid = fmtMid(d.pAB);
        const vABMid = fmtMid(d.vAB);
        const vABStr = PhysicsKit.formatSigFigs(d.vAB, SIG_FIGS);
        const vABTex = PhysicsKit.texSigFigs(d.vAB, SIG_FIGS);
        const degStr = PhysicsKit.formatSigFigs(d.angAB.deg, SIG_FIGS);
        const degMid = fmtMid(d.angAB.deg);
        const degTex = PhysicsKit.texSigFigs(d.angAB.deg, SIG_FIGS);
        const oppVal = isHoriz(p.dirA) ? pBMid : pAMid;
        const adjVal = isHoriz(p.dirA) ? pAMid : pBMid;
        const expDirStr = `${d.angAB.toward} of ${d.angAB.of}`;

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "findVab",
          prompt: `A <strong>${fmtGiven(p.mA)} kg</strong> object (A) travelling <strong>${DIR_WORD[p.dirA]}</strong> at <strong>${fmtGiven(p.vA)} m/s</strong> collides with and sticks to a <strong>${fmtGiven(p.mB)} kg</strong> object (B) travelling <strong>${DIR_WORD[p.dirB]}</strong> at <strong>${fmtGiven(p.vB)} m/s</strong>. Find the velocity (magnitude and compass angle from E/W) of the combined objects.`,
          svgQuestion,
          targets: [
            {
              id: "vab",
              label: "Combined Speed (v_AB)",
              unit: "m/s",
              expected: d.vAB,
              sigFigs: SIG_FIGS,
              hasDirection: false
            },
            {
              id: "ang",
              label: "Angle (N/S of E/W)",
              unit: "°",
              expected: d.angAB.deg,
              sigFigs: SIG_FIGS,
              hasDirection: true,
              dirOptions: ["N of E", "S of E", "N of W", "S of W"],
              expectedDir: expDirStr
            }
          ],
          hints: [
            `Find the initial momentum of each object first (${tex("p_A = m_A v_A")} and ${tex("p_B = m_B v_B")}). Because they act at right angles, build a momentum vector triangle.`,
            `Use Pythagoras for ${tex("p_{AB} = \\sqrt{p_A^2 + p_B^2}")}, divide by ${tex("(m_A + m_B)")} for ${tex("v_{AB}")}, and use ${tex("\\tan\\theta = \\frac{\\text{N/S momentum}}{\\text{E/W momentum}}")} for the angle from E/W.`
          ],
          diagnose: (inp) => {
            const v = inp.vab.val, a = inp.ang.val, dir = inp.ang.dir;
            if (approxMatch(v, d.pAB)) {
              return `Your speed equals the combined momentum ${tex(`p_{AB} = ${pABMid}${uP}`)}. Don't forget to divide by the total mass (${tex(`m_A + m_B = ${fmtMid(d.mTot)}${uM}`)})!`;
            }
            if (approxMatch(v, Math.hypot(p.vA, p.vB))) {
              return `It looks like you used Pythagoras on the <strong>velocities</strong> instead of the <strong>momentums</strong>. Always conserve momentum (${tex("p = mv")}), not velocity!`;
            }
            if (approxMatch(v, (d.pA + d.pB) / d.mTot)) {
              return `Because A and B move at right angles, you cannot add ${tex("p_A + p_B")} directly—use ${tex("\\sqrt{p_A^2 + p_B^2}")}.`;
            }
            if (approxMatch(v, d.pAB / p.mA) || approxMatch(v, d.pAB / p.mB)) {
              return `Divide the combined momentum by the <strong>total</strong> mass (${tex("m_A + m_B")}), not just one object's mass.`;
            }
            if (approxMatch(a, 90 - d.angAB.deg, 0.06)) {
              return `Check your angle reference axis: ${tex(`${fmtMid(90 - d.angAB.deg)}^\\circ`)} is measured from N/S! Put the N/S momentum on top in ${tex("\\tan\\theta = \\frac{p_{\\text{N/S}}}{p_{\\text{E/W}}}")} to get the angle <strong>${expDirStr}</strong>.`;
            }
            const velAng = (Math.atan2(isHoriz(p.dirA) ? p.vB : p.vA, isHoriz(p.dirA) ? p.vA : p.vB) * 180) / Math.PI;
            if (approxMatch(a, velAng, 0.06)) {
              return `It looks like you found the angle using the <strong>velocities</strong> instead of the <strong>momentums</strong> (${tex("p_A")} and ${tex("p_B")}).`;
            }
            if (approxMatch(a, d.angAB.deg, 0.04) && dir !== expDirStr) {
              return `Your angle value is right, but check the compass quadrant: A moves ${DIR_WORD[p.dirA]} and B moves ${DIR_WORD[p.dirB]}, so the combined object moves <strong>${expDirStr}</strong>.`;
            }
            return null;
          },
          solutionHtml: `
            ${solHeaderHtml}
            <div class="step-box">
              <strong>Step 1 — Find the momentum of each object before the collision:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_A = m_A v_A = (${fmtGiven(p.mA)}${uM})(${fmtGiven(p.vA)}${uV}) = ${pAMid}${uP}\\text{ [${p.dirA}]}`)}</span>
                <span class="math-line math-gap">${tex(`p_B = m_B v_B = (${fmtGiven(p.mB)}${uM})(${fmtGiven(p.vB)}${uV}) = ${pBMid}${uP}\\text{ [${p.dirB}]}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Find the combined momentum, speed, and direction:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_{AB} = \\sqrt{(${adjVal}${uP})^2 + (${oppVal}${uP})^2} = ${pABMid}${uP}`)}</span>
                <span class="math-line math-gap">${tex(`v_{AB} = \\frac{p_{AB}}{m_A + m_B} = \\frac{${pABMid}${uP}}{${fmtGiven(p.mA)}${uM} + ${fmtGiven(p.mB)}${uM}} = ${vABMid}${uV} \\approx ${vABTex}${uV}`)}</span>
                <span class="math-line math-gap">${tex(`\\tan\\theta = \\frac{opp}{adj} = \\frac{${oppVal}${uP}}{${adjVal}${uP}} \\implies \\theta = ${degMid}^\\circ \\approx ${degTex}^\\circ`)}</span>
              </div>
            </div>
            <div class="final-box">Combined Velocity = <strong>${vABStr} m/s [${degStr}° ${expDirStr}]</strong></div>
          `
        };
      }

      if (variation === "findMb") {
        const pAMid = fmtMid(d.pA), pBMid = fmtMid(d.pB), mBMid = fmtMid(d.mB_calc);
        const mBStr = PhysicsKit.formatSigFigs(d.mB_calc, SIG_FIGS);
        const mBTex = PhysicsKit.texSigFigs(d.mB_calc, SIG_FIGS);
        const thStr = fmtGiven(p.degAB);
        const knownLeg = d.formulaType === "adjFromOpp" ? cBadge("①") : cBadge("②");
        const unkLeg = d.formulaType === "adjFromOpp" ? cBadge("②") : cBadge("①");
        const trigLine = d.formulaType === "adjFromOpp"
          ? `adj = \\frac{opp}{\\tan\\theta} = \\frac{${pAMid}${uP}}{\\tan ${thStr}^\\circ} = ${pBMid}${uP}`
          : `opp = adj\\tan\\theta = (${pAMid}${uP})(\\tan ${thStr}^\\circ) = ${pBMid}${uP}`;

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "findMb",
          prompt: `A <strong>${fmtGiven(p.mA)} kg</strong> object (A) travelling <strong>${DIR_WORD[p.dirA]}</strong> at <strong>${fmtGiven(p.vA)} m/s</strong> collides with and sticks to an object (B) travelling <strong>${DIR_WORD[p.dirB]}</strong> at <strong>${fmtGiven(p.vB)} m/s</strong>. The combined objects move off at an angle of <strong>[${thStr}° ${p.towardAB} of ${p.ofAB}]</strong>. What is the mass of object B?`,
          svgQuestion,
          targets: [
            {
              id: "mb",
              label: "Mass of Object B (m_B)",
              unit: "kg",
              expected: d.mB_calc,
              sigFigs: SIG_FIGS,
              hasDirection: false
            }
          ],
          hints: [
            `Calculate ${tex("p_A = m_A v_A")}. That gives one leg of the momentum triangle (${p.dirA}).`,
            `Use ${tex("\\tan\\theta = \\frac{opp}{adj}")} with ${tex(`${thStr}^\\circ`)} to find ${tex("p_B")}, then divide by ${tex(`v_B = ${fmtGiven(p.vB)}${uV}`)} to get ${tex("m_B")}.`
          ],
          diagnose: (inp) => {
            const val = inp.mb.val;
            if (approxMatch(val, d.pB)) {
              return `You found ${tex(`p_B = ${pBMid}${uP}`)}! Don't forget to divide by ${tex(`v_B = ${fmtGiven(p.vB)}${uV}`)} to get ${tex("m_B")}.`;
            }
            const wrongTan = d.formulaType === "adjFromOpp"
              ? (d.pA * Math.tan((p.degAB * Math.PI) / 180)) / p.vB
              : (d.pA / Math.tan((p.degAB * Math.PI) / 180)) / p.vB;
            if (approxMatch(val, wrongTan)) {
              return `Check which side of the triangle is opposite vs. adjacent to ${tex(`${thStr}^\\circ`)} (${p.towardAB} of ${p.ofAB})! You swapped multiplying vs. dividing by ${tex("\\tan\\theta")}.`;
            }
            if (approxMatch(val, d.pB / p.vA)) {
              return `Make sure you divide ${tex("p_B")} by ${tex("v_B")} (${fmtGiven(p.vB)} m/s), not ${tex("v_A")}.`;
            }
            return null;
          },
          solutionHtml: `
            ${solHeaderHtml}
            <div class="step-box">
              <strong>Step 1 — Find the initial momentum of Object ${cBadge("A")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_A = m_A v_A = (${fmtGiven(p.mA)}${uM})(${fmtGiven(p.vA)}${uV}) = ${pAMid}${uP}`)}</span>
              </div>
              This equals side ${knownLeg} of the combined momentum triangle.
            </div>
            <div class="step-box">
              <strong>Step 2 — Use side ${knownLeg} and ${tex(`${thStr}^\\circ`)} to find side ${unkLeg} (${tex("p_B")}) and ${tex("m_B")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(trigLine)}</span>
                <span class="math-line math-gap">${tex(`m_B = \\frac{p_B}{v_B} = \\frac{${pBMid}${uP}}{${fmtGiven(p.vB)}${uV}} = ${mBMid}${uM} \\approx ${mBTex}${uM}`)}</span>
              </div>
            </div>
            <div class="final-box">Mass of Object B (<strong>m<sub>B</sub></strong>) = <strong>${mBStr} kg</strong></div>
          `
        };
      }

      if (variation === "findVa") {
        const pBMid = fmtMid(d.pB), pABMid = fmtMid(d.pAB), pAMid = fmtMid(d.pA);
        const vAMid = fmtMid(d.vA_calc);
        const vAStr = PhysicsKit.formatSigFigs(d.vA_calc, SIG_FIGS);
        const vATex = PhysicsKit.texSigFigs(d.vA_calc, SIG_FIGS);

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "findVa",
          prompt: `A <strong>${fmtGiven(p.mA)} kg</strong> object (A) moving <strong>${DIR_WORD[p.dirA]}</strong> collides with and sticks to a <strong>${fmtGiven(p.mB)} kg</strong> object (B) moving <strong>${DIR_WORD[p.dirB]}</strong> at <strong>${fmtGiven(p.vB)} m/s</strong>. If the combined objects move off with a speed of <strong>${fmtGiven(p.vAB)} m/s</strong>, find the initial velocity of object A.`,
          svgQuestion,
          targets: [
            {
              id: "va",
              label: "Initial Velocity of A (v_A)",
              unit: "m/s",
              expected: d.vA_calc,
              sigFigs: SIG_FIGS,
              hasDirection: true,
              dirOptions: ["[E]", "[W]", "[N]", "[S]"],
              expectedDir: `[${p.dirA}]`
            }
          ],
          hints: [
            `Find the two known momentums: ${tex("p_B = m_B v_B")} and the hypotenuse ${tex("p_{AB} = (m_A + m_B)v_{AB}")}.`,
            `Use Pythagoras to find the missing leg ${tex("p_A = \\sqrt{p_{AB}^2 - p_B^2}")}, then divide by ${tex(`m_A = ${fmtGiven(p.mA)}${uM}`)}.`
          ],
          diagnose: (inp) => {
            const val = inp.va.val;
            if (approxMatch(val, d.pA)) {
              return `You calculated ${tex(`p_A = ${pAMid}${uP}`)}. Remember to divide by ${tex(`m_A = ${fmtGiven(p.mA)}${uM}`)}!`;
            }
            if (approxMatch(val, Math.hypot(d.pAB, d.pB) / p.mA)) {
              return `${tex("p_{AB}")} is the <strong>hypotenuse</strong> of the triangle, not a leg! Subtract inside the square root: ${tex("p_A = \\sqrt{p_{AB}^2 - p_B^2}")}.`;
            }
            if (approxMatch(val, (d.pAB - d.pB) / p.mA)) {
              return `Because A and B move at right angles, you must use Pythagoras (${tex("\\sqrt{p_{AB}^2 - p_B^2}")}), not linear subtraction ${tex("p_{AB} - p_B")}.`;
            }
            return null;
          },
          solutionHtml: `
            ${solHeaderHtml}
            <div class="step-box">
              <strong>Step 1 — Find the known momentums (${cBadge("B")} and combined ${cBadge("A")}${cBadge("B")}):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_B = m_B v_B = (${fmtGiven(p.mB)}${uM})(${fmtGiven(p.vB)}${uV}) = ${pBMid}${uP}`)}</span>
                <span class="math-line math-gap">${tex(`p_{AB} = (m_A + m_B)v_{AB} = (${fmtGiven(p.mA)}${uM} + ${fmtGiven(p.mB)}${uM})(${fmtGiven(p.vAB)}${uV}) = ${pABMid}${uP}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Find the missing leg (${tex("p_A")}) and solve for ${tex("v_A")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_A = \\sqrt{(${pABMid}${uP})^2 - (${pBMid}${uP})^2} = ${pAMid}${uP}`)}</span>
                <span class="math-line math-gap">${tex(`v_A = \\frac{p_A}{m_A} = \\frac{${pAMid}${uP}}{${fmtGiven(p.mA)}${uM}} = ${vAMid}${uV} \\approx ${vATex}${uV}`)}</span>
              </div>
            </div>
            <div class="final-box">Initial Velocity of A = <strong>${vAStr} m/s [${p.dirA}]</strong></div>
          `
        };
      }

      // variation === "findVb"
      const pAMid = fmtMid(d.pA), pBMid = fmtMid(d.pB), vBMid = fmtMid(d.vB_calc);
      const vBStr = PhysicsKit.formatSigFigs(d.vB_calc, SIG_FIGS);
      const vBTex = PhysicsKit.texSigFigs(d.vB_calc, SIG_FIGS);
      const thStr = fmtGiven(p.degAB);
      const trigLine = d.formulaType === "adjFromOpp"
        ? `adj = \\frac{opp}{\\tan\\theta} = \\frac{${pAMid}${uP}}{\\tan ${thStr}^\\circ} = ${pBMid}${uP}`
        : `opp = adj\\tan\\theta = (${pAMid}${uP})(\\tan ${thStr}^\\circ) = ${pBMid}${uP}`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "findVb",
        prompt: `A <strong>${fmtGiven(p.mA)} kg</strong> object (A) travelling <strong>${DIR_WORD[p.dirA]}</strong> at <strong>${fmtGiven(p.vA)} m/s</strong> collides with and sticks to a <strong>${fmtGiven(p.mB)} kg</strong> object (B) moving <strong>${DIR_WORD[p.dirB]}</strong>. Together the combined objects head off at <strong>[${thStr}° ${p.towardAB} of ${p.ofAB}]</strong>. What was the initial velocity of object B?`,
        svgQuestion,
        targets: [
          {
            id: "vb",
            label: "Initial Velocity of B (v_B)",
            unit: "m/s",
            expected: d.vB_calc,
            sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["[E]", "[W]", "[N]", "[S]"],
            expectedDir: `[${p.dirB}]`
          }
        ],
        hints: [
          `Find ${tex("p_A = m_A v_A")} first—that gives one leg of the combined momentum triangle.`,
          `Use ${tex("\\tan\\theta = \\frac{opp}{adj}")} with ${tex(`${thStr}^\\circ`)} to find ${tex("p_B")}, then divide by ${tex(`m_B = ${fmtGiven(p.mB)}${uM}`)}.`
        ],
        diagnose: (inp) => {
          const val = inp.vb.val;
          if (approxMatch(val, d.pB)) {
            return `You found ${tex(`p_B = ${pBMid}${uP}`)}. Divide by ${tex(`m_B = ${fmtGiven(p.mB)}${uM}`)} to get ${tex("v_B")}.`;
          }
          const wrongTan = d.formulaType === "adjFromOpp"
            ? (d.pA * Math.tan((p.degAB * Math.PI) / 180)) / p.mB
            : (d.pA / Math.tan((p.degAB * Math.PI) / 180)) / p.mB;
          if (approxMatch(val, wrongTan)) {
            return `Check which leg is opposite vs. adjacent to ${tex(`${thStr}^\\circ`)}! You swapped multiplying vs. dividing by ${tex("\\tan\\theta")}.`;
          }
          return null;
        },
        solutionHtml: `
          ${solHeaderHtml}
          <div class="step-box">
            <strong>Step 1 — Find ${tex("p_A")}, use the angle to find ${tex("p_B")}, then divide by ${tex("m_B")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`p_A = m_A v_A = (${fmtGiven(p.mA)}${uM})(${fmtGiven(p.vA)}${uV}) = ${pAMid}${uP}`)}</span>
              <span class="math-line math-gap">${tex(trigLine)}</span>
              <span class="math-line math-gap">${tex(`v_B = \\frac{p_B}{m_B} = \\frac{${pBMid}${uP}}{${fmtGiven(p.mB)}${uM}} = ${vBMid}${uV} \\approx ${vBTex}${uV}`)}</span>
            </div>
          </div>
          <div class="final-box">Initial Velocity of B = <strong>${vBStr} m/s [${p.dirB}]</strong></div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // SCENARIO 2: GLANCING COLLISION
    // -------------------------------------------------------------------------
    if (scenario === "glancing") {
      if (variation === "findVaf") {
        const pAiMid = fmtMid(d.pAi), pBfMid = fmtMid(d.pBf);
        const oppMid = fmtMid(d.pBf_opp), adjMid = fmtMid(d.pBf_adj);
        const pAfMid = fmtMid(d.pAf), vAfMid = fmtMid(d.vAf);
        const vAfStr = PhysicsKit.formatSigFigs(d.vAf, SIG_FIGS);
        const vAfTex = PhysicsKit.texSigFigs(d.vAf, SIG_FIGS);
        const degStr = PhysicsKit.formatSigFigs(d.angAf.deg, SIG_FIGS);
        const degMid = fmtMid(d.angAf.deg);
        const degTex = PhysicsKit.texSigFigs(d.angAf.deg, SIG_FIGS);
        const thBfStr = fmtGiven(p.degBf);
        const parComp = isHoriz(p.ofBf) === isHoriz(p.dirAi) ? adjMid : oppMid;
        const perpComp = isHoriz(p.ofBf) === isHoriz(p.dirAi) ? oppMid : adjMid;
        const parLeft = fmtMid(Math.abs(isHoriz(p.dirAi) ? d.pAfx : d.pAfy));
        const parAxisWord = isHoriz(p.dirAi) ? "horizontal" : "vertical";
        const perpAxisWord = isHoriz(p.dirAi) ? "vertical" : "horizontal";
        const oppFinal = fmtMid(Math.abs(d.pAfy));
        const adjFinal = fmtMid(Math.abs(d.pAfx));
        const expDirStr = `${d.angAf.toward} of ${d.angAf.of}`;

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "findVaf",
          prompt: `A <strong>${fmtGiven(p.mA)} kg</strong> object (A) moving <strong>${DIR_WORD[p.dirAi]}</strong> at <strong>${fmtGiven(p.vAi)} m/s</strong> collides with a stationary <strong>${fmtGiven(p.mB)} kg</strong> object (B). After the collision, object B moves off at <strong>${fmtGiven(p.vBf)} m/s [${thBfStr}° ${p.towardBf} of ${p.ofBf}]</strong>. What is the velocity (speed and angle from E/W) of object A after the collision?`,
          svgQuestion,
          targets: [
            {
              id: "vaf",
              label: "Final Speed of A (v_Af)",
              unit: "m/s",
              expected: d.vAf,
              sigFigs: SIG_FIGS,
              hasDirection: false
            },
            {
              id: "ang",
              label: "Angle (N/S of E/W)",
              unit: "°",
              expected: d.angAf.deg,
              sigFigs: SIG_FIGS,
              hasDirection: true,
              dirOptions: ["N of E", "S of E", "N of W", "S of W"],
              expectedDir: expDirStr
            }
          ],
          hints: [
            `Find ${tex("p_{Ai} = m_A v_{Ai}")} and ${tex("p_{Bf} = m_B v_{Bf}")}, then break ${tex("p_{Bf}")} into its horizontal (${tex("adj = p_{Bf}\\cos\\theta")}) and vertical (${tex("opp = p_{Bf}\\sin\\theta")}) components.`,
            `Transverse (${perpAxisWord}) momentum must cancel to zero, and ${parAxisWord} components must add to ${tex("p_{Ai}")} (${tex("p_{Af,\\parallel} = p_{Ai} - p_{Bf,\\parallel}")}). Combine A's legs with Pythagoras and divide by ${tex(`m_A = ${fmtGiven(p.mA)}${uM}`)}.`
          ],
          diagnose: (inp) => {
            const v = inp.vaf.val, a = inp.ang.val, dir = inp.ang.dir;
            if (approxMatch(v, d.pAf)) {
              return `Your speed matches ${tex(`p_{Af} = ${pAfMid}${uP}`)}. Divide by ${tex(`m_A = ${fmtGiven(p.mA)}${uM}`)} to get ${tex("v_{Af}")}!`;
            }
            const addedPar = isHoriz(p.dirAi)
              ? Math.hypot(d.pAix + d.pBfx, d.pAfy) / p.mA
              : Math.hypot(d.pAfx, d.pAiy + d.pBfy) / p.mA;
            if (approxMatch(v, addedPar)) {
              return `It looks like you <strong>added</strong> B's ${parAxisWord} momentum to ${tex("p_{Ai}")} instead of subtracting (${tex("p_{Af,\\parallel} = p_{Ai} - p_{Bf,\\parallel}")}).`;
            }
            if (approxMatch(a, 90 - d.angAf.deg, 0.06)) {
              return `Check your angle reference axis: ${tex(`${fmtMid(90 - d.angAf.deg)}^\\circ`)} is measured from N/S! Put the N/S momentum on top in ${tex("\\tan\\theta = \\frac{p_{\\text{N/S}}}{p_{\\text{E/W}}}")} for <strong>${expDirStr}</strong>.`;
            }
            if (approxMatch(a, d.angAf.deg, 0.04) && dir !== expDirStr) {
              return `Your angle value is right, but check the compass quadrant: A deflects opposite to B's transverse direction (<strong>${expDirStr}</strong>).`;
            }
            return null;
          },
          solutionHtml: `
            ${solHeaderHtml}
            <div class="step-box">
              <strong>Step 1 — Find the initial momentum of ${cBadge("A")} and final momentum of ${cBadge("B")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_{Ai} = m_A v_{Ai} = (${fmtGiven(p.mA)}${uM})(${fmtGiven(p.vAi)}${uV}) = ${pAiMid}${uP}`)}</span>
                <span class="math-line math-gap">${tex(`p_{Bf} = m_B v_{Bf} = (${fmtGiven(p.mB)}${uM})(${fmtGiven(p.vBf)}${uV}) = ${pBfMid}${uP}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Resolve ${cBadge("B")}'s momentum into components and conserve momentum:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`opp = hyp\\sin\\theta = (${pBfMid}${uP})(\\sin ${thBfStr}^\\circ) = ${oppMid}${uP}`)}</span>
                <span class="math-line math-gap">${tex(`adj = hyp\\cos\\theta = (${pBfMid}${uP})(\\cos ${thBfStr}^\\circ) = ${adjMid}${uP}`)}</span>
                <span class="math-line math-gap">The ${perpAxisWord} momentum cancels to zero → ${cBadge("A")}'s ${perpAxisWord} leg is ${perpComp} kg·m/s.</span>
                <span class="math-line math-gap">The ${parAxisWord} momentum must total ${tex("p_{Ai}")} → ${tex(`${pAiMid}${uP} - ${parComp}${uP} = ${parLeft}${uP}`)}.</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 3 — Find the final speed and direction of ${cBadge("A")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`p_{Af} = \\sqrt{(${adjFinal}${uP})^2 + (${oppFinal}${uP})^2} = ${pAfMid}${uP}`)}</span>
                <span class="math-line math-gap">${tex(`v_{Af} = \\frac{p_{Af}}{m_A} = \\frac{${pAfMid}${uP}}{${fmtGiven(p.mA)}${uM}} = ${vAfMid}${uV} \\approx ${vAfTex}${uV}`)}</span>
                <span class="math-line math-gap">${tex(`\\tan\\theta = \\frac{opp}{adj} = \\frac{${oppFinal}${uP}}{${adjFinal}${uP}} \\implies \\theta = ${degMid}^\\circ \\approx ${degTex}^\\circ`)}</span>
              </div>
            </div>
            <div class="final-box">Object A moves at <strong>${vAfStr} m/s [${degStr}° ${expDirStr}]</strong></div>
          `
        };
      }

      // variation === "findVai"
      const pBfMid = fmtMid(d.pBf), oppMid = fmtMid(d.pBf_opp), adjMid = fmtMid(d.pBf_adj);
      const pAfPerpMid = fmtMid(d.pAf_perp_mag), pAfParMid = fmtMid(d.pAf_par_mag), pBfParMid = fmtMid(d.pBf_par);
      const pAiMid = fmtMid(d.pAi), vAiMid = fmtMid(d.vAi_calc);
      const vAiStr = PhysicsKit.formatSigFigs(d.vAi_calc, SIG_FIGS);
      const vAiTex = PhysicsKit.texSigFigs(d.vAi_calc, SIG_FIGS);
      const thBfStr = fmtGiven(p.degBf), thAfStr = fmtGiven(p.degAf);
      const perpAxisWord = isHoriz(p.dirAi) ? "vertical" : "horizontal";
      const parAxisWord = isHoriz(p.dirAi) ? "horizontal" : "vertical";
      const knownSideWord = d.afFormulaType === "adjFromOpp" ? "opposite" : "adjacent";
      const findSideWord = d.afFormulaType === "adjFromOpp" ? "adjacent" : "opposite";
      const trigA = d.afFormulaType === "adjFromOpp"
        ? `adj = \\frac{opp}{\\tan\\theta} = \\frac{${pAfPerpMid}${uP}}{\\tan ${thAfStr}^\\circ} = ${pAfParMid}${uP}`
        : `opp = adj\\tan\\theta = (${pAfPerpMid}${uP})(\\tan ${thAfStr}^\\circ) = ${pAfParMid}${uP}`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "findVai",
        prompt: `A <strong>${fmtGiven(p.mA)} kg</strong> object (A) slides <strong>${DIR_WORD[p.dirAi]}</strong> and collides with a stationary <strong>${fmtGiven(p.mB)} kg</strong> object (B). After the collision, object B moves at <strong>${fmtGiven(p.vBf)} m/s [${thBfStr}° ${p.towardBf} of ${p.ofBf}]</strong> and object A moves at <strong>[${thAfStr}° ${p.towardAf} of ${p.ofAf}]</strong>. Determine the initial velocity of object A.`,
        svgQuestion,
        targets: [
          {
            id: "vai",
            label: "Initial Velocity of A (v_Ai)",
            unit: "m/s",
            expected: d.vAi_calc,
            sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["[E]", "[W]", "[N]", "[S]"],
            expectedDir: `[${p.dirAi}]`
          }
        ],
        hints: [
          `Find ${tex("p_{Bf} = m_B v_{Bf}")} and break it into components. Because the initial ${perpAxisWord} momentum was zero, ${cBadge("A")}'s ${perpAxisWord} momentum must equal ${cBadge("B")}'s ${perpAxisWord} momentum.`,
          `Use ${tex("\\tan\\theta = \\frac{opp}{adj}")} with ${tex(`${thAfStr}^\\circ`)} to find ${cBadge("A")}'s ${parAxisWord} momentum, add it to ${cBadge("B")}'s ${parAxisWord} momentum for ${tex("p_{Ai}")}, and divide by ${tex(`m_A = ${fmtGiven(p.mA)}${uM}`)}.`
        ],
        diagnose: (inp) => {
          const val = inp.vai.val;
          if (approxMatch(val, d.pAi)) {
            return `You found ${tex(`p_{Ai} = ${pAiMid}${uP}`)}. Don't forget to divide by ${tex(`m_A = ${fmtGiven(p.mA)}${uM}`)}!`;
          }
          if (approxMatch(val, d.pAf_par_mag / p.mA)) {
            return `You found ${cBadge("A")}'s ${parAxisWord} momentum, but forgot to add ${cBadge("B")}'s ${parAxisWord} momentum (${tex(`${pBfParMid}${uP}`)})!`;
          }
          if (approxMatch(val, Math.abs(d.pAf_par_mag - d.pBf_par) / p.mA)) {
            return `Both A and B move forward along ${DIR_WORD[p.dirAi]} after the collision, so <strong>add</strong> their ${parAxisWord} momentums (${tex("p_{Ai} = p_{Af,\\parallel} + p_{Bf,\\parallel}")}).`;
          }
          return null;
        },
        solutionHtml: `
          ${solHeaderHtml}
          <div class="step-box">
            <strong>Step 1 — Find the ${parAxisWord} and ${perpAxisWord} components of ${cBadge("B")}'s final momentum:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`p_{Bf} = m_B v_{Bf} = (${fmtGiven(p.mB)}${uM})(${fmtGiven(p.vBf)}${uV}) = ${pBfMid}${uP}`)}</span>
              <span class="math-line math-gap">${tex(`opp = hyp\\sin\\theta = (${pBfMid}${uP})(\\sin ${thBfStr}^\\circ) = ${oppMid}${uP}`)}</span>
              <span class="math-line math-gap">${tex(`adj = hyp\\cos\\theta = (${pBfMid}${uP})(\\cos ${thBfStr}^\\circ) = ${adjMid}${uP}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Cancel the ${perpAxisWord} momentum and find ${cBadge("A")}'s initial velocity:</strong>
            The ${perpAxisWord} momentum cancels, so ${cBadge("A")}'s ${knownSideWord} leg is ${pAfPerpMid} kg·m/s. Using ${tex(`${thAfStr}^\\circ`)}, find the ${findSideWord} leg:
            <div class="math-callout">
              <span class="math-line">${tex(trigA)}</span>
              <span class="math-line math-gap">Total ${parAxisWord} momentum: ${tex(`${pAfParMid}${uP} + ${pBfParMid}${uP} = ${pAiMid}${uP}`)}</span>
              <span class="math-line math-gap">${tex(`v_{Ai} = \\frac{p_{Ai}}{m_A} = \\frac{${pAiMid}${uP}}{${fmtGiven(p.mA)}${uM}} = ${vAiMid}${uV} \\approx ${vAiTex}${uV}`)}</span>
            </div>
          </div>
          <div class="final-box">Object A was initially moving at <strong>${vAiStr} m/s [${p.dirAi}]</strong></div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // SCENARIO 3: 2D EXPLOSION
    // -------------------------------------------------------------------------
    if (variation === "findVc") {
      const pAMid = fmtMid(d.pA), pBMid = fmtMid(d.pB), pCMid = fmtMid(d.pC);
      const mCMid = fmtMid(d.mC), vCMid = fmtMid(d.vC);
      const vCStr = PhysicsKit.formatSigFigs(d.vC, SIG_FIGS);
      const vCTex = PhysicsKit.texSigFigs(d.vC, SIG_FIGS);
      const degStr = PhysicsKit.formatSigFigs(d.angC.deg, SIG_FIGS);
      const degMid = fmtMid(d.angC.deg);
      const degTex = PhysicsKit.texSigFigs(d.angC.deg, SIG_FIGS);
      const oppVal = fmtMid(Math.abs(d.pCy));
      const adjVal = fmtMid(Math.abs(d.pCx));
      const expDirStr = `${d.angC.toward} of ${d.angC.of}`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "findVc",
        prompt: `A <strong>${fmtGiven(p.mTotal)} kg</strong> object at rest explodes into three pieces. Piece A (<strong>${fmtGiven(p.mA)} kg</strong>) flies off <strong>${DIR_WORD[p.dirA]}</strong> at <strong>${fmtGiven(p.vA)} m/s</strong>, and Piece B (<strong>${fmtGiven(p.mB)} kg</strong>) flies off <strong>${DIR_WORD[p.dirB]}</strong> at <strong>${fmtGiven(p.vB)} m/s</strong>. Find the velocity (speed and angle from E/W) of the third piece (C).`,
        svgQuestion,
        targets: [
          {
            id: "vc",
            label: "Speed of Piece C (v_C)",
            unit: "m/s",
            expected: d.vC,
            sigFigs: SIG_FIGS,
            hasDirection: false
          },
          {
            id: "ang",
            label: "Angle (N/S of E/W)",
            unit: "°",
            expected: d.angC.deg,
            sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["N of E", "S of E", "N of W", "S of W"],
            expectedDir: expDirStr
          }
        ],
        hints: [
          `Because the object starts at rest (${tex("\\Sigma\\vec{p}_i = 0")}), Piece C's momentum must cancel both Piece A (${p.dirA}) and Piece B (${p.dirB})—so C flies into the opposite quadrant (<strong>${expDirStr}</strong>).`,
          `Find ${tex("p_C = \\sqrt{p_A^2 + p_B^2}")} and ${tex("m_C = m_{\\text{total}} - m_A - m_B")}, then divide ${tex("v_C = p_C / m_C")}. Use ${tex("\\tan\\theta = \\frac{p_{\\text{N/S}}}{p_{\\text{E/W}}}")} for the angle from E/W.`
        ],
        diagnose: (inp) => {
          const v = inp.vc.val, a = inp.ang.val, dir = inp.ang.dir;
          if (approxMatch(v, d.pC)) {
            return `You found ${tex(`p_C = ${pCMid}${uP}`)}. Divide by Piece C's mass (${tex(`m_C = ${mCMid}${uM}`)})!`;
          }
          if (approxMatch(v, d.pC / p.mTotal)) {
            return `It looks like you divided by ${tex("m_{\\text{total}}")} instead of ${tex(`m_C = m_{\\text{total}} - m_A - m_B = ${mCMid}${uM}`)}.`;
          }
          if (approxMatch(v, (d.pA + d.pB) / d.mC)) {
            return `Because A and B move at right angles, use Pythagoras (${tex("\\sqrt{p_A^2 + p_B^2}")}) rather than adding ${tex("p_A + p_B")}.`;
          }
          if (approxMatch(a, 90 - d.angC.deg, 0.06)) {
            return `Check your angle reference axis: ${tex(`${fmtMid(90 - d.angC.deg)}^\\circ`)} is measured from N/S! Put the N/S momentum on top in ${tex("\\tan\\theta = \\frac{p_{\\text{N/S}}}{p_{\\text{E/W}}}")} for <strong>${expDirStr}</strong>.`;
          }
          if (approxMatch(a, d.angC.deg, 0.04) && dir !== expDirStr) {
            return `Your angle value is right, but check the direction: since A goes ${DIR_WORD[p.dirA]} and B goes ${DIR_WORD[p.dirB]}, C must go the opposite way (<strong>${expDirStr}</strong>) so total momentum stays zero.`;
          }
          return null;
        },
        solutionHtml: `
          ${solHeaderHtml}
          <div class="step-box">
            <strong>Step 1 — Find the momentums of ${cBadge("A")} and ${cBadge("B")}, then find ${cBadge("C")}'s momentum:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`p_A = m_A v_A = (${fmtGiven(p.mA)}${uM})(${fmtGiven(p.vA)}${uV}) = ${pAMid}${uP}`)}</span>
              <span class="math-line math-gap">${tex(`p_B = m_B v_B = (${fmtGiven(p.mB)}${uM})(${fmtGiven(p.vB)}${uV}) = ${pBMid}${uP}`)}</span>
              <span class="math-line math-gap">${tex(`p_C = \\sqrt{(${adjVal}${uP})^2 + (${oppVal}${uP})^2} = ${pCMid}${uP}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Find the mass, speed, and direction of Piece ${cBadge("C")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`m_C = m_{\\text{total}} - m_A - m_B = ${fmtGiven(p.mTotal)}${uM} - ${fmtGiven(p.mA)}${uM} - ${fmtGiven(p.mB)}${uM} = ${mCMid}${uM}`)}</span>
              <span class="math-line math-gap">${tex(`v_C = \\frac{p_C}{m_C} = \\frac{${pCMid}${uP}}{${mCMid}${uM}} = ${vCMid}${uV} \\approx ${vCTex}${uV}`)}</span>
              <span class="math-line math-gap">${tex(`\\tan\\theta = \\frac{opp}{adj} = \\frac{${oppVal}${uP}}{${adjVal}${uP}} \\implies \\theta = ${degMid}^\\circ \\approx ${degTex}^\\circ`)}</span>
            </div>
          </div>
          <div class="final-box">Piece C moves off at <strong>${vCStr} m/s [${degStr}° ${expDirStr}]</strong></div>
        `
      };
    }

    // variation === "findVaVb"
    const pCMid = fmtMid(d.pC), oppMid = fmtMid(d.pC_opp), adjMid = fmtMid(d.pC_adj);
    const pAMid = fmtMid(d.pA), pBMid = fmtMid(d.pB);
    const vAMid = fmtMid(d.vA_calc), vBMid = fmtMid(d.vB_calc);
    const vAStr = PhysicsKit.formatSigFigs(d.vA_calc, SIG_FIGS);
    const vBStr = PhysicsKit.formatSigFigs(d.vB_calc, SIG_FIGS);
    const vATex = PhysicsKit.texSigFigs(d.vA_calc, SIG_FIGS);
    const vBTex = PhysicsKit.texSigFigs(d.vB_calc, SIG_FIGS);
    const thCStr = fmtGiven(p.degC);

    return {
      type: "numeric",
      sigFigs: SIG_FIGS,
      subtypeKey: "findVaVb",
      prompt: `An object at rest explodes into three pieces. Piece A (<strong>${fmtGiven(p.mA)} kg</strong>) flies <strong>${DIR_WORD[p.dirA]}</strong>, Piece B (<strong>${fmtGiven(p.mB)} kg</strong>) flies <strong>${DIR_WORD[p.dirB]}</strong>, and Piece C (<strong>${fmtGiven(p.mC)} kg</strong>) flies off at <strong>${fmtGiven(p.vC)} m/s [${thCStr}° ${p.towardC} of ${p.ofC}]</strong>. Find the velocities of Pieces A and B.`,
      svgQuestion,
      targets: [
        {
          id: "va",
          label: "Velocity of Piece A (v_A)",
          unit: "m/s",
          expected: d.vA_calc,
          sigFigs: SIG_FIGS,
          hasDirection: true,
          dirOptions: ["[E]", "[W]", "[N]", "[S]"],
          expectedDir: `[${p.dirA}]`
        },
        {
          id: "vb",
          label: "Velocity of Piece B (v_B)",
          unit: "m/s",
          expected: d.vB_calc,
          sigFigs: SIG_FIGS,
          hasDirection: true,
          dirOptions: ["[E]", "[W]", "[N]", "[S]"],
          expectedDir: `[${p.dirB}]`
        }
      ],
      hints: [
        `Find ${tex("p_C = m_C v_C")} and split it into its adjacent (${tex(`p_C\\cos ${thCStr}^\\circ`)}) and opposite (${tex(`p_C\\sin ${thCStr}^\\circ`)}) components.`,
        `Since total momentum is zero, ${cBadge("A")} and ${cBadge("B")} must each cancel one component of ${cBadge("C")}. Divide each momentum by its piece's mass (${tex("v = p / m")}).`
      ],
      diagnose: (inp) => {
        const va = inp.va.val, vb = inp.vb.val;
        if (approxMatch(va, d.pA) || approxMatch(vb, d.pB)) {
          return `Remember to divide each piece's momentum by its own mass (${tex("v_A = p_A / m_A")} and ${tex("v_B = p_B / m_B")})!`;
        }
        if (approxMatch(va, d.pB / p.mA) && approxMatch(vb, d.pA / p.mB)) {
          return `It looks like you swapped ${tex("\\sin")} and ${tex("\\cos")} between Pieces A and B! Check which component lies along ${DIR_WORD[p.dirA]} (${p.ofC} is adjacent) vs. ${DIR_WORD[p.dirB]}.`;
        }
        return null;
      },
      solutionHtml: `
        ${solHeaderHtml}
        <div class="step-box">
          <strong>Step 1 — Find the horizontal and vertical components of Piece ${cBadge("C")}'s momentum:</strong>
          <div class="math-callout">
            <span class="math-line">${tex(`p_C = m_C v_C = (${fmtGiven(p.mC)}${uM})(${fmtGiven(p.vC)}${uV}) = ${pCMid}${uP}`)}</span>
            <span class="math-line math-gap">${tex(`opp = hyp\\sin\\theta = (${pCMid}${uP})(\\sin ${thCStr}^\\circ) = ${oppMid}${uP}`)}</span>
            <span class="math-line math-gap">${tex(`adj = hyp\\cos\\theta = (${pCMid}${uP})(\\cos ${thCStr}^\\circ) = ${adjMid}${uP}`)}</span>
          </div>
        </div>
        <div class="step-box">
          <strong>Step 2 — Cancel each component to find the velocities of ${cBadge("A")} and ${cBadge("B")}:</strong>
          <div class="math-callout">
            <span class="math-line">${tex(`v_A = \\frac{p_A}{m_A} = \\frac{${pAMid}${uP}}{${fmtGiven(p.mA)}${uM}} = ${vAMid}${uV} \\approx ${vATex}${uV}`)}</span>
            <span class="math-line math-gap">${tex(`v_B = \\frac{p_B}{m_B} = \\frac{${pBMid}${uP}}{${fmtGiven(p.mB)}${uM}} = ${vBMid}${uV} \\approx ${vBTex}${uV}`)}</span>
          </div>
        </div>
        <div class="final-box">Piece A = <strong>${vAStr} m/s [${p.dirA}]</strong> &nbsp;|&nbsp; Piece B = <strong>${vBStr} m/s [${p.dirB}]</strong></div>
      `
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "3204-ps02-2d-collisions",
    courseCode: "3204",
    course: "Physics 3204",
    testCode: "test1",
    testLabel: "Test 1 (PS 01 & PS 02)",
    setCode: "PS 02",
    practiceSet: "PS 02: 2D Collisions & Explosions",
    topics: [
      {
        id: "sticking_vab",
        label: "Sticking: Combined Velocity (v_AB & θ)",
        targetCount: 2,
        generate: () => buildProblem("sticking", "findVab")
      },
      {
        id: "sticking_mb",
        label: "Sticking: Missing Mass (m_B)",
        targetCount: 2,
        generate: () => buildProblem("sticking", "findMb")
      },
      {
        id: "sticking_init_v",
        label: "Sticking: Initial Velocity (v_A or v_B)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const chosen = subtypeKey === "findVa" || subtypeKey === "findVb"
            ? subtypeKey
            : PhysicsKit.pickRand(["findVa", "findVb"]);
          return buildProblem("sticking", chosen);
        }
      },
      {
        id: "glancing_vaf",
        label: "Glancing: Final Velocity (v_Af & θ)",
        targetCount: 2,
        generate: () => buildProblem("glancing", "findVaf")
      },
      {
        id: "glancing_vai",
        label: "Glancing: Initial Velocity (v_Ai)",
        targetCount: 2,
        generate: () => buildProblem("glancing", "findVai")
      },
      {
        id: "explosion_vc",
        label: "Explosion: Oblique Piece (v_C & θ)",
        targetCount: 2,
        generate: () => buildProblem("explosion", "findVc")
      },
      {
        id: "explosion_vab",
        label: "Explosion: Cardinal Pieces (v_A & v_B)",
        targetCount: 2,
        generate: () => buildProblem("explosion", "findVaVb")
      }
    ]
  });
})();
