
(function () {
  "use strict";

  const G = 9.81;
  const SIG_FIGS = 3;

  function roundToSF(val, sigFigs = SIG_FIGS) {
    if (!isFinite(val) || val === 0) return 0;
    return Number(Number(val).toPrecision(sigFigs));
  }

  function fmtMid(val) {
    if (!isFinite(val)) return "—";
    if (Math.abs(val) < 1e-12) return "0";
    const abs = Math.abs(val);
    if (abs >= 1000) return Number(val.toFixed(1)).toString();
    if (abs >= 100) return Number(val.toFixed(2)).toString();
    if (abs >= 1) return Number(val.toFixed(3)).toString();
    return Number(val.toPrecision(4)).toString();
  }

  function approxMatch(userVal, targetVal, relTol = 0.04) {
    if (isNaN(userVal) || isNaN(targetVal)) return false;
    if (targetVal === 0) return Math.abs(userVal) < 0.05;
    return Math.abs(userVal - targetVal) <= Math.max(0.05, Math.abs(targetVal) * relTol);
  }

  function getRotDir(posRelToPivot, isUpwardForce, flipped) {
    const rightOnScreen = flipped ? posRelToPivot < 0 : posRelToPivot > 0;
    if (isUpwardForce) return rightOnScreen ? "CCW" : "CW";
    return rightOnScreen ? "CW" : "CCW";
  }

  // =========================================================================
  // PHYSICS SOLVER
  // =========================================================================
  function computeDerived(p) {
    if (p.setup === "beams") {
      if (p.variant === "twoAngledCables") {
        p.FgBeam = p.mBeam * G;
        const rL = (p.thetaL * Math.PI) / 180;
        const rR = (p.thetaR * Math.PI) / 180;
        p.tauBeam = p.FgBeam * (p.L / 2);
        p.TR = p.tauBeam / (p.xR * Math.sin(rR));
        p.TL = (p.TR * Math.cos(rR)) / Math.cos(rL);
      } else {
        p.FBeam = p.loadMode === "weight" ? p.wBeam : p.mBeam * G;
        p.F1 = p.loadMode === "weight" ? p.w1 : p.m1 * G;
        p.F2 = p.variant === "twoLoads" ? (p.loadMode === "weight" ? p.w2 : p.m2 * G) : 0;
        const span = p.xB - p.xA;
        const tAboutA = p.FBeam * (p.L / 2 - p.xA) + p.F1 * (p.x1 - p.xA) + p.F2 * (p.x2 - p.xA);
        p.FB = tAboutA / span;
        p.FA = p.FBeam + p.F1 + p.F2 - p.FB;
      }
    } else if (p.setup === "cantilevers") {
      p.FBeam = p.mBeam * G;
      if (p.variant === "divingBoard") {
        p.FSwimmer = p.mSwimmer * G;
        p.FFulcrum = (p.FBeam * (p.L / 2) + p.FSwimmer * p.L) / p.xFulcrum;
        p.FBolt = p.FFulcrum - p.FBeam - p.FSwimmer;
      } else {
        p.FWalker = p.mWalker * G;
        p.rBeamSafe = p.L / 2 - p.dOver;
        p.tauPlank = p.FBeam * p.rBeamSafe;
        p.xMax = p.tauPlank / p.FWalker;
      }
    } else if (p.setup === "struts") {
      p.FBeam = p.mBeam * G;
      if (p.variant === "tiltedBeam") {
        const rAlpha = (p.alphaHoriz * Math.PI) / 180;
        const rBeta = (p.betaBeam * Math.PI) / 180;
        p.tauBeam = p.FBeam * (p.L / 2) * Math.cos(rAlpha);
        p.F2 = p.tauBeam / (p.L * Math.sin(rBeta));
        const f2AngleHoriz = rAlpha + rBeta;
        p.F2x = p.F2 * Math.cos(f2AngleHoriz);
        p.F2y = p.F2 * Math.sin(f2AngleHoriz);
        p.Fpx = -p.F2x;
        p.Fpy = p.FBeam - p.F2y;
        p.Fp = Math.hypot(p.Fpx, p.Fpy);
        p.phiP = (Math.atan2(Math.abs(p.Fpy), Math.abs(p.Fpx)) * 180) / Math.PI;
      } else if (p.variant === "maxWalk") {
        p.FEnd = p.mEnd * G;
        p.FWalker = p.mWalker * G;
        const sinT = Math.sin((p.theta * Math.PI) / 180);
        p.tauBeam = p.FBeam * (p.L / 2);
        p.tauEnd = p.FEnd * p.L;
        p.tauCableMax = p.TMax * p.L * sinT;
        p.tauWalkerMax = p.tauCableMax - p.tauBeam - p.tauEnd;
        p.xMax = p.tauWalkerMax / p.FWalker;
      } else {
        p.FLoad = p.mLoad * G;
        const rad = (p.theta * Math.PI) / 180;
        const xC = p.variant === "endCable" ? p.L : p.xCable;
        const xLd = p.variant === "endCable" ? p.L : p.xLoad;
        p.tauBeam = p.FBeam * (p.L / 2);
        p.tauLoad = p.FLoad * xLd;
        p.tauCable = p.tauBeam + p.tauLoad;
        p.T = p.tauCable / (xC * Math.sin(rad));
        p.Tx = p.T * Math.cos(rad);
        p.Ty = p.T * Math.sin(rad);
        p.Fhx = p.Tx;
        p.Fhy = p.FBeam + p.FLoad - p.Ty;
        p.Fh = Math.hypot(p.Fhx, p.Fhy);
        p.phiH = (Math.atan2(Math.abs(p.Fhy), p.Fhx) * 180) / Math.PI;
      }
    } else if (p.setup === "ladders") {
      p.FLadder = p.mLadder * G;
      p.hasPerson = p.variant.startsWith("person");
      p.FPerson = p.hasPerson ? p.mPerson * G : 0;
      if (p.variant.endsWith("Height")) {
        p.hWall = Math.min(p.L - 0.1, p.hWall);
        p.theta = (Math.asin(p.hWall / p.L) * 180) / Math.PI;
      } else {
        p.hWall = p.L * Math.sin((p.theta * Math.PI) / 180);
      }
      const rad = (p.theta * Math.PI) / 180;
      p.FN = p.FLadder + p.FPerson;
      p.tauLadder = p.FLadder * (p.L / 2) * Math.cos(rad);
      if (p.target === "findMaxClimb" && p.hasPerson) {
        p.Ff = p.muS * p.FN;
        p.Fw = p.Ff;
        p.tauWall = p.Fw * p.L * Math.sin(rad);
        p.tauPerson = p.tauWall - p.tauLadder;
        p.dMax = p.tauPerson / (p.FPerson * Math.cos(rad));
      } else {
        p.tauPerson = p.hasPerson ? p.FPerson * p.dPerson * Math.cos(rad) : 0;
        p.tauWall = p.tauLadder + p.tauPerson;
        p.Fw = p.tauWall / (p.L * Math.sin(rad));
        p.Ff = p.Fw;
        p.muMin = p.Ff / p.FN;
      }
    } else {
      if (p.variant === "threePeople") {
        p.Fg1 = p.m1 * G;
        p.Fg2 = p.m2 * G;
        p.tau1 = p.r1 * p.Fg1;
        p.tau2 = p.r2 * p.Fg2;
        p.tau3 = p.tau1 - p.tau2;
        if (p.target === "findR3") {
          p.Fg3 = p.m3 * G;
          p.r3 = p.tau3 / p.Fg3;
        } else {
          p.Fg3 = p.tau3 / p.r3;
          p.m3 = p.Fg3 / G;
        }
      } else {
        p.r1 = p.xPivot - p.x1;
        p.r2 = p.x2 - p.xPivot;
        p.rBeam = Math.abs(p.L / 2 - p.xPivot);
        p.Fg1 = p.m1 * G;
        p.Fg2 = p.m2 * G;
        p.tau1 = p.r1 * p.Fg1;
        p.tau2 = p.r2 * p.Fg2;
        p.tauBeam = p.tau1 - p.tau2;
        p.FgBeam = p.tauBeam / p.rBeam;
        p.mBeam = p.FgBeam / G;
      }
    }
    return p;
  }

  // =========================================================================
  // SVG DIAGRAM RENDERER (Question Schematic + Solution FBD)
  // =========================================================================
  function drawEquilibriumSVG(p, isFBD) {
    const fSF = (v) => PhysicsKit.formatSigFigs(v, SIG_FIGS);
    const W = isFBD ? 450 : 365;
    const H = isFBD ? 315 : 250;
    const flipped = Boolean(p.flipped);
    const X = (x) => (flipped ? W - x : x);
    const anc = (a) => (!flipped || a === "middle" ? a : a === "start" ? "end" : "start");

    function arrow(x1, y1, x2, y2, color, width, dashed = false) {
      const ax1 = X(x1), ax2 = X(x2);
      const dx = ax2 - ax1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return "";
      const hL = Math.min(isFBD ? 9.0 : 7.5, len * 0.48);
      const hW = Math.min(isFBD ? 5.0 : 4.2, len * 0.30);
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

    function fLabel(x, y, main, sub, color, align, italic = true) {
      const fSize = isFBD ? 13.5 : 12;
      const subSize = isFBD ? 9.5 : 8.5;
      const subHtml = sub ? `<tspan dy="3.2" font-size="${subSize}" font-style="normal">${sub}</tspan>` : "";
      return `<text x="${X(x).toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${fSize}" font-weight="bold" font-style="${italic ? "italic" : "normal"}" fill="${color}" stroke="#ffffff" stroke-width="3.8" paint-order="stroke" stroke-linejoin="round" text-anchor="${anc(align)}">${main}${subHtml}</text>`;
    }

    function dimLine(x1, x2, y, label, color = "#334155") {
      const lx = Math.min(X(x1), X(x2)), rx = Math.max(X(x1), X(x2));
      const mx = (lx + rx) / 2;
      const pw = Math.max(44, label.length * 6.8 + 12);
      return `
        <line x1="${lx.toFixed(1)}" y1="${y}" x2="${rx.toFixed(1)}" y2="${y}" stroke="${color}" stroke-width="1.5"/>
        <line x1="${lx.toFixed(1)}" y1="${y - 4}" x2="${lx.toFixed(1)}" y2="${y + 4}" stroke="${color}" stroke-width="1.5"/>
        <line x1="${rx.toFixed(1)}" y1="${y - 4}" x2="${rx.toFixed(1)}" y2="${y + 4}" stroke="${color}" stroke-width="1.5"/>
        <rect x="${(mx - pw / 2).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="${pw.toFixed(1)}" height="18" rx="4" fill="#fff" stroke="${color}" stroke-width="1.1"/>
        <text x="${mx.toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="700" fill="#111" text-anchor="middle">${label}</text>
      `;
    }

    function pivotDot(px, py) {
      return `<circle cx="${X(px).toFixed(1)}" cy="${py.toFixed(1)}" r="4.2" fill="#dc2626" stroke="#000" stroke-width="1.3"/>`;
    }

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="width:100%; max-width:${W}px; height:auto; display:block;" xmlns="http://www.w3.org/2000/svg">`;

    if (p.setup === "beams") {
      const bx0 = isFBD ? 58 : 42;
      const bLen = isFBD ? 334 : 281;
      const toX = (m) => bx0 + (m / p.L) * bLen;

      if (p.variant === "twoAngledCables") {
        const by = isFBD ? 198 : 162;
        const xL = toX(0), xR = toX(p.xR), xMid = toX(p.L / 2), xEnd = toX(p.L);
        const rL = (p.thetaL * Math.PI) / 180, rR = (p.thetaR * Math.PI) / 180;
        const maxRise = Math.min(isFBD ? 132 : 100, (xR - xL) * 0.45 * Math.min(Math.tan(rL), Math.tan(rR)));
        const ceilY = by - Math.max(52, maxRise);

        svg += `<line x1="${X(bx0 - 20)}" y1="${ceilY.toFixed(1)}" x2="${X(xEnd + 20)}" y2="${ceilY.toFixed(1)}" stroke="#000" stroke-width="3"/>`;
        svg += `<rect x="${Math.min(X(bx0), X(xEnd)).toFixed(1)}" y="${by}" width="${bLen}" height="14" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
        svg += `<text x="${X(xMid).toFixed(1)}" y="${by + 11}" font-family="Times New Roman, serif" font-size="11.5" font-weight="bold" text-anchor="middle">${fSF(p.mBeam)} kg</text>`;

        const topLx = xL + (by - ceilY) / Math.tan(rL);
        const topRx = xR - (by - ceilY) / Math.tan(rR);
        svg += `<line x1="${X(xL).toFixed(1)}" y1="${by}" x2="${X(topLx).toFixed(1)}" y2="${ceilY.toFixed(1)}" stroke="#1d4ed8" stroke-width="2.2"/>`;
        svg += `<line x1="${X(xR).toFixed(1)}" y1="${by}" x2="${X(topRx).toFixed(1)}" y2="${ceilY.toFixed(1)}" stroke="#1d4ed8" stroke-width="2.2"/>`;

        svg += `<path d="M ${X(xL + 28).toFixed(1)},${by} A 28,28 0 0,${flipped ? 1 : 0} ${X(xL + 28 * Math.cos(rL)).toFixed(1)},${(by - 28 * Math.sin(rL)).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(xL + 40).toFixed(1)}" y="${by - 8}" font-family="Times New Roman, serif" font-size="12" font-weight="bold" text-anchor="${anc("start")}">${fSF(p.thetaL)}°</text>`;

        svg += `<path d="M ${X(xR - 26).toFixed(1)},${by} A 26,26 0 0,${flipped ? 0 : 1} ${X(xR - 26 * Math.cos(rR)).toFixed(1)},${(by - 26 * Math.sin(rR)).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(xR - 36).toFixed(1)}" y="${by - 8}" font-family="Times New Roman, serif" font-size="12" font-weight="bold" text-anchor="${anc("end")}">${fSF(p.thetaR)}°</text>`;

        svg += fLabel((xL + topLx) / 2 - 14, (by + ceilY) / 2, "F", "TL", "#1d4ed8", "end");
        svg += fLabel((xR + topRx) / 2 + 14, (by + ceilY) / 2, "F", "TR", "#1d4ed8", "start");

        svg += dimLine(xR, xEnd, by - 22, `${fSF(p.L - p.xR)} m`, "#475569");
        svg += dimLine(xL, xEnd, by + 34, `${fSF(p.L)} m`, "#0f172a");

        if (isFBD) {
          svg += arrow(xMid, by + 14, xMid, by + 76, "#dc2626", 2.3);
          svg += fLabel(xMid + 8, by + 70, "F", "g", "#dc2626", "start");
          svg += arrow(xL, by, xL + 58 * Math.cos(rL), by - 58 * Math.sin(rL), "#1d4ed8", 2.8);
          svg += arrow(xR, by, xR - 58 * Math.cos(rR), by - 58 * Math.sin(rR), "#1d4ed8", 2.8);
          svg += pivotDot(xL, by + 7);
        }
      } else {
        const by = isFBD ? 162 : 126;
        const xA = toX(p.xA), xB = toX(p.xB), xMid = toX(p.L / 2), x1 = toX(p.x1), x2 = toX(p.x2), xEnd = toX(p.L);

        if (p.variant === "twoRopes") {
          const ceilY = isFBD ? 38 : 32;
          svg += `<line x1="${X(bx0 - 18)}" y1="${ceilY}" x2="${X(xEnd + 18)}" y2="${ceilY}" stroke="#000" stroke-width="3"/>`;
          svg += `<line x1="${X(xA)}" y1="${ceilY}" x2="${X(xA)}" y2="${by}" stroke="#1d4ed8" stroke-width="2.2"/>`;
          svg += `<line x1="${X(xB)}" y1="${ceilY}" x2="${X(xB)}" y2="${by}" stroke="#1d4ed8" stroke-width="2.2"/>`;
          svg += fLabel(xA - 8, (ceilY + by) / 2, "F", "T1", "#1d4ed8", "end");
          svg += fLabel(xB + 8, (ceilY + by) / 2, "F", "T2", "#1d4ed8", "start");
        } else {
          svg += `<polygon points="${X(xA)},${by + 14} ${X(xA - 14)},${by + 42} ${X(xA + 14)},${by + 42}" fill="#94a3b8" stroke="#000" stroke-width="2"/>`;
          svg += `<polygon points="${X(xB)},${by + 14} ${X(xB - 14)},${by + 42} ${X(xB + 14)},${by + 42}" fill="#94a3b8" stroke="#000" stroke-width="2"/>`;
          svg += `<text x="${X(xA).toFixed(1)}" y="${by + 56}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle">A</text>`;
          svg += `<text x="${X(xB).toFixed(1)}" y="${by + 56}" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle">B</text>`;
        }

        svg += `<rect x="${Math.min(X(bx0), X(xEnd)).toFixed(1)}" y="${by}" width="${bLen}" height="14" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;

        const bw = 34, bh = 26;
        svg += `<rect x="${(X(x1) - bw / 2).toFixed(1)}" y="${by - bh}" width="${bw}" height="${bh}" rx="3" fill="#fef08a" stroke="#000" stroke-width="1.8"/>`;
        const l1Lbl = p.loadMode === "weight" ? `${fSF(p.w1)} N` : `${fSF(p.m1)} kg`;
        svg += `<text x="${X(x1).toFixed(1)}" y="${by - bh - 6}" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${l1Lbl}</text>`;

        if (p.variant === "twoLoads") {
          svg += `<rect x="${(X(x2) - bw / 2).toFixed(1)}" y="${by - bh}" width="${bw}" height="${bh}" rx="3" fill="#bfdbfe" stroke="#000" stroke-width="1.8"/>`;
          const l2Lbl = p.loadMode === "weight" ? `${fSF(p.w2)} N` : `${fSF(p.m2)} kg`;
          svg += `<text x="${X(x2).toFixed(1)}" y="${by - bh - 6}" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${l2Lbl}</text>`;
        }

        const dY1 = isFBD ? by + 84 : by + (p.variant === "twoRopes" ? 42 : 76);
        svg += dimLine(bx0, x1, dY1, `${fSF(p.x1)} m`, "#dc2626");
        svg += dimLine(bx0, xEnd, dY1 + 26, `${fSF(p.L)} m`, "#0f172a");
        if (p.variant === "inset") {
          const topDimY = isFBD ? by - 82 : by - 54;
          svg += dimLine(bx0, xA, topDimY, `${fSF(p.xA)} m`, "#475569");
          svg += dimLine(xB, xEnd, topDimY, `${fSF(p.L - p.xB)} m`, "#475569");
        } else if (p.variant === "twoLoads") {
          const topDimY = isFBD ? by - 82 : by - 54;
          svg += dimLine(bx0, x2, topDimY, `${fSF(p.x2)} m`, "#1d4ed8");
        }

        if (isFBD) {
          const subA = p.variant === "twoRopes" ? "T1" : "A";
          const subB = p.variant === "twoRopes" ? "T2" : "B";
          svg += arrow(xA, by, xA, by - 58, "#15803d", 2.4);
          svg += fLabel(xA - 8, by - 40, "F", subA, "#15803d", "end");
          svg += arrow(xB, by, xB, by - 58, "#15803d", 2.4);
          svg += fLabel(xB + 8, by - 40, "F", subB, "#15803d", "start");

          svg += arrow(xMid, by + 14, xMid, by + 60, "#dc2626", 2.2);
          svg += fLabel(xMid + 6, by + 54, "F", "beam", "#dc2626", "start");
          svg += arrow(x1, by + 14, x1, by + 60, "#dc2626", 2.2);
          svg += fLabel(x1 - 6, by + 54, "F", "1", "#dc2626", "end");
          if (p.variant === "twoLoads") {
            svg += arrow(x2, by + 14, x2, by + 60, "#dc2626", 2.2);
            svg += fLabel(x2 + 6, by + 54, "F", "2", "#dc2626", "start");
          }
          svg += pivotDot(p.pivot === "B" ? xB : xA, by + 7);
        }
      }
    } else if (p.setup === "cantilevers") {
      const bx0 = isFBD ? 64 : 46;
      const bLen = isFBD ? 326 : 272;
      const toX = (m) => bx0 + (m / p.L) * bLen;

      if (p.variant === "divingBoard") {
        const by = isFBD ? 174 : 132;
        const xMid = toX(p.L / 2), xEnd = toX(p.L), xF = toX(p.xFulcrum);

        svg += `<rect x="${Math.min(X(bx0 - 14), X(xF + 20)).toFixed(1)}" y="${by + 40}" width="${Math.abs(xF + 20 - (bx0 - 14)).toFixed(1)}" height="16" fill="#94a3b8" stroke="#000" stroke-width="1.8"/>`;
        svg += `<polygon points="${X(xF)},${by + 14} ${X(xF - 12)},${by + 40} ${X(xF + 12)},${by + 40}" fill="#e2e8f0" stroke="#000" stroke-width="2"/>`;
        svg += `<rect x="${(X(bx0) - 6).toFixed(1)}" y="${by - 6}" width="12" height="46" fill="#334155" stroke="#000" stroke-width="1.6"/>`;
        svg += `<rect x="${Math.min(X(bx0), X(xEnd)).toFixed(1)}" y="${by}" width="${bLen}" height="14" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
        svg += `<rect x="${(X(xEnd) - 24).toFixed(1)}" y="${by - 30}" width="28" height="30" rx="4" fill="#bfdbfe" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(xEnd - 10).toFixed(1)}" y="${by - 36}" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${fSF(p.mSwimmer)} kg</text>`;

        svg += dimLine(bx0, xF, by - 26, `${fSF(p.xFulcrum)} m`, "#0f172a");
        svg += dimLine(bx0, xEnd, isFBD ? by - 82 : by - 56, `${fSF(p.L)} m`, "#0f172a");

        if (isFBD) {
          svg += arrow(bx0, by + 14, bx0, by + 72, "#1d4ed8", 2.4);
          svg += fLabel(bx0 - 8, by + 68, "F", "bolt", "#1d4ed8", "end");
          svg += arrow(xF, by, xF, by - 60, "#15803d", 2.5);
          svg += fLabel(xF + 8, by - 38, "F", "fulcrum", "#15803d", "start");
          svg += arrow(xMid, by + 14, xMid, by + 68, "#dc2626", 2.2);
          svg += fLabel(xMid + 6, by + 62, "F", "board", "#dc2626", "start");
          svg += arrow(xEnd, by + 14, xEnd, by + 72, "#dc2626", 2.3);
          svg += fLabel(xEnd + 6, by + 68, "F", "swimmer", "#dc2626", "start");
          svg += pivotDot(p.pivot === "fulcrum" ? xF : bx0, by + 7);
        }
      } else {
        const by = isFBD ? 132 : 120;
        const xMid = toX(p.L / 2), xEnd = toX(p.L);
        const xP = toX(p.L - p.dOver);
        const xWalk = toX(Math.min(p.L, p.L - p.dOver + Math.max(0.2, Math.min(p.dOver * 0.9, p.xMax))));
        svg += `<rect x="${Math.min(X(bx0 - 10), X(xP)).toFixed(1)}" y="${by + 14}" width="${Math.abs(xP - (bx0 - 10)).toFixed(1)}" height="42" fill="#e2e8f0" stroke="#000" stroke-width="2"/>`;
        svg += `<polygon points="${X(xP)},${by + 14} ${X(xP - 10)},${by + 36} ${X(xP + 10)},${by + 36}" fill="#94a3b8" stroke="#000" stroke-width="1.8"/>`;
        svg += `<rect x="${Math.min(X(bx0), X(xEnd)).toFixed(1)}" y="${by}" width="${bLen}" height="14" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
        svg += `<rect x="${(X(xWalk) - 14).toFixed(1)}" y="${by - 28}" width="28" height="28" rx="4" fill="#fde68a" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(xWalk).toFixed(1)}" y="${by - 35}" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${fSF(p.mWalker)} kg</text>`;

        svg += dimLine(xP, xEnd, isFBD ? by + 88 : by + 34, `${fSF(p.dOver)} m`, "#dc2626");
        svg += dimLine(bx0, xEnd, isFBD ? by + 116 : by + 64, `${fSF(p.L)} m`, "#0f172a");

        if (isFBD) {
          svg += arrow(xP, by, xP, by - 58, "#15803d", 2.4);
          svg += fLabel(xP - 8, by - 46, "F", "N", "#15803d", "end");
          svg += arrow(xMid, by + 14, xMid, by + 64, "#dc2626", 2.2);
          svg += fLabel(xMid - 8, by + 58, "F", "plank", "#dc2626", "end");
          svg += arrow(xWalk, by + 14, xWalk, by + 64, "#dc2626", 2.3);
          svg += fLabel(xWalk + 8, by + 58, "F", "walker", "#dc2626", "start");
          svg += dimLine(xP, xWalk, by - 56, "x = ?", "#1d4ed8");
          svg += pivotDot(xP, by + 7);
        }
      }
    } else if (p.setup === "struts") {
      if (p.variant === "tiltedBeam") {
        const px = isFBD ? 84 : 65, py = isFBD ? 258 : 208;
        const bLen = isFBD ? 225 : 185;
        const rA = (p.alphaHoriz * Math.PI) / 180;
        const rB = (p.betaBeam * Math.PI) / 180;
        const ex = px + bLen * Math.cos(rA), ey = py - bLen * Math.sin(rA);
        const mx = (px + ex) / 2, my = (py + ey) / 2;

        svg += `<line x1="${X(px)}" y1="${py}" x2="${X(px + 90)}" y2="${py}" stroke="#475569" stroke-width="1.4" stroke-dasharray="5,4"/>`;
        svg += `<path d="M ${X(px + 42)},${py} A 42,42 0 0,${flipped ? 1 : 0} ${X(px + 42 * Math.cos(rA)).toFixed(1)},${(py - 42 * Math.sin(rA)).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(px + 54).toFixed(1)}" y="${py - 10}" font-family="Times New Roman, serif" font-size="12.5" font-weight="bold" text-anchor="${anc("start")}">${fSF(p.alphaHoriz)}°</text>`;

        const rot = flipped ? p.alphaHoriz : -p.alphaHoriz;
        svg += `<rect x="0" y="-6" width="${bLen}" height="12" transform="translate(${X(px)},${py}) rotate(${rot})" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
        if (isFBD) svg += pivotDot(px, py);

        const extX = ex + 52 * Math.cos(rA), extY = ey - 52 * Math.sin(rA);
        svg += `<line x1="${X(ex).toFixed(1)}" y1="${ey.toFixed(1)}" x2="${X(extX).toFixed(1)}" y2="${extY.toFixed(1)}" stroke="#475569" stroke-width="1.4" stroke-dasharray="4,3"/>`;
        const f2Ang = rA + rB;
        const f2TipX = ex + 74 * Math.cos(f2Ang), f2TipY = ey - 74 * Math.sin(f2Ang);
        svg += arrow(ex, ey, f2TipX, f2TipY, "#1d4ed8", 2.5);
        svg += fLabel(f2TipX + 8, f2TipY, "F", "2", "#1d4ed8", "start");

        svg += `<path d="M ${X(ex + 28 * Math.cos(rA)).toFixed(1)},${(ey - 28 * Math.sin(rA)).toFixed(1)} A 28,28 0 0,${flipped ? 1 : 0} ${X(ex + 28 * Math.cos(f2Ang)).toFixed(1)},${(ey - 28 * Math.sin(f2Ang)).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(ex + 44 * Math.cos(rA + rB / 2)).toFixed(1)}" y="${(ey - 44 * Math.sin(rA + rB / 2) + 4).toFixed(1)}" font-family="Times New Roman, serif" font-size="12" font-weight="bold" text-anchor="middle">${fSF(p.betaBeam)}°</text>`;

        svg += arrow(mx, my, mx, my + 60, "#dc2626", 2.3);
        svg += fLabel(mx + 8, my + 56, "F", "g", "#dc2626", "start");
      } else {
        const wx = isFBD ? 80 : 58;
        const rT = (p.theta * Math.PI) / 180;
        const by = isFBD ? 215 : 168;
        const topMargin = 26;
        const maxRise = by - topMargin;
        const baseBLen = isFBD ? 265 : 215;
        const cabFrac = p.variant === "partwayCable" ? Math.max(0.2, p.xCable / p.L) : 1;
        const bLen = Math.max(92, Math.min(baseBLen, maxRise / (cabFrac * Math.tan(rT))));

        const toX = (m) => wx + (m / p.L) * bLen;
        const xEnd = toX(p.L), xMid = toX(p.L / 2);
        const xCab = p.variant === "partwayCable" ? toX(p.xCable) : xEnd;
        const xLd = p.variant === "partwayCable" ? toX(p.xLoad) : xEnd;
        const wallY = by - (xCab - wx) * Math.tan(rT);

        const wallTop = Math.min(topMargin - 8, wallY - 12);
        svg += `<rect x="${Math.min(X(wx - 16), X(wx)).toFixed(1)}" y="${wallTop.toFixed(1)}" width="16" height="${(H - 18 - wallTop).toFixed(1)}" fill="#94a3b8" stroke="#000" stroke-width="2"/>`;
        svg += `<rect x="${Math.min(X(wx), X(xEnd)).toFixed(1)}" y="${by}" width="${bLen.toFixed(1)}" height="12" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
        svg += `<rect x="${(X(wx) - 6).toFixed(1)}" y="${by - 3}" width="12" height="18" rx="2" fill="#1e293b"/>`;

        svg += `<line x1="${X(xCab).toFixed(1)}" y1="${by}" x2="${X(wx)}" y2="${wallY.toFixed(1)}" stroke="#1d4ed8" stroke-width="2.2"/>`;
        svg += `<path d="M ${X(xCab - 28).toFixed(1)},${by} A 28,28 0 0,${flipped ? 0 : 1} ${X(xCab - 28 * Math.cos(rT)).toFixed(1)},${(by - 28 * Math.sin(rT)).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(xCab - 38).toFixed(1)}" y="${by - 8}" font-family="Times New Roman, serif" font-size="12" font-weight="bold" text-anchor="${anc("end")}">${fSF(p.theta)}°</text>`;
        svg += fLabel((wx + xCab) / 2 + 12, (wallY + by) / 2 - 8, "F", "T", "#1d4ed8", "start");

        const mShow = p.variant === "maxWalk" ? p.mEnd : p.mLoad;
        svg += `<line x1="${X(xLd).toFixed(1)}" y1="${by + 12}" x2="${X(xLd).toFixed(1)}" y2="${by + 30}" stroke="#000" stroke-width="1.8"/>`;
        svg += `<rect x="${(X(xLd) - 22).toFixed(1)}" y="${by + 30}" width="44" height="24" rx="3" fill="#fef08a" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(xLd).toFixed(1)}" y="${by + 46}" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${fSF(mShow)} kg</text>`;

        if (p.variant === "maxWalk") {
          const xW = toX(Math.max(0.25 * p.L, Math.min(0.85 * p.L, p.xMax)));
          svg += `<rect x="${(X(xW) - 14).toFixed(1)}" y="${by - 22}" width="28" height="22" rx="4" fill="#bfdbfe" stroke="#000" stroke-width="1.8"/>`;
          svg += `<text x="${X(xW).toFixed(1)}" y="${by - 27}" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">${fSF(p.mWalker)} kg</text>`;
          if (isFBD) {
            svg += arrow(xW, by + 12, xW, by + 56, "#dc2626", 2.1);
            svg += fLabel(xW - 6, by + 52, "F", "walk", "#dc2626", "end");
          }
        }

        if (isFBD) {
          svg += arrow(xMid, by + 12, xMid, by + 62, "#dc2626", 2.2);
          svg += fLabel(xMid - 6, by + 56, "F", "beam", "#dc2626", "end");
          svg += arrow(xLd, by + 54, xLd, by + 92, "#dc2626", 2.3);
          svg += fLabel(xLd + 8, by + 88, "F", p.variant === "maxWalk" ? "basket" : "sign", "#dc2626", "start");
          const tVecLen = Math.min(72, Math.hypot(xCab - wx, by - wallY) * 0.55);
          svg += arrow(xCab, by, xCab - tVecLen * Math.cos(rT), by - tVecLen * Math.sin(rT), "#1d4ed8", 3.0);
          svg += pivotDot(wx, by + 6);
        }
      }
    } else if (p.setup === "ladders") {
      const cornerX = isFBD ? 320 : 265;
      const floorY = isFBD ? 268 : 212;
      const visAng = Math.max(36, Math.min(56, p.theta));
      const rad = (visAng * Math.PI) / 180;
      const ladLen = isFBD ? 245 : 190;
      const botX = cornerX - ladLen * Math.cos(rad);
      const topY = floorY - ladLen * Math.sin(rad);

      svg += `<line x1="${X(cornerX)}" y1="22" x2="${X(cornerX)}" y2="${floorY}" stroke="#000" stroke-width="3"/>`;
      svg += `<line x1="${X(35)}" y1="${floorY}" x2="${X(cornerX + 30)}" y2="${floorY}" stroke="#000" stroke-width="3"/>`;
      svg += `<line x1="${X(botX).toFixed(1)}" y1="${floorY}" x2="${X(cornerX)}" y2="${topY.toFixed(1)}" stroke="#92400e" stroke-width="8" stroke-linecap="round"/>`;
      svg += `<line x1="${X(botX).toFixed(1)}" y1="${floorY}" x2="${X(cornerX)}" y2="${topY.toFixed(1)}" stroke="#000" stroke-width="1.6" stroke-linecap="round"/>`;

      if (!p.variant.endsWith("Height")) {
        svg += `<path d="M ${X(botX + 36).toFixed(1)},${floorY} A 36,36 0 0,${flipped ? 1 : 0} ${X(botX + 36 * Math.cos(rad)).toFixed(1)},${(floorY - 36 * Math.sin(rad)).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.4"/>`;
        svg += `<text x="${X(botX + 46).toFixed(1)}" y="${floorY - 10}" font-family="Times New Roman, serif" font-size="12.5" font-weight="bold" text-anchor="${anc("start")}">${fSF(p.theta)}°</text>`;
      } else {
        svg += `<text x="${X(cornerX + 12)}" y="${(floorY + topY) / 2}" font-family="Arial, sans-serif" font-size="11.5" font-weight="700" text-anchor="${anc("start")}">h = ${fSF(p.hWall)} m</text>`;
      }

      const midX = (botX + cornerX) / 2, midY = (floorY + topY) / 2;
      if (p.hasPerson) {
        const frac = p.target === "findMaxClimb" ? 0.68 : Math.min(0.85, Math.max(0.24, p.dPerson / p.L));
        const px = botX + frac * (cornerX - botX), py = floorY + frac * (topY - floorY);
        svg += `<circle cx="${X(px).toFixed(1)}" cy="${(py - 16).toFixed(1)}" r="10" fill="#bfdbfe" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(px - 16).toFixed(1)}" y="${(py - 16).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="700" stroke="#fff" stroke-width="3.5" paint-order="stroke" text-anchor="${anc("end")}">${fSF(p.mPerson)} kg</text>`;

        if (isFBD) {
          if (frac >= 0.50) {
            const pLen = 44, lLen = 74;
            svg += arrow(px, py, px, py + pLen, "#dc2626", 2.2);
            svg += fLabel(px + 12, py + pLen - 4, "F", "person", "#dc2626", "start");
            svg += arrow(midX, midY, midX, midY + lLen, "#dc2626", 2.2);
            svg += fLabel(midX + 12, midY + lLen - 4, "F", "ladder", "#dc2626", "start");
          } else {
            const lLen = 42, pLen = Math.min(62, Math.max(30, floorY - py - 10));
            svg += arrow(midX, midY, midX, midY + lLen, "#dc2626", 2.2);
            svg += fLabel(midX + 12, midY + lLen - 6, "F", "ladder", "#dc2626", "start");
            svg += arrow(px, py, px, py + pLen, "#dc2626", 2.2);
            svg += fLabel(px + 12, py + pLen - 2, "F", "person", "#dc2626", "start");
          }
        }
      } else if (isFBD) {
        svg += arrow(midX, midY, midX, midY + 62, "#dc2626", 2.2);
        svg += fLabel(midX + 12, midY + 56, "F", "ladder", "#dc2626", "start");
      }

      if (isFBD) {
        svg += arrow(cornerX, topY, cornerX - 58, topY, "#1d4ed8", 2.4);
        svg += fLabel(cornerX - 64, topY + 4, "F", "w", "#1d4ed8", "end");
        svg += arrow(botX, floorY, botX + 56, floorY, "#15803d", 2.4);
        svg += fLabel(botX + 54, floorY + 18, "F", "f", "#15803d", "middle");
        svg += arrow(botX, floorY, botX, floorY - 58, "#15803d", 2.4);
        svg += fLabel(botX - 8, floorY - 48, "F", "N", "#15803d", "end");
        svg += pivotDot(botX, floorY);
      }
    } else {
      // Seesaws
      const by = isFBD ? 148 : 122;
      const bx0 = isFBD ? 64 : 46, bLen = isFBD ? 326 : 272;

      if (p.variant === "threePeople") {
        const cx = bx0 + bLen / 2;
        const rMax = Math.max(p.r1, p.r2, p.r3 || 2.0, 1.0);
        const x1 = cx - (0.30 + 0.60 * (p.r1 / rMax)) * (bLen / 2);
        const x2 = cx + (0.24 + 0.45 * (p.r2 / rMax)) * (bLen / 2);
        const r3Vis = p.r3 > 0 ? p.r3 : rMax * 0.85;
        let x3 = cx + (0.28 + 0.62 * (r3Vis / rMax)) * (bLen / 2);
        if (Math.abs(x3 - x2) < 38) x3 = Math.min(bx0 + bLen - 16, x2 + 42);

        svg += `<polygon points="${X(cx)},${by + 10} ${X(cx - 18)},${by + 48} ${X(cx + 18)},${by + 48}" fill="#94a3b8" stroke="#000" stroke-width="2"/>`;
        svg += `<rect x="${X(bx0)}" y="${by}" width="${bLen}" height="10" rx="3" fill="#cbd5e1" stroke="#000" stroke-width="2"/>`;

        svg += `<rect x="${(X(x1) - 18).toFixed(1)}" y="${by - 28}" width="36" height="28" rx="3" fill="#fef08a" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(x1).toFixed(1)}" y="${by - 34}" font-family="Arial, sans-serif" font-size="11" font-weight="700" text-anchor="middle">${fSF(p.m1)} kg</text>`;

        svg += `<rect x="${(X(x2) - 16).toFixed(1)}" y="${by - 26}" width="32" height="26" rx="3" fill="#bfdbfe" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(x2).toFixed(1)}" y="${by - 32}" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">${fSF(p.m2)} kg</text>`;

        const m3Txt = p.target === "findM3" && !isFBD ? "?" : `${fSF(p.m3)} kg`;
        svg += `<rect x="${(X(x3) - 16).toFixed(1)}" y="${by - 26}" width="32" height="26" rx="3" fill="#bbf7d0" stroke="#000" stroke-width="1.8"/>`;
        svg += `<text x="${X(x3).toFixed(1)}" y="${by - 32}" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">${m3Txt}</text>`;

        svg += dimLine(x1, cx, by - 54, `${fSF(p.r1)} m`, "#dc2626");
        svg += dimLine(cx, x2, isFBD ? by + 80 : by + 32, `${fSF(p.r2)} m`, "#1d4ed8");
        svg += dimLine(cx, x3, isFBD ? by + 108 : by + 62, p.target === "findR3" && !isFBD ? "r₃ = ?" : `${fSF(p.r3)} m`, "#15803d");

        if (isFBD) {
          svg += arrow(x1, by + 10, x1, by + 58, "#dc2626", 2.1);
          svg += arrow(x2, by + 10, x2, by + 58, "#1d4ed8", 2.1);
          svg += arrow(x3, by + 10, x3, by + 58, "#15803d", 2.1);
          svg += pivotDot(cx, by + 5);
        }
      } else {
        const toX = (m) => bx0 + (m / p.L) * bLen;
        const xP = toX(p.xPivot), x1 = toX(p.x1), x2 = toX(p.x2), xMid = toX(p.L / 2);

        svg += `<polygon points="${X(xP)},${by + 10} ${X(xP - 14)},${by + 44} ${X(xP + 14)},${by + 44}" fill="#94a3b8" stroke="#000" stroke-width="2"/>`;
        svg += `<rect x="${Math.min(X(bx0), X(bx0 + bLen)).toFixed(1)}" y="${by}" width="${bLen}" height="10" rx="2" fill="#fde68a" stroke="#000" stroke-width="2"/>`;

        svg += `<line x1="${X(x1).toFixed(1)}" y1="${by + 10}" x2="${X(x1).toFixed(1)}" y2="${by + 30}" stroke="#000" stroke-width="1.6"/>`;
        svg += `<rect x="${(X(x1) - 18).toFixed(1)}" y="${by + 30}" width="36" height="24" rx="3" fill="#bfdbfe" stroke="#000" stroke-width="1.6"/>`;
        svg += `<text x="${X(x1).toFixed(1)}" y="${by + 46}" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">${fSF(p.m1)} kg</text>`;

        svg += `<line x1="${X(x2).toFixed(1)}" y1="${by + 10}" x2="${X(x2).toFixed(1)}" y2="${by + 30}" stroke="#000" stroke-width="1.6"/>`;
        svg += `<rect x="${(X(x2) - 18).toFixed(1)}" y="${by + 30}" width="36" height="24" rx="3" fill="#bbf7d0" stroke="#000" stroke-width="1.6"/>`;
        svg += `<text x="${X(x2).toFixed(1)}" y="${by + 46}" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">${fSF(p.m2)} kg</text>`;

        svg += dimLine(x1, xP, by - 24, `${fSF(p.r1)} m`, "#1d4ed8");
        svg += dimLine(xP, x2, by - 24, `${fSF(p.r2)} m`, "#15803d");
        svg += dimLine(xP, xMid, by - 52, `${fSF(p.rBeam)} m`, "#dc2626");

        if (isFBD) {
          svg += arrow(xMid, by + 10, xMid, by + 62, "#dc2626", 2.3);
          svg += fLabel(xMid + 6, by + 58, "F", "beam", "#dc2626", "start");
          svg += pivotDot(xP, by + 5);
        }
      }
    }

    svg += `</svg>`;
    return svg;
  }

  // =========================================================================
  // BROTHEN TORQUE-COLLECTION TABLE BUILDER
  // =========================================================================
  function buildTorqueTablePanel(p) {
    const fSF = (v) => PhysicsKit.formatSigFigs(v, SIG_FIGS);
    const flipped = Boolean(p.flipped);
    const rows = [];
    const meta = [];

    if (p.setup === "beams") {
      if (p.variant === "twoAngledCables") {
        rows.push({ label: `Beam (${fmtMid(p.L / 2)} m)`, dir: getRotDir(p.L / 2, false, flipped), valNum: p.tauBeam, valStr: `${fmtMid(p.tauBeam)} N·m` });
        rows.push({ label: `Cable F<sub>TR</sub> (${fmtMid(p.xR)} m, ${fSF(p.thetaR)}°)`, dir: getRotDir(p.xR, true, flipped), isUnknown: true, unkSym: `&tau;<sub>TR</sub> (?)` });
        meta.push(`&theta;<sub>L</sub> = ${fSF(p.thetaL)}&deg;`, `&theta;<sub>R</sub> = ${fSF(p.thetaR)}&deg;`, `g = ${G} N/kg`);
      } else {
        const pivIsB = p.pivot === "B";
        const pivX = pivIsB ? p.xB : p.xA;
        const sym = p.variant === "twoRopes" ? "F<sub>T" : "F<sub>";
        const subA = p.variant === "twoRopes" ? "1</sub>" : "A</sub>";
        const subB = p.variant === "twoRopes" ? "2</sub>" : "B</sub>";
        const unkLabel = pivIsB ? `${sym}${subA}` : `${sym}${subB}`;
        const unkPos = pivIsB ? p.xA : p.xB;
        const tBeam = Math.abs(p.L / 2 - pivX) * p.FBeam;
        const t1 = Math.abs(p.x1 - pivX) * p.F1;
        rows.push({ label: `Beam (${fmtMid(Math.abs(p.L / 2 - pivX))} m)`, dir: getRotDir(p.L / 2 - pivX, false, flipped), valNum: tBeam, valStr: `${fmtMid(tBeam)} N·m` });
        rows.push({ label: `Load 1 (${fmtMid(Math.abs(p.x1 - pivX))} m)`, dir: getRotDir(p.x1 - pivX, false, flipped), valNum: t1, valStr: `${fmtMid(t1)} N·m` });
        if (p.variant === "twoLoads") {
          const t2 = Math.abs(p.x2 - pivX) * p.F2;
          rows.push({ label: `Load 2 (${fmtMid(Math.abs(p.x2 - pivX))} m)`, dir: getRotDir(p.x2 - pivX, false, flipped), valNum: t2, valStr: `${fmtMid(t2)} N·m` });
        }
        rows.push({ label: `Support ${unkLabel} (${fmtMid(p.xB - p.xA)} m)`, dir: getRotDir(unkPos - pivX, true, flipped), isUnknown: true, unkSym: `&tau;<sub>${pivIsB ? "1" : "2"}</sub> (?)` });
        meta.push(`L = ${fSF(p.L)} m`, `g = ${G} N/kg`);
      }
    } else if (p.setup === "cantilevers") {
      if (p.variant === "divingBoard") {
        const tBoard = (p.L / 2) * p.FBeam;
        const tSwim = p.L * p.FSwimmer;
        rows.push({ label: `Board (${fmtMid(p.L / 2)} m)`, dir: getRotDir(p.L / 2, false, flipped), valNum: tBoard, valStr: `${fmtMid(tBoard)} N·m` });
        rows.push({ label: `Swimmer (${fSF(p.L)} m)`, dir: getRotDir(p.L, false, flipped), valNum: tSwim, valStr: `${fmtMid(tSwim)} N·m` });
        rows.push({ label: `Fulcrum (${fSF(p.xFulcrum)} m)`, dir: getRotDir(p.xFulcrum, true, flipped), isUnknown: true, unkSym: `&tau;<sub>fulcrum</sub> (?)` });
        meta.push(`L = ${fSF(p.L)} m`, `g = ${G} N/kg`);
      } else {
        rows.push({ label: `Plank (${fmtMid(p.rBeamSafe)} m)`, dir: getRotDir(-p.rBeamSafe, false, flipped), valNum: p.tauPlank, valStr: `${fmtMid(p.tauPlank)} N·m` });
        rows.push({ label: `Walker (x<sub>max</sub> = ?)`, dir: getRotDir(1, false, flipped), isUnknown: true, unkSym: `&tau;<sub>walker</sub> (?)` });
        meta.push(`Overhang = ${fSF(p.dOver)} m`, `g = ${G} N/kg`);
      }
    } else if (p.setup === "struts") {
      if (p.variant === "tiltedBeam") {
        rows.push({ label: `Beam (${fmtMid(p.L / 2)} m, ${fSF(90 - p.alphaHoriz)}°)`, dir: getRotDir(1, false, flipped), valNum: p.tauBeam, valStr: `${fmtMid(p.tauBeam)} N·m` });
        rows.push({ label: `Force F<sub>2</sub> (${fSF(p.L)} m, ${fSF(p.betaBeam)}°)`, dir: getRotDir(1, true, flipped), isUnknown: true, unkSym: `&tau;<sub>2</sub> (?)` });
        meta.push(`&theta;<sub>beam</sub> = ${fSF(p.alphaHoriz)}&deg;`, `g = ${G} N/kg`);
      } else if (p.variant === "maxWalk") {
        rows.push({ label: `Beam (${fmtMid(p.L / 2)} m)`, dir: getRotDir(1, false, flipped), valNum: p.tauBeam, valStr: `${fmtMid(p.tauBeam)} N·m` });
        rows.push({ label: `Basket (${fSF(p.L)} m)`, dir: getRotDir(1, false, flipped), valNum: p.tauEnd, valStr: `${fmtMid(p.tauEnd)} N·m` });
        rows.push({ label: `Walker (x<sub>max</sub> = ?)`, dir: getRotDir(1, false, flipped), isUnknown: true, unkSym: `&tau;<sub>walker</sub> (?)` });
        rows.push({ label: `Cable F<sub>T,max</sub> (${fSF(p.theta)}°)`, dir: getRotDir(1, true, flipped), valNum: p.tauCableMax, valStr: `${fmtMid(p.tauCableMax)} N·m` });
        meta.push(`L = ${fSF(p.L)} m`, `F<sub>T,max</sub> = ${fSF(p.TMax)} N`);
      } else {
        const xC = p.variant === "endCable" ? p.L : p.xCable;
        const xLd = p.variant === "endCable" ? p.L : p.xLoad;
        rows.push({ label: `Beam (${fmtMid(p.L / 2)} m)`, dir: getRotDir(1, false, flipped), valNum: p.tauBeam, valStr: `${fmtMid(p.tauBeam)} N·m` });
        rows.push({ label: `Sign (${fmtMid(xLd)} m)`, dir: getRotDir(1, false, flipped), valNum: p.tauLoad, valStr: `${fmtMid(p.tauLoad)} N·m` });
        rows.push({ label: `Cable F<sub>T</sub> (${fmtMid(xC)} m, ${fSF(p.theta)}°)`, dir: getRotDir(1, true, flipped), isUnknown: true, unkSym: `&tau;<sub>cable</sub> (?)` });
        meta.push(`L = ${fSF(p.L)} m`, `&theta; = ${fSF(p.theta)}&deg;`, `g = ${G} N/kg`);
      }
    } else if (p.setup === "ladders") {
      const dirGrav = flipped ? "CCW" : "CW";
      const dirWall = flipped ? "CW" : "CCW";
      rows.push({ label: `Ladder (${fmtMid(p.L / 2)} m)`, dir: dirGrav, valNum: p.tauLadder, valStr: `${fmtMid(p.tauLadder)} N·m` });
      if (p.target === "findMaxClimb") {
        rows.push({ label: `Person (d<sub>max</sub> = ?)`, dir: dirGrav, isUnknown: true, unkSym: `&tau;<sub>person</sub> (?)` });
        rows.push({ label: `Wall F<sub>w</sub> (${fSF(p.L)} m)`, dir: dirWall, valNum: p.tauWall, valStr: `${fmtMid(p.tauWall)} N·m` });
        meta.push(`&mu;<sub>s</sub> = ${fSF(p.muS)}`, `&theta; = ${fmtMid(p.theta)}&deg;`);
      } else {
        if (p.hasPerson) {
          rows.push({ label: `Person (${fSF(p.dPerson)} m)`, dir: dirGrav, valNum: p.tauPerson, valStr: `${fmtMid(p.tauPerson)} N·m` });
        }
        rows.push({ label: `Wall F<sub>w</sub> (${fSF(p.L)} m)`, dir: dirWall, isUnknown: true, unkSym: `&tau;<sub>wall</sub> (?)` });
        meta.push(`&theta; = ${fmtMid(p.theta)}&deg;`, `h = ${fmtMid(p.hWall)} m`);
      }
    } else if (p.variant === "threePeople") {
      rows.push({ label: `Person 1 (${fSF(p.r1)} m)`, dir: getRotDir(-1, false, flipped), valNum: p.tau1, valStr: `${fmtMid(p.tau1)} N·m` });
      rows.push({ label: `Person 2 (${fSF(p.r2)} m)`, dir: getRotDir(1, false, flipped), valNum: p.tau2, valStr: `${fmtMid(p.tau2)} N·m` });
      rows.push({ label: `Person 3 (${p.target === "findR3" ? "r₃ = ?" : "m₃ = ?"})`, dir: getRotDir(1, false, flipped), isUnknown: true, unkSym: `&tau;<sub>3</sub> (?)` });
      meta.push(`g = ${G} N/kg`);
    } else {
      rows.push({ label: `Mass 1 (${fmtMid(p.r1)} m)`, dir: getRotDir(-1, false, flipped), valNum: p.tau1, valStr: `${fmtMid(p.tau1)} N·m` });
      rows.push({ label: `Mass 2 (${fmtMid(p.r2)} m)`, dir: getRotDir(1, false, flipped), valNum: p.tau2, valStr: `${fmtMid(p.tau2)} N·m` });
      rows.push({ label: `Beam (${fmtMid(p.rBeam)} m)`, dir: getRotDir(1, false, flipped), isUnknown: true, unkSym: `&tau;<sub>beam</sub> (?)` });
      meta.push(`L = ${fSF(p.L)} m`, `Pivot = ${fSF(p.xPivot)} m`);
    }

    let sumCCW = 0, sumCW = 0, unkCCW = "", unkCW = "";
    let tbody = "";
    rows.forEach((r) => {
      if (r.isUnknown) {
        if (r.dir === "CCW") unkCCW = r.unkSym.replace(" (?)", "");
        else unkCW = r.unkSym.replace(" (?)", "");
        tbody += `<tr><td>${r.label}</td><td>${r.dir === "CCW" ? r.unkSym : "&mdash;"}</td><td>${r.dir === "CW" ? r.unkSym : "&mdash;"}</td></tr>`;
      } else {
        if (r.dir === "CCW") sumCCW += r.valNum;
        else sumCW += r.valNum;
        tbody += `<tr><td>${r.label}</td><td>${r.dir === "CCW" ? r.valStr : "&mdash;"}</td><td>${r.dir === "CW" ? r.valStr : "&mdash;"}</td></tr>`;
      }
    });

    const totCCWStr = unkCCW ? (sumCCW > 1e-6 ? `${fmtMid(sumCCW)} + ${unkCCW}` : unkCCW) : `${fmtMid(sumCCW)} N&middot;m`;
    const totCWStr = unkCW ? (sumCW > 1e-6 ? `${fmtMid(sumCW)} + ${unkCW}` : unkCW) : `${fmtMid(sumCW)} N&middot;m`;

    return `
      <div class="diagram-summary-row">
        <div class="panel">
          <div class="panel-label">Free-Body Diagram (FBD)</div>
          <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawEquilibriumSVG(p, true)}</div>
        </div>
        <div class="panel">
          <div class="panel-label">Torque-Collection Table</div>
          <table class="gather-table">
            <thead><tr><th>Torque Source</th><th>CCW (&#8634;)</th><th>CW (&#8635;)</th></tr></thead>
            <tbody>
              ${tbody}
              <tr style="background:#f1f5f9;font-weight:700;"><td>Total Torque</td><td>${totCCWStr}</td><td>${totCWStr}</td></tr>
            </tbody>
          </table>
          <div class="gather-meta">${meta.join(" &nbsp;&bull;&nbsp; ")}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // PROBLEM GENERATOR
  // =========================================================================
  function buildProblem(setup, variant, target) {
    const tex = (s) => PhysicsKit.tex(s);
    const fSF = (v) => PhysicsKit.formatSigFigs(v, SIG_FIGS);
    const tSF = (v) => PhysicsKit.texSigFigs(v, SIG_FIGS);
    const sf = (v) => roundToSF(v, SIG_FIGS);

    const flipped = Math.random() < 0.5;
    const sideA = flipped ? "right" : "left";
    const sideB = flipped ? "left" : "right";
    const loadMode = setup === "beams" && variant !== "twoAngledCables" ? PhysicsKit.pickRand(["mass", "weight"]) : "mass";
    const pivot = setup === "beams" ? "A" : setup === "cantilevers" && variant === "divingBoard" ? "bolt" : "default";

    const p = { setup, variant, target, loadMode, pivot, flipped };

    if (setup === "beams") {
      if (variant === "twoAngledCables") {
        p.L = sf(PhysicsKit.randBetween(8.0, 14.0));
        p.mBeam = sf(PhysicsKit.randBetween(35, 85));
        const dRight = sf(PhysicsKit.randBetween(p.L * 0.14, p.L * 0.28));
        p.xR = sf(p.L - dRight);
        if (p.xR <= p.L * 0.58) p.xR = sf(p.L * 0.72);
        p.thetaL = sf(PhysicsKit.randBetween(36, 56));
        const tanR = Math.tan((p.thetaL * Math.PI) / 180) * ((p.L / 2) / (p.xR - p.L / 2));
        p.thetaR = sf((Math.atan(tanR) * 180) / Math.PI);
      } else {
        p.L = sf(PhysicsKit.randBetween(8.0, 20.0));
        if (variant === "inset") {
          p.xA = sf(PhysicsKit.randBetween(1.1, p.L * 0.18));
          const insetR = sf(PhysicsKit.randBetween(1.1, p.L * 0.18));
          p.xB = sf(p.L - insetR);
        } else {
          p.xA = 0;
          p.xB = p.L;
        }
        if (loadMode === "weight") {
          p.wBeam = sf(PhysicsKit.randBetween(260, 950));
          p.w1 = sf(PhysicsKit.randBetween(400, 1200));
          p.w2 = sf(PhysicsKit.randBetween(250, 800));
        } else {
          p.mBeam = sf(PhysicsKit.randBetween(18, 120));
          p.m1 = sf(PhysicsKit.randBetween(40, 160));
          p.m2 = sf(PhysicsKit.randBetween(25, 95));
        }
        p.x1 = sf(PhysicsKit.randBetween(p.xA + 1.2, p.xB - 1.2));
        if (Math.abs(p.x1 - p.L / 2) < 0.7) p.x1 = sf(p.x1 + 1.1);
        p.x2 = sf(PhysicsKit.randBetween(p.xA + (p.xB - p.xA) * 0.58, p.xB - 1.0));
        if (Math.abs(p.x2 - p.x1) < 1.2) p.x2 = sf(Math.min(p.xB - 0.8, p.x1 + 1.8));
      }
    } else if (setup === "cantilevers") {
      if (variant === "divingBoard") {
        p.L = sf(PhysicsKit.randBetween(4.0, 6.0));
        p.xFulcrum = sf(PhysicsKit.randBetween(1.1, p.L * 0.36));
        p.mBeam = sf(PhysicsKit.randBetween(35, 70));
        p.mSwimmer = sf(PhysicsKit.randBetween(50, 85));
      } else {
        p.L = sf(PhysicsKit.randBetween(3.6, 5.2));
        p.dOver = sf(PhysicsKit.randBetween(1.1, p.L * 0.36));
        p.mBeam = sf(PhysicsKit.randBetween(12, 120));
        const rSafe = p.L / 2 - p.dOver;
        const frac = PhysicsKit.randBetween(0.45, 0.85);
        p.mWalker = sf((p.mBeam * rSafe) / (p.dOver * frac));
        if (p.mWalker < 2.5) p.mWalker = 3.0;
      }
    } else if (setup === "struts") {
      if (variant === "tiltedBeam") {
        p.L = sf(PhysicsKit.randBetween(3.5, 6.0));
        p.mBeam = sf(PhysicsKit.randBetween(18, 48));
        p.alphaHoriz = sf(PhysicsKit.randBetween(30, 50));
        p.betaBeam = sf(PhysicsKit.randBetween(22, 36)); // keeps alpha + beta <= 86 deg
      } else if (variant === "maxWalk") {
        p.L = sf(PhysicsKit.randBetween(2.0, 3.6));
        p.mBeam = sf(PhysicsKit.randBetween(2.5, 12.0));
        p.mEnd = sf(PhysicsKit.randBetween(1.5, 6.0));
        p.mWalker = sf(PhysicsKit.randBetween(2.0, 8.0));
        p.theta = sf(PhysicsKit.randBetween(32, 55));
        const sinT = Math.sin((p.theta * Math.PI) / 180);
        const xChosen = p.L * PhysicsKit.randBetween(0.48, 0.80);
        p.TMax = sf((p.mBeam * G * (p.L / 2) + p.mEnd * G * p.L + p.mWalker * G * xChosen) / (p.L * sinT));
      } else {
        p.L = sf(PhysicsKit.randBetween(2.2, 4.5));
        p.mBeam = sf(PhysicsKit.randBetween(8.0, 26.0));
        p.mLoad = sf(PhysicsKit.randBetween(5.0, 28.0));
        p.theta = sf(PhysicsKit.randBetween(28, 50));
        p.xCable = variant === "endCable" ? p.L : sf(p.L * PhysicsKit.randBetween(0.62, 0.82));
        p.xLoad = p.L;
        computeDerived(p);
        // Ensure hinge vertical component is clearly above or below horizontal for findT_FullHinge
        if (target === "findT_FullHinge" && Math.abs(p.Fhy) < 12) {
          p.mBeam = sf(p.mBeam + 12);
        }
      }
    } else if (setup === "ladders") {
      p.L = sf(PhysicsKit.randBetween(4.5, 8.0));
      p.mLadder = sf(PhysicsKit.randBetween(8.0, 22.0));
      p.mPerson = sf(PhysicsKit.randBetween(52, 85));
      p.dPerson = sf(p.L * PhysicsKit.randBetween(0.48, 0.78));
      if (variant.endsWith("Height")) {
        const thTmp = PhysicsKit.randBetween(50, 72);
        p.hWall = sf(p.L * Math.sin((thTmp * Math.PI) / 180));
      } else {
        p.theta = sf(PhysicsKit.randBetween(55, 76));
      }
      if (target === "findMaxClimb") {
        computeDerived(p);
        const rad = (p.theta * Math.PI) / 180;
        const dAim = p.L * PhysicsKit.randBetween(0.55, 0.82);
        const fw = (p.mLadder * G * (p.L / 2) * Math.cos(rad) + p.mPerson * G * dAim * Math.cos(rad)) / (p.L * Math.sin(rad));
        p.muS = sf(fw / ((p.mLadder + p.mPerson) * G));
      }
    } else if (variant === "threePeople") {
      p.m1 = sf(PhysicsKit.randBetween(75, 140));
      p.r1 = sf(PhysicsKit.randBetween(1.1, 2.2));
      p.m2 = sf(PhysicsKit.randBetween(25, 45));
      p.r2 = sf(PhysicsKit.randBetween(1.2, 2.3));
      if (p.m2 * p.r2 >= p.m1 * p.r1 * 0.72) {
        p.m1 = sf((p.m2 * p.r2 * 2.1) / p.r1);
      }
      if (target === "findR3") p.m3 = sf(PhysicsKit.randBetween(22, 48));
      else p.r3 = sf(PhysicsKit.randBetween(1.4, 2.5));
    } else {
      p.L = 1.00;
      p.xPivot = sf(PhysicsKit.randBetween(0.30, 0.42));
      p.x1 = sf(PhysicsKit.randBetween(0.04, 0.12));
      p.x2 = sf(PhysicsKit.randBetween(0.84, 0.96));
      const mBeamTrue = PhysicsKit.randBetween(0.12, 0.24);
      p.m2 = sf(PhysicsKit.randBetween(0.08, 0.18));
      const r1 = p.xPivot - p.x1, r2 = p.x2 - p.xPivot, rB = p.L / 2 - p.xPivot;
      p.m1 = sf((p.m2 * r2 + mBeamTrue * rB) / r1);
    }

    computeDerived(p);
    const svgQuestion = drawEquilibriumSVG(p, false);
    const headerPanel = buildTorqueTablePanel(p);

    // -------------------------------------------------------------------------
    // 1. BEAMS & BRIDGES
    // -------------------------------------------------------------------------
    if (setup === "beams") {
      if (variant === "twoAngledCables") {
        const dEnd = p.L - p.xR;
        const tbMid = fmtMid(p.tauBeam), trMid = fmtMid(p.TR), tlMid = fmtMid(p.TL);
        const dirTR = getRotDir(p.xR, true, flipped);

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "twoAngledCables",
          prompt: `A <strong>${fSF(p.mBeam)} kg</strong> uniform horizontal beam of length <strong>${fSF(p.L)} m</strong> is suspended motionless by two angled cables as shown. Cable ${tex("F_{TL}")} is attached at the ${sideA} end at <strong>${fSF(p.thetaL)}°</strong> to the beam, and cable ${tex("F_{TR}")} is attached <strong>${fSF(dEnd)} m</strong> from the ${sideB} end at <strong>${fSF(p.thetaR)}°</strong> to the beam. Calculate the magnitude of the tension in each cable.`,
          svgQuestion,
          targets: [
            { id: "ftl", label: "Left Cable (F_TL)", unit: "N", expected: p.TL, sigFigs: SIG_FIGS, hasDirection: false },
            { id: "ftr", label: "Right Cable (F_TR)", unit: "N", expected: p.TR, sigFigs: SIG_FIGS, hasDirection: false }
          ],
          hints: [
            `Choose the pivot at the ${sideA} end (${tex("F_{TL}")}) so ${tex("F_{TL}")} produces zero torque. The beam's weight acts at ${tex(`L/2 = ${fmtMid(p.L / 2)}\\text{ m}`)}, and ${tex("F_{TR}")} acts at ${tex(`x_R = ${fmtMid(p.xR)}\\text{ m}`)} from the pivot.`,
            `Balance torques (${tex("\\tau_{ccw} = \\tau_{cw}")}) using ${tex("r F_{TR}\\sin\\theta_R = (L/2) m g")} to find ${tex("F_{TR}")}, then balance horizontal forces (${tex("F_{TL}\\cos\\theta_L = F_{TR}\\cos\\theta_R")}).`
          ],
          diagnose: (inp) => {
            if (approxMatch(inp.ftr.val, p.tauBeam / (p.L * Math.sin((p.thetaR * Math.PI) / 180)))) {
              return `Check ${tex("F_{TR}")}'s lever arm! It is attached <strong>${fSF(dEnd)} m from the ${sideB} end</strong>, so its distance from the pivot is ${tex(`${fSF(p.L)} - ${fSF(dEnd)} = ${fmtMid(p.xR)}\\text{ m}`)}.`;
            }
            if (approxMatch(inp.ftl.val, p.TR) && approxMatch(inp.ftr.val, p.TL)) {
              return `You swapped ${tex("F_{TL}")} and ${tex("F_{TR}")}!`;
            }
            if (approxMatch(inp.ftl.val, (p.TR * Math.sin((p.thetaR * Math.PI) / 180)) / Math.sin((p.thetaL * Math.PI) / 180))) {
              return `For horizontal force balance (${tex("F_{\\text{left}} = F_{\\text{right}}")}), use ${tex("\\cos\\theta")}, not ${tex("\\sin\\theta")}!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Beam Torque About ${sideA.charAt(0).toUpperCase() + sideA.slice(1)} End:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{beam}} = r F_g = (${fmtMid(p.L / 2)}\\text{ m})(${tSF(p.mBeam)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${tbMid}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Balance Torques (${tex("\\tau_{ccw} = \\tau_{cw}")}) &amp; Solve for ${tex("F_{TR}")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{TR\\text{ (${dirTR})}} = ${tbMid}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line math-gap">${tex(`F_{TR} = \\frac{${tbMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.xR)}\\text{ m})(\\sin ${tSF(p.thetaR)}^\\circ)} = ${trMid}\\text{ N} \\approx ${tSF(p.TR)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 3 — Balance Horizontal Forces (${tex("F_{\\text{left}} = F_{\\text{right}}")}):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`F_{TL}\\cos ${tSF(p.thetaL)}^\\circ = (${trMid}\\text{ N})\\cos ${tSF(p.thetaR)}^\\circ \\implies F_{TL} = ${tlMid}\\text{ N} \\approx ${tSF(p.TL)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">F<sub>TL</sub> = <strong>${fSF(p.TL)} N</strong> &nbsp;&nbsp;|&nbsp;&nbsp; F<sub>TR</sub> = <strong>${fSF(p.TR)} N</strong></div>
          `
        };
      }

      // Standard Beams (ends, inset, twoRopes, twoLoads)
      const isRopes = variant === "twoRopes";
      const lblA = isRopes ? "F_T1" : "F_A";
      const lblB = isRopes ? "F_T2" : "F_B";
      const texA = isRopes ? "F_{T1}" : "F_A";
      const texB = isRopes ? "F_{T2}" : "F_B";

      const beamDesc = loadMode === "weight"
        ? `A uniform <strong>${fSF(p.L)} m</strong> horizontal beam weighing <strong>${fSF(p.wBeam)} N</strong>`
        : `A <strong>${fSF(p.mBeam)} kg</strong> uniform <strong>${fSF(p.L)} m</strong> horizontal bridge`;
      const load1Desc = loadMode === "weight" ? `a <strong>${fSF(p.w1)} N</strong> load` : `a <strong>${fSF(p.m1)} kg</strong> load`;
      const load2Desc = loadMode === "weight" ? `a second <strong>${fSF(p.w2)} N</strong> load` : `a second <strong>${fSF(p.m2)} kg</strong> load`;

      let prompt = "";
      if (variant === "ends") {
        prompt = `${beamDesc} rests on supports A and B at each end. If ${load1Desc} is positioned <strong>${fSF(p.x1)} m</strong> from support A, find the upward force provided by ${target === "findA" ? "support A" : "each support (F_A and F_B)"}.`;
      } else if (variant === "inset") {
        const dB = p.L - p.xB;
        prompt = `${beamDesc} is supported by support A located <strong>${fSF(p.xA)} m</strong> from the ${sideA} end and support B located <strong>${fSF(dB)} m</strong> from the ${sideB} end. If ${load1Desc} is located <strong>${fSF(p.x1)} m</strong> from the ${sideA} end, find the upward force provided by ${target === "findA" ? "support A" : "both supports (F_A and F_B)"}.`;
      } else if (variant === "twoRopes") {
        prompt = `${beamDesc} is supported horizontally by two vertical ropes, F_T1 and F_T2, attached at each end. If ${load1Desc} sits <strong>${fSF(p.x1)} m</strong> from F_T1, what is the tension in ${target === "findA" ? "rope F_T1" : "each rope (F_T1 and F_T2)"}?`;
      } else {
        prompt = `${beamDesc} rests on supports A and B at each end. If ${load1Desc} sits <strong>${fSF(p.x1)} m</strong> from A and ${load2Desc} sits <strong>${fSF(p.x2)} m</strong> from A, find the upward force exerted by ${target === "findA" ? "support A" : "each support (F_A and F_B)"}.`;
      }

      const rBeam = Math.abs(p.L / 2 - p.xA), r1 = Math.abs(p.x1 - p.xA), r2 = Math.abs(p.x2 - p.xA);
      const span = p.xB - p.xA;
      const tBeam = rBeam * p.FBeam, t1 = r1 * p.F1, t2 = r2 * p.F2;
      const sumTau = tBeam + t1 + t2;
      const totalDown = p.FBeam + p.F1 + p.F2;

      const targets = target === "findA"
        ? [{ id: "fa", label: `Support Force (${lblA})`, unit: "N", expected: p.FA, sigFigs: SIG_FIGS, hasDirection: false }]
        : [
            { id: "fa", label: `Support Force (${lblA})`, unit: "N", expected: p.FA, sigFigs: SIG_FIGS, hasDirection: false },
            { id: "fb", label: `Support Force (${lblB})`, unit: "N", expected: p.FB, sigFigs: SIG_FIGS, hasDirection: false }
          ];

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: `${variant}_${target}`,
        prompt,
        svgQuestion,
        targets,
        hints: [
          `Place the pivot at support ${isRopes ? "F_T1" : "A"} so ${tex(texA)} creates zero torque. Remember the uniform beam's weight acts at its midpoint (${tex(`L/2 = ${fmtMid(p.L / 2)}\\text{ m}`)}).`,
          `Balance torques (${tex("\\tau_{ccw} = \\tau_{cw}")}) to solve for ${tex(texB)} (lever arm = ${tex(`${fmtMid(span)}\\text{ m}`)}), then use ${tex(`F_{\\text{up}} = F_{\\text{down}}`)} (${tex(`${texA} + ${texB} = ${fmtMid(totalDown)}\\text{ N}`)}) to get ${tex(texA)}.`
        ],
        diagnose: (inp) => {
          const ua = inp.fa.val;
          const ub = inp.fb ? inp.fb.val : NaN;
          if (target === "findBoth" && approxMatch(ua, p.FB) && approxMatch(ub, p.FA)) {
            return `You swapped ${tex(texA)} and ${tex(texB)}! Check which force is at the pivot vs. at the far support.`;
          }
          if (target === "findA" && approxMatch(ua, p.FB)) {
            return `You solved for ${tex(texB)}! Don't forget Step 3: ${tex(`${texA} = F_{\\text{total,down}} - ${texB}`)}.`;
          }
          if (loadMode === "mass" && (approxMatch(ua, p.FA / G) || (inp.fb && approxMatch(ub, p.FB / G)))) {
            return `Remember to multiply masses by ${tex(`g = ${G}\\text{ N/kg}`)} to get forces in Newtons!`;
          }
          if (variant === "inset" && (approxMatch(ua, p.FA * span / p.L) || (inp.fb && approxMatch(ub, (p.FBeam * (p.L / 2) + p.F1 * p.x1) / p.L)))) {
            return `For inset supports, measure all lever arms <strong>from support A</strong> (${tex(`${fSF(p.xA)}\\text{ m}`)} from the ${sideA} end), and divide by the span between A and B (${tex(`${fmtMid(span)}\\text{ m}`)}), not ${fSF(p.L)} m!`;
          }
          const noBeamB = (p.F1 * r1 + p.F2 * r2) / span;
          if (inp.fb && approxMatch(ub, noBeamB)) {
            return `Don't forget to include the torque and weight of the uniform beam itself!`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Calculate Individual Torques About ${isRopes ? "F_T1" : "Support A"}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{\\text{beam}} = (${fmtMid(rBeam)}\\text{ m})(${fmtMid(p.FBeam)}\\text{ N}) = ${fmtMid(tBeam)}\\text{ N}\\cdot\\text{m}`)}</span>
              <span class="math-line">${tex(`\\tau_1 = (${fmtMid(r1)}\\text{ m})(${fmtMid(p.F1)}\\text{ N}) = ${fmtMid(t1)}\\text{ N}\\cdot\\text{m}`)}</span>
              ${variant === "twoLoads" ? `<span class="math-line">${tex(`\\tau_2 = (${fmtMid(r2)}\\text{ m})(${fmtMid(p.F2)}\\text{ N}) = ${fmtMid(t2)}\\text{ N}\\cdot\\text{m}`)}</span>` : ""}
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques (${tex("\\tau_{ccw} = \\tau_{cw}")}) &amp; Solve for ${tex(texB)}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`${texB} = \\frac{${fmtMid(sumTau)}\\text{ N}\\cdot\\text{m}}{${fmtMid(span)}\\text{ m}} = ${fmtMid(p.FB)}\\text{ N} \\approx ${tSF(p.FB)}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 3 — Balance Vertical Forces (${tex("F_{\\text{up}} = F_{\\text{down}}")}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`${texA} = ${fmtMid(totalDown)}\\text{ N} - ${fmtMid(p.FB)}\\text{ N} = ${fmtMid(p.FA)}\\text{ N} \\approx ${tSF(p.FA)}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="final-box">${target === "findA" ? `${lblA} = <strong>${fSF(p.FA)} N [Up]</strong>` : `${lblA} = <strong>${fSF(p.FA)} N [Up]</strong> &nbsp;|&nbsp; ${lblB} = <strong>${fSF(p.FB)} N [Up]</strong>`}</div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // 2. CANTILEVERS & TIPPING PLANKS
    // -------------------------------------------------------------------------
    if (setup === "cantilevers") {
      if (variant === "divingBoard") {
        const tB = (p.L / 2) * p.FBeam, tS = p.L * p.FSwimmer, tTot = tB + tS;
        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "divingBoard",
          prompt: `A swimmer of mass <strong>${fSF(p.mSwimmer)} kg</strong> stands at the ${sideB} end of a uniform diving board of length <strong>${fSF(p.L)} m</strong> and mass <strong>${fSF(p.mBeam)} kg</strong>. The board is bolted down at the ${sideA} end and supported <strong>${fSF(p.xFulcrum)} m</strong> away by a fulcrum. Find the force (magnitude and direction) acting on the board by both the bolt and the fulcrum.`,
          svgQuestion,
          targets: [
            { id: "fbolt", label: "Bolt Force (F_bolt)", unit: "N", expected: p.FBolt, sigFigs: SIG_FIGS, hasDirection: true, dirOptions: ["[Up]", "[Down]"], expectedDir: "[Down]" },
            { id: "ffulc", label: "Fulcrum Force (F_fulcrum)", unit: "N", expected: p.FFulcrum, sigFigs: SIG_FIGS, hasDirection: true, dirOptions: ["[Up]", "[Down]"], expectedDir: "[Up]" }
          ],
          hints: [
            `Place the pivot at the bolt (${sideA} end) so ${tex("F_{\\text{bolt}}")} creates zero torque. Both the board (${tex("L/2")}) and swimmer (${tex("L")}) pull downward.`,
            `Balance torques to solve ${tex("F_{\\text{fulcrum}} = \\frac{\\tau_{\\text{board}} + \\tau_{\\text{swimmer}}}{x_{\\text{fulcrum}}}")}, then use ${tex("F_{\\text{up}} = F_{\\text{down}}")} (${tex("F_{\\text{fulcrum}} = F_{\\text{bolt}} + F_{\\text{board}} + F_{\\text{swimmer}}")}) to find ${tex("F_{\\text{bolt}}")} [Down].`
          ],
          diagnose: (inp) => {
            if (approxMatch(inp.fbolt.val, p.FBolt, 0.04) && inp.fbolt.dir !== "[Down]") {
              return `Check the direction of ${tex("F_{\\text{bolt}}")}: to keep the ${sideA} end from flipping up, the bolt must pull <strong>[Down]</strong>!`;
            }
            if (approxMatch(inp.fbolt.val, p.FFulcrum) && approxMatch(inp.ffulc.val, p.FBolt)) {
              return `You swapped ${tex("F_{\\text{bolt}}")} and ${tex("F_{\\text{fulcrum}}")}!`;
            }
            if (approxMatch(inp.fbolt.val, p.FBolt / G) || approxMatch(inp.ffulc.val, p.FFulcrum / G)) {
              return `Multiply both masses by ${tex(`g = ${G}\\text{ N/kg}`)} to convert kg to Newtons!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Calculate Torques About the Bolt (${sideA} end):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{board}} = (${fmtMid(p.L / 2)}\\text{ m})(${tSF(p.mBeam)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(tB)}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line">${tex(`\\tau_{\\text{swimmer}} = (${tSF(p.L)}\\text{ m})(${tSF(p.mSwimmer)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(tS)}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Balance Torques &amp; Solve for ${tex("F_{\\text{fulcrum}}")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`F_{\\text{fulcrum}} = \\frac{${fmtMid(tTot)}\\text{ N}\\cdot\\text{m}}{${tSF(p.xFulcrum)}\\text{ m}} = ${fmtMid(p.FFulcrum)}\\text{ N} \\approx ${tSF(p.FFulcrum)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 3 — Balance Vertical Forces (${tex("F_{\\text{up}} = F_{\\text{down}}")}):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`F_{\\text{bolt}} = ${fmtMid(p.FFulcrum)}\\text{ N} - ${fmtMid(p.FBeam + p.FSwimmer)}\\text{ N} = ${fmtMid(p.FBolt)}\\text{ N} \\approx ${tSF(p.FBolt)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">F<sub>bolt</sub> = <strong>${fSF(p.FBolt)} N [Down]</strong> &nbsp;|&nbsp; F<sub>fulcrum</sub> = <strong>${fSF(p.FFulcrum)} N [Up]</strong></div>
          `
        };
      }

      // Tipping Plank
      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "tippingPlank",
        prompt: `A <strong>${fSF(p.mWalker)} kg</strong> walker moves along a <strong>${fSF(p.mBeam)} kg</strong> uniform plank of length <strong>${fSF(p.L)} m</strong> that overhangs a support edge by <strong>${fSF(p.dOver)} m</strong>. How far past the support edge can they walk before the plank begins to tip?`,
        svgQuestion,
        targets: [{ id: "xmax", label: "Max Distance (x_max)", unit: "m", expected: p.xMax, sigFigs: SIG_FIGS, hasDirection: false }],
        hints: [
          `At the instant of tipping, the pivot is at the support edge and the inner support force drops to zero. Find how far the plank's center of mass (${tex("L/2")}) sits from the support edge: ${tex("r_{\\text{plank}} = L/2 - d_{\\text{overhang}}")}.`,
          `Balance the plank's restoring torque with the walker's tipping torque: ${tex("m_{\\text{walker}} g x_{\\max} = m_{\\text{plank}} g r_{\\text{plank}}")}.`
        ],
        diagnose: (inp) => {
          const v = inp.xmax.val;
          if (approxMatch(v, (p.mBeam * (p.L / 2)) / p.mWalker)) {
            return `Check the plank's lever arm! The pivot is at the <strong>support edge</strong>, so ${tex("r_{\\text{plank}} = L/2 - d_{\\text{overhang}} = " + fmtMid(p.rBeamSafe) + "\\text{ m}")}, not ${tex("L/2")}.`;
          }
          if (approxMatch(v, p.xMax * G)) {
            return `Remember ${tex("g")} cancels on both sides (or include ${tex("g")} for BOTH the plank and the walker)!`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Plank's Lever Arm &amp; Torque About Support Edge:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`r_{\\text{plank}} = \\frac{L}{2} - d_{\\text{overhang}} = ${fmtMid(p.L / 2)}\\text{ m} - ${tSF(p.dOver)}\\text{ m} = ${fmtMid(p.rBeamSafe)}\\text{ m}`)}</span>
              <span class="math-line">${tex(`\\tau_{\\text{plank}} = (${fmtMid(p.rBeamSafe)}\\text{ m})(${tSF(p.mBeam)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(p.tauPlank)}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques &amp; Solve for ${tex("x_{\\max}")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`x_{\\max} = \\frac{${fmtMid(p.tauPlank)}\\text{ N}\\cdot\\text{m}}{(${tSF(p.mWalker)}\\text{ kg})(${G}\\text{ N/kg})} = ${fmtMid(p.xMax)}\\text{ m} \\approx ${tSF(p.xMax)}\\text{ m}`)}</span>
            </div>
          </div>
          <div class="final-box">Max Distance Past Support Edge (<strong>x<sub>max</sub></strong>) = <strong>${fSF(p.xMax)} m</strong></div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // 3. STRUTS & HINGED BEAMS + CABLE
    // -------------------------------------------------------------------------
    if (setup === "struts") {
      if (variant === "tiltedBeam") {
        const totAng = p.alphaHoriz + p.betaBeam;
        const targets = target === "findF2"
          ? [{ id: "f2", label: "Applied Force (F₂)", unit: "N", expected: p.F2, sigFigs: SIG_FIGS, hasDirection: false }]
          : [
              { id: "f2", label: "Applied Force (F₂)", unit: "N", expected: p.F2, sigFigs: SIG_FIGS, hasDirection: false },
              { id: "fp", label: "Pivot Force (F_p)", unit: "N", expected: p.Fp, sigFigs: SIG_FIGS, hasDirection: false },
              {
                id: "phi", label: "Pivot Angle (φ from horiz.)", unit: "°", expected: p.phiP, sigFigs: SIG_FIGS,
                hasDirection: true,
                dirOptions: ["up from left", "down from left", "up from right", "down from right"],
                expectedDir: `${p.Fpy >= 0 ? "up" : "down"} from ${flipped ? "right" : "left"}`
              }
            ];

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: `tiltedBeam_${target}`,
          prompt: `A <strong>${fSF(p.mBeam)} kg</strong> uniform beam of length <strong>${fSF(p.L)} m</strong> is held in static equilibrium at an angle of <strong>${fSF(p.alphaHoriz)}°</strong> above the horizontal by a force ${tex("F_2")} applied at the top end at <strong>${fSF(p.betaBeam)}°</strong> above the beam, as shown. ${target === "findF2" ? `Calculate the magnitude of ${tex("F_2")}.` : `(a) Calculate the magnitude of ${tex("F_2")}. (b) Calculate the magnitude and direction of the force exerted on the beam by the pivot.`}`,
          svgQuestion,
          targets,
          hints: [
            `The angle between vertical gravity and the tilted beam is ${tex(`90^\\circ - ${fSF(p.alphaHoriz)}^\\circ`)}, so ${tex("\\tau_{\\text{beam}} = (L/2) F_g \\cos\\alpha")}.`,
            `Set ${tex("\\tau_2 = L F_2\\sin\\beta = \\tau_{\\text{beam}}")} to find ${tex("F_2")}. ${target === "findF2_Fp" ? `For part (b), ${tex("F_2")} makes angle ${tex(`${fmtMid(totAng)}^\\circ`)} above horizontal; balance ${tex("F_{\\text{left}} = F_{\\text{right}}")} and ${tex("F_{\\text{up}} = F_{\\text{down}}")}.` : ""}`
          ],
          diagnose: (inp) => {
            const f2u = inp.f2.val;
            if (approxMatch(f2u, (p.FBeam * (p.L / 2) * Math.sin((p.alphaHoriz * Math.PI) / 180)) / (p.L * Math.sin((p.betaBeam * Math.PI) / 180)))) {
              return `Check the angle between vertical gravity and the beam! Since ${fSF(p.alphaHoriz)}° is measured from the horizontal, gravity acts at ${tex(`90^\\circ - ${fSF(p.alphaHoriz)}^\\circ`)}, which gives ${tex(`\\cos ${fSF(p.alphaHoriz)}^\\circ`)}.`;
            }
            if (inp.phi && approxMatch(inp.phi.val, 90 - p.phiP, 0.05)) {
              return `Check your angle reference: ${tex("\\phi = \\tan^{-1}(|F_{py}|/|F_{px}|)")} measures the angle <strong>from horizontal</strong>, not vertical.`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="part-heading">${target === "findF2" ? "Solution" : "Part (a)"} — Applied Force F<sub>2</sub></div>
            <div class="step-box">
              <strong>Balance Torques About Pivot:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{beam}} = (${fmtMid(p.L / 2)}\\text{ m})(${tSF(p.mBeam)}\\text{ kg})(${G}\\text{ N/kg})(\\cos ${tSF(p.alphaHoriz)}^\\circ) = ${fmtMid(p.tauBeam)}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line math-gap">${tex(`F_2 = \\frac{${fmtMid(p.tauBeam)}\\text{ N}\\cdot\\text{m}}{(${tSF(p.L)}\\text{ m})(\\sin ${tSF(p.betaBeam)}^\\circ)} = ${fmtMid(p.F2)}\\text{ N} \\approx ${tSF(p.F2)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">F<sub>2</sub> = <strong>${fSF(p.F2)} N</strong></div>
            ${target === "findF2_Fp" ? `
              <div class="extension-divider"></div>
              <div class="part-heading">Part (b) — Pivot Force</div>
              <div class="step-box">
                <strong>Balance Components (${tex("F_{\\text{left}} = F_{\\text{right}}, \\ F_{\\text{up}} = F_{\\text{down}}")}):</strong>
                <div class="math-callout">
                  <span class="math-line">${tex(`F_{px} = F_2 \\cos ${fmtMid(totAng)}^\\circ = ${fmtMid(Math.abs(p.Fpx))}\\text{ N}`)}</span>
                  <span class="math-line">${tex(`F_{py} = ${fmtMid(p.FBeam)}\\text{ N} - (${fmtMid(p.F2)}\\text{ N})(\\sin ${fmtMid(totAng)}^\\circ) = ${fmtMid(p.Fpy)}\\text{ N}`)}</span>
                  <span class="math-line math-gap">${tex(`F_p = \\sqrt{F_{px}^2 + F_{py}^2} = ${fmtMid(p.Fp)}\\text{ N} \\approx ${tSF(p.Fp)}\\text{ N}, \\quad \\phi = ${tSF(p.phiP)}^\\circ`)}</span>
                </div>
              </div>
              <div class="final-box">F<sub>p</sub> = <strong>${fSF(p.Fp)} N [${fSF(p.phiP)}&deg; ${p.Fpy >= 0 ? "up" : "down"} from ${flipped ? "right" : "left"}]</strong></div>
            ` : ""}
          `
        };
      }

      if (variant === "maxWalk") {
        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: "maxWalk",
          prompt: `A <strong>${fSF(p.mWalker)} kg</strong> walker moves along a <strong>${fSF(p.mBeam)} kg</strong> uniform horizontal beam of length <strong>${fSF(p.L)} m</strong> toward a <strong>${fSF(p.mEnd)} kg</strong> hanging basket at the end. A cable attached at the end at <strong>${fSF(p.theta)}°</strong> to the beam can withstand a maximum tension of <strong>${fSF(p.TMax)} N</strong>. What is the maximum distance along the beam (from the hinge) the walker can go before the cable snaps?`,
          svgQuestion,
          targets: [{ id: "xmax", label: "Max Walk Distance (x_max)", unit: "m", expected: p.xMax, sigFigs: SIG_FIGS, hasDirection: false }],
          hints: [
            `Calculate the maximum opposing torque the cable can supply: ${tex("\\tau_{\\text{cable,max}} = L F_{T,\\max}\\sin\\theta")}.`,
            `Subtract the beam's torque (${tex("L/2 \\cdot m_{\\text{beam}} g")}) and the basket's torque (${tex("L \\cdot m_{\\text{end}} g")}) from ${tex("\\tau_{\\text{cable,max}}")}, then divide by ${tex("m_{\\text{walker}} g")}.`
          ],
          diagnose: (inp) => {
            const v = inp.xmax.val;
            if (approxMatch(v, (p.tauCableMax - p.tauEnd) / p.FWalker)) {
              return `Don't forget to include the torque of the uniform beam itself (${tex("\\tau_{\\text{beam}} = (L/2) m_{\\text{beam}} g")})!`;
            }
            if (approxMatch(v, (p.tauCableMax - p.tauBeam) / p.FWalker)) {
              return `Don't forget the torque from the ${fSF(p.mEnd)} kg hanging basket at the end!`;
            }
            if (approxMatch(v, p.tauWalkerMax)) {
              return `You found ${tex("\\tau_{\\text{walker}}")}. Divide by ${tex("m_{\\text{walker}} g")} to get ${tex("x_{\\max}")} in metres.`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Calculate Known Torques About Hinge:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{beam}} = (${fmtMid(p.L / 2)}\\text{ m})(${tSF(p.mBeam)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(p.tauBeam)}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line">${tex(`\\tau_{\\text{basket}} = (${tSF(p.L)}\\text{ m})(${tSF(p.mEnd)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(p.tauEnd)}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line">${tex(`\\tau_{\\text{cable,max}} = (${tSF(p.L)}\\text{ m})(${tSF(p.TMax)}\\text{ N})(\\sin ${tSF(p.theta)}^\\circ) = ${fmtMid(p.tauCableMax)}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Balance Torques &amp; Solve for ${tex("x_{\\max}")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{walker}} = ${fmtMid(p.tauCableMax)} - ${fmtMid(p.tauBeam)} - ${fmtMid(p.tauEnd)} = ${fmtMid(p.tauWalkerMax)}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line math-gap">${tex(`x_{\\max} = \\frac{${fmtMid(p.tauWalkerMax)}\\text{ N}\\cdot\\text{m}}{(${tSF(p.mWalker)}\\text{ kg})(${G}\\text{ N/kg})} = ${fmtMid(p.xMax)}\\text{ m} \\approx ${tSF(p.xMax)}\\text{ m}`)}</span>
              </div>
            </div>
            <div class="final-box">Max Walk Distance (<strong>x<sub>max</sub></strong>) = <strong>${fSF(p.xMax)} m</strong></div>
          `
        };
      }

      // endCable / partwayCable
      const xC = variant === "endCable" ? p.L : p.xCable;
      const xLd = variant === "endCable" ? p.L : p.xLoad;
      const cableAttach = variant === "endCable"
        ? `attached to the end of the beam at <strong>${fSF(p.theta)}°</strong> to the horizontal`
        : `attached <strong>${fSF(p.xCable)} m</strong> from the hinge at <strong>${fSF(p.theta)}°</strong> to the horizontal`;
      const loadPlace = variant === "endCable" ? `at the end` : `<strong>${fSF(p.xLoad)} m</strong> from the hinge`;

      let ask = `Calculate the magnitude of the tension (${tex("F_T")}) in the cable.`;
      const targets = [{ id: "ft", label: "Cable Tension (F_T)", unit: "N", expected: p.T, sigFigs: SIG_FIGS, hasDirection: false }];
      if (target === "findT_Fhx") {
        ask = `(a) Calculate the tension (${tex("F_T")}) in the cable. (b) Calculate the horizontal component of the hinge force.`;
        targets.push({ id: "fhx", label: "(b) Horiz. Hinge Force", unit: "N", expected: p.Fhx, sigFigs: SIG_FIGS, hasDirection: false });
      } else if (target === "findT_FullHinge") {
        ask = `(a) Calculate the tension (${tex("F_T")}) in the cable. (b) Calculate the magnitude and angle of the total hinge force.`;
        targets.push(
          { id: "fh", label: "(b) Total Hinge Force (F_h)", unit: "N", expected: p.Fh, sigFigs: SIG_FIGS, hasDirection: false },
          {
            id: "phi", label: "(b) Hinge Angle (φ)", unit: "°", expected: p.phiH, sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["above horizontal", "below horizontal"],
            expectedDir: p.Fhy >= 0 ? "above horizontal" : "below horizontal"
          }
        );
      }

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: `${variant}_${target}`,
        prompt: `A <strong>${fSF(p.mLoad)} kg</strong> sign is supported ${loadPlace} of a <strong>${fSF(p.L)} m</strong> horizontal uniform beam of mass <strong>${fSF(p.mBeam)} kg</strong> hinged to a wall. The beam is held by a massless cable ${cableAttach}. ${ask}`,
        svgQuestion,
        targets,
        hints: [
          `Pivot at the wall hinge so the unknown hinge reaction produces zero torque. Both the beam (${tex("L/2")}) and sign (${tex(`${fmtMid(xLd)}\\text{ m}`)}) pull downward.`,
          `Balance torques (${tex(`x_{\\text{cable}} F_T\\sin\\theta = \\tau_{\\text{beam}} + \\tau_{\\text{sign}}`)}) to solve ${tex("F_T")}. ${target !== "findT" ? `Then use ${tex("F_{\\text{left}} = F_{\\text{right}}")} (${tex("F_{hx} = F_T\\cos\\theta")}) and ${tex("F_{\\text{up}} = F_{\\text{down}}")}.` : ""}`
        ],
        diagnose: (inp) => {
          const ft = inp.ft.val;
          if (variant === "partwayCable" && approxMatch(ft, p.tauCable / (p.L * Math.sin((p.theta * Math.PI) / 180)))) {
            return `Check the cable's lever arm! The cable attaches partway at <strong>${fSF(xC)} m</strong> from the hinge, not at ${fSF(p.L)} m.`;
          }
          if (approxMatch(ft, p.tauCable / (xC * Math.cos((p.theta * Math.PI) / 180)))) {
            return `Use ${tex("\\sin\\theta")} (not ${tex("\\cos\\theta")}) for the vertical torque-producing component of ${tex("F_T")}!`;
          }
          if (approxMatch(ft, p.T / G)) {
            return `Multiply masses by ${tex(`g = ${G}\\text{ N/kg}`)} to get forces in Newtons!`;
          }
          if (inp.fh && approxMatch(inp.fh.val, Math.hypot(p.Fhx, p.FBeam + p.FLoad + p.Ty))) {
            return `Check ${tex("F_{\\text{hinge},y}")}: the cable pulls <strong>upward</strong> (${tex("F_T\\sin\\theta")}), so subtract ${tex("F_{Ty}")} from the total downward weight!`;
          }
          if (inp.phi && approxMatch(inp.phi.val, 90 - p.phiH, 0.05)) {
            return `Measure ${tex("\\phi = \\tan^{-1}(|F_{hy}|/F_{hx})")} from the <strong>horizontal</strong>.`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="part-heading">${target === "findT" ? "Solution" : "Part (a)"} — Cable Tension (F<sub>T</sub>)</div>
          <div class="step-box">
            <strong>Step 1 — Calculate Torques About Hinge:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{\\text{beam}} = (${fmtMid(p.L / 2)}\\text{ m})(${tSF(p.mBeam)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(p.tauBeam)}\\text{ N}\\cdot\\text{m}`)}</span>
              <span class="math-line">${tex(`\\tau_{\\text{sign}} = (${fmtMid(xLd)}\\text{ m})(${tSF(p.mLoad)}\\text{ kg})(${G}\\text{ N/kg}) = ${fmtMid(p.tauLoad)}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques &amp; Solve for ${tex("F_T")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`F_T = \\frac{${fmtMid(p.tauCable)}\\text{ N}\\cdot\\text{m}}{(${fmtMid(xC)}\\text{ m})(\\sin ${tSF(p.theta)}^\\circ)} = ${fmtMid(p.T)}\\text{ N} \\approx ${tSF(p.T)}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="final-box">Cable Tension (<strong>F<sub>T</sub></strong>) = <strong>${fSF(p.T)} N</strong></div>
          ${target === "findT_Fhx" ? `
            <div class="extension-divider"></div>
            <div class="part-heading">Part (b) — Horizontal Hinge Force</div>
            <div class="step-box">
              <div class="math-callout">
                <span class="math-line">${tex(`F_{\\text{hinge},x} = F_T\\cos\\theta = (${fmtMid(p.T)}\\text{ N})\\cos ${tSF(p.theta)}^\\circ = ${fmtMid(p.Fhx)}\\text{ N} \\approx ${tSF(p.Fhx)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">Horizontal Hinge Force = <strong>${fSF(p.Fhx)} N</strong></div>
          ` : target === "findT_FullHinge" ? `
            <div class="extension-divider"></div>
            <div class="part-heading">Part (b) — Total Hinge Force</div>
            <div class="step-box">
              <div class="math-callout">
                <span class="math-line">${tex(`F_{\\text{hinge},x} = F_T\\cos\\theta = ${fmtMid(p.Fhx)}\\text{ N}`)}</span>
                <span class="math-line">${tex(`F_{\\text{hinge},y} = ${fmtMid(p.FBeam + p.FLoad)}\\text{ N} - ${fmtMid(p.Ty)}\\text{ N} = ${fmtMid(p.Fhy)}\\text{ N}`)}</span>
                <span class="math-line math-gap">${tex(`F_{\\text{hinge}} = \\sqrt{F_{\\text{hinge},x}^2 + F_{\\text{hinge},y}^2} = ${fmtMid(p.Fh)}\\text{ N} \\approx ${tSF(p.Fh)}\\text{ N}, \\quad \\phi = ${tSF(p.phiH)}^\\circ`)}</span>
              </div>
            </div>
            <div class="final-box">Total Hinge Force = <strong>${fSF(p.Fh)} N [${fSF(p.phiH)}&deg; ${p.Fhy >= 0 ? "above" : "below"} horizontal]</strong></div>
          ` : ""}
        `
      };
    }

    // -------------------------------------------------------------------------
    // 4. LEANING LADDER
    // -------------------------------------------------------------------------
    if (setup === "ladders") {
      const thMid = fmtMid(p.theta);
      const geom = variant.endsWith("Height")
        ? `leans against a frictionless wall at a point <strong>${fSF(p.hWall)} m</strong> above the ground`
        : `leans against a frictionless wall at an angle of <strong>${fSF(p.theta)}°</strong> with the ground`;
      const personPart = p.hasPerson
        ? (target === "findMaxClimb"
            ? `If the coefficient of static friction between the ladder and the floor is <strong>${fSF(p.muS)}</strong>, how far up the ladder can a <strong>${fSF(p.mPerson)} kg</strong> person climb before the ladder begins to slide?`
            : `A <strong>${fSF(p.mPerson)} kg</strong> person stands <strong>${fSF(p.dPerson)} m</strong> up the ladder from the bottom. `)
        : "";
      let ask = "";
      if (target === "findFw_Ff") ask = `Determine the wall force (F_w), floor friction force (F_f), and floor normal force (F_N).`;
      else if (target === "findMu") ask = `What is the minimum coefficient of static friction (${tex("\\mu_s")}) required to prevent sliding?`;

      if (target === "findMaxClimb") {
        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey: `${variant}_findMaxClimb`,
          prompt: `A <strong>${fSF(p.L)} m</strong> long uniform ladder of mass <strong>${fSF(p.mLadder)} kg</strong> ${geom}. ${personPart}`,
          svgQuestion,
          targets: [{ id: "dmax", label: "Max Climb Distance (d_max)", unit: "m", expected: p.dMax, sigFigs: SIG_FIGS, hasDirection: false }],
          hints: [
            `Find ${tex("F_N = (m_{\\text{ladder}} + m_{\\text{person}})g")}, then ${tex("F_w = F_{f,\\max} = \\mu_s F_N")}. ${variant.endsWith("Height") ? `First find ${tex("\\theta = \\sin^{-1}(h/L)")}.` : ""}`,
            `Pivot at the bottom of the ladder: ${tex("\\tau_{\\text{wall}} = L F_w\\sin\\theta")} balances ${tex("\\tau_{\\text{ladder}} + \\tau_{\\text{person}} = (L/2)F_{\\text{lad}}\\cos\\theta + d_{\\max}F_{\\text{per}}\\cos\\theta")}.`
          ],
          diagnose: (inp) => {
            const v = inp.dmax.val;
            if (approxMatch(v, (p.tauWall - p.tauLadder) / (p.FPerson * Math.sin((p.theta * Math.PI) / 180)))) {
              return `Check your trig functions! Gravity acts straight down, so its angle with the ladder is ${tex("90^\\circ - \\theta")}, giving ${tex("\\cos\\theta")} (not ${tex("\\sin\\theta")}).`;
            }
            if (approxMatch(v, p.tauWall / (p.FPerson * Math.cos((p.theta * Math.PI) / 180)))) {
              return `Don't forget to subtract the ladder's own torque (${tex("\\tau_{\\text{ladder}}")})!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            ${variant.endsWith("Height") ? `
              <div class="step-box"><strong>Step 1 — Angle With Ground:</strong>
                <div class="math-callout">${tex(`\\theta = \\sin^{-1}\\left(\\frac{${tSF(p.hWall)}}{${tSF(p.L)}}\\right) = ${thMid}^\\circ`)}</div>
              </div>
            ` : ""}
            <div class="step-box">
              <strong>Balance Forces &amp; Known Torques:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`F_N = (${tSF(p.mLadder)} + ${tSF(p.mPerson)})(${G}) = ${fmtMid(p.FN)}\\text{ N}, \\quad F_w = F_f = \\mu_s F_N = ${fmtMid(p.Fw)}\\text{ N}`)}</span>
                <span class="math-line">${tex(`\\tau_{\\text{wall}} = (${tSF(p.L)})(${fmtMid(p.Fw)})\\sin ${thMid}^\\circ = ${fmtMid(p.tauWall)}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line">${tex(`\\tau_{\\text{ladder}} = (${fmtMid(p.L / 2)})(${fmtMid(p.FLadder)})\\cos ${thMid}^\\circ = ${fmtMid(p.tauLadder)}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Solve for ${tex("d_{\\max}")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`d_{\\max} = \\frac{${fmtMid(p.tauWall)} - ${fmtMid(p.tauLadder)}}{(${fmtMid(p.FPerson)})\\cos ${thMid}^\\circ} = ${fmtMid(p.dMax)}\\text{ m} \\approx ${tSF(p.dMax)}\\text{ m}`)}</span>
              </div>
            </div>
            <div class="final-box">Max Climb Distance (<strong>d<sub>max</sub></strong>) = <strong>${fSF(p.dMax)} m</strong></div>
          `
        };
      }

      const targets = target === "findMu"
        ? [{ id: "mu", label: "Min Friction Coeff. (μ_s)", unit: "", expected: p.muMin, sigFigs: SIG_FIGS, hasDirection: false }]
        : [
            { id: "fw", label: "Wall Force (F_w)", unit: "N", expected: p.Fw, sigFigs: SIG_FIGS, hasDirection: false },
            { id: "ff", label: "Floor Friction (F_f)", unit: "N", expected: p.Ff, sigFigs: SIG_FIGS, hasDirection: false },
            { id: "fn", label: "Floor Normal (F_N)", unit: "N", expected: p.FN, sigFigs: SIG_FIGS, hasDirection: false }
          ];

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: `${variant}_${target}`,
        prompt: `A <strong>${fSF(p.L)} m</strong> long uniform ladder of mass <strong>${fSF(p.mLadder)} kg</strong> ${geom}. ${personPart}${ask}`,
        svgQuestion,
        targets,
        hints: [
          `Pivot at the bottom of the ladder so ${tex("F_f")} and ${tex("F_N")} create zero torque. Remember gravity uses ${tex("\\cos\\theta")} and the horizontal wall force uses ${tex("\\sin\\theta")}.`,
          `Solve ${tex("F_w = \\frac{\\tau_{\\text{ladder}} + \\tau_{\\text{person}}}{L\\sin\\theta}")}, then ${tex("F_f = F_w")} and ${tex("F_N = F_{\\text{total,down}}")}${target === "findMu" ? `, and finally ${tex("\\mu_s = F_f / F_N")}` : ""}.`
        ],
        diagnose: (inp) => {
          if (target === "findMu") {
            const mu = inp.mu.val;
            if (approxMatch(mu, p.FN / p.Ff)) return `Your ratio is inverted! Use ${tex("\\mu_s = F_f / F_N")}, not ${tex("F_N / F_f")}.`;
            if (p.hasPerson && approxMatch(mu, p.Ff / p.FLadder)) return `Include BOTH the ladder and the person in ${tex("F_N = (m_{\\text{ladder}} + m_{\\text{person}})g")}!`;
            if (approxMatch(mu, (p.tauWall / (p.L * Math.cos((p.theta * Math.PI) / 180))) / p.FN)) {
              return `Check your trig functions on the ladder: horizontal ${tex("F_w")} uses ${tex("\\sin\\theta")}, while vertical gravity uses ${tex("\\cos\\theta")}!`;
            }
          } else {
            if (approxMatch(inp.fw.val, p.Fw / G)) return `Multiply masses by ${tex(`g = ${G}\\text{ N/kg}`)}!`;
            if (approxMatch(inp.fn.val, p.FLadder) && p.hasPerson) return `Include BOTH the ladder and the person in ${tex("F_N")}!`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          ${variant.endsWith("Height") ? `
            <div class="step-box"><strong>Angle With Ground:</strong>
              <div class="math-callout">${tex(`\\theta = \\sin^{-1}\\left(\\frac{${tSF(p.hWall)}}{${tSF(p.L)}}\\right) = ${thMid}^\\circ`)}</div>
            </div>
          ` : ""}
          <div class="step-box">
            <strong>Step 1 — Torques About Bottom &amp; Wall Force (${tex("F_w")}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{\\text{ladder}} = (${fmtMid(p.L / 2)})(${fmtMid(p.FLadder)})\\cos ${thMid}^\\circ = ${fmtMid(p.tauLadder)}\\text{ N}\\cdot\\text{m}`)}</span>
              ${p.hasPerson ? `<span class="math-line">${tex(`\\tau_{\\text{person}} = (${tSF(p.dPerson)})(${fmtMid(p.FPerson)})\\cos ${thMid}^\\circ = ${fmtMid(p.tauPerson)}\\text{ N}\\cdot\\text{m}`)}</span>` : ""}
              <span class="math-line math-gap">${tex(`F_w = \\frac{${fmtMid(p.tauWall)}\\text{ N}\\cdot\\text{m}}{(${tSF(p.L)}\\text{ m})(\\sin ${thMid}^\\circ)} = ${fmtMid(p.Fw)}\\text{ N} \\approx ${tSF(p.Fw)}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Forces (${tex("F_{\\text{left}} = F_{\\text{right}}, \\ F_{\\text{up}} = F_{\\text{down}}")}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`F_f = F_w = ${fmtMid(p.Ff)}\\text{ N} \\approx ${tSF(p.Ff)}\\text{ N}, \\quad F_N = ${fmtMid(p.FN)}\\text{ N} \\approx ${tSF(p.FN)}\\text{ N}`)}</span>
              ${target === "findMu" ? `<span class="math-line math-gap">${tex(`\\mu_s = \\frac{F_f}{F_N} = \\frac{${fmtMid(p.Ff)}}{${fmtMid(p.FN)}} = ${fmtMid(p.muMin)} \\approx ${tSF(p.muMin)}`)}</span>` : ""}
            </div>
          </div>
          <div class="final-box">${target === "findMu" ? `Minimum &mu;<sub>s</sub> = <strong>${fSF(p.muMin)}</strong>` : `F<sub>w</sub> = <strong>${fSF(p.Fw)} N</strong> &nbsp;|&nbsp; F<sub>f</sub> = <strong>${fSF(p.Ff)} N</strong> &nbsp;|&nbsp; F<sub>N</sub> = <strong>${fSF(p.FN)} N</strong>`}</div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // 5. SEESAWS & OFF-CENTER METRE STICK
    // -------------------------------------------------------------------------
    if (variant === "threePeople") {
      const ask = target === "findR3"
        ? `How far from the pivot on that same side must a <strong>${fSF(p.m3)} kg</strong> person sit to balance the seesaw?`
        : `What must be the mass of a third person sitting <strong>${fSF(p.r3)} m</strong> from the pivot on that same side to balance the seesaw?`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: `threePeople_${target}`,
        prompt: `A seesaw is pivoted at its center. A <strong>${fSF(p.m1)} kg</strong> person sits <strong>${fSF(p.r1)} m</strong> from the pivot on the ${sideA} side. A <strong>${fSF(p.m2)} kg</strong> person sits <strong>${fSF(p.r2)} m</strong> from the pivot on the ${sideB} side. ${ask}`,
        svgQuestion,
        targets: [
          target === "findR3"
            ? { id: "r3", label: "Distance (r₃)", unit: "m", expected: p.r3, sigFigs: SIG_FIGS, hasDirection: false }
            : { id: "m3", label: "Mass (m₃)", unit: "kg", expected: p.m3, sigFigs: SIG_FIGS, hasDirection: false }
        ],
        hints: [
          `Calculate ${tex("\\tau_1 = r_1 m_1 g")} and ${tex("\\tau_2 = r_2 m_2 g")}. Notice Person 2 and Person 3 are on the same side of the pivot, so their torques add together.`,
          `Balance torques (${tex("\\tau_2 + \\tau_3 = \\tau_1 \\implies \\tau_3 = \\tau_1 - \\tau_2")}), then divide by ${target === "findR3" ? tex("m_3 g") : tex("r_3 g")}.`
        ],
        diagnose: (inp) => {
          const val = target === "findR3" ? inp.r3.val : inp.m3.val;
          const added = target === "findR3" ? (p.tau1 + p.tau2) / p.Fg3 : (p.tau1 + p.tau2) / (p.r3 * G);
          if (approxMatch(val, added)) {
            return `Person 2 and Person 3 sit on the <strong>same</strong> side, so ${tex("\\tau_3 = \\tau_1 - \\tau_2")} (you added ${tex("\\tau_1 + \\tau_2")}).`;
          }
          if (target === "findM3" && approxMatch(val, p.Fg3)) {
            return `You entered weight ${tex("F_{g3}")} in N! Divide by ${tex(`g = ${G}\\text{ N/kg}`)} for mass in kg.`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Known Torques:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_1 = (${tSF(p.r1)})(${tSF(p.m1)})(${G}) = ${fmtMid(p.tau1)}\\text{ N}\\cdot\\text{m}, \\quad \\tau_2 = (${tSF(p.r2)})(${tSF(p.m2)})(${G}) = ${fmtMid(p.tau2)}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques &amp; Solve:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_3 = ${fmtMid(p.tau1)} - ${fmtMid(p.tau2)} = ${fmtMid(p.tau3)}\\text{ N}\\cdot\\text{m}`)}</span>
              ${target === "findR3"
                ? `<span class="math-line math-gap">${tex(`r_3 = \\frac{${fmtMid(p.tau3)}}{(${tSF(p.m3)})(${G})} = ${fmtMid(p.r3)}\\text{ m} \\approx ${tSF(p.r3)}\\text{ m}`)}</span>`
                : `<span class="math-line math-gap">${tex(`m_3 = \\frac{${fmtMid(p.tau3)}}{(${tSF(p.r3)})(${G})} = ${fmtMid(p.m3)}\\text{ kg} \\approx ${tSF(p.m3)}\\text{ kg}`)}</span>`}
            </div>
          </div>
          <div class="final-box">${target === "findR3" ? `Distance (<strong>r<sub>3</sub></strong>) = <strong>${fSF(p.r3)} m</strong>` : `Mass (<strong>m<sub>3</sub></strong>) = <strong>${fSF(p.m3)} kg</strong>`}</div>
        `
      };
    }

    // Off-center metre stick
    return {
      type: "numeric",
      sigFigs: SIG_FIGS,
      subtypeKey: "metreStick",
      prompt: `A uniform <strong>${fSF(p.L)} m</strong> beam (metre stick) is balanced on a fulcrum at the <strong>${fSF(p.xPivot)} m</strong> mark when a <strong>${fSF(p.m1)} kg</strong> mass is hung at <strong>${fSF(p.x1)} m</strong> and a <strong>${fSF(p.m2)} kg</strong> mass is hung at <strong>${fSF(p.x2)} m</strong>. Determine the experimental mass of the beam.`,
      svgQuestion,
      targets: [{ id: "mbeam", label: "Beam Mass (m_beam)", unit: "kg", expected: p.mBeam, sigFigs: SIG_FIGS, hasDirection: false }],
      hints: [
        `Measure every lever arm from the <strong>fulcrum (${fSF(p.xPivot)} m)</strong>, not from the 0 m mark! The beam's own center of mass acts at ${tex(`L/2 = ${fmtMid(p.L / 2)}\\text{ m}`)}.`,
        `Calculate ${tex("\\tau_1 = r_1 m_1 g")} and ${tex("\\tau_2 = r_2 m_2 g")}, balance torques (${tex("\\tau_{\\text{beam}} = \\tau_1 - \\tau_2")}), and divide by ${tex("r_{\\text{beam}} g")}.`
      ],
      diagnose: (inp) => {
        const v = inp.mbeam.val;
        if (approxMatch(v, p.FgBeam)) {
          return `You entered the beam's weight (${tex("F_g")}) in Newtons! Divide by ${tex(`g = ${G}\\text{ N/kg}`)} for mass in kg.`;
        }
        const fromZero = (p.m1 * p.x1 - p.m2 * p.x2) / (p.L / 2);
        if (approxMatch(v, Math.abs(fromZero))) {
          return `Measure all lever arms from the <strong>fulcrum (${fSF(p.xPivot)} m)</strong>, not from the 0 m end!`;
        }
        return null;
      },
      solutionHtml: `
        ${headerPanel}
        <div class="step-box">
          <strong>Step 1 — Lever Arms &amp; Known Torques About Fulcrum (${fSF(p.xPivot)} m mark):</strong>
          <div class="math-callout">
            <span class="math-line">${tex(`r_1 = ${fmtMid(p.r1)}\\text{ m}, \\quad r_2 = ${fmtMid(p.r2)}\\text{ m}, \\quad r_{\\text{beam}} = |${fmtMid(p.L / 2)} - ${tSF(p.xPivot)}| = ${fmtMid(p.rBeam)}\\text{ m}`)}</span>
            <span class="math-line">${tex(`\\tau_1 = (${fmtMid(p.r1)})(${tSF(p.m1)})(${G}) = ${fmtMid(p.tau1)}\\text{ N}\\cdot\\text{m}, \\quad \\tau_2 = (${fmtMid(p.r2)})(${tSF(p.m2)})(${G}) = ${fmtMid(p.tau2)}\\text{ N}\\cdot\\text{m}`)}</span>
          </div>
        </div>
        <div class="step-box">
          <strong>Step 2 — Balance Torques &amp; Solve for ${tex("m_{\\text{beam}}")}:</strong>
          <div class="math-callout">
            <span class="math-line">${tex(`\\tau_{\\text{beam}} = ${fmtMid(p.tau1)} - ${fmtMid(p.tau2)} = ${fmtMid(p.tauBeam)}\\text{ N}\\cdot\\text{m}`)}</span>
            <span class="math-line math-gap">${tex(`m_{\\text{beam}} = \\frac{${fmtMid(p.tauBeam)}}{(${fmtMid(p.rBeam)})(${G})} = ${fmtMid(p.mBeam)}\\text{ kg} \\approx ${tSF(p.mBeam)}\\text{ kg}`)}</span>
          </div>
        </div>
        <div class="final-box">Beam Mass (<strong>m<sub>beam</sub></strong>) = <strong>${fSF(p.mBeam)} kg</strong></div>
      `
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "3204-ps08-torque-statics",
    courseCode: "3204",
    course: "Physics 3204",
    testCode: "test4",
    testLabel: "Test 4 (PS 07 & PS 08)",
    setCode: "PS 08",
    practiceSet: "PS 08: Static Equilibrium",
    topics: [
      {
        id: "beams_supports",
        label: "Beams & Bridges (2 Supports / Ropes)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = [
            "ends_findBoth", "ends_findA",
            "inset_findBoth", "inset_findA",
            "twoRopes_findBoth", "twoLoads_findBoth"
          ];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const [variant, target] = chosen.split("_");
          return buildProblem("beams", variant, target);
        }
      },
      {
        id: "beams_angled_cables",
        label: "Beam with 2 Angled Cables",
        targetCount: 2,
        generate: () => buildProblem("beams", "twoAngledCables", "findBothCables")
      },
      {
        id: "cantilevers",
        label: "Cantilevers: Diving Board & Tipping Plank",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const chosen = subtypeKey === "divingBoard" || subtypeKey === "tippingPlank"
            ? subtypeKey
            : PhysicsKit.pickRand(["divingBoard", "tippingPlank"]);
          return buildProblem("cantilevers", chosen, chosen === "divingBoard" ? "findBoth" : "findMaxWalk");
        }
      },
      {
        id: "struts_cables",
        label: "Hinged Struts & Tilted Beams",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = [
            "endCable_findT", "endCable_findT_Fhx", "endCable_findT_FullHinge",
            "partwayCable_findT", "partwayCable_findT_FullHinge",
            "tiltedBeam_findF2", "tiltedBeam_findF2_Fp"
          ];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const idx = chosen.indexOf("_");
          return buildProblem("struts", chosen.slice(0, idx), chosen.slice(idx + 1));
        }
      },
      {
        id: "struts_max_walk",
        label: "Strut: Max Walk Before Rope Breaks",
        targetCount: 2,
        generate: () => buildProblem("struts", "maxWalk", "findMaxWalk")
      },
      {
        id: "ladders_forces_mu",
        label: "Leaning Ladder: Forces (F_w, F_f, F_N) & μ_s",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = [
            "personAngle_findFw_Ff", "personAngle_findMu",
            "personHeight_findFw_Ff", "personHeight_findMu",
            "emptyAngle_findFw_Ff", "emptyHeight_findMu"
          ];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const idx = chosen.indexOf("_");
          return buildProblem("ladders", chosen.slice(0, idx), chosen.slice(idx + 1));
        }
      },
      {
        id: "ladders_climb",
        label: "Leaning Ladder: Max Climb Distance",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const chosen = subtypeKey === "personAngle" || subtypeKey === "personHeight"
            ? subtypeKey
            : PhysicsKit.pickRand(["personAngle", "personHeight"]);
          return buildProblem("ladders", chosen, "findMaxClimb");
        }
      },
      {
        id: "seesaws_multi",
        label: "3-Person Seesaw & Off-Center Metre Stick",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = ["threePeople_findR3", "threePeople_findM3", "metreStick_findBeamMass"];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const [variant, target] = chosen.split("_");
          return buildProblem("seesaws", variant, target);
        }
      }
    ]
  });
})();
