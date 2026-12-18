(function () {
  "use strict";

  const G = 9.81;
  const SIG_FIGS = 2;

  function roundToSF(val, sigFigs = SIG_FIGS) {
    if (!isFinite(val) || val === 0) return 0;
    return Number(Number(val).toPrecision(sigFigs));
  }

  function fmtMid(val) {
    if (!isFinite(val)) return "—";
    if (Math.abs(val) < 1e-12) return "0";
    if (Math.abs(val) < 0.05) return Number(val.toPrecision(4)).toString();
    return Number(val.toFixed(3)).toString();
  }

  function approxMatch(userVal, targetVal, relTol = 0.05) {
    if (isNaN(userVal) || isNaN(targetVal)) return false;
    if (targetVal === 0) return Math.abs(userVal) < 0.05;
    return Math.abs(userVal - targetVal) <= Math.max(0.05, Math.abs(targetVal) * relTol);
  }

  function formatDistStr(rMeters, unit) {
    return unit === "cm"
      ? `${PhysicsKit.formatSigFigs(rMeters * 100, SIG_FIGS)} cm`
      : `${PhysicsKit.formatSigFigs(rMeters, SIG_FIGS)} m`;
  }

  function formatDistTex(rMeters, unit) {
    return unit === "cm"
      ? `${PhysicsKit.texSigFigs(rMeters * 100, SIG_FIGS)}\\text{ cm}`
      : `${PhysicsKit.texSigFigs(rMeters, SIG_FIGS)}\\text{ m}`;
  }

  // =========================================================================
  // PHYSICS SOLVER
  // =========================================================================
  function computeDerived(p) {
    if (p.setup === "basicWrench") {
      if (p.variant === "standing") {
        p.F = p.m * G;
        p.theta = 90;
        p.tau = p.r * p.F;
        p.rMin = p.tauReq / p.F;
      } else {
        const sinT = Math.sin((p.theta * Math.PI) / 180);
        if (p.target === "findTau") p.tau = p.r * p.F * sinT;
        else if (p.target === "findF") p.F = p.tau / (p.r * sinT);
        else p.r = p.tau / (p.F * sinT);
        p.Fperp = p.F * sinT;
      }
    } else if (p.setup === "combiningWrench") {
      const sin1 = Math.sin((p.theta1 * Math.PI) / 180);
      const sin2 = Math.sin((p.theta2 * Math.PI) / 180);
      p.Fperp1 = p.F1 * sin1;
      p.Fperp2 = p.F2 * sin2;
      p.tau1 = p.r1 * p.Fperp1;
      p.tau2 = p.r2 * p.Fperp2;
      p.tauCCW = p.flipped ? p.tau2 : p.tau1;
      p.tauCW = p.flipped ? p.tau1 : p.tau2;
      p.tauNetSigned = p.tauCCW - p.tauCW;
    } else if (p.setup === "equilibrium") {
      if (p.variant === "seesaw") {
        p.Fg1 = p.m1 * G;
        p.tau1 = p.r1 * p.Fg1;
        p.tau2 = p.tau1;
        if (p.target === "findM2") {
          p.Fg2 = p.tau2 / p.r2;
          p.m2 = p.Fg2 / G;
        } else {
          p.Fg2 = p.m2 * G;
          p.r2 = p.tau2 / p.Fg2;
        }
      } else if (p.variant === "seesawAngled") {
        p.Fg1 = p.m1 * G;
        p.tau1 = p.r1 * p.Fg1;
        p.tau2 = p.tau1;
        p.Fg2 = p.tau2 / p.r2;
        p.m2 = p.Fg2 / G;
        const sinT = Math.sin((p.theta * Math.PI) / 180);
        p.FAng = p.tau2 / (p.r2 * sinT);
      } else if (p.variant === "wheelbarrow") {
        if (p.target === "findEffortF") {
          p.FgLoad = p.mLoad * G;
          p.tauLoad = p.rLoad * p.FgLoad;
          p.tauEffort = p.tauLoad;
          p.FEffort = p.tauEffort / p.rEffort;
        } else if (p.target === "findEffortR") {
          p.FgLoad = p.mLoad * G;
          p.tauLoad = p.rLoad * p.FgLoad;
          p.tauEffort = p.tauLoad;
          p.rEffort = p.tauEffort / p.FEffort;
        } else {
          p.tauEffort = p.rEffort * p.FEffort;
          p.tauLoad = p.tauEffort;
          p.FgLoad = p.tauLoad / p.rLoad;
          p.mLoad = p.FgLoad / G;
        }
      } else {
        p.thetaLoad = p.variant === "bicepAngled" ? 90 - p.armAngle : 90;
        const sinLoad = Math.sin((p.thetaLoad * Math.PI) / 180);
        if (p.target === "findEffortF") {
          p.FgLoad = p.mLoad * G;
          p.tauLoad = p.rLoad * p.FgLoad * sinLoad;
          p.tauEffort = p.tauLoad;
          p.FEffort = p.tauEffort / p.rEffort;
        } else {
          p.tauEffort = p.rEffort * p.FEffort;
          p.tauLoad = p.tauEffort;
          p.mLoad = p.tauLoad / (p.rLoad * G * sinLoad);
          p.FgLoad = p.mLoad * G;
        }
      }
    }
    return p;
  }

  // =========================================================================
  // SVG DIAGRAM RENDERER (ported from SimpleTorque.html)
  // =========================================================================
  function drawTorqueSVG(p, isFBD) {
    const W = isFBD ? 460 : 365;
    const H = isFBD ? 295 : 245;
    const flipped = Boolean(p.flipped);
    const X = (x) => (flipped ? W - x : x);
    const anc = (a) => (!flipped || a === "middle" ? a : a === "start" ? "end" : "start");
    const unit = p.unit || "cm";

    function arrow(x1, y1, x2, y2, color, width, dashed = false) {
      const ax1 = X(x1), ax2 = X(x2);
      const dx = ax2 - ax1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 4) return "";
      const hL = Math.min(isFBD ? 9.5 : 8, len * 0.48);
      const hW = Math.min(isFBD ? 5.2 : 4.4, len * 0.30);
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

    function curvedRotArrow(cx, cy, rArc, startDeg, endDeg, labelText, color = "#374151", labelSide = "top") {
      const toRad = (d) => (d * Math.PI) / 180;
      const sRad = toRad(startDeg), eRad = toRad(endDeg);
      const x1 = cx + rArc * Math.cos(sRad), y1 = cy + rArc * Math.sin(sRad);
      const x2 = cx + rArc * Math.cos(eRad), y2 = cy + rArc * Math.sin(eRad);
      const sweepUnflipped = endDeg > startDeg ? 1 : 0;
      const sweep = flipped ? 1 - sweepUnflipped : sweepUnflipped;
      const ux = endDeg > startDeg ? -Math.sin(eRad) : Math.sin(eRad);
      const uy = endDeg > startDeg ? Math.cos(eRad) : -Math.cos(eRad);
      const rx = Math.cos(eRad), ry = Math.sin(eRad);
      const tipX = x2 + 5.5 * ux, tipY = y2 + 5.5 * uy;
      const backX = x2 - 4 * ux, backY = y2 - 4 * uy;
      const w1X = backX + 4.8 * rx, w1Y = backY + 4.8 * ry;
      const w2X = backX - 4.8 * rx, w2Y = backY - 4.8 * ry;
      const ly = labelSide === "top" ? cy - rArc - 7 : cy + rArc + 14;
      return `
        <path d="M ${X(x1).toFixed(1)},${y1.toFixed(1)} A ${rArc},${rArc} 0 0,${sweep} ${X(x2).toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round"/>
        <polygon points="${X(tipX).toFixed(1)},${tipY.toFixed(1)} ${X(w1X).toFixed(1)},${w1Y.toFixed(1)} ${X(w2X).toFixed(1)},${w2Y.toFixed(1)}" fill="${color}"/>
        ${labelText ? `<text x="${X(cx).toFixed(1)}" y="${ly.toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="${color}" text-anchor="middle">${labelText}</text>` : ""}
      `;
    }

    function drawWrench(bx, cy, len) {
      const xEnd = bx + len;
      const hw = isFBD ? 12 : 10;
      const rHead = isFBD ? 26 : 22;
      const rTail = isFBD ? 16 : 13.5;
      let out = "";
      out += `<rect x="${Math.min(X(bx), X(xEnd)).toFixed(1)}" y="${(cy - hw).toFixed(1)}" width="${len.toFixed(1)}" height="${(2 * hw).toFixed(1)}" rx="6" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
      out += `<rect x="${Math.min(X(bx + 28), X(xEnd - 22)).toFixed(1)}" y="${(cy - 4.5).toFixed(1)}" width="${Math.max(20, len - 50).toFixed(1)}" height="9" rx="3" fill="#e2e8f0" stroke="#475569" stroke-width="1.2"/>`;
      out += `<circle cx="${X(bx).toFixed(1)}" cy="${cy.toFixed(1)}" r="${rHead}" fill="#cbd5e1" stroke="#000" stroke-width="2.3"/>`;
      const hexR = isFBD ? 11.5 : 9.5;
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = ((i * 60 + 30) * Math.PI) / 180;
        pts.push(`${X(bx + hexR * Math.cos(a)).toFixed(1)},${(cy + hexR * Math.sin(a)).toFixed(1)}`);
      }
      out += `<polygon points="${pts.join(" ")}" fill="#334155" stroke="#000" stroke-width="1.6"/>`;
      out += `<circle cx="${X(bx).toFixed(1)}" cy="${cy.toFixed(1)}" r="2.4" fill="#fff"/>`;
      out += `<circle cx="${X(xEnd).toFixed(1)}" cy="${cy.toFixed(1)}" r="${rTail}" fill="#cbd5e1" stroke="#000" stroke-width="2.2"/>`;
      out += `<circle cx="${X(xEnd).toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rTail * 0.45).toFixed(1)}" fill="#fff" stroke="#000" stroke-width="1.6"/>`;
      return out;
    }

    function pillDist(x1, x2, y, label, color) {
      const plain = label.replace(/<[^>]+>/g, "");
      const lx = Math.min(X(x1), X(x2)), rx = Math.max(X(x1), X(x2));
      const mx = (lx + rx) / 2;
      const pw = Math.max(52, plain.length * 7.2 + 16);
      let out = "";
      out += `<line x1="${lx.toFixed(1)}" y1="${y}" x2="${rx.toFixed(1)}" y2="${y}" stroke="${color}" stroke-width="1.8"/>`;
      out += `<line x1="${lx.toFixed(1)}" y1="${y - 4}" x2="${lx.toFixed(1)}" y2="${y + 4}" stroke="${color}" stroke-width="1.8"/>`;
      out += `<line x1="${rx.toFixed(1)}" y1="${y - 4}" x2="${rx.toFixed(1)}" y2="${y + 4}" stroke="${color}" stroke-width="1.8"/>`;
      out += `<rect x="${(mx - pw / 2).toFixed(1)}" y="${(y - 10).toFixed(1)}" width="${pw.toFixed(1)}" height="20" rx="10" fill="#fff" stroke="${color}" stroke-width="1.4"/>`;
      out += `<text x="${mx.toFixed(1)}" y="${(y + 4).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="#111" text-anchor="middle">${label}</text>`;
      return out;
    }

    function fLabel(x, y, main, sub, color, align, italic = true) {
      const fSize = isFBD ? 14 : 12.5;
      const subSize = isFBD ? 10 : 9;
      const subHtml = sub ? `<tspan dy="3.5" font-size="${subSize}" font-style="normal">${sub}</tspan>` : "";
      return `<text x="${X(x).toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${fSize}" font-weight="bold" font-style="${italic ? "italic" : "normal"}" fill="${color}" stroke="#ffffff" stroke-width="3.6" paint-order="stroke" stroke-linejoin="round" text-anchor="${anc(align)}">${main}${subHtml}</text>`;
    }

    function rotTauHtml(arrowChar, sub) {
      return `${arrowChar} <tspan font-family="Times New Roman, Georgia, serif" font-style="italic" font-size="13.5">τ</tspan><tspan dy="3" font-size="9.5" font-style="normal">${sub}</tspan>`;
    }

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="width:100%; max-width:${W}px; height:auto; display:block;" xmlns="http://www.w3.org/2000/svg">`;

    if (p.setup === "basicWrench") {
      const bx = isFBD ? 80 : 58;
      const cy = p.variant === "standing" ? (isFBD ? 155 : 138) : (isFBD ? 185 : 165);
      const wLen = isFBD ? 275 : 225;
      const ax = bx + wLen;

      svg += drawWrench(bx, cy, wLen);

      if (p.variant === "standing") {
        const bw = isFBD ? 48 : 42, bh = isFBD ? 34 : 30;
        const topOfWrench = cy - (isFBD ? 12 : 10);
        svg += `<rect x="${(X(ax) - bw / 2).toFixed(1)}" y="${(topOfWrench - bh).toFixed(1)}" width="${bw}" height="${bh}" rx="4" fill="#fde68a" stroke="#000" stroke-width="2"/>`;
        svg += `<text x="${X(ax).toFixed(1)}" y="${(topOfWrench - bh / 2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${PhysicsKit.formatSigFigs(p.m, SIG_FIGS)} kg</text>`;
        const rPill = p.ext === "minLength" && !isFBD ? formatDistStr(p.r, unit) : formatDistStr(p.r, unit);
        svg += pillDist(bx, ax, cy + (isFBD ? 44 : 36), rPill, "#0f172a");

        if (isFBD) {
          const fLen = 76;
          svg += arrow(ax, cy + 12, ax, cy + 12 + fLen, "#000", 2.4);
          svg += fLabel(ax + 10, cy + 12 + fLen - 8, "F", "g", "#000", "start");
          svg += `<text x="${X(ax + 10).toFixed(1)}" y="${(cy + 12 + fLen + 9).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" fill="#333" text-anchor="${anc("start")}">(${fmtMid(p.F)} N)</text>`;
          svg += curvedRotArrow(bx, cy, 38, -110, 10, flipped ? "↺ CCW" : "↻ CW", "#374151", "top");
        }
      } else {
        const rad = (p.theta * Math.PI) / 180;
        const fLen = isFBD ? 100 : 82;
        const ux = -Math.cos(rad), uy = -Math.sin(rad);
        const fx = ax + fLen * ux, fy = cy + fLen * uy;

        if (p.variant !== "perp") {
          svg += `<line x1="${X(ax - 70).toFixed(1)}" y1="${cy}" x2="${X(ax + (p.theta > 90 ? 64 : 18)).toFixed(1)}" y2="${cy}" stroke="#475569" stroke-width="1.5" stroke-dasharray="5,4"/>`;
          const arcR = isFBD ? 32 : 26;
          const arcEndX = ax + arcR * ux, arcEndY = cy + arcR * uy;
          svg += `<path d="M ${X(ax - arcR).toFixed(1)},${cy} A ${arcR},${arcR} 0 0,${flipped ? 0 : 1} ${X(arcEndX).toFixed(1)},${arcEndY.toFixed(1)}" fill="none" stroke="#000" stroke-width="1.4"/>`;
          const midA = Math.PI + rad / 2, lblR = arcR + 14;
          svg += `<text x="${X(ax + lblR * Math.cos(midA)).toFixed(1)}" y="${(cy + lblR * Math.sin(midA) + 4).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${PhysicsKit.formatSigFigs(p.theta, SIG_FIGS)}°</text>`;
        } else {
          svg += `<polyline points="${X(ax - 11)},${cy - 12} ${X(ax - 11)},${cy - 23} ${X(ax)},${cy - 23}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        }

        svg += arrow(ax, cy, fx, fy, "#000", 2.4);
        const fText = p.target === "findF" && !isFBD ? "F = ?" : `${PhysicsKit.formatSigFigs(p.F, SIG_FIGS)} N`;
        svg += `<text x="${X(fx + (ux >= 0 ? 10 : -10)).toFixed(1)}" y="${(fy + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 14 : 13}" font-weight="bold" text-anchor="${anc(ux >= 0 ? "start" : "end")}">${fText}</text>`;
        const rLbl = p.target === "findR" && !isFBD ? `<tspan font-style="italic">r</tspan> = ?` : formatDistStr(p.r, unit);
        svg += pillDist(bx, ax, cy + (isFBD ? 42 : 34), rLbl, "#dc2626");

        if (isFBD) {
          if (p.variant !== "perp") {
            svg += arrow(ax, cy, ax, fy, "#dc2626", 2.2);
            svg += `<line x1="${X(ax).toFixed(1)}" y1="${fy.toFixed(1)}" x2="${X(fx).toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>`;
            svg += fLabel(ax + (ux < 0 ? 9 : -9), (cy + fy) / 2, "F", "⊥", "#dc2626", ux < 0 ? "start" : "end");
          }
          svg += curvedRotArrow(bx, cy, 38, 10, -110, flipped ? "↻ CW" : "↺ CCW", "#1d4ed8", "top");
        }
      }
    } else if (p.setup === "combiningWrench") {
      const bx = isFBD ? 80 : 58, cy = isFBD ? 155 : 126, wLen = isFBD ? 275 : 225;
      svg += drawWrench(bx, cy, wLen);

      const rMax = Math.max(p.r1, p.r2, 0.01);
      let x1 = bx + (0.28 + 0.68 * (p.r1 / rMax)) * wLen;
      let x2 = bx + (0.28 + 0.68 * (p.r2 / rMax)) * wLen;
      if (Math.abs(x1 - x2) < 12 && Math.abs(p.r1 - p.r2) > 0.001) {
        if (p.r1 > p.r2) x2 -= 14;
        else x1 -= 14;
      }

      const rad1 = (p.theta1 * Math.PI) / 180, rad2 = (p.theta2 * Math.PI) / 180;
      const fLen = isFBD ? 84 : 70;
      const u1x = -Math.cos(rad1), u1y = -Math.sin(rad1);
      const f1x = x1 + fLen * u1x, f1y = cy + fLen * u1y;
      svg += arrow(x1, cy, f1x, f1y, "#000", 2.3);
      svg += `<text x="${X(f1x + (u1x >= 0 ? 8 : -8)).toFixed(1)}" y="${(f1y + 4).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 13.5 : 12.5}" font-weight="bold" text-anchor="${anc(u1x >= 0 ? "start" : "end")}">${PhysicsKit.formatSigFigs(p.F1, SIG_FIGS)} N</text>`;

      const u2x = -Math.cos(rad2), u2y = Math.sin(rad2);
      const f2x = x2 + fLen * u2x, f2y = cy + fLen * u2y;
      svg += arrow(x2, cy, f2x, f2y, "#000", 2.3);
      svg += `<text x="${X(f2x + (u2x >= 0 ? 8 : -8)).toFixed(1)}" y="${(f2y + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 13.5 : 12.5}" font-weight="bold" text-anchor="${anc(u2x >= 0 ? "start" : "end")}">${PhysicsKit.formatSigFigs(p.F2, SIG_FIGS)} N</text>`;

      if (p.variant === "angled") {
        const arcR = 22;
        svg += `<path d="M ${X(x1 - arcR).toFixed(1)},${cy} A ${arcR},${arcR} 0 0,${flipped ? 0 : 1} ${X(x1 + arcR * u1x).toFixed(1)},${(cy + arcR * u1y).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(x1 - 26).toFixed(1)}" y="${(cy - 18).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="11.5" font-weight="bold" text-anchor="${anc("end")}">${PhysicsKit.formatSigFigs(p.theta1, SIG_FIGS)}°</text>`;
        svg += `<path d="M ${X(x2 - arcR).toFixed(1)},${cy} A ${arcR},${arcR} 0 0,${flipped ? 1 : 0} ${X(x2 + arcR * u2x).toFixed(1)},${(cy + arcR * u2y).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(x2 - 26).toFixed(1)}" y="${(cy + 26).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="11.5" font-weight="bold" text-anchor="${anc("end")}">${PhysicsKit.formatSigFigs(p.theta2, SIG_FIGS)}°</text>`;
      }

      svg += pillDist(bx, x1, cy - 28, formatDistStr(p.r1, unit), "#dc2626");
      svg += pillDist(bx, x2, cy + 28, formatDistStr(p.r2, unit), "#15803d");

      if (isFBD) {
        if (p.variant === "angled") {
          svg += arrow(x1, cy, x1, f1y, "#dc2626", 1.9, true);
          svg += arrow(x2, cy, x2, f2y, "#15803d", 1.9, true);
        }
        if (Math.abs(p.tauNetSigned) > 1e-6) {
          const netCCW = p.tauNetSigned > 0;
          if (netCCW) svg += curvedRotArrow(bx, cy, 38, flipped ? -105 : 15, flipped ? 15 : -105, "Net: ↺ CCW", "#1d4ed8", "top");
          else svg += curvedRotArrow(bx, cy, 38, flipped ? 15 : -105, flipped ? -105 : 15, "Net: ↻ CW", "#b91c1c", "top");
        }
      }
    } else if (p.variant === "seesaw") {
      const cx = W / 2, plankY = isFBD ? 135 : 122, halfPlank = isFBD ? 182 : 148;
      const rMax = Math.max(p.r1, p.r2, 0.5);
      const x1 = cx - (0.30 + 0.60 * (p.r1 / rMax)) * halfPlank;
      const x2 = cx + (0.30 + 0.60 * (p.r2 / rMax)) * halfPlank;
      const triH = isFBD ? 46 : 40, triW = isFBD ? 32 : 28;

      svg += `<polygon points="${X(cx)},${plankY + 4} ${X(cx - triW)},${plankY + 4 + triH} ${X(cx + triW)},${plankY + 4 + triH}" fill="#94a3b8" stroke="#000" stroke-width="2.2"/>`;
      svg += `<rect x="${(X(cx) - halfPlank).toFixed(1)}" y="${(plankY - 4).toFixed(1)}" width="${(2 * halfPlank).toFixed(1)}" height="8" rx="3" fill="#cbd5e1" stroke="#000" stroke-width="2"/>`;

      const bw = isFBD ? 48 : 42, bh = isFBD ? 38 : 34;
      svg += `<rect x="${(X(x1) - bw / 2).toFixed(1)}" y="${(plankY - 4 - bh).toFixed(1)}" width="${bw}" height="${bh}" rx="3" fill="#fef08a" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(x1).toFixed(1)}" y="${(plankY - 4 - bh / 2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${PhysicsKit.formatSigFigs(p.m1, SIG_FIGS)} kg</text>`;

      const m2Html = p.target === "findM2" && !isFBD
        ? `<tspan font-style="italic">m</tspan><tspan dy="3" font-size="9.5" font-style="normal">2</tspan><tspan dy="-3"> = ?</tspan>`
        : `${PhysicsKit.formatSigFigs(p.m2, SIG_FIGS)} kg`;
      svg += `<rect x="${(X(x2) - bw / 2).toFixed(1)}" y="${(plankY - 4 - bh).toFixed(1)}" width="${bw}" height="${bh}" rx="3" fill="#bfdbfe" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(x2).toFixed(1)}" y="${(plankY - 4 - bh / 2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${m2Html}</text>`;

      const r2Pill = p.target === "findR2" && !isFBD
        ? `<tspan font-style="italic">r</tspan><tspan dy="3" font-size="9" font-style="normal">2</tspan><tspan dy="-3"> = ?</tspan>`
        : formatDistStr(p.r2, unit);
      svg += pillDist(x1, cx, plankY - (isFBD ? 58 : 50), formatDistStr(p.r1, unit), "#dc2626");
      svg += pillDist(cx, x2, plankY - (isFBD ? 58 : 50), r2Pill, "#1d4ed8");

      if (isFBD) {
        svg += arrow(x1, plankY + 4, x1, plankY + 70, "#dc2626", 2.3);
        svg += fLabel(x1 - 9, plankY + 66, "F", "g1", "#dc2626", "end");
        svg += arrow(x2, plankY + 4, x2, plankY + 70, "#1d4ed8", 2.3);
        svg += fLabel(x2 + 9, plankY + 66, "F", "g2", "#1d4ed8", "start");
        const lRot = flipped ? rotTauHtml("↻", "cw") : rotTauHtml("↺", "ccw");
        const rRot = flipped ? rotTauHtml("↺", "ccw") : rotTauHtml("↻", "cw");
        svg += `<text x="${X(x1).toFixed(1)}" y="${(plankY + 92).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#dc2626" text-anchor="middle">${lRot}</text>`;
        svg += `<text x="${X(x2).toFixed(1)}" y="${(plankY + 92).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#1d4ed8" text-anchor="middle">${rRot}</text>`;
      }
    } else if (p.variant === "seesawAngled") {
      const cx = W / 2, plankY = isFBD ? 135 : 122, halfPlank = isFBD ? 170 : 138;
      const rMax = Math.max(p.r1, p.r2, 0.5);
      const x1 = cx - (0.30 + 0.55 * (p.r1 / rMax)) * halfPlank;
      const x2 = cx + (0.28 + 0.50 * (p.r2 / rMax)) * halfPlank;
      const triH = isFBD ? 46 : 40, triW = isFBD ? 32 : 26;

      svg += `<polygon points="${X(cx)},${plankY + 4} ${X(cx - triW)},${plankY + 4 + triH} ${X(cx + triW)},${plankY + 4 + triH}" fill="#94a3b8" stroke="#000" stroke-width="2.2"/>`;
      svg += `<rect x="${(X(cx) - halfPlank).toFixed(1)}" y="${(plankY - 4).toFixed(1)}" width="${(2 * halfPlank).toFixed(1)}" height="8" rx="3" fill="#cbd5e1" stroke="#000" stroke-width="2"/>`;

      const bw = isFBD ? 48 : 42, bh = isFBD ? 38 : 34;
      svg += `<rect x="${(X(x1) - bw / 2).toFixed(1)}" y="${(plankY - 4 - bh).toFixed(1)}" width="${bw}" height="${bh}" rx="3" fill="#fef08a" stroke="#000" stroke-width="2"/>`;
      svg += `<text x="${X(x1).toFixed(1)}" y="${(plankY - 4 - bh / 2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${PhysicsKit.formatSigFigs(p.m1, SIG_FIGS)} kg</text>`;

      if (p.target === "findM2_FAng") {
        const m2DashHtml = !isFBD
          ? `<tspan font-style="italic">m</tspan><tspan dy="3" font-size="9.5" font-style="normal">2</tspan><tspan dy="-3"> = ?</tspan>`
          : `${PhysicsKit.formatSigFigs(p.m2, SIG_FIGS)} kg`;
        svg += `<rect x="${(X(x2) - bw / 2).toFixed(1)}" y="${(plankY - 4 - bh).toFixed(1)}" width="${bw}" height="${bh}" rx="3" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.6" stroke-dasharray="4,3"/>`;
        svg += `<text x="${X(x2).toFixed(1)}" y="${(plankY - 4 - bh / 2 + 5).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" fill="#1d4ed8" text-anchor="middle">${m2DashHtml}</text>`;
      }

      const yB = plankY + 4, rad = (p.theta * Math.PI) / 180, fLen = isFBD ? 66 : 56;
      const cosR = Math.cos(rad), sinR = Math.sin(rad);
      const fx = x2 + fLen * cosR, fy = yB + fLen * sinR;
      svg += arrow(x2, yB, fx, fy, "#1d4ed8", 2.4);
      const fAngLbl = !isFBD
        ? `<tspan font-style="italic">F</tspan> = ?`
        : `${PhysicsKit.formatSigFigs(p.FAng, SIG_FIGS)} N`;
      svg += `<text x="${X(fx + (cosR >= 0 ? 6 : -6)).toFixed(1)}" y="${(fy + 13).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="${isFBD ? 13.5 : 12.5}" font-weight="bold" fill="#1d4ed8" text-anchor="${anc(cosR >= 0 ? "start" : "end")}">${fAngLbl}</text>`;

      const arcR = isFBD ? 26 : 22;
      svg += `<path d="M ${X(x2 + arcR).toFixed(1)},${yB} A ${arcR},${arcR} 0 0,${flipped ? 0 : 1} ${X(x2 + arcR * cosR).toFixed(1)},${(yB + arcR * sinR).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
      svg += `<text x="${X(x2 + (arcR + 16) * Math.cos(rad / 2)).toFixed(1)}" y="${(yB + (arcR + 16) * Math.sin(rad / 2) + 4).toFixed(1)}" font-family="Times New Roman, serif" font-size="12" font-weight="bold" text-anchor="middle">${PhysicsKit.formatSigFigs(p.theta, SIG_FIGS)}°</text>`;

      svg += pillDist(x1, cx, plankY - (isFBD ? 58 : 50), formatDistStr(p.r1, unit), "#dc2626");
      svg += pillDist(cx, x2, plankY - (isFBD ? 58 : 50), formatDistStr(p.r2, unit), "#1d4ed8");

      if (isFBD) {
        svg += arrow(x1, yB, x1, yB + 64, "#dc2626", 2.3);
        svg += fLabel(x1 - 9, yB + 60, "F", "g1", "#dc2626", "end");
        svg += arrow(x2, yB, x2, fy, "#dc2626", 2.1);
        svg += `<line x1="${X(x2).toFixed(1)}" y1="${fy.toFixed(1)}" x2="${X(fx).toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="4,3"/>`;
        svg += fLabel(x2 + (cosR >= 0 ? -8 : 8), (yB + fy) / 2 + 4, "F", "⊥", "#dc2626", cosR >= 0 ? "end" : "start");
        const lRot = flipped ? rotTauHtml("↻", "cw") : rotTauHtml("↺", "ccw");
        const rRot = flipped ? rotTauHtml("↺", "ccw") : rotTauHtml("↻", "cw");
        svg += `<text x="${X(x1).toFixed(1)}" y="${(yB + 88).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#dc2626" text-anchor="middle">${lRot}</text>`;
        svg += `<text x="${X(x2).toFixed(1)}" y="${(yB + 88).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#1d4ed8" text-anchor="middle">${rRot}</text>`;
      }
    } else if (p.variant === "wheelbarrow") {
      const fx = isFBD ? 360 : 295, fy = isFBD ? 185 : 158;
      const handleX = isFBD ? 70 : 52, handleY = isFBD ? 120 : 102;
      const loadX = fx - (fx - handleX) * Math.min(0.62, Math.max(0.28, p.rLoad / Math.max(p.rEffort, p.rLoad + 0.1)));

      svg += `<polygon points="${X(handleX + 55)},${handleY} ${X(fx + 10)},${handleY} ${X(fx - 20)},${handleY + 48} ${X(handleX + 90)},${handleY + 48}" fill="#b91c1c" stroke="#000" stroke-width="2"/>`;
      svg += `<path d="M ${X(handleX + 62).toFixed(1)},${handleY} Q ${X(loadX).toFixed(1)},${handleY - 26} ${X(fx - 2).toFixed(1)},${handleY} Z" fill="#92400e" stroke="#000" stroke-width="1.6"/>`;
      svg += `<line x1="${X(handleX)}" y1="${handleY}" x2="${X(fx)}" y2="${fy}" stroke="#7f1d1d" stroke-width="5.5" stroke-linecap="round"/>`;
      svg += `<polyline points="${X(handleX + 62)},${handleY + 25} ${X(handleX + 55)},${fy + 25} ${X(handleX + 70)},${fy + 25}" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/>`;
      const rWheel = isFBD ? 30 : 25;
      svg += `<circle cx="${X(fx)}" cy="${fy}" r="${rWheel}" fill="#475569" stroke="#000" stroke-width="2.2"/>`;
      svg += `<circle cx="${X(fx)}" cy="${fy}" r="${rWheel * 0.48}" fill="#eab308" stroke="#000" stroke-width="1.6"/>`;
      svg += `<circle cx="${X(fx)}" cy="${fy}" r="4" fill="#000"/>`;

      const effTop = handleY - (isFBD ? 64 : 54);
      svg += arrow(handleX, handleY - 4, handleX, effTop, "#15803d", 3.0);
      svg += `<text x="${X(handleX).toFixed(1)}" y="${(effTop - 9).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#15803d" text-anchor="${anc("start")}">${p.target === "findEffortF" && !isFBD ? "Effort = ?" : `Effort (${PhysicsKit.formatSigFigs(p.FEffort, SIG_FIGS)} N)`}</text>`;
      svg += arrow(loadX, handleY + 12, loadX, handleY + (isFBD ? 72 : 58), "#dc2626", 3.0);
      svg += `<text x="${X(loadX).toFixed(1)}" y="${(handleY + 6).toFixed(1)}" font-family="Arial, sans-serif" font-size="11.5" font-weight="700" fill="#fff" text-anchor="middle">${p.target === "findLoadM" && !isFBD ? "Load = ?" : `Load (${PhysicsKit.formatSigFigs(p.mLoad, SIG_FIGS)} kg)`}</text>`;
      svg += arrow(fx, fy + rWheel + 30, fx, fy + 6, "#1e3a8a", 2.6);
      svg += `<text x="${X(fx).toFixed(1)}" y="${(fy + rWheel + 42).toFixed(1)}" font-family="Arial, sans-serif" font-size="11.5" font-weight="700" fill="#1e3a8a" text-anchor="middle">Fulcrum</text>`;
      svg += pillDist(loadX, fx, fy + (isFBD ? 52 : 44), formatDistStr(p.rLoad, unit), "#dc2626");
      const rEffPill = p.target === "findEffortR" && !isFBD
        ? `<tspan font-style="italic">r</tspan><tspan dy="3" font-size="8.5" font-style="normal">effort</tspan><tspan dy="-3"> = ?</tspan>`
        : formatDistStr(p.rEffort, unit);
      svg += pillDist(handleX, fx, fy + (isFBD ? 78 : 68), rEffPill, "#15803d");
    } else {
      // Bicep Curl
      const ex = isFBD ? 120 : 95, ey = isFBD ? 205 : 178, armL = isFBD ? 215 : 178;
      const angRad = (p.armAngle * Math.PI) / 180, cosA = Math.cos(angRad), sinA = Math.sin(angRad);
      const ux = cosA, uy = -sinA, nx = -sinA, ny = -cosA;
      const hx = ex + armL * ux, hy = ey + armL * uy;
      const effX = ex + armL * 0.30 * ux, effY = ey + armL * 0.30 * uy;
      const shX = ex - 38, shY = ey - 135;

      svg += `<line x1="${X(shX)}" y1="${shY}" x2="${X(ex)}" y2="${ey}" stroke="#e5d3b3" stroke-width="26" stroke-linecap="round"/>`;
      svg += `<line x1="${X(shX)}" y1="${shY}" x2="${X(ex)}" y2="${ey}" stroke="#a88b68" stroke-width="2" stroke-linecap="round"/>`;
      svg += `<path d="M ${X(shX + 10)},${shY + 25} Q ${X(ex + 32)},${ey - 65} ${X(effX).toFixed(1)},${effY.toFixed(1)} Q ${X(ex - 6)},${ey - 50} ${X(shX + 10)},${shY + 25} Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1.6"/>`;
      svg += `<line x1="${X(ex)}" y1="${ey}" x2="${X(hx).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#e5d3b3" stroke-width="18" stroke-linecap="round"/>`;
      svg += `<line x1="${X(ex)}" y1="${ey}" x2="${X(hx).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#78350f" stroke-width="2" stroke-linecap="round"/>`;

      const rDB = isFBD ? 26 : 21;
      svg += `<circle cx="${X(hx).toFixed(1)}" cy="${hy.toFixed(1)}" r="${rDB}" fill="#64748b" stroke="#000" stroke-width="2.2"/>`;
      svg += `<circle cx="${X(hx).toFixed(1)}" cy="${hy.toFixed(1)}" r="${(rDB * 0.48).toFixed(1)}" fill="#94a3b8" stroke="#000" stroke-width="1.4"/>`;
      svg += `<text x="${X(hx).toFixed(1)}" y="${(hy + 4).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">${p.target === "findLoadM" && !isFBD ? "?" : `${PhysicsKit.formatSigFigs(p.mLoad, SIG_FIGS)} kg`}</text>`;

      svg += arrow(ex, ey + 48, ex, ey + 11, "#1e3a8a", 3.0);
      svg += `<text x="${X(ex).toFixed(1)}" y="${(ey + 62).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#1e3a8a" text-anchor="middle">Fulcrum</text>`;

      const effArrowLen = isFBD ? 66 : 54, eTipX = effX + effArrowLen * nx, eTipY = effY + effArrowLen * ny;
      svg += arrow(effX, effY, eTipX, eTipY, "#15803d", 3.0);
      svg += `<text x="${X(eTipX + 8).toFixed(1)}" y="${(eTipY - 4).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#15803d" text-anchor="${anc("start")}">${p.target === "findEffortF" && !isFBD ? "Effort = ?" : `Effort (${PhysicsKit.formatSigFigs(p.FEffort, SIG_FIGS)} N)`}</text>`;

      const lArrowLen = isFBD ? 64 : 52;
      svg += arrow(hx, hy + 8, hx, hy + 8 + lArrowLen, "#dc2626", 3.0);
      svg += `<text x="${X(hx + 12).toFixed(1)}" y="${(hy + 12 + lArrowLen * 0.55).toFixed(1)}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#dc2626" text-anchor="${anc("start")}">Load</text>`;

      if (p.variant === "bicepAngled") {
        svg += `<line x1="${X(ex)}" y1="${ey}" x2="${X(ex + armL * 0.55)}" y2="${ey}" stroke="#475569" stroke-width="1.4" stroke-dasharray="5,4"/>`;
        const arcR = 36;
        svg += `<path d="M ${X(ex + arcR)},${ey} A ${arcR},${arcR} 0 0,${flipped ? 1 : 0} ${X(ex + arcR * cosA).toFixed(1)},${(ey - arcR * sinA).toFixed(1)}" fill="none" stroke="#000" stroke-width="1.3"/>`;
        svg += `<text x="${X(ex + 52).toFixed(1)}" y="${(ey - 8).toFixed(1)}" font-family="Times New Roman, serif" font-size="12.5" font-weight="bold" text-anchor="${anc("start")}">${PhysicsKit.formatSigFigs(p.armAngle, SIG_FIGS)}°</text>`;
        if (isFBD) {
          const lArcR = 26;
          svg += `<path d="M ${X(hx).toFixed(1)},${(hy + lArcR).toFixed(1)} A ${lArcR},${lArcR} 0 0,${flipped ? 0 : 1} ${X(hx - lArcR * cosA).toFixed(1)},${(hy + lArcR * sinA).toFixed(1)}" fill="none" stroke="#dc2626" stroke-width="1.4"/>`;
          svg += `<text x="${X(hx - 24).toFixed(1)}" y="${(hy + 38).toFixed(1)}" font-family="Times New Roman, serif" font-size="12" font-weight="bold" fill="#dc2626" text-anchor="${anc("end")}">${PhysicsKit.formatSigFigs(p.thetaLoad, SIG_FIGS)}°</text>`;
        }
      }

      svg += `<text x="${X((ex + effX) / 2).toFixed(1)}" y="${(ey + 24).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#15803d" text-anchor="middle"><tspan font-style="italic">r</tspan><tspan dy="3" font-size="8.5" font-style="normal">eff</tspan><tspan dy="-3"> = ${formatDistStr(p.rEffort, unit)}</tspan></text>`;
      svg += `<text x="${X((ex + hx) / 2 + 24).toFixed(1)}" y="${(ey + 40).toFixed(1)}" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#dc2626" text-anchor="middle"><tspan font-style="italic">r</tspan><tspan dy="3" font-size="8.5" font-style="normal">load</tspan><tspan dy="-3"> = ${formatDistStr(p.rLoad, unit)}</tspan></text>`;
    }

    svg += `</svg>`;
    return svg;
  }

  // =========================================================================
  // GIVEN TABLE HTML BUILDER
  // =========================================================================
  function buildGivenPanelHtml(p) {
    const unit = p.unit;
    const fSF = (v) => PhysicsKit.formatSigFigs(v, SIG_FIGS);
    let label = "Given &amp; Identified Quantities";
    let body = "";

    if (p.setup === "basicWrench") {
      if (p.variant === "standing") {
        body = `<table class="data-table">
          <tr><td>Worker Mass (m):</td><td>${fSF(p.m)} kg</td></tr>
          <tr><td>Wrench Length (r):</td><td>${formatDistStr(p.r, unit)}${unit === "cm" ? ` (= ${fmtMid(p.r)} m)` : ""}</td></tr>
          <tr><td>Angle (&theta;):</td><td>90&deg; (vertical weight)</td></tr>
          <tr><td>Grav. Field (g):</td><td>${G} N/kg</td></tr>
          ${p.ext === "minLength" ? `<tr><td>Required Torque (&tau;<sub>req</sub>):</td><td>${fSF(p.tauReq)} N&middot;m</td></tr>` : ""}
        </table>`;
      } else {
        body = `<table class="data-table">
          ${p.target !== "findR" ? `<tr><td>Lever Arm (r):</td><td>${formatDistStr(p.r, unit)}${unit === "cm" ? ` (= ${fmtMid(p.r)} m)` : ""}</td></tr>` : ""}
          ${p.target !== "findF" ? `<tr><td>Applied Force (F):</td><td>${fSF(p.F)} N</td></tr>` : ""}
          ${p.target !== "findTau" ? `<tr><td>Required Torque (&tau;):</td><td>${fSF(p.tau)} N&middot;m</td></tr>` : ""}
          <tr><td>Angle (&theta;):</td><td>${p.variant === "perp" ? "90&deg; (perpendicular)" : `${fSF(p.theta)}&deg;`}</td></tr>
        </table>`;
      }
    } else if (p.setup === "combiningWrench") {
      label = "Torque-Gathering Table";
      const dir1 = p.flipped ? "CW (↻)" : "CCW (↺)";
      const dir2 = p.flipped ? "CCW (↺)" : "CW (↻)";
      body = `
        <table class="gather-table">
          <thead><tr><th></th><th>Force 1 (${dir1})</th><th>Force 2 (${dir2})</th></tr></thead>
          <tbody>
            <tr><td>Lever Arm (r)</td><td>${formatDistStr(p.r1, unit)}${unit === "cm" ? `<br>(${fmtMid(p.r1)} m)` : ""}</td><td>${formatDistStr(p.r2, unit)}${unit === "cm" ? `<br>(${fmtMid(p.r2)} m)` : ""}</td></tr>
            <tr><td>Force (F)</td><td>${fSF(p.F1)} N</td><td>${fSF(p.F2)} N</td></tr>
            <tr><td>Angle (&theta;)</td><td>${fSF(p.theta1)}&deg;</td><td>${fSF(p.theta2)}&deg;</td></tr>
            <tr><td>Torque (&tau;)</td><td>${fmtMid(p.tau1)} N&middot;m</td><td>${fmtMid(p.tau2)} N&middot;m</td></tr>
          </tbody>
        </table>
        <div class="gather-meta">Sign Convention: <strong>CCW (↺) = +</strong> &nbsp;&bull;&nbsp; <strong>CW (↻) = &minus;</strong></div>
      `;
    } else if (p.variant === "seesaw") {
      body = `<table class="data-table">
        <tr><td>Person 1 Mass (m<sub>1</sub>):</td><td>${fSF(p.m1)} kg</td></tr>
        <tr><td>Person 1 Dist. (r<sub>1</sub>):</td><td>${formatDistStr(p.r1, unit)}</td></tr>
        <tr><td>Person 2 Mass (m<sub>2</sub>):</td><td>${p.target === "findM2" ? "?" : `${fSF(p.m2)} kg`}</td></tr>
        <tr><td>Person 2 Dist. (r<sub>2</sub>):</td><td>${p.target === "findR2" ? "?" : formatDistStr(p.r2, unit)}</td></tr>
        <tr><td>Grav. Field (g):</td><td>${G} N/kg</td></tr>
      </table>`;
    } else if (p.variant === "seesawAngled") {
      body = `<table class="data-table">
        <tr><td>Mass 1 (m<sub>1</sub>):</td><td>${fSF(p.m1)} kg</td></tr>
        <tr><td>Lever Arm 1 (r<sub>1</sub>):</td><td>${formatDistStr(p.r1, unit)}</td></tr>
        <tr><td>Lever Arm 2 (r<sub>2</sub>):</td><td>${formatDistStr(p.r2, unit)}</td></tr>
        <tr><td>Force Angle (&theta;):</td><td>${fSF(p.theta)}&deg;</td></tr>
        <tr><td>Grav. Field (g):</td><td>${G} N/kg</td></tr>
      </table>`;
    } else if (p.variant === "wheelbarrow") {
      body = `<table class="data-table">
        <tr><td>Load Mass (m<sub>load</sub>):</td><td>${p.target === "findLoadM" ? "?" : `${fSF(p.mLoad)} kg`}</td></tr>
        <tr><td>Load Dist. (r<sub>load</sub>):</td><td>${formatDistStr(p.rLoad, unit)}${unit === "cm" ? ` (= ${fmtMid(p.rLoad)} m)` : ""}</td></tr>
        <tr><td>Effort Force (F<sub>effort</sub>):</td><td>${p.target === "findEffortF" ? "?" : `${fSF(p.FEffort)} N`}</td></tr>
        <tr><td>Handle Dist. (r<sub>effort</sub>):</td><td>${p.target === "findEffortR" ? "?" : `${formatDistStr(p.rEffort, unit)}${unit === "cm" ? ` (= ${fmtMid(p.rEffort)} m)` : ""}`}</td></tr>
        <tr><td>Grav. Field (g):</td><td>${G} N/kg</td></tr>
      </table>`;
    } else {
      body = `<table class="data-table">
        <tr><td>Bicep Dist. (r<sub>effort</sub>):</td><td>${formatDistStr(p.rEffort, unit)}${unit === "cm" ? ` (= ${fmtMid(p.rEffort)} m)` : ""}</td></tr>
        <tr><td>Load Dist. (r<sub>load</sub>):</td><td>${formatDistStr(p.rLoad, unit)}${unit === "cm" ? ` (= ${fmtMid(p.rLoad)} m)` : ""}</td></tr>
        <tr><td>Dumbbell Mass (m<sub>load</sub>):</td><td>${p.target === "findLoadM" ? "?" : `${fSF(p.mLoad)} kg`}</td></tr>
        <tr><td>Bicep Force (F<sub>effort</sub>):</td><td>${p.target === "findEffortF" ? "?" : `${fSF(p.FEffort)} N`}</td></tr>
        <tr><td>Load Angle (&theta;<sub>load</sub>):</td><td>${fSF(p.thetaLoad)}&deg;</td></tr>
        <tr><td>Grav. Field (g):</td><td>${G} N/kg</td></tr>
      </table>`;
    }

    return `
      <div class="diagram-summary-row">
        <div class="panel">
          <div class="panel-label">Torque &amp; Force Diagram</div>
          <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawTorqueSVG(p, true)}</div>
        </div>
        <div class="panel">
          <div class="panel-label">${label}</div>
          <div style="display:flex; flex-direction:column; flex-grow:1;">${body}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // PROBLEM GENERATOR
  // =========================================================================
  function buildProblem(setup, variant, target, ext = "none") {
    const tex = (s) => PhysicsKit.tex(s);
    const fSF = (v) => PhysicsKit.formatSigFigs(v, SIG_FIGS);
    const tSF = (v) => PhysicsKit.texSigFigs(v, SIG_FIGS);
    const sf = (v) => roundToSF(v, SIG_FIGS);

    const p = {
      setup,
      variant,
      target,
      ext,
      flipped: Math.random() < 0.5,
      unit: (setup === "equilibrium" && (variant === "seesaw" || variant === "seesawAngled")) || (setup === "basicWrench" && variant === "standing")
        ? "m"
        : "cm"
    };

    if (setup === "basicWrench") {
      if (variant === "standing") {
        p.m = sf(PhysicsKit.randBetween(48, 92));
        p.r = sf(PhysicsKit.randBetween(0.65, 1.45));
        p.theta = 90;
        const rawTau = p.r * p.m * G;
        p.tauReq = sf(rawTau * PhysicsKit.randBetween(1.22, 1.55));
      } else {
        p.r = sf(PhysicsKit.randBetween(0.18, 0.56));
        p.theta = variant === "perp" ? 90 : variant === "angledIn" ? sf(PhysicsKit.randBetween(28, 72)) : sf(PhysicsKit.randBetween(108, 145));
        if (target === "findTau") {
          p.F = sf(PhysicsKit.randBetween(18, 85));
        } else if (target === "findF") {
          p.tau = sf(PhysicsKit.randBetween(15, 220));
        } else {
          p.F = sf(PhysicsKit.randBetween(25, 95));
          const trueR = sf(PhysicsKit.randBetween(0.18, 0.58));
          p.tau = sf(trueR * p.F * Math.sin((p.theta * Math.PI) / 180));
        }
      }
    } else if (setup === "combiningWrench") {
      p.r1 = sf(PhysicsKit.randBetween(0.24, 0.42));
      p.r2 = sf(PhysicsKit.randBetween(0.09, p.r1 - 0.08));
      p.F1 = sf(PhysicsKit.randBetween(16, 48));
      p.F2 = sf(PhysicsKit.randBetween(22, 68));
      if (variant === "perp") {
        p.theta1 = 90;
        p.theta2 = 90;
      } else {
        p.theta1 = sf(PhysicsKit.randBetween(38, 78));
        p.theta2 = sf(PhysicsKit.randBetween(108, 142));
      }
      const diff = Math.abs(p.r1 * p.F1 * Math.sin((p.theta1 * Math.PI) / 180) - p.r2 * p.F2 * Math.sin((p.theta2 * Math.PI) / 180));
      if (diff < 1.0) p.F1 = sf(p.F1 + 8);
    } else if (variant === "seesaw") {
      p.m1 = sf(PhysicsKit.randBetween(22, 55));
      p.r1 = sf(PhysicsKit.randBetween(1.1, 2.4));
      if (target === "findM2") {
        p.r2 = sf(PhysicsKit.randBetween(0.65, 1.9));
      } else {
        p.m2 = sf(PhysicsKit.randBetween(35, 80));
        if (Math.abs(p.m1 - p.m2) < 5) p.m2 = sf(p.m2 + 12);
      }
    } else if (variant === "seesawAngled") {
      p.m1 = sf(PhysicsKit.randBetween(4.0, 14.0));
      p.r1 = sf(PhysicsKit.randBetween(0.9, 2.4));
      p.r2 = sf(PhysicsKit.randBetween(1.1, 2.8));
      p.theta = sf(PhysicsKit.randBetween(25, 65));
    } else if (variant === "wheelbarrow") {
      p.rLoad = sf(PhysicsKit.randBetween(0.38, 0.64));
      if (target === "findEffortF") {
        p.mLoad = sf(PhysicsKit.randBetween(45, 98));
        p.rEffort = sf(PhysicsKit.randBetween(1.15, 1.55));
      } else if (target === "findEffortR") {
        p.mLoad = sf(PhysicsKit.randBetween(55, 98));
        p.FEffort = sf(PhysicsKit.randBetween(220, 420));
      } else {
        p.rEffort = sf(PhysicsKit.randBetween(1.15, 1.55));
        p.FEffort = sf(PhysicsKit.randBetween(200, 400));
      }
    } else {
      // bicepHoriz / bicepAngled
      p.rEffort = sf(PhysicsKit.randBetween(4.2, 6.4) / 100);
      p.rLoad = sf(PhysicsKit.randBetween(0.32, 0.42));
      p.armAngle = variant === "bicepAngled" ? sf(PhysicsKit.randBetween(25, 48)) : 0;
      if (target === "findEffortF") p.mLoad = sf(PhysicsKit.randBetween(6, 22));
      else p.FEffort = sf(PhysicsKit.randBetween(350, 950));
    }

    computeDerived(p);
    const svgQuestion = drawTorqueSVG(p, false);
    const headerPanel = buildGivenPanelHtml(p);

    // -------------------------------------------------------------------------
    // SETUP 1: BASIC WRENCH
    // -------------------------------------------------------------------------
    if (setup === "basicWrench") {
      if (variant === "standing") {
        const subtypeKey = ext === "minLength" ? "standing_minLength" : "standing_maxTau";
        const mTex = tSF(p.m), fMid = fmtMid(p.F), rMid = fmtMid(p.r);
        const tauMid = fmtMid(p.tau), tauTex = tSF(p.tau), tauStr = fSF(p.tau);

        if (ext === "minLength") {
          const reqTex = tSF(p.tauReq), rMinMid = fmtMid(p.rMin), rMinTex = tSF(p.rMin), rMinStr = fSF(p.rMin);
          return {
            type: "numeric",
            sigFigs: SIG_FIGS,
            subtypeKey,
            prompt: `A worker has a mass of <strong>${fSF(p.m)} kg</strong> and stands at the end of a <strong>${formatDistStr(p.r, p.unit)}</strong> wrench. (a) What is the maximum torque they can generate? (b) If the bolt requires <strong>${fSF(p.tauReq)} N·m</strong> of torque to loosen, how long does the wrench need to be?`,
            svgQuestion,
            targets: [
              { id: "tau", label: "(a) Max Torque (τ)", unit: "N·m", expected: p.tau, sigFigs: SIG_FIGS, hasDirection: false },
              { id: "rmin", label: "(b) Wrench Length (r)", unit: "m", expected: p.rMin, sigFigs: SIG_FIGS, hasDirection: false }
            ],
            hints: [
              `The worker's downward force is their weight: ${tex("F_g = mg")}. For maximum torque, force is perpendicular (${tex("\\theta = 90^\\circ")}), so ${tex("\\tau = r F_g")}.`,
              `For part (b), rearrange ${tex("\\tau_{\\text{req}} = r_{\\text{min}} F_g")} to solve ${tex("r_{\\text{min}} = \\frac{\\tau_{\\text{req}}}{F_g}")}.`
            ],
            diagnose: (inp) => {
              if (approxMatch(inp.tau.val, p.r * p.m)) {
                return `In part (a), remember to multiply mass by ${tex(`g = ${G}\\text{ N/kg}`)} to get force (${tex("F_g = mg")}) first!`;
              }
              if (approxMatch(inp.rmin.val, p.tauReq / p.m)) {
                return `In part (b), divide ${tex("\\tau_{\\text{req}}")} by weight ${tex("F_g = mg")}, not mass ${tex("m")}!`;
              }
              if (approxMatch(inp.rmin.val, p.rMin * 100)) {
                return `Part (b) asks for length in <strong>metres (m)</strong>, not centimetres.`;
              }
              return null;
            },
            solutionHtml: `
              ${headerPanel}
              <div class="part-heading">Part (a) — Maximum Torque Generated</div>
              <div class="step-box">
                <strong>Calculate Force of Gravity &amp; Torque (${tex("\\tau = r F_g")}):</strong>
                <div class="math-callout">
                  <span class="math-line">${tex(`F_g = mg = (${mTex}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${fMid}\\text{ N}`)}</span>
                  <span class="math-line math-gap">${tex(`\\tau = r F_g = (${rMid}\\text{ m})(${fMid}\\text{ N}) = ${tauMid}\\text{ N}\\cdot\\text{m} \\approx ${tauTex}\\text{ N}\\cdot\\text{m}`)}</span>
                </div>
              </div>
              <div class="final-box">Maximum Torque (<strong>&tau;</strong>) = <strong>${tauStr} N&middot;m</strong></div>
              <div class="extension-divider"></div>
              <div class="part-heading">Part (b) — Minimum Wrench Length Required</div>
              <div class="step-box">
                <strong>Rearrange ${tex("\\tau = r F_g")} to solve for ${tex("r")}:</strong>
                <div class="math-callout">
                  <span class="math-line">${tex(`r = \\frac{\\tau_{\\text{req}}}{F_g} = \\frac{${reqTex}\\text{ N}\\cdot\\text{m}}{${fMid}\\text{ N}} = ${rMinMid}\\text{ m} \\approx ${rMinTex}\\text{ m}`)}</span>
                </div>
              </div>
              <div class="final-box">Required Wrench Length (<strong>r</strong>) = <strong>${rMinStr} m</strong></div>
            `
          };
        }

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey,
          prompt: `A worker has a mass of <strong>${fSF(p.m)} kg</strong> and stands at the end of a <strong>${formatDistStr(p.r, p.unit)}</strong> wrench. What is the maximum torque they can generate?`,
          svgQuestion,
          targets: [
            { id: "tau", label: "Max Torque (τ)", unit: "N·m", expected: p.tau, sigFigs: SIG_FIGS, hasDirection: false }
          ],
          hints: [
            `Standing on the wrench applies a downward gravitational force ${tex("F_g = mg")} perpendicular to the horizontal wrench.`,
            `Calculate ${tex(`F_g = (${fSF(p.m)}\\text{ kg})(${G}\\text{ N/kg})`)}, then multiply by ${tex(`r = ${rMid}\\text{ m}`)}.`
          ],
          diagnose: (inp) => {
            if (approxMatch(inp.tau.val, p.r * p.m)) {
              return `You multiplied ${tex("r \\times m")}! Multiply mass by ${tex(`g = ${G}\\text{ N/kg}`)} first to get weight ${tex("F_g")}.`;
            }
            if (approxMatch(inp.tau.val, p.F)) {
              return `You found weight ${tex("F_g = mg")}. Now multiply by lever arm ${tex(`r = ${rMid}\\text{ m}`)}!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Calculate Maximum Torque (${tex("\\tau = r F_g")}):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`F_g = mg = (${mTex}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${fMid}\\text{ N}`)}</span>
                <span class="math-line math-gap">${tex(`\\tau = r F_g = (${rMid}\\text{ m})(${fMid}\\text{ N}) = ${tauMid}\\text{ N}\\cdot\\text{m} \\approx ${tauTex}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="final-box">Maximum Torque (<strong>&tau;</strong>) = <strong>${tauStr} N&middot;m</strong></div>
          `
        };
      }

      // Standard basicWrench (perp, angledIn, angledOut)
      const isPerp = variant === "perp";
      const thStr = `${fSF(p.theta)}°`;
      const rMid = fmtMid(p.r), fTex = tSF(p.F), fMid = fmtMid(p.F);
      const tauTex = tSF(p.tau), tauMid = fmtMid(p.tau), thTex = tSF(p.theta);
      const subtypeKey = `${variant}_${target}`;

      if (target === "findTau") {
        const prompt = isPerp
          ? `A mechanic applies a force of <strong>${fSF(p.F)} N</strong> perpendicular to the handle of a wrench at a distance of <strong>${formatDistStr(p.r, p.unit)}</strong> from the bolt. What is the torque produced?`
          : variant === "angledIn"
            ? `A mechanic applies a <strong>${fSF(p.F)} N</strong> force at an angle of <strong>${thStr}</strong> to the handle of a wrench at a distance of <strong>${formatDistStr(p.r, p.unit)}</strong> from the bolt. What is the torque produced?`
            : `A mechanic applies a <strong>${fSF(p.F)} N</strong> force at an angle of <strong>${thStr}</strong> to the handle of a wrench (pointing away from the bolt) at a distance of <strong>${formatDistStr(p.r, p.unit)}</strong> from the bolt. What is the torque produced?`;

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey,
          prompt,
          svgQuestion,
          targets: [{ id: "tau", label: "Torque (τ)", unit: "N·m", expected: p.tau, sigFigs: SIG_FIGS, hasDirection: false }],
          hints: [
            `Convert the lever arm distance from cm to metres first (${tex(`${formatDistTex(p.r, "cm")} = ${rMid}\\text{ m}`)}).`,
            isPerp
              ? `Use ${tex("\\tau = r F_\\perp")} with ${tex(`r = ${rMid}\\text{ m}`)} and ${tex(`F = ${fSF(p.F)}\\text{ N}`)}.`
              : `Use ${tex("\\tau = r F\\sin\\theta")} so you only use the perpendicular component of the force.`
          ],
          diagnose: (inp) => {
            const v = inp.tau.val;
            if (approxMatch(v, p.tau * 100)) {
              return `Check your distance unit! You used <strong>cm</strong> instead of converting to <strong>metres</strong> (${tex("r = \\text{cm} / 100")}).`;
            }
            if (!isPerp && approxMatch(v, p.r * p.F * Math.abs(Math.cos((p.theta * Math.PI) / 180)))) {
              return `It looks like you used ${tex("\\cos\\theta")} instead of ${tex("\\sin\\theta")}! Only the perpendicular component (${tex("F\\sin\\theta")}) creates torque.`;
            }
            if (!isPerp && approxMatch(v, p.r * p.F)) {
              return `Remember the angle! Multiply by ${tex(`\\sin ${thTex}^\\circ`)} using ${tex("\\tau = r F\\sin\\theta")}.`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Convert Distance to Metres:</strong>
              <div class="math-callout"><span class="math-line">${tex(`r = ${formatDistTex(p.r, "cm")} = ${rMid}\\text{ m}`)}</span></div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Calculate Torque (${tex(isPerp ? "\\tau = r F_\\perp" : "\\tau = r F\\sin\\theta")}):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(isPerp
                  ? `\\tau = (${rMid}\\text{ m})(${fTex}\\text{ N}) = ${tauMid}\\text{ N}\\cdot\\text{m} \\approx ${tauTex}\\text{ N}\\cdot\\text{m}`
                  : `\\tau = (${rMid}\\text{ m})(${fTex}\\text{ N})(\\sin ${thTex}^\\circ) = ${tauMid}\\text{ N}\\cdot\\text{m} \\approx ${tauTex}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="final-box">Torque (<strong>&tau;</strong>) = <strong>${fSF(p.tau)} N&middot;m</strong></div>
          `
        };
      }

      if (target === "findF") {
        const prompt = isPerp
          ? `A bolt requires a torque of <strong>${fSF(p.tau)} N·m</strong> to loosen. If a wrench is <strong>${formatDistStr(p.r, p.unit)}</strong> long, how much force is needed when applied perpendicular to the wrench?`
          : `A bolt requires a torque of <strong>${fSF(p.tau)} N·m</strong> to loosen. If a wrench is <strong>${formatDistStr(p.r, p.unit)}</strong> long, how much force is needed when applied at an angle of <strong>${thStr}</strong> to the wrench?`;

        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey,
          prompt,
          svgQuestion,
          targets: [{ id: "f", label: "Applied Force (F)", unit: "N", expected: p.F, sigFigs: SIG_FIGS, hasDirection: false }],
          hints: [
            `Convert ${formatDistStr(p.r, p.unit)} to metres (${tex(`${rMid}\\text{ m}`)}) so units match ${tex("\\text{N}\\cdot\\text{m}")}.`,
            isPerp
              ? `Rearrange ${tex("\\tau = r F_\\perp")} to solve ${tex("F_\\perp = \\frac{\\tau}{r}")}.`
              : `Rearrange ${tex("\\tau = r F\\sin\\theta")} to solve ${tex("F = \\frac{\\tau}{r\\sin\\theta}")}.`
          ],
          diagnose: (inp) => {
            const v = inp.f.val;
            if (approxMatch(v, p.F / 100)) {
              return `Check your distance unit! Convert <strong>cm</strong> to <strong>metres</strong> (${tex("r = \\text{cm} / 100")}) before dividing.`;
            }
            if (!isPerp && approxMatch(v, p.tau / p.r)) {
              return `You found ${tex("F_\\perp = \\tau / r")}, but the force is applied at ${thStr}! Divide by ${tex(`\\sin ${thTex}^\\circ`)} as well: ${tex("F = \\frac{\\tau}{r\\sin\\theta}")}.`;
            }
            if (!isPerp && approxMatch(v, p.tau / (p.r * Math.abs(Math.cos((p.theta * Math.PI) / 180))))) {
              return `It looks like you used ${tex("\\cos\\theta")} instead of ${tex("\\sin\\theta")}!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Convert Distance to Metres:</strong>
              <div class="math-callout"><span class="math-line">${tex(`r = ${formatDistTex(p.r, "cm")} = ${rMid}\\text{ m}`)}</span></div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Solve for Applied Force:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(isPerp ? "F_\\perp = \\frac{\\tau}{r}" : "F = \\frac{\\tau}{r\\sin\\theta}")}</span>
                <span class="math-line math-gap">${tex(isPerp
                  ? `F_\\perp = \\frac{${tauTex}\\text{ N}\\cdot\\text{m}}{${rMid}\\text{ m}} = ${fMid}\\text{ N} \\approx ${fTex}\\text{ N}`
                  : `F = \\frac{${tauTex}\\text{ N}\\cdot\\text{m}}{(${rMid}\\text{ m})(\\sin ${thTex}^\\circ)} = ${fMid}\\text{ N} \\approx ${fTex}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">Applied Force (<strong>${isPerp ? "F<sub>&perp;</sub>" : "F"}</strong>) = <strong>${fSF(p.F)} N</strong></div>
          `
        };
      }

      // target === "findR"
      const prompt = isPerp
        ? `A bolt requires a torque of <strong>${fSF(p.tau)} N·m</strong> to loosen. If a mechanic applies a perpendicular force of <strong>${fSF(p.F)} N</strong>, how far from the bolt (in metres) must the force be applied?`
        : `A bolt requires a torque of <strong>${fSF(p.tau)} N·m</strong> to loosen. If a mechanic applies a force of <strong>${fSF(p.F)} N</strong> at an angle of <strong>${thStr}</strong> to the wrench, how far from the bolt (in metres) must the force be applied?`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey,
        prompt,
        svgQuestion,
        targets: [{ id: "r", label: "Lever Arm (r)", unit: "m", expected: p.r, sigFigs: SIG_FIGS, hasDirection: false }],
        hints: [
          `Because torque is in ${tex("\\text{N}\\cdot\\text{m}")} and force is in ${tex("\\text{N}")}, solving ${tex("r")} gives metres directly.`,
          isPerp
            ? `Rearrange ${tex("\\tau = r F_\\perp")} to solve ${tex("r = \\frac{\\tau}{F_\\perp}")}.`
            : `Rearrange ${tex("\\tau = r F\\sin\\theta")} to solve ${tex("r = \\frac{\\tau}{F\\sin\\theta}")}.`
        ],
        diagnose: (inp) => {
          const v = inp.r.val;
          if (approxMatch(v, p.r * 100)) {
            return `You entered the distance in <strong>cm</strong>! This box expects <strong>metres (m)</strong> (${tex("r = \\text{cm} / 100")}).`;
          }
          if (!isPerp && approxMatch(v, p.tau / p.F)) {
            return `Remember the angle ${thStr}: include ${tex(`\\sin ${thTex}^\\circ`)} in the denominator (${tex("r = \\frac{\\tau}{F\\sin\\theta}")}).`;
          }
          if (!isPerp && approxMatch(v, p.tau / (p.F * Math.abs(Math.cos((p.theta * Math.PI) / 180))))) {
            return `It looks like you used ${tex("\\cos\\theta")} instead of ${tex("\\sin\\theta")}!`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Solve for Lever Arm Distance (${tex("r")}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(isPerp ? "r = \\frac{\\tau}{F_\\perp}" : "r = \\frac{\\tau}{F\\sin\\theta}")}</span>
              <span class="math-line math-gap">${tex(isPerp
                ? `r = \\frac{${tauTex}\\text{ N}\\cdot\\text{m}}{${fTex}\\text{ N}} = ${rMid}\\text{ m} \\approx ${tSF(p.r)}\\text{ m}`
                : `r = \\frac{${tauTex}\\text{ N}\\cdot\\text{m}}{(${fTex}\\text{ N})(\\sin ${thTex}^\\circ)} = ${rMid}\\text{ m} \\approx ${tSF(p.r)}\\text{ m}`)}</span>
            </div>
          </div>
          <div class="final-box">Lever Arm (<strong>r</strong>) = <strong>${fSF(p.r)} m</strong> (${fSF(p.r * 100)} cm)</div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // SETUP 2: COMBINING TORQUES
    // -------------------------------------------------------------------------
    if (setup === "combiningWrench") {
      const isAngled = variant === "angled";
      const dir1 = p.flipped ? "clockwise" : "counterclockwise";
      const dir2 = p.flipped ? "counterclockwise" : "clockwise";
      const rCCW = p.flipped ? p.r2 : p.r1, fCCW = p.flipped ? p.F2 : p.F1, thCCW = p.flipped ? p.theta2 : p.theta1;
      const rCW = p.flipped ? p.r1 : p.r2, fCW = p.flipped ? p.F1 : p.F2, thCW = p.flipped ? p.theta1 : p.theta2;
      const ccwMid = fmtMid(p.tauCCW), cwMid = fmtMid(p.tauCW);
      const netVal = p.tauNetSigned, netAbs = Math.abs(netVal);
      const netSign = netVal >= 0 ? "+" : "-";
      const expDir = netVal >= 0 ? "CCW (↺)" : "CW (↻)";
      const netMid = fmtMid(netAbs), netTex = tSF(netAbs), netStr = fSF(netAbs);

      const prompt = isAngled
        ? `Two angled forces act on the same wrench: a <strong>${fSF(p.F1)} N</strong> force at <strong>${fSF(p.theta1)}°</strong> at <strong>${formatDistStr(p.r1, p.unit)}</strong> from the bolt (${dir1}), and a <strong>${fSF(p.F2)} N</strong> force at <strong>${fSF(p.theta2)}°</strong> at <strong>${formatDistStr(p.r2, p.unit)}</strong> from the bolt (${dir2}). Find the net torque (magnitude and direction) on the bolt.`
        : `Two perpendicular forces act on the same wrench: a <strong>${fSF(p.F1)} N</strong> force at <strong>${formatDistStr(p.r1, p.unit)}</strong> from the bolt (${dir1}), and a <strong>${fSF(p.F2)} N</strong> force at <strong>${formatDistStr(p.r2, p.unit)}</strong> from the bolt (${dir2}). Find the net torque (magnitude and direction) on the bolt.`;

      const exprCCW = isAngled
        ? `\\tau_{ccw} = r F\\sin\\theta = (${fmtMid(rCCW)}\\text{ m})(${tSF(fCCW)}\\text{ N})(\\sin ${tSF(thCCW)}^\\circ) = ${ccwMid}\\text{ N}\\cdot\\text{m}`
        : `\\tau_{ccw} = r F_\\perp = (${fmtMid(rCCW)}\\text{ m})(${tSF(fCCW)}\\text{ N}) = ${ccwMid}\\text{ N}\\cdot\\text{m}`;
      const exprCW = isAngled
        ? `\\tau_{cw} = r F\\sin\\theta = (${fmtMid(rCW)}\\text{ m})(${tSF(fCW)}\\text{ N})(\\sin ${tSF(thCW)}^\\circ) = ${cwMid}\\text{ N}\\cdot\\text{m}`
        : `\\tau_{cw} = r F_\\perp = (${fmtMid(rCW)}\\text{ m})(${tSF(fCW)}\\text{ N}) = ${cwMid}\\text{ N}\\cdot\\text{m}`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: variant,
        prompt,
        svgQuestion,
        targets: [
          {
            id: "taunet",
            label: "Net Torque (Στ)",
            unit: "N·m",
            expected: netAbs,
            sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["CCW (↺)", "CW (↻)"],
            expectedDir: expDir
          }
        ],
        hints: [
          `Convert both lever arms from cm to m, then compute ${tex("\\tau_{ccw}")} and ${tex("\\tau_{cw}")} separately.`,
          `Because the two torques oppose each other (${tex("\\text{CCW} = +")}, ${tex("\\text{CW} = -")}), subtract the smaller torque from the larger one: ${tex("\\Sigma\\tau = \\tau_{\\text{larger}} - \\tau_{\\text{smaller}}")}.`
        ],
        diagnose: (inp) => {
          const v = inp.taunet.val, dir = inp.taunet.dir;
          if (approxMatch(v, netAbs, 0.04) && dir !== expDir) {
            return `Your magnitude is right, but check which torque is larger: ${tex(`\\tau_{ccw} = ${ccwMid}`)} vs. ${tex(`\\tau_{cw} = ${cwMid}`)}. The net rotation is <strong>${expDir}</strong>.`;
          }
          if (approxMatch(v, p.tauCCW + p.tauCW)) {
            return `It looks like you <strong>added</strong> ${tex("\\tau_1 + \\tau_2")}! Because one force twists CCW and the other twists CW, subtract their magnitudes.`;
          }
          if (approxMatch(v, netAbs * 100)) {
            return `Check your distance units! Convert <strong>cm</strong> to <strong>metres</strong> (${tex("r = \\text{cm} / 100")}).`;
          }
          if (isAngled && approxMatch(v, Math.abs(p.r1 * p.F1 * Math.abs(Math.cos((p.theta1 * Math.PI) / 180)) - p.r2 * p.F2 * Math.abs(Math.cos((p.theta2 * Math.PI) / 180))))) {
            return `Check your trig function: use ${tex("\\sin\\theta")} (not ${tex("\\cos\\theta")}) to find the perpendicular component of each force.`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Calculate Counterclockwise (↺) and Clockwise (↻) Torques:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(exprCCW)}</span>
              <span class="math-line math-gap">${tex(exprCW)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Combine Using Vector Sign Convention (CCW = +, CW = −):</strong>
            <div class="math-callout">
              <span class="math-line">${tex("\\Sigma\\vec{\\tau} = \\vec{\\tau}_{ccw} + \\vec{\\tau}_{cw}")}</span>
              <span class="math-line math-gap">${tex(`\\Sigma\\vec{\\tau} = (+${ccwMid}\\text{ N}\\cdot\\text{m}) + (-${cwMid}\\text{ N}\\cdot\\text{m}) = ${netSign}${netMid}\\text{ N}\\cdot\\text{m} \\approx ${netSign}${netTex}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="final-box">Net Torque (<strong>&Sigma;&tau;&#8407;</strong>) = <strong>${netStr} N&middot;m ${expDir}</strong></div>
        `
      };
    }

    // -------------------------------------------------------------------------
    // SETUP 3: ROTATIONAL EQUILIBRIUM
    // -------------------------------------------------------------------------
    if (variant === "seesaw") {
      const leftSide = p.flipped ? "right" : "left";
      const rightSide = p.flipped ? "left" : "right";
      const leftDir = p.flipped ? "cw" : "ccw";
      const rightDir = p.flipped ? "ccw" : "cw";
      const knownMid = fmtMid(p.tau1);
      const subtypeKey = `seesaw_${target}`;

      const prompt = target === "findM2"
        ? `A <strong>${fSF(p.m1)} kg</strong> person sits on the ${leftSide} side of a balanced seesaw at a distance of <strong>${formatDistStr(p.r1, p.unit)}</strong> from the pivot. What is the mass of a second person sitting <strong>${formatDistStr(p.r2, p.unit)}</strong> from the pivot on the ${rightSide} side?`
        : `A <strong>${fSF(p.m1)} kg</strong> person sits on the ${leftSide} side of a balanced seesaw at a distance of <strong>${formatDistStr(p.r1, p.unit)}</strong> from the pivot. How far from the pivot on the ${rightSide} side must a <strong>${fSF(p.m2)} kg</strong> person sit to balance the seesaw?`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey,
        prompt,
        svgQuestion,
        targets: [
          target === "findM2"
            ? { id: "m2", label: "Mass of Person 2 (m₂)", unit: "kg", expected: p.m2, sigFigs: SIG_FIGS, hasDirection: false }
            : { id: "r2", label: "Distance (r₂)", unit: "m", expected: p.r2, sigFigs: SIG_FIGS, hasDirection: false }
        ],
        hints: [
          `For rotational equilibrium, opposing torques must balance: ${tex("\\tau_{ccw} = \\tau_{cw}")}.`,
          target === "findM2"
            ? `Calculate the known torque ${tex(`\\tau_${leftDir} = r_1 m_1 g`)}, set ${tex(`\\tau_${rightDir} = \\tau_${leftDir}`)}, and solve ${tex(`m_2 = \\frac{\\tau_${rightDir}}{r_2 g}`)}.`
            : `Calculate ${tex(`\\tau_${leftDir} = r_1 m_1 g`)}, set ${tex(`\\tau_${rightDir} = \\tau_${leftDir}`)}, and solve ${tex(`r_2 = \\frac{\\tau_${rightDir}}{m_2 g}`)}.`
        ],
        diagnose: (inp) => {
          if (target === "findM2") {
            const v = inp.m2.val;
            if (approxMatch(v, p.Fg2)) {
              return `You found weight ${tex(`F_{g2} = ${fmtMid(p.Fg2)}\\text{ N}`)} instead of mass! Divide by ${tex(`g = ${G}\\text{ N/kg}`)} to get kg.`;
            }
            if (approxMatch(v, (p.m1 * p.r2) / p.r1)) {
              return `Check your lever equation: ${tex("m_1 r_1 = m_2 r_2")}, so ${tex("m_2 = m_1 r_1 / r_2")} (you inverted ${tex("r_1 / r_2")}).`;
            }
          } else {
            const v = inp.r2.val;
            if (approxMatch(v, (p.m2 * p.r1) / p.m1)) {
              return `Check your lever equation: ${tex("m_1 r_1 = m_2 r_2")}, so ${tex("r_2 = m_1 r_1 / m_2")} (you swapped ${tex("m_1")} and ${tex("m_2")}).`;
            }
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Find the Known Torque (${leftDir.toUpperCase()}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{${leftDir}} = r_1 F_{g1} = (${fmtMid(p.r1)}\\text{ m})(${tSF(p.m1)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${knownMid}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Opposite Torque (${tex(`\\tau_{${rightDir}} = \\tau_{${leftDir}}`)}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{${rightDir}} = ${knownMid}\\text{ N}\\cdot\\text{m}`)}</span>
              ${target === "findM2"
                ? `<span class="math-line math-gap">${tex(`m_2 = \\frac{\\tau_{${rightDir}}}{r_2 g} = \\frac{${knownMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.r2)}\\text{ m})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)} = ${fmtMid(p.m2)}\\text{ kg} \\approx ${tSF(p.m2)}\\text{ kg}`)}</span>`
                : `<span class="math-line math-gap">${tex(`r_2 = \\frac{\\tau_{${rightDir}}}{m_2 g} = \\frac{${knownMid}\\text{ N}\\cdot\\text{m}}{(${tSF(p.m2)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)} = ${fmtMid(p.r2)}\\text{ m} \\approx ${tSF(p.r2)}\\text{ m}`)}</span>`}
            </div>
          </div>
          <div class="final-box">${target === "findM2" ? `Mass of Person 2 (<strong>m<sub>2</sub></strong>) = <strong>${fSF(p.m2)} kg</strong>` : `Distance from Pivot (<strong>r<sub>2</sub></strong>) = <strong>${fSF(p.r2)} m</strong>`}</div>
        `
      };
    }

    if (variant === "seesawAngled") {
      const leftDir = p.flipped ? "cw" : "ccw";
      const rightDir = p.flipped ? "ccw" : "cw";
      const knownMid = fmtMid(p.tau1);
      const subtypeKey = `seesawAngled_${target}`;

      if (target === "findM2_FAng") {
        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey,
          prompt: `A <strong>${fSF(p.m1)} kg</strong> mass rests on a massless beam at <strong>${formatDistStr(p.r1, p.unit)}</strong> from the pivot point. (a) What mass must be placed <strong>${formatDistStr(p.r2, p.unit)}</strong> from the pivot on the opposite side to balance the beam? (b) Instead of placing a mass there, a force is applied at that same point at an angle of <strong>${fSF(p.theta)}°</strong> to the beam. What force magnitude keeps the beam balanced?`,
          svgQuestion,
          targets: [
            { id: "m2", label: "(a) Balancing Mass (m₂)", unit: "kg", expected: p.m2, sigFigs: SIG_FIGS, hasDirection: false },
            { id: "fang", label: "(b) Angled Force (F)", unit: "N", expected: p.FAng, sigFigs: SIG_FIGS, hasDirection: false }
          ],
          hints: [
            `Part (a): Balance torques (${tex("\\tau_{ccw} = \\tau_{cw}")}) with ${tex(`\\tau_${leftDir} = r_1 m_1 g`)} and solve ${tex(`m_2 = \\frac{\\tau_${rightDir}}{r_2 g}`)}.`,
            `Part (b): You need the exact same balancing torque (${tex(`${knownMid}\\text{ N}\\cdot\\text{m}`)}), so use ${tex(`\\tau_${rightDir} = r_2 F\\sin ${tSF(p.theta)}^\\circ`)} to solve for ${tex("F")}.`
          ],
          diagnose: (inp) => {
            if (approxMatch(inp.m2.val, p.Fg2)) {
              return `In part (a), you entered weight ${tex("F_{g2}")} in N! Divide by ${tex(`g = ${G}\\text{ N/kg}`)} for mass in kg.`;
            }
            if (approxMatch(inp.fang.val, p.Fg2)) {
              return `In part (b), you found ${tex("F_\\perp = \\tau / r_2")}, but the force is at ${fSF(p.theta)}°! Divide by ${tex(`\\sin ${tSF(p.theta)}^\\circ`)}.`;
            }
            if (approxMatch(inp.fang.val, p.tau2 / (p.r2 * Math.cos((p.theta * Math.PI) / 180)))) {
              return `In part (b), use ${tex("\\sin\\theta")} (not ${tex("\\cos\\theta")}) because ${fSF(p.theta)}° is measured from the beam!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="part-heading">Part (a) — Balancing Mass</div>
            <div class="step-box">
              <strong>Balance Torques (${tex(`\\tau_{${rightDir}} = \\tau_{${leftDir}}`)}):</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{${leftDir}} = r_1 m_1 g = (${fmtMid(p.r1)}\\text{ m})(${tSF(p.m1)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${knownMid}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line math-gap">${tex(`m_2 = \\frac{\\tau_{${rightDir}}}{r_2 g} = \\frac{${knownMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.r2)}\\text{ m})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)} = ${fmtMid(p.m2)}\\text{ kg} \\approx ${tSF(p.m2)}\\text{ kg}`)}</span>
              </div>
            </div>
            <div class="final-box">Balancing Mass (<strong>m<sub>2</sub></strong>) = <strong>${fSF(p.m2)} kg</strong></div>
            <div class="extension-divider"></div>
            <div class="part-heading">Part (b) — Angled Force Needed</div>
            <div class="step-box">
              <strong>Solve ${tex(`\\tau_{${rightDir}} = r_2 F\\sin\\theta`)} for ${tex("F")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`F = \\frac{\\tau_{${rightDir}}}{r_2\\sin\\theta} = \\frac{${knownMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.r2)}\\text{ m})(\\sin ${tSF(p.theta)}^\\circ)} = ${fmtMid(p.FAng)}\\text{ N} \\approx ${tSF(p.FAng)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">Applied Force Needed (<strong>F</strong>) = <strong>${fSF(p.FAng)} N</strong></div>
          `
        };
      }

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey,
        prompt: `A <strong>${fSF(p.m1)} kg</strong> mass rests on a massless beam at <strong>${formatDistStr(p.r1, p.unit)}</strong> from the pivot point. A force is applied at <strong>${formatDistStr(p.r2, p.unit)}</strong> from the pivot on the opposite side at an angle of <strong>${fSF(p.theta)}°</strong> to the beam. What is the magnitude of the force needed to keep the beam balanced?`,
        svgQuestion,
        targets: [
          { id: "fang", label: "Applied Force (F)", unit: "N", expected: p.FAng, sigFigs: SIG_FIGS, hasDirection: false }
        ],
        hints: [
          `Find the known torque ${tex(`\\tau_${leftDir} = r_1 m_1 g`)}.`,
          `Set ${tex(`\\tau_${rightDir} = \\tau_${leftDir}`)}, then solve ${tex(`F = \\frac{\\tau_${rightDir}}{r_2\\sin ${tSF(p.theta)}^\\circ}`)}.`
        ],
        diagnose: (inp) => {
          const v = inp.fang.val;
          if (approxMatch(v, p.Fg2)) {
            return `You found ${tex("F_\\perp = \\tau / r_2")}, but the force is applied at ${fSF(p.theta)}°! Divide by ${tex(`\\sin ${tSF(p.theta)}^\\circ`)}.`;
          }
          if (approxMatch(v, p.tau2 / (p.r2 * Math.cos((p.theta * Math.PI) / 180)))) {
            return `Use ${tex("\\sin\\theta")} (not ${tex("\\cos\\theta")}) since ${fSF(p.theta)}° is measured from the beam!`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Calculate Known Torque (${leftDir.toUpperCase()}):</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{${leftDir}} = r_1 m_1 g = (${fmtMid(p.r1)}\\text{ m})(${tSF(p.m1)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${knownMid}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques &amp; Solve for ${tex("F")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`F = \\frac{\\tau_{${rightDir}}}{r_2\\sin\\theta} = \\frac{${knownMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.r2)}\\text{ m})(\\sin ${tSF(p.theta)}^\\circ)} = ${fmtMid(p.FAng)}\\text{ N} \\approx ${tSF(p.FAng)}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="final-box">Applied Force Needed (<strong>F</strong>) = <strong>${fSF(p.FAng)} N</strong></div>
        `
      };
    }

    if (variant === "wheelbarrow") {
      const subtypeKey = `wheelbarrow_${target}`;

      if (target === "findEffortF") {
        const tauMid = fmtMid(p.tauLoad);
        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey,
          prompt: `A wheelbarrow is used to carry <strong>${fSF(p.mLoad)} kg</strong> of soil. The centre of the load is <strong>${formatDistStr(p.rLoad, p.unit)}</strong> from the wheel (fulcrum). If the handles are <strong>${formatDistStr(p.rEffort, p.unit)}</strong> from the fulcrum, what upward effort force is needed to hold the load level?`,
          svgQuestion,
          targets: [{ id: "feff", label: "Effort Force (F_effort)", unit: "N", expected: p.FEffort, sigFigs: SIG_FIGS, hasDirection: false }],
          hints: [
            `Convert both distances to metres (${tex(`${fmtMid(p.rLoad)}\\text{ m}`)} and ${tex(`${fmtMid(p.rEffort)}\\text{ m}`)}), and find the load's downward weight ${tex("F_g = mg")}.`,
            `Set ${tex("\\tau_{\\text{effort}} = \\tau_{\\text{load}}")}: ${tex("r_{\\text{effort}} F_{\\text{effort}} = r_{\\text{load}} m_{\\text{load}} g")}.`
          ],
          diagnose: (inp) => {
            const v = inp.feff.val;
            if (approxMatch(v, p.FEffort / G)) {
              return `Remember to multiply load mass by ${tex(`g = ${G}\\text{ N/kg}`)} to get load force ${tex("F_g")}!`;
            }
            if (approxMatch(v, p.FgLoad)) {
              return `You calculated the load's weight (${tex("F_g")}). Because the handles are further from the fulcrum than the load, you get a mechanical advantage—balance the torques!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Calculate Load Torque:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{load}} = r_{\\text{load}} m_{\\text{load}} g = (${fmtMid(p.rLoad)}\\text{ m})(${tSF(p.mLoad)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${tauMid}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Balance Torques &amp; Solve for ${tex("F_{\\text{effort}}")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{effort}} = \\tau_{\\text{load}} = ${tauMid}\\text{ N}\\cdot\\text{m}`)}</span>
                <span class="math-line math-gap">${tex(`F_{\\text{effort}} = \\frac{\\tau_{\\text{effort}}}{r_{\\text{effort}}} = \\frac{${tauMid}\\text{ N}\\cdot\\text{m}}{${fmtMid(p.rEffort)}\\text{ m}} = ${fmtMid(p.FEffort)}\\text{ N} \\approx ${tSF(p.FEffort)}\\text{ N}`)}</span>
              </div>
            </div>
            <div class="final-box">Effort Force (<strong>F<sub>effort</sub></strong>) = <strong>${fSF(p.FEffort)} N</strong></div>
          `
        };
      }

      if (target === "findEffortR") {
        const tauMid = fmtMid(p.tauLoad);
        return {
          type: "numeric",
          sigFigs: SIG_FIGS,
          subtypeKey,
          prompt: `A wheelbarrow is used to carry <strong>${fSF(p.mLoad)} kg</strong> of soil. The centre of the load is <strong>${formatDistStr(p.rLoad, p.unit)}</strong> from the fulcrum. If an upward effort force of <strong>${fSF(p.FEffort)} N</strong> balances the load, how far (in metres) is the handle from the fulcrum?`,
          svgQuestion,
          targets: [{ id: "reff", label: "Handle Distance (r_effort)", unit: "m", expected: p.rEffort, sigFigs: SIG_FIGS, hasDirection: false }],
          hints: [
            `Convert ${formatDistStr(p.rLoad, p.unit)} to metres (${tex(`${fmtMid(p.rLoad)}\\text{ m}`)}) and compute ${tex("\\tau_{\\text{load}} = r_{\\text{load}} m_{\\text{load}} g")}.`,
            `Set ${tex("\\tau_{\\text{effort}} = \\tau_{\\text{load}}")}, then solve ${tex("r_{\\text{effort}} = \\frac{\\tau_{\\text{effort}}}{F_{\\text{effort}}}")}.`
          ],
          diagnose: (inp) => {
            const v = inp.reff.val;
            if (approxMatch(v, p.rEffort * 100)) {
              return `You entered the distance in <strong>cm</strong>! Convert to <strong>metres (m)</strong> (${tex("\\text{cm} / 100")}).`;
            }
            if (approxMatch(v, p.rEffort / G)) {
              return `Remember to multiply load mass by ${tex(`g = ${G}\\text{ N/kg}`)} to get load force ${tex("F_g")}!`;
            }
            return null;
          },
          solutionHtml: `
            ${headerPanel}
            <div class="step-box">
              <strong>Step 1 — Calculate Load Torque:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`\\tau_{\\text{load}} = r_{\\text{load}} m_{\\text{load}} g = (${fmtMid(p.rLoad)}\\text{ m})(${tSF(p.mLoad)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${tauMid}\\text{ N}\\cdot\\text{m}`)}</span>
              </div>
            </div>
            <div class="step-box">
              <strong>Step 2 — Balance Torques &amp; Solve for ${tex("r_{\\text{effort}}")}:</strong>
              <div class="math-callout">
                <span class="math-line">${tex(`r_{\\text{effort}} = \\frac{\\tau_{\\text{effort}}}{F_{\\text{effort}}} = \\frac{${tauMid}\\text{ N}\\cdot\\text{m}}{${tSF(p.FEffort)}\\text{ N}} = ${fmtMid(p.rEffort)}\\text{ m} \\approx ${tSF(p.rEffort)}\\text{ m}`)}</span>
              </div>
            </div>
            <div class="final-box">Handle Distance (<strong>r<sub>effort</sub></strong>) = <strong>${fSF(p.rEffort)} m</strong> (${fSF(p.rEffort * 100)} cm)</div>
          `
        };
      }

      // target === "findLoadM"
      const tauMid = fmtMid(p.tauEffort);
      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey,
        prompt: `A wheelbarrow has its load centred <strong>${formatDistStr(p.rLoad, p.unit)}</strong> from the fulcrum and its handles <strong>${formatDistStr(p.rEffort, p.unit)}</strong> from the fulcrum. If an upward effort force of <strong>${fSF(p.FEffort)} N</strong> balances the load, what is the mass of the load?`,
        svgQuestion,
        targets: [{ id: "mload", label: "Load Mass (m_load)", unit: "kg", expected: p.mLoad, sigFigs: SIG_FIGS, hasDirection: false }],
        hints: [
          `Convert both distances to metres (${tex(`${fmtMid(p.rLoad)}\\text{ m}`)} and ${tex(`${fmtMid(p.rEffort)}\\text{ m}`)}) and compute ${tex("\\tau_{\\text{effort}} = r_{\\text{effort}} F_{\\text{effort}}")}.`,
          `Set ${tex("\\tau_{\\text{load}} = \\tau_{\\text{effort}}")}, then solve ${tex("m_{\\text{load}} = \\frac{\\tau_{\\text{load}}}{r_{\\text{load}} g}")}.`
        ],
        diagnose: (inp) => {
          const v = inp.mload.val;
          if (approxMatch(v, p.FgLoad)) {
            return `You found load force ${tex(`F_g = ${fmtMid(p.FgLoad)}\\text{ N}`)}! Divide by ${tex(`g = ${G}\\text{ N/kg}`)} to get mass in kg.`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Calculate Effort Torque:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`\\tau_{\\text{effort}} = r_{\\text{effort}} F_{\\text{effort}} = (${fmtMid(p.rEffort)}\\text{ m})(${tSF(p.FEffort)}\\text{ N}) = ${tauMid}\\text{ N}\\cdot\\text{m}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques &amp; Solve for ${tex("m_{\\text{load}}")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`m_{\\text{load}} = \\frac{\\tau_{\\text{load}}}{r_{\\text{load}} g} = \\frac{${tauMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.rLoad)}\\text{ m})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)} = ${fmtMid(p.mLoad)}\\text{ kg} \\approx ${tSF(p.mLoad)}\\text{ kg}`)}</span>
            </div>
          </div>
          <div class="final-box">Load Mass (<strong>m<sub>load</sub></strong>) = <strong>${fSF(p.mLoad)} kg</strong></div>
        `
      };
    }

    // Bicep Curl (bicepHoriz & bicepAngled)
    const isAng = variant === "bicepAngled";
    const subtypeKey = `${variant}_${target}`;
    const angNote = isAng
      ? `At the top of the curl, the forearm makes an angle of <strong>${fSF(p.armAngle)}°</strong> to the horizontal (so the angle between vertical gravity and the forearm is <strong>${fSF(p.thetaLoad)}°</strong>), while the bicep pulls perpendicular to the forearm.`
      : `The forearm is held horizontal, and the bicep pulls straight upward perpendicular to the forearm.`;

    if (target === "findEffortF") {
      const tauMid = fmtMid(p.tauLoad);
      const loadFormula = isAng
        ? `\\tau_{\\text{load}} = r_{\\text{load}} m_{\\text{load}} g \\sin\\theta = (${fmtMid(p.rLoad)}\\text{ m})(${tSF(p.mLoad)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)(\\sin ${tSF(p.thetaLoad)}^\\circ) = ${tauMid}\\text{ N}\\cdot\\text{m}`
        : `\\tau_{\\text{load}} = r_{\\text{load}} m_{\\text{load}} g = (${fmtMid(p.rLoad)}\\text{ m})(${tSF(p.mLoad)}\\text{ kg})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right) = ${tauMid}\\text{ N}\\cdot\\text{m}`;

      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey,
        prompt: `Performing a bicep curl, a dumbbell of mass <strong>${fSF(p.mLoad)} kg</strong> is held <strong>${formatDistStr(p.rLoad, p.unit)}</strong> from the elbow (fulcrum). The bicep muscle connects to the forearm bone <strong>${formatDistStr(p.rEffort, p.unit)}</strong> from the elbow. ${angNote} What is the effort force generated by the bicep to hold the dumbbell at rest?`,
        svgQuestion,
        targets: [{ id: "feff", label: "Bicep Force (F_effort)", unit: "N", expected: p.FEffort, sigFigs: SIG_FIGS, hasDirection: false }],
        hints: [
          `Convert both distances from cm to metres (${tex(`${fmtMid(p.rEffort)}\\text{ m}`)} and ${tex(`${fmtMid(p.rLoad)}\\text{ m}`)}).`,
          isAng
            ? `Use the angle between vertical gravity and the forearm (${tex(`${fSF(p.thetaLoad)}^\\circ`)}) in ${tex("\\tau_{\\text{load}} = r_{\\text{load}} m g \\sin\\theta")}, then balance ${tex("\\tau_{\\text{effort}} = \\tau_{\\text{load}}")} to find ${tex("F_{\\text{effort}} = \\frac{\\tau_{\\text{effort}}}{r_{\\text{effort}}}")}.`
            : `Compute ${tex("\\tau_{\\text{load}} = r_{\\text{load}} m g")}, set ${tex("\\tau_{\\text{effort}} = \\tau_{\\text{load}}")}, and solve ${tex("F_{\\text{effort}} = \\frac{\\tau_{\\text{effort}}}{r_{\\text{effort}}}")}.`
        ],
        diagnose: (inp) => {
          const v = inp.feff.val;
          if (approxMatch(v, p.FEffort / G)) {
            return `Remember to multiply dumbbell mass by ${tex(`g = ${G}\\text{ N/kg}`)} to get load force ${tex("F_g")}!`;
          }
          if (isAng && approxMatch(v, (p.rLoad * p.mLoad * G * Math.sin((p.armAngle * Math.PI) / 180)) / p.rEffort)) {
            return `Check which angle is between the force (vertical gravity) and the forearm! Use ${tex(`${fSF(p.thetaLoad)}^\\circ = 90^\\circ - ${fSF(p.armAngle)}^\\circ`)}, not ${fSF(p.armAngle)}°.`;
          }
          if (isAng && approxMatch(v, (p.rLoad * p.mLoad * G) / p.rEffort)) {
            return `Because the forearm is angled at ${fSF(p.armAngle)}°, include ${tex(`\\sin ${tSF(p.thetaLoad)}^\\circ`)} when computing ${tex("\\tau_{\\text{load}}")}!`;
          }
          return null;
        },
        solutionHtml: `
          ${headerPanel}
          <div class="step-box">
            <strong>Step 1 — Calculate the Load Torque:</strong>
            <div class="math-callout"><span class="math-line">${tex(loadFormula)}</span></div>
          </div>
          <div class="step-box">
            <strong>Step 2 — Balance Torques (${tex("\\tau_{\\text{effort}} = \\tau_{\\text{load}}")}) &amp; Solve for ${tex("F_{\\text{effort}}")}:</strong>
            <div class="math-callout">
              <span class="math-line">${tex(`F_{\\text{effort}} = \\frac{\\tau_{\\text{effort}}}{r_{\\text{effort}}} = \\frac{${tauMid}\\text{ N}\\cdot\\text{m}}{${fmtMid(p.rEffort)}\\text{ m}} = ${fmtMid(p.FEffort)}\\text{ N} \\approx ${tSF(p.FEffort)}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="final-box">Bicep Effort Force (<strong>F<sub>effort</sub></strong>) = <strong>${fSF(p.FEffort)} N</strong></div>
        `
      };
    }

    // target === "findLoadM"
    const tauMid = fmtMid(p.tauEffort);
    return {
      type: "numeric",
      sigFigs: SIG_FIGS,
      subtypeKey,
      prompt: `Performing a bicep curl, the bicep muscle connects to the forearm bone <strong>${formatDistStr(p.rEffort, p.unit)}</strong> from the elbow (fulcrum) and pulls with a force of <strong>${fSF(p.FEffort)} N</strong>. A dumbbell is held <strong>${formatDistStr(p.rLoad, p.unit)}</strong> from the elbow. ${angNote} What is the maximum dumbbell mass that can be held at rest?`,
      svgQuestion,
      targets: [{ id: "mload", label: "Dumbbell Mass (m_load)", unit: "kg", expected: p.mLoad, sigFigs: SIG_FIGS, hasDirection: false }],
      hints: [
        `Convert both distances from cm to metres (${tex(`${fmtMid(p.rEffort)}\\text{ m}`)} and ${tex(`${fmtMid(p.rLoad)}\\text{ m}`)}), and compute ${tex("\\tau_{\\text{effort}} = r_{\\text{effort}} F_{\\text{effort}}")}.`,
        isAng
          ? `Set ${tex("\\tau_{\\text{load}} = \\tau_{\\text{effort}}")}, then solve ${tex(`m_{\\text{load}} = \\frac{\\tau_{\\text{load}}}{r_{\\text{load}} g \\sin ${tSF(p.thetaLoad)}^\\circ}`)}.`
          : `Set ${tex("\\tau_{\\text{load}} = \\tau_{\\text{effort}}")}, then solve ${tex("m_{\\text{load}} = \\frac{\\tau_{\\text{load}}}{r_{\\text{load}} g}")}.`
      ],
      diagnose: (inp) => {
        const v = inp.mload.val;
        if (approxMatch(v, p.FgLoad)) {
          return `You calculated the dumbbell's weight (${tex("F_g")}) in Newtons! Divide by ${tex(`g = ${G}\\text{ N/kg}`)} to get mass in kg.`;
        }
        if (isAng && approxMatch(v, p.tauEffort / (p.rLoad * G * Math.sin((p.armAngle * Math.PI) / 180)))) {
          return `Check your angle: use ${tex(`${fSF(p.thetaLoad)}^\\circ = 90^\\circ - ${fSF(p.armAngle)}^\\circ`)} (angle between vertical gravity and the forearm).`;
        }
        return null;
      },
      solutionHtml: `
        ${headerPanel}
        <div class="step-box">
          <strong>Step 1 — Calculate the Effort Torque:</strong>
          <div class="math-callout">
            <span class="math-line">${tex(`\\tau_{\\text{effort}} = r_{\\text{effort}} F_\\perp = (${fmtMid(p.rEffort)}\\text{ m})(${tSF(p.FEffort)}\\text{ N}) = ${tauMid}\\text{ N}\\cdot\\text{m}`)}</span>
          </div>
        </div>
        <div class="step-box">
          <strong>Step 2 — Balance Torques (${tex("\\tau_{\\text{load}} = \\tau_{\\text{effort}}")}) &amp; Solve for ${tex("m_{\\text{load}}")}:</strong>
          <div class="math-callout">
            <span class="math-line">${tex(isAng
              ? `m_{\\text{load}} = \\frac{\\tau_{\\text{load}}}{r_{\\text{load}} g \\sin\\theta} = \\frac{${tauMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.rLoad)}\\text{ m})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)(\\sin ${tSF(p.thetaLoad)}^\\circ)} = ${fmtMid(p.mLoad)}\\text{ kg} \\approx ${tSF(p.mLoad)}\\text{ kg}`
              : `m_{\\text{load}} = \\frac{\\tau_{\\text{load}}}{r_{\\text{load}} g} = \\frac{${tauMid}\\text{ N}\\cdot\\text{m}}{(${fmtMid(p.rLoad)}\\text{ m})\\left(${G}\\frac{\\text{N}}{\\text{kg}}\\right)} = ${fmtMid(p.mLoad)}\\text{ kg} \\approx ${tSF(p.mLoad)}\\text{ kg}`)}</span>
          </div>
        </div>
        <div class="final-box">Maximum Dumbbell Mass (<strong>m<sub>load</sub></strong>) = <strong>${fSF(p.mLoad)} kg</strong></div>
      `
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "3204-ps08-simple-torque",
    courseCode: "3204",
    course: "Physics 3204",
    testCode: "test4",
    testLabel: "Test 4 (PS 07 & PS 08)",
    setCode: "PS 08",
    practiceSet: "PS 08: Torque & Rotational Equilibrium",
    topics: [
      {
        id: "torque_basic",
        label: "Basic Torque (Wrench: τ, F, r)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = [
            "perp_findTau", "perp_findF", "perp_findR",
            "angledIn_findTau", "angledIn_findF", "angledIn_findR",
            "angledOut_findTau"
          ];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const [variant, target] = chosen.split("_");
          return buildProblem("basicWrench", variant, target);
        }
      },
      {
        id: "torque_standing",
        label: "Standing on Wrench (Weight = mg)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const chosen = subtypeKey === "standing_maxTau" || subtypeKey === "standing_minLength"
            ? subtypeKey
            : PhysicsKit.pickRand(["standing_maxTau", "standing_minLength"]);
          const ext = chosen === "standing_minLength" ? "minLength" : "none";
          return buildProblem("basicWrench", "standing", "findMaxTau", ext);
        }
      },
      {
        id: "torque_combining",
        label: "Combining Torques (Net Torque Στ⃗)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const variant = subtypeKey === "perp" || subtypeKey === "angled"
            ? subtypeKey
            : PhysicsKit.pickRand(["perp", "angled"]);
          return buildProblem("combiningWrench", variant, "findNetTau");
        }
      },
      {
        id: "eq_seesaw",
        label: "Equilibrium: Seesaw & Angled Force",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = ["seesaw_findM2", "seesaw_findR2", "seesawAngled_findM2_FAng", "seesawAngled_findFAng"];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const idx = chosen.indexOf("_");
          const variant = chosen.slice(0, idx);
          const target = chosen.slice(idx + 1);
          return buildProblem("equilibrium", variant, target);
        }
      },
      {
        id: "eq_wheelbarrow",
        label: "Equilibrium: Wheelbarrow (Class 2 Lever)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = ["wheelbarrow_findEffortF", "wheelbarrow_findEffortR", "wheelbarrow_findLoadM"];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const [, target] = chosen.split("_");
          return buildProblem("equilibrium", "wheelbarrow", target);
        }
      },
      {
        id: "eq_bicep",
        label: "Equilibrium: Bicep Curl (Horiz & Angled)",
        targetCount: 2,
        generate: ({ subtypeKey } = {}) => {
          const all = [
            "bicepHoriz_findEffortF", "bicepHoriz_findLoadM",
            "bicepAngled_findEffortF", "bicepAngled_findLoadM"
          ];
          const chosen = all.includes(subtypeKey) ? subtypeKey : PhysicsKit.pickRand(all);
          const [variant, target] = chosen.split("_");
          return buildProblem("equilibrium", variant, target);
        }
      }
    ]
  });
})();
