

(function () {
  let svgUidCounter = 0;

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function fmtNum(v) {
    if (Math.abs(v) < 1e-9) return "0";
    const abs = Math.abs(v);
    if (abs >= 100) return String(Math.round(v));
    if (abs >= 10) return String(Math.round(v * 10) / 10).replace(/\.0$/, "");
    return String(Math.round(v * 100) / 100);
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // --- SVG PRIMITIVES (with unique per-SVG defs IDs) ---
  const SVG_FONT = 'font-family="-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Arial, sans-serif"';

  function makeSvgHelpers() {
    const uid = `eq${++svgUidCounter}`;
    const ids = {
      blk: `${uid}_arrBlk`,
      blu: `${uid}_arrBlu`,
      red: `${uid}_arrRed`,
      grn: `${uid}_arrGrn`,
      hatch: `${uid}_hatch`
    };

    function wrap(body, w = 460, h = 210) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="max-width:100%; height:auto; background:#ffffff;">
        <defs>
          <marker id="${ids.blk}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f172a"/>
          </marker>
          <marker id="${ids.blu}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb"/>
          </marker>
          <marker id="${ids.red}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/>
          </marker>
          <marker id="${ids.grn}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669"/>
          </marker>
          <pattern id="${ids.hatch}" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" stroke-width="1.5"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        ${body}
      </svg>`;
    }

    function arrow(x1, y1, x2, y2, color = "#0f172a", kind = "blk", width = 2.2) {
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" marker-end="url(#${ids[kind]})"/>`;
    }

    function text(x, y, txt, size = 12, weight = "700", fill = "#0f172a", anchor = "middle") {
      return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" ${SVG_FONT}>${esc(txt)}</text>`;
    }

    function ceiling(x1, x2, y) {
      return `
        <rect x="${x1}" y="${y - 10}" width="${x2 - x1}" height="10" fill="url(#${ids.hatch})"/>
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#0f172a" stroke-width="2"/>
      `;
    }

    function wallLeft(x, y1, y2) {
      return `
        <rect x="${x - 12}" y="${y1}" width="12" height="${y2 - y1}" fill="url(#${ids.hatch})"/>
        <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#0f172a" stroke-width="2"/>
      `;
    }

    function floor(x1, x2, y) {
      return `
        <rect x="${x1}" y="${y}" width="${x2 - x1}" height="10" fill="url(#${ids.hatch})"/>
        <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#0f172a" stroke-width="2"/>
      `;
    }

    return { wrap, arrow, text, ceiling, wallLeft, floor };
  }

  function drawInclineSystemSVG({
    mode = "hanging_incline",
    theta = 30,
    muIncline = 0,
    muTable = 0,
    m1Label = "m₁",
    m2Label = "m₂",
    motionDir = null,
    showComponents = false
  }) {
    const S = makeSvgHelpers();
    const clampedTheta = Math.max(16, Math.min(58, theta));
    const rad = (clampedTheta * Math.PI) / 180;

    if (mode === "single_incline") {
      const bx = 95, by = 180;
      const base = 240;
      const topX = bx;
      const topY = by - Math.min(130, base * Math.tan(rad) * 0.78);
      const cornerX = bx + base;
      const cornerY = by;
      const realAngle = Math.atan2(by - topY, cornerX - topX);

      const midX = (topX + cornerX) / 2;
      const midY = (topY + cornerY) / 2;
      const deg = (realAngle * 180) / Math.PI;

      let extra = "";
      if (showComponents) {
        const nx = Math.sin(realAngle) * 48;
        const ny = -Math.cos(realAngle) * 48;
        extra += S.arrow(midX + nx * 0.35, midY + ny * 0.35, midX + nx * 1.35, midY + ny * 1.35, "#059669", "grn", 2.2);
        extra += S.text(midX + nx * 1.55, midY + ny * 1.55 + 4, "Fₙ", 12, "700", "#059669");

        const cx = midX + Math.sin(realAngle) * 18;
        const cy = midY - Math.cos(realAngle) * 18;
        extra += S.arrow(cx, cy, cx, cy + 56, "#dc2626", "red", 2.2);
        extra += S.text(cx + 14, cy + 55, "Fg", 12, "700", "#dc2626");

        const px = Math.cos(realAngle) * 44;
        const py = Math.sin(realAngle) * 44;
        extra += S.arrow(cx, cy, cx + px, cy + py, "#2563eb", "blu", 2.0);
        extra += S.text(cx + px + 18, cy + py + 4, "Fg∥", 11.5, "700", "#2563eb");
      }

      return S.wrap(`
        ${S.floor(55, 390, by)}
        <polygon points="${bx},${by} ${topX},${topY} ${cornerX},${cornerY}" fill="#f1f5f9" stroke="#0f172a" stroke-width="2"/>
        <path d="M ${cornerX - 38} ${cornerY} A 38 38 0 0 0 ${cornerX - 38 * Math.cos(realAngle)} ${cornerY - 38 * Math.sin(realAngle)}" fill="none" stroke="#0f172a" stroke-width="1.5"/>
        ${S.text(cornerX - 54, cornerY - 9, `${fmtNum(theta)}°`, 12, "700", "#0f172a")}
        <g transform="translate(${midX}, ${midY}) rotate(${deg})">
          <rect x="-26" y="-34" width="52" height="34" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          ${S.text(0, -13, m1Label, 12, "700", "#0f172a")}
        </g>
        ${extra}
        ${S.text(midX - 24, midY + 26, muIncline === 0 ? "μ = 0" : "μ > 0", 11.5, "700", "#475569")}
      `);
    }

    if (mode === "table_incline") {
      const topY = 74;
      const leftX = 75;
      const cornerX = 215;
      const baseRightX = 395;
      const bottomY = 185;
      const realAngle = Math.atan2(bottomY - topY, baseRightX - cornerX);
      const deg = (realAngle * 180) / Math.PI;

      const px = cornerX + 3, py = topY - 8;
      const tx = 130;
      const midX = cornerX + (baseRightX - cornerX) * 0.54;
      const midY = topY + (bottomY - topY) * 0.54;

      const sBx = midX - Math.cos(realAngle) * 24 + Math.sin(realAngle) * 16;
      const sBy = midY - Math.sin(realAngle) * 24 - Math.cos(realAngle) * 16;

      let motionArrow = "";
      if (motionDir === "down_incline") {
        const ax1 = midX - 8 + Math.sin(realAngle) * 44;
        const ay1 = midY - 12 - Math.cos(realAngle) * 44;
        const ax2 = ax1 + Math.cos(realAngle) * 52;
        const ay2 = ay1 + Math.sin(realAngle) * 52;
        motionArrow = S.arrow(ax1, ay1, ax2, ay2, "#2563eb", "blu", 2.4) +
          S.text((ax1 + ax2) / 2 + 18, (ay1 + ay2) / 2 - 10, "motion", 11, "700", "#2563eb");
      }

      return S.wrap(`
        <polygon points="${leftX},${bottomY} ${leftX},${topY} ${cornerX},${topY} ${baseRightX},${bottomY}" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
        <path d="M ${baseRightX - 42} ${bottomY} A 42 42 0 0 0 ${baseRightX - 42 * Math.cos(realAngle)} ${bottomY - 42 * Math.sin(realAngle)}" fill="none" stroke="#0f172a" stroke-width="1.5"/>
        ${S.text(baseRightX - 58, bottomY - 9, `${fmtNum(theta)}°`, 12, "700", "#0f172a")}

        <rect x="${tx - 28}" y="${topY - 32}" width="56" height="32" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
        ${S.text(tx, topY - 12, m2Label, 12, "700", "#0f172a")}
        ${S.text(tx, topY + 18, muTable === 0 ? "μ = 0" : "μ > 0", 11.5, "700", "#475569")}

        <line x1="${tx + 28}" y1="${topY - 16}" x2="${px}" y2="${py - 7}" stroke="#0f172a" stroke-width="1.8"/>
        <line x1="${px + 5}" y1="${py - 5}" x2="${sBx}" y2="${sBy}" stroke="#0f172a" stroke-width="1.8"/>
        <line x1="${cornerX}" y1="${topY}" x2="${px}" y2="${py}" stroke="#0f172a" stroke-width="2"/>
        <circle cx="${px}" cy="${py}" r="8" fill="#fff" stroke="#0f172a" stroke-width="2"/>
        <circle cx="${px}" cy="${py}" r="1.8" fill="#0f172a"/>

        <g transform="translate(${midX}, ${midY}) rotate(${deg})">
          <rect x="-26" y="-32" width="52" height="32" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          ${S.text(0, -12, m1Label, 12, "700", "#0f172a")}
        </g>
        ${S.text(midX - 30, midY + 28, muIncline === 0 ? "μ = 0" : "μ > 0", 11.5, "700", "#475569")}
        ${motionArrow}
      `);
    }

    // Default: "hanging_incline"
    const topX = 185, topY = 66;
    const bottomY = 185;
    const baseLen = Math.min(200, (bottomY - topY) / Math.tan(rad));
    const rightX = Math.max(305, Math.min(395, topX + baseLen));
    const realAngle = Math.atan2(bottomY - topY, rightX - topX);
    const deg = (realAngle * 180) / Math.PI;

    const px = topX - 8, py = topY - 12;
    const hangX = px - 8;
    const hangTopY = 114;

    const midX = topX + (rightX - topX) * 0.52;
    const midY = topY + (bottomY - topY) * 0.52;
    const sBx = midX - Math.cos(realAngle) * 26 + Math.sin(realAngle) * 16;
    const sBy = midY - Math.sin(realAngle) * 26 - Math.cos(realAngle) * 16;

    let motionArrow = "";
    if (motionDir === "up_incline") {
      const ax1 = midX + 20 + Math.sin(realAngle) * 44;
      const ay1 = midY + 12 - Math.cos(realAngle) * 44;
      const ax2 = ax1 - Math.cos(realAngle) * 52;
      const ay2 = ay1 - Math.sin(realAngle) * 52;
      motionArrow = S.arrow(ax1, ay1, ax2, ay2, "#2563eb", "blu", 2.4) +
        S.text((ax1 + ax2) / 2 + 12, (ay1 + ay2) / 2 - 14, "a / motion", 11, "700", "#2563eb");
    } else if (motionDir === "down_incline") {
      const ax1 = midX - 18 + Math.sin(realAngle) * 44;
      const ay1 = midY - 10 - Math.cos(realAngle) * 44;
      const ax2 = ax1 + Math.cos(realAngle) * 52;
      const ay2 = ay1 + Math.sin(realAngle) * 52;
      motionArrow = S.arrow(ax1, ay1, ax2, ay2, "#2563eb", "blu", 2.4) +
        S.text((ax1 + ax2) / 2 + 16, (ay1 + ay2) / 2 - 12, "a / motion", 11, "700", "#2563eb");
    } else if (motionDir === "at_rest") {
      motionArrow = S.text(340, 44, "At Rest (v = 0)", 11.5, "700", "#059669");
    }

    return S.wrap(`
      <polygon points="${topX},${bottomY} ${topX},${topY} ${rightX},${bottomY}" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
      <path d="M ${rightX - 38} ${bottomY} A 38 38 0 0 0 ${rightX - 38 * Math.cos(realAngle)} ${bottomY - 38 * Math.sin(realAngle)}" fill="none" stroke="#0f172a" stroke-width="1.5"/>
      ${S.text(rightX - 54, bottomY - 9, `${fmtNum(theta)}°`, 12, "700", "#0f172a")}

      <line x1="${topX}" y1="${topY}" x2="${px}" y2="${py}" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="${hangX}" y1="${py}" x2="${hangX}" y2="${hangTopY}" stroke="#0f172a" stroke-width="1.8"/>
      <line x1="${px + 5}" y1="${py - 6}" x2="${sBx}" y2="${sBy}" stroke="#0f172a" stroke-width="1.8"/>
      <circle cx="${px}" cy="${py}" r="8.5" fill="#fff" stroke="#0f172a" stroke-width="2"/>
      <circle cx="${px}" cy="${py}" r="1.8" fill="#0f172a"/>

      <rect x="${hangX - 20}" y="${hangTopY}" width="40" height="44" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
      ${S.text(hangX, hangTopY + 26, m1Label, 12, "700", "#0f172a")}

      <g transform="translate(${midX}, ${midY}) rotate(${deg})">
        <rect x="-27" y="-33" width="54" height="33" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
        ${S.text(0, -12, m2Label, 12, "700", "#0f172a")}
      </g>
      ${S.text(midX - 24, midY + 26, muIncline === 0 ? "μ = 0" : "μ > 0", 11.5, "700", "#475569")}
      ${motionArrow}
    `);
  }

  // --- 13 CONCEPTUAL ARCHETYPES ---
  const archetypes = [
    // 1. STATIC VS ROTATIONAL EQUILIBRIUM CONDITIONS
    {
      id: "equilibrium-conditions",
      label: "Equilibrium: Translational vs. Rotational",
      stories: [
        {
          key: "couple",
          generate() {
            const K = window.PhysicsKit;
            const F = pick([15, 20, 25, 35]);
            return {
              params: { mode: "couple", F },
              prompt: `Two equal forces of ${F} N act in opposite directions at opposite ends of a uniform bar, as shown (one pushes upward at the left end; the other pushes downward at the right end). What state of equilibrium is the bar in?`,
              hints: [
                `Check both equilibrium conditions separately: ${K.tex("\\Sigma\\vec{F} = 0")} and ${K.tex("\\Sigma\\vec{\\tau} = 0")}.`,
                `An upward force and an equal downward force cancel linearly, but examine which way each force twists the bar about its center.`
              ],
              solMath: `
                <div class="part-heading">Translational vs. Rotational Check</div>
                <div class="step-box"><strong>Step 1 — Check Forces (${K.tex("\\Sigma\\vec{F}")}):</strong>
                  <div class="math-callout">${K.tex(`F_{\\text{up}} = ${F}\\text{ N}, \\quad F_{\\text{down}} = ${F}\\text{ N} \\implies \\Sigma\\vec{F} = 0\\text{ N}`)}</div>
                </div>
                <div class="step-box"><strong>Step 2 — Check Torques about the center (${K.tex("\\Sigma\\vec{\\tau}")}):</strong>
                  <div class="math-callout">${K.tex(`\\text{Left upward force } \\to \\text{CW } (\\circlearrowright), \\quad \\text{Right downward force } \\to \\text{CW } (\\circlearrowright) \\implies \\Sigma\\vec{\\tau} \\neq 0`)}</div>
                </div>
                <div class="final-box">Translational equilibrium only (${K.tex("\\Sigma\\vec{F}=0,\\; \\Sigma\\vec{\\tau}\\neq 0")})</div>
              `
            };
          }
        },
        {
          key: "definition",
          generate() {
            const K = window.PhysicsKit;
            return {
              params: { mode: "definition" },
              prompt: `Which set of conditions must hold simultaneously to guarantee that an extended rigid object remains in complete static equilibrium?`,
              hints: [
                `An extended object can both accelerate linearly and spin about an axis.`,
                `To prevent both linear motion and rotation, both net force and net torque must vanish.`
              ],
              solMath: `
                <div class="part-heading">Conditions for Static Equilibrium</div>
                <div class="step-box"><strong>Two Simultaneous Vector Conditions:</strong>
                  <div class="math-callout">
                    <span class="math-line">${K.tex(`\\text{1. Translational Equilibrium: } \\Sigma\\vec{F} = 0 \\quad (F_{\\text{left}} = F_{\\text{right}},\\; F_{\\text{up}} = F_{\\text{down}})`)}</span>
                    <span class="math-line math-gap">${K.tex(`\\text{2. Rotational Equilibrium: } \\Sigma\\vec{\\tau} = 0 \\quad (\\tau_{\\text{ccw}} = \\tau_{\\text{cw}})`)}</span>
                  </div>
                </div>
                <div class="final-box">${K.tex("\\Sigma F = 0 \\text{ and } \\Sigma\\tau = 0")}</div>
              `
            };
          }
        },
        {
          key: "equilibrant",
          generate() {
            const K = window.PhysicsKit;
            const fEW = pick([12, 18, 24]);
            const dirEW = pick(["east", "west"]);
            const fNS = pick([15, 21, 30]);
            const dirNS = pick(["south", "north"]);
            const oppEW = dirEW === "east" ? "west" : "east";
            const oppNS = dirNS === "north" ? "south" : "north";
            const res = Math.hypot(fEW, fNS);
            return {
              params: { mode: "equilibrant", fEW, dirEW, fNS, dirNS },
              prompt: `Two forces act on a small ring at rest: ${fEW} N [${dirEW}] and ${fNS} N [${dirNS}]. What third (equilibrant) force is needed to maintain equilibrium?`,
              hints: [
                `Combine the two perpendicular forces by Pythagorean vector addition to find the resultant magnitude.`,
                `The equilibrant has the exact same magnitude as the resultant, but points in the directly opposite compass quadrant.`
              ],
              solMath: `
                <div class="part-heading">Resultant &amp; Equilibrant Vector</div>
                <div class="step-box"><strong>Step 1 — Resultant Magnitude:</strong>
                  <div class="math-callout">${K.tex(`F_R = \\sqrt{${fEW}^2 + ${fNS}^2} \\approx ${res.toFixed(1)}\\text{ N}\\;\\text{[${dirNS} of ${dirEW}]}`)}</div>
                </div>
                <div class="step-box"><strong>Step 2 — Equilibrant (${K.tex("\\vec{F}_E = -\\vec{F}_R")}):</strong>
                  <div class="math-callout">${K.tex(`${Math.max(fEW, fNS)}\\text{ N} < F_E < ${fEW + fNS}\\text{ N},\\quad \\text{directed [${oppNS} of ${oppEW}]}`)}</div>
                </div>
                <div class="final-box">Between ${Math.max(fEW, fNS)} N and ${fEW + fNS} N [${oppNS} of ${oppEW}]</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "couple") {
          return {
            correct: {
              text: "Translational equilibrium only, because the net force is 0 N while the net torque is non-zero.",
              reason: "Equal and opposite forces cancel to ΣF = 0, but both twist the bar clockwise so Στ ≠ 0."
            },
            distractors: [
              {
                text: "Rotational equilibrium only, because the two forces cancel each other's turning effect.",
                reason: "Assumes opposite force directions produce opposite torque directions, ignoring lever-arm sides."
              },
              {
                text: "Complete static equilibrium, because equal and opposite forces always cancel completely.",
                reason: "Forgets that forces must act along the same line of action to avoid creating torque."
              },
              {
                text: "Neither translational nor rotational equilibrium, because both forces are non-zero.",
                reason: "Confuses non-zero individual forces with a non-zero net force."
              }
            ]
          };
        }
        if (p.mode === "definition") {
          return {
            correct: {
              text: "ΣF = 0 and Στ = 0",
              reason: "Static equilibrium requires zero net force (no linear acceleration) AND zero net torque (no angular acceleration)."
            },
            distractors: [
              {
                text: "ΣFx = 0 and ΣFy = 0 (with no requirement on torque)",
                reason: "Only ensures translational equilibrium; an object can still spin under a force couple."
              },
              {
                text: "ΣF = 0 and Στ ≠ 0",
                reason: "Describes pure rotational acceleration without linear acceleration."
              },
              {
                text: "Στcw = Στccw (with no requirement on net force)",
                reason: "Only ensures rotational equilibrium; the object can still accelerate linearly."
              }
            ]
          };
        }
        const oppEW = p.dirEW === "east" ? "west" : "east";
        const oppNS = p.dirNS === "north" ? "south" : "north";
        const maxF = Math.max(p.fEW, p.fNS);
        const sumF = p.fEW + p.fNS;
        const diffF = Math.abs(p.fEW - p.fNS);
        return {
          correct: {
            text: `Between ${fmtNum(maxF)} N and ${fmtNum(sumF)} N, directed [${oppNS} of ${oppEW}].`,
            reason: `The resultant of two perpendicular forces has magnitude √(${fmtNum(p.fEW)}² + ${fmtNum(p.fNS)}²), which lies strictly between ${fmtNum(maxF)} N and ${fmtNum(sumF)} N, and the equilibrant points directly opposite.`
          },
          distractors: [
            {
              text: `Between ${fmtNum(maxF)} N and ${fmtNum(sumF)} N, directed [${p.dirNS} of ${p.dirEW}].`,
              reason: "Finds the resultant force direction instead of reversing it for the equilibrant."
            },
            {
              text: `Equal to ${fmtNum(sumF)} N, directed [${oppNS} of ${oppEW}].`,
              reason: "Adds perpendicular force magnitudes directly instead of combining vectors."
            },
            {
              text: `Equal to ${fmtNum(diffF)} N, directed [${oppNS} of ${oppEW}].`,
              reason: "Subtracts perpendicular forces instead of using vector addition."
            }
          ]
        };
      },
      renderSVG(p, forSolution) {
        const S = makeSvgHelpers();
        if (p.mode === "couple") {
          return S.wrap(`
            <rect x="115" y="96" width="230" height="18" rx="3" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            <circle cx="230" cy="105" r="3.5" fill="#0f172a"/>
            ${S.arrow(125, 96, 125, 38, "#2563eb", "blu", 2.5)}
            ${S.text(148, 56, `${fmtNum(p.F)} N`, 12, "700", "#2563eb")}
            ${S.arrow(335, 114, 335, 172, "#dc2626", "red", 2.5)}
            ${S.text(358, 156, `${fmtNum(p.F)} N`, 12, "700", "#dc2626")}
            ${S.text(230, 192, "Uniform Bar", 11.5, "600", "#475569")}
          `);
        }
        if (p.mode === "definition") {
          if (!forSolution) return null;
          return S.wrap(`
            <rect x="145" y="88" width="170" height="22" rx="3" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
            <circle cx="230" cy="99" r="4" fill="#0f172a"/>
            ${S.text(230, 52, "Static Equilibrium Conditions", 13, "700", "#0f172a")}
            ${S.text(230, 152, "ΣF = 0  &  Στ = 0", 12.5, "700", "#059669")}
          `);
        }
        const cx = 230, cy = 105;
        const ewSign = p.dirEW === "east" ? 1 : -1;
        const nsSign = p.dirNS === "south" ? 1 : -1;
        return S.wrap(`
          <circle cx="${cx}" cy="${cy}" r="10" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          ${S.arrow(cx + ewSign * 10, cy, cx + ewSign * 95, cy, "#2563eb", "blu", 2.4)}
          ${S.text(cx + ewSign * 56, cy - 12, `${fmtNum(p.fEW)} N [${p.dirEW[0].toUpperCase()}]`, 12, "700", "#2563eb")}
          ${S.arrow(cx, cy + nsSign * 10, cx, cy + nsSign * 78, "#dc2626", "red", 2.4)}
          ${S.text(cx + 42, cy + nsSign * 48, `${fmtNum(p.fNS)} N [${p.dirNS[0].toUpperCase()}]`, 12, "700", "#dc2626")}
          ${S.text(395, 34, "N", 11, "700", "#64748b")}
          ${S.arrow(395, 52, 395, 38, "#64748b", "blk", 1.5)}
        `);
      }
    },

    // 2. ASYMMETRIC HANGING SIGN: TENSION & COMPONENTS
    {
      id: "asymmetric-hanging-sign",
      label: "Asymmetric Hanging Sign: Tension & Components",
      stories: [
        {
          key: "horiz",
          generate() {
            const K = window.PhysicsKit;
            const aA = pick([60, 65, 70]);
            const aB = pick([25, 30, 35]);
            return {
              params: { mode: "horiz", aA, aB },
              prompt: `A heavy storefront sign hangs motionless from two uneven ceiling ropes: Rope A makes a steeper angle of ${aA}° with the ceiling, while Rope B makes a shallower angle of ${aB}° with the ceiling. How do the horizontal components of tension in the two ropes compare?`,
              hints: [
                `Because the sign is in horizontal equilibrium, ${K.tex("F_{\\text{left}} = F_{\\text{right}}")}.`,
                `Rope A and Rope B are the only two forces pulling horizontally.`
              ],
              solMath: `
                <div class="part-heading">Horizontal Equilibrium (${K.tex("F_{\\text{left}} = F_{\\text{right}}")})</div>
                <div class="step-box"><strong>Balance Horizontal Tension Components:</strong>
                  <div class="math-callout">${K.tex(`\\Sigma F_x = 0 \\implies T_{Ax} = T_{Bx} \\quad (T_A\\cos ${aA}^\\circ = T_B\\cos ${aB}^\\circ)`)}</div>
                </div>
                <div class="final-box">The horizontal components in Rope A and Rope B are equal.</div>
              `
            };
          }
        },
        {
          key: "total",
          generate() {
            const K = window.PhysicsKit;
            const aA = pick([62, 68, 72]);
            const aB = pick([25, 30, 34]);
            return {
              params: { mode: "total", aA, aB },
              prompt: `An art display hangs at rest from two uneven ceiling cables: Rope A is steeper at ${aA}° below the ceiling, and Rope B is shallower at ${aB}° below the ceiling. How do the total tensions in Rope A and Rope B compare?`,
              hints: [
                `Start with horizontal balance: ${K.tex("T_A\\cos\\theta_A = T_B\\cos\\theta_B")}.`,
                `Compare ${K.tex(`\\cos ${aA}^\\circ`)} and ${K.tex(`\\cos ${aB}^\\circ`)} — a steeper angle has a smaller cosine.`
              ],
              solMath: `
                <div class="part-heading">Comparing Total Tensions</div>
                <div class="step-box"><strong>Apply ${K.tex("F_{\\text{left}} = F_{\\text{right}}")}:</strong>
                  <div class="math-callout">
                    <span class="math-line">${K.tex(`T_A\\cos ${aA}^\\circ = T_B\\cos ${aB}^\\circ \\implies \\frac{T_A}{T_B} = \\frac{\\cos ${aB}^\\circ}{\\cos ${aA}^\\circ}`)}</span>
                    <span class="math-line math-gap">${K.tex(`\\text{Since } \\cos ${aA}^\\circ < \\cos ${aB}^\\circ,\\; T_A > T_B`)}</span>
                  </div>
                </div>
                <div class="final-box">Rope A (steeper) has greater total tension than Rope B.</div>
              `
            };
          }
        },
        {
          key: "open_closed",
          generate() {
            const K = window.PhysicsKit;
            const aClosed = pick([35, 40, 45, 50]);
            return {
              params: { mode: "open_closed", aClosed },
              prompt: `A shopkeeper hangs a sign in a window from two symmetrical strings. When "Open," both strings hang straight down vertically (90°). When flipped to "Closed," the strings cross at an angle of ${aClosed}° below the horizontal. How do the total string tension and its vertical component when Closed compare to when Open?`,
              hints: [
                `In both cases, the two vertical components together must support the exact same sign weight (${K.tex("F_g")}).`,
                `When angled at ${aClosed}°, each string also carries a horizontal component, so ${K.tex("T = T_y / \\sin\\theta > T_y")}.`
              ],
              solMath: `
                <div class="part-heading">Open vs. Closed Sign Components</div>
                <div class="step-box"><strong>Vertical Equilibrium (${K.tex("F_{\\text{up}} = F_{\\text{down}}")}):</strong>
                  <div class="math-callout">
                    <span class="math-line">${K.tex(`2T_y = F_g \\implies T_y = \\frac{F_g}{2} \\text{ in BOTH positions (equal)}`)}</span>
                    <span class="math-line math-gap">${K.tex(`T_{\\text{open}} = \\frac{F_g}{2}, \\quad T_{\\text{closed}} = \\frac{F_g}{2\\sin ${aClosed}^\\circ} > T_{\\text{open}}`)}</span>
                  </div>
                </div>
                <div class="final-box">Total tension is greater when Closed; vertical component is equal.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "open_closed") {
          return {
            correct: {
              text: "Total tension is greater when Closed, while the vertical component is equal to when Open.",
              reason: "Both vertical components still sum to Fg (Fg/2 each), but angled strings also carry a horizontal component, raising total tension."
            },
            distractors: [
              {
                text: "Both total tension and vertical component are greater when Closed.",
                reason: "Assumes higher string tension requires supporting more than the sign's weight vertically."
              },
              {
                text: "Total tension is equal to when Open, while the vertical component is less when Closed.",
                reason: "Confuses keeping total rope tension constant with keeping the hanging sign's weight constant."
              },
              {
                text: "Both total tension and vertical component are equal in both positions.",
                reason: "Ignores the horizontal tension component introduced by angling the strings."
              }
            ]
          };
        }
        if (p.mode === "horiz") {
          return {
            correct: {
              text: "The horizontal component in Rope A is equal to the horizontal component in Rope B.",
              reason: "With no horizontal acceleration (ΣFx = 0), the leftward horizontal pull of Rope A must exactly balance the rightward pull of Rope B."
            },
            distractors: [
              {
                text: "The horizontal component in Rope A is greater than in Rope B.",
                reason: "Confuses greater total tension in the steeper rope with a greater horizontal component."
              },
              {
                text: "The horizontal component in Rope A is less than in Rope B.",
                reason: "Focuses on Rope A being closer to vertical without realizing its larger total tension makes TAx = TBx."
              },
              {
                text: "Both horizontal components are zero because the sign is hanging motionless.",
                reason: "Assumes static equilibrium means zero individual force components rather than balanced components."
              }
            ]
          };
        }
        const steeper = p.aA >= p.aB ? "Rope A" : "Rope B";
        const shallower = p.aA >= p.aB ? "Rope B" : "Rope A";
        return {
          correct: {
            text: `${steeper} has greater total tension than ${shallower}.`,
            reason: `Since horizontal components match (TA cos θA = TB cos θB), the steeper rope (${steeper}) has a smaller cos θ and therefore larger total tension and vertical share.`
          },
          distractors: [
            {
              text: `${shallower} has greater total tension than ${steeper}.`,
              reason: "Assumes the longer/shallower rope works harder because it stretches farther horizontally."
            },
            {
              text: "The total tension in Rope A is equal to the total tension in Rope B.",
              reason: "Assumes two ropes holding one sign always share the tension equally."
            },
            {
              text: "It cannot be determined without knowing the mass of the sign.",
              reason: "Fails to recognize that angle geometry alone fixes the tension ratio TA / TB = cos θB / cos θA."
            }
          ]
        };
      },
      renderSVG(p) {
        const S = makeSvgHelpers();
        if (p.mode === "open_closed") {
          const ang = Math.max(20, Math.min(70, p.aClosed));
          const rad = (ang * Math.PI) / 180;
          const dx = Math.min(48, 36 / Math.tan(rad));
          return S.wrap(`
            ${S.ceiling(35, 200, 34)}
            <line x1="75" y1="34" x2="75" y2="112" stroke="#0f172a" stroke-width="2"/>
            <line x1="160" y1="34" x2="160" y2="112" stroke="#0f172a" stroke-width="2"/>
            <rect x="65" y="112" width="105" height="44" rx="4" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            ${S.text(117.5, 139, "OPEN", 13, "700", "#0f172a")}

            ${S.ceiling(250, 425, 34)}
            <line x1="${337 - dx}" y1="34" x2="${337 + dx}" y2="112" stroke="#0f172a" stroke-width="2"/>
            <line x1="${337 + dx}" y1="34" x2="${337 - dx}" y2="112" stroke="#0f172a" stroke-width="2"/>
            <rect x="285" y="112" width="105" height="44" rx="4" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            ${S.text(337.5, 139, "CLOSED", 13, "700", "#0f172a")}
            ${S.text(278, 52, `${fmtNum(p.aClosed)}°`, 11, "700", "#2563eb")}
          `);
        }
        const aA = Math.max(15, Math.min(80, p.aA));
        const aB = Math.max(15, Math.min(80, p.aB));
        const sx = 215, sy = 122, cy = 34, h = sy - cy;
        const xA = Math.max(45, sx - h / Math.tan((aA * Math.PI) / 180));
        const xB = Math.min(415, sx + h / Math.tan((aB * Math.PI) / 180));
        return S.wrap(`
          ${S.ceiling(35, 425, cy)}
          <line x1="${xA}" y1="${cy}" x2="${sx - 28}" y2="${sy}" stroke="#0f172a" stroke-width="2.2"/>
          <line x1="${xB}" y1="${cy}" x2="${sx + 28}" y2="${sy}" stroke="#0f172a" stroke-width="2.2"/>
          <rect x="${sx - 44}" y="${sy}" width="88" height="44" rx="4" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          ${S.text(sx, sy + 27, "SIGN", 12.5, "700", "#0f172a")}
          ${S.text((xA + sx - 28) / 2 - 26, (cy + sy) / 2 + 4, `Rope A (${fmtNum(p.aA)}°)`, 11.5, "700", "#2563eb")}
          ${S.text((xB + sx + 28) / 2 + 30, (cy + sy) / 2 + 4, `Rope B (${fmtNum(p.aB)}°)`, 11.5, "700", "#dc2626")}
        `);
      }
    },

    // 3. SYMMETRICAL HANGING ANGLE VS TENSION
    {
      id: "symmetrical-angle-tension",
      label: "Symmetrical Cables: Angle vs. Tension",
      stories: [
        {
          key: "shallower",
          generate() {
            const K = window.PhysicsKit;
            const a1 = pick([50, 55, 60]);
            const a2 = pick([18, 22, 25]);
            return {
              params: { mode: "shallower", a1, a2 },
              prompt: `A street banner hangs symmetrically from two cables angled at ${a1}° below the horizontal. Workers tighten the cables so they hang at a shallower angle of ${a2}° below the horizontal. How does the tension in each cable change?`,
              hints: [
                `Write the vertical equilibrium equation: ${K.tex("2T\\sin\\theta = F_g")}.`,
                `As ${K.tex("\\theta")} becomes smaller, ${K.tex("\\sin\\theta")} decreases, so how must ${K.tex("T")} change to keep ${K.tex("2T\\sin\\theta")} equal to ${K.tex("F_g")}?`
              ],
              solMath: `
                <div class="part-heading">Cable Tension vs. Angle</div>
                <div class="step-box"><strong>Apply ${K.tex("F_{\\text{up}} = F_{\\text{down}}")}:</strong>
                  <div class="math-callout">${K.tex(`2T\\sin\\theta = F_g \\implies T = \\frac{F_g}{2\\sin\\theta}`)}</div>
                </div>
                <div class="step-box"><strong>Compare ${a1}° to ${a2}°:</strong>
                  <div class="math-callout">${K.tex(`\\sin ${a2}^\\circ < \\sin ${a1}^\\circ \\implies T \\text{ increases}`)}</div>
                </div>
                <div class="final-box">Tension increases (smaller vertical fraction per cable).</div>
              `
            };
          }
        },
        {
          key: "steeper",
          generate() {
            const K = window.PhysicsKit;
            const a1 = pick([20, 25, 28]);
            const a2 = pick([55, 60, 65]);
            return {
              params: { mode: "steeper", a1, a2 },
              prompt: `A heavy stage lamp hangs symmetrically from two cables angled at ${a1}° below the horizontal. Riggers lengthen the cables so they make a steeper angle of ${a2}° below the horizontal. How does the tension in each cable change?`,
              hints: [
                `Write the vertical equilibrium equation: ${K.tex("2T\\sin\\theta = F_g")}.`,
                `As ${K.tex("\\theta")} increases from ${a1}° to ${a2}°, ${K.tex("\\sin\\theta")} increases.`
              ],
              solMath: `
                <div class="part-heading">Cable Tension vs. Angle</div>
                <div class="step-box"><strong>Apply ${K.tex("F_{\\text{up}} = F_{\\text{down}}")}:</strong>
                  <div class="math-callout">${K.tex(`2T\\sin\\theta = F_g \\implies T = \\frac{F_g}{2\\sin\\theta}`)}</div>
                </div>
                <div class="step-box"><strong>Compare ${a1}° to ${a2}°:</strong>
                  <div class="math-callout">${K.tex(`\\sin ${a2}^\\circ > \\sin ${a1}^\\circ \\implies T \\text{ decreases}`)}</div>
                </div>
                <div class="final-box">Tension decreases (larger vertical fraction per cable).</div>
              `
            };
          }
        },
        {
          key: "zero_deg",
          generate() {
            const K = window.PhysicsKit;
            const m = pick([15, 25, 40]);
            return {
              params: { mode: "zero_deg", m },
              prompt: `A ${m} kg traffic signal hangs from the middle of a cable strung between two poles. A crew tries to crank the cable tighter until the angle with the horizontal becomes exactly 0°. Why is this impossible while supporting the signal?`,
              hints: [
                `Check the vertical component of tension in a completely horizontal cable: ${K.tex("T_y = T\\sin 0^\\circ")}.`,
                `Gravity pulls downward (${K.tex("F_g = mg")}); what upward force balances it if ${K.tex("\\theta = 0^\\circ")}?`
              ],
              solMath: `
                <div class="part-heading">Why ${K.tex("\\theta = 0^\\circ")} Is Impossible</div>
                <div class="step-box"><strong>Vertical Equilibrium (${K.tex("F_{\\text{up}} = F_{\\text{down}}")}):</strong>
                  <div class="math-callout">${K.tex(`2T\\sin 0^\\circ = F_g \\implies 0 = ${m}(9.81)\\text{ N} \\quad (\\text{Impossible!})`)}</div>
                </div>
                <div class="final-box">A horizontal cable has zero vertical component to balance gravity.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "zero_deg") {
          return {
            correct: {
              text: "A completely horizontal cable has zero vertical force component to balance gravity.",
              reason: "Vertical equilibrium requires 2T sin(0°) = Fg, which would demand infinite tension."
            },
            distractors: [
              {
                text: "A horizontal cable cannot exert any tension force at all.",
                reason: "Confuses having zero vertical component with having zero total tension."
              },
              {
                text: "The tension drops to half the signal's weight, causing the cable to slacken.",
                reason: "Confuses the 90° vertical-rope case (T = Fg/2) with the 0° horizontal case."
              },
              {
                text: "Horizontal forces would no longer cancel at 0°.",
                reason: "Forgets that symmetrical horizontal pulls still cancel at any angle."
              }
            ]
          };
        }
        const inc = p.mode === "shallower";
        return {
          correct: {
            text: inc
              ? "Tension increases, because a smaller fraction of each cable's tension acts vertically."
              : "Tension decreases, because a larger fraction of each cable's tension acts vertically.",
            reason: `Since T = Fg / (2 sin θ), ${inc ? "decreasing" : "increasing"} θ makes sin θ ${inc ? "smaller" : "larger"} and tension ${inc ? "larger" : "smaller"}.`
          },
          distractors: [
            {
              text: inc
                ? "Tension decreases, because pulling the cable flatter lets the poles share less vertical pull."
                : "Tension increases, because dropping the lamp stretches the cable farther downward.",
              reason: "Reverses the inverse relationship between tension and sin θ."
            },
            {
              text: "Tension stays the same, because the weight of the hanging object has not changed.",
              reason: "Assumes cable tension depends only on object weight, ignoring the angle."
            },
            {
              text: "Tension drops to zero in the horizontal direction so total tension is halved.",
              reason: "Misapplies horizontal equilibrium."
            }
          ]
        };
      },
      renderSVG(p) {
        const S = makeSvgHelpers();
        if (p.mode === "zero_deg") {
          return S.wrap(`
            <rect x="60" y="34" width="12" height="150" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            <rect x="388" y="34" width="12" height="150" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            <line x1="72" y1="62" x2="230" y2="66" stroke="#dc2626" stroke-width="2" stroke-dasharray="5,4"/>
            <line x1="388" y1="62" x2="230" y2="66" stroke="#dc2626" stroke-width="2" stroke-dasharray="5,4"/>
            <line x1="72" y1="62" x2="230" y2="96" stroke="#0f172a" stroke-width="2.2"/>
            <line x1="388" y1="62" x2="230" y2="96" stroke="#0f172a" stroke-width="2.2"/>
            <rect x="210" y="96" width="40" height="44" rx="3" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            ${S.text(230, 122, `${fmtNum(p.m)} kg`, 11.5, "700", "#0f172a")}
            ${S.text(230, 50, "Can θ = 0° ?", 12, "700", "#dc2626")}
          `);
        }
        const a1 = Math.max(15, Math.min(75, p.a1));
        const a2 = Math.max(15, Math.min(75, p.a2));
        function drawHalf(cx, angle, label) {
          const dy = Math.max(24, Math.min(72, 65 * Math.tan((angle * Math.PI) / 180)));
          return `
            <line x1="${cx - 75}" y1="44" x2="${cx}" y2="${44 + dy}" stroke="#0f172a" stroke-width="2"/>
            <line x1="${cx + 75}" y1="44" x2="${cx}" y2="${44 + dy}" stroke="#0f172a" stroke-width="2"/>
            <line x1="${cx - 75}" y1="44" x2="${cx + 75}" y2="44" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4,3"/>
            <rect x="${cx - 24}" y="${44 + dy}" width="48" height="28" rx="3" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            ${S.text(cx - 42, 44 + dy * 0.45, `${fmtNum(angle)}°`, 11.5, "700", "#2563eb")}
            ${S.text(cx, 178, label, 12, "700", "#0f172a")}
          `;
        }
        return S.wrap(`
          ${S.ceiling(25, 210, 44)}
          ${S.ceiling(250, 435, 44)}
          ${drawHalf(117.5, a1, "Before")}
          ${S.arrow(214, 90, 246, 90, "#2563eb", "blu", 2.4)}
          ${drawHalf(342.5, a2, "After")}
        `);
      }
    },

    // 4. MAXIMIZING & MINIMIZING TORQUE (ANGLE & LEVER ARM)
    {
      id: "torque-angle-lever",
      label: "Torque: Angle, Lever Arm & Line of Action",
      stories: [
        {
          key: "wrench",
          generate() {
            const K = window.PhysicsKit;
            const F = pick([40, 60, 80]);
            return {
              params: { mode: "wrench", F },
              prompt: `A mechanic applies the same ${F} N force to a wrench in four ways: Direction 1 pushes perpendicular to the handle at the far end; Direction 2 pushes at 45° at the far end; Direction 3 pushes perpendicular at the middle of the handle; Direction 4 pulls straight along the handle away from the bolt. Which direction produces the greatest torque?`,
              hints: [
                `Recall the torque formula: ${K.tex("\\tau = r F \\sin\\theta")}.`,
                `To maximize ${K.tex("\\tau")} for a fixed force ${K.tex("F")}, maximize both distance ${K.tex("r")} from the bolt and ${K.tex("\\sin\\theta")}.`
              ],
              solMath: `
                <div class="part-heading">Maximizing Torque (${K.tex("\\tau = rF\\sin\\theta")})</div>
                <div class="step-box"><strong>Compare Each Option:</strong>
                  <div class="math-callout">
                    <span class="math-line">${K.tex(`\\text{Dir 1: } r = L,\\; \\theta = 90^\\circ \\implies \\tau_1 = L F (1) = LF`)}</span>
                    <span class="math-line">${K.tex(`\\text{Dir 2: } \\tau_2 = L F \\sin 45^\\circ \\approx 0.71 LF \\quad|\\quad \\text{Dir 3: } \\tau_3 = 0.5 LF \\quad|\\quad \\text{Dir 4: } \\tau_4 = 0`)}</span>
                  </div>
                </div>
                <div class="final-box">Direction 1 produces the greatest torque.</div>
              `
            };
          }
        },
        {
          key: "hinged_min",
          generate() {
            const K = window.PhysicsKit;
            const F = pick([25, 35, 50]);
            return {
              params: { mode: "hinged_min", F },
              prompt: `A force of ${F} N is applied at point P near the end of a hinged horizontal beam in four different directions: Direction 1 points straight toward the hinge; Direction 2 points straight upward (90°); Direction 3 points up and away at 60°; Direction 4 points up and away at 30°. Which direction produces the smallest torque about the hinge?`,
              hints: [
                `Recall ${K.tex("\\tau = r F \\sin\\theta")}, where ${K.tex("\\theta")} is the angle between the lever arm and the force.`,
                `A force whose line of action passes straight through the pivot produces zero turning effect.`
              ],
              solMath: `
                <div class="part-heading">Minimizing Torque (${K.tex("\\tau = rF\\sin\\theta")})</div>
                <div class="step-box"><strong>Check Line of Action:</strong>
                  <div class="math-callout">${K.tex(`\\text{Dir 1 points directly toward the hinge } (\\theta = 180^\\circ) \\implies \\tau_1 = rF\\sin 180^\\circ = 0\\text{ N}\\cdot\\text{m}`)}</div>
                </div>
                <div class="final-box">Direction 1 produces the smallest torque (0 N·m).</div>
              `
            };
          }
        },
        {
          key: "door",
          generate() {
            const K = window.PhysicsKit;
            const F = pick([20, 30, 45]);
            return {
              params: { mode: "door", F },
              prompt: `To swing open a heavy hinged door using a ${F} N push, four choices are shown: Direction 1 pushes perpendicular at the doorknob (far edge); Direction 2 pushes at 30° at the doorknob; Direction 3 pushes perpendicular halfway across the door; Direction 4 pushes straight into the doorknob toward the hinge. Which choice gives the greatest torque?`,
              hints: [
                `Use ${K.tex("\\tau = r F \\sin\\theta")} with the hinge as the pivot.`,
                `Pushing at the far edge maximizes ${K.tex("r")}, and pushing at ${K.tex("90^\\circ")} maximizes ${K.tex("\\sin\\theta = 1")}.`
              ],
              solMath: `
                <div class="part-heading">Maximizing Torque (${K.tex("\\tau = rF\\sin\\theta")})</div>
                <div class="step-box"><strong>Compare Each Choice:</strong>
                  <div class="math-callout">${K.tex(`\\text{Dir 1 has max } r = W \\text{ and } \\sin 90^\\circ = 1 \\implies \\tau_1 = W F > \\tau_2,\\;\\tau_3,\\;\\tau_4`)}</div>
                </div>
                <div class="final-box">Direction 1 produces the greatest torque.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "hinged_min") {
          return {
            correct: {
              text: "Direction 1, because its line of action passes directly through the hinge (0 N·m).",
              reason: "When θ = 180° (pointing directly toward the pivot), sin(180°) = 0, so torque is zero."
            },
            distractors: [
              {
                text: "Direction 2, because upward forces do not twist a horizontal beam.",
                reason: "Forgets that a perpendicular force at point P produces the maximum possible torque."
              },
              {
                text: "Direction 3, because angling away reduces the vertical lever arm.",
                reason: "Confuses smaller non-zero torque (sin 60°) with zero torque."
              },
              {
                text: "Direction 4, because pulling mostly sideways produces no torque at all.",
                reason: "Recognizes 30° has a small perpendicular component, but misses that Direction 1 has zero perpendicular component."
              }
            ]
          };
        }
        const obj = p.mode === "door" ? "the far edge of the door" : "the far end of the wrench";
        return {
          correct: {
            text: "Direction 1, because it applies full force perpendicular at the largest lever arm.",
            reason: `Torque τ = rF sin θ is maximized when both r (at ${obj}) and sin θ (sin 90° = 1) are largest.`
          },
          distractors: [
            {
              text: "Direction 2, because angling the push adds both horizontal and vertical torque.",
              reason: "Treats the parallel component as contributing to torque instead of computing F sin θ."
            },
            {
              text: "Direction 3, because pushing closer to the pivot requires less effort to rotate.",
              reason: "Reverses lever-arm mechanics: halving r halves the torque."
            },
            {
              text: "Direction 4, because pulling along the entire length uses the whole lever arm.",
              reason: "Confuses length of the handle with perpendicular lever arm (θ = 0° or 180° gives zero torque)."
            }
          ]
        };
      },
      renderSVG(p) {
        const S = makeSvgHelpers();
        if (p.mode === "hinged_min") {
          const px = 310, py = 128;
          return S.wrap(`
            ${S.wallLeft(75, 45, 185)}
            <rect x="75" y="120" width="265" height="16" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            <circle cx="84" cy="128" r="4" fill="#0f172a"/>
            <circle cx="${px}" cy="${py}" r="3.5" fill="#0f172a"/>
            ${S.text(86, 154, "hinge", 11, "700", "#475569")}
            ${S.text(px, 152, "P", 12, "700", "#0f172a")}
            ${S.arrow(px, py, px - 68, py, "#dc2626", "red", 2.3)}
            ${S.text(px - 74, py - 8, "1", 12, "700", "#dc2626")}
            ${S.arrow(px, py, px, py - 68, "#2563eb", "blu", 2.3)}
            ${S.text(px, py - 76, "2", 12, "700", "#2563eb")}
            ${S.arrow(px, py, px + 34, py - 59, "#059669", "grn", 2.3)}
            ${S.text(px + 42, py - 65, "3", 12, "700", "#059669")}
            ${S.arrow(px, py, px + 59, py - 34, "#0f172a", "blk", 2.3)}
            ${S.text(px + 69, py - 36, "4", 12, "700", "#0f172a")}
          `);
        }
        const label = p.mode === "door" ? "Door (top view)" : "Wrench";
        return S.wrap(`
          <rect x="90" y="96" width="270" height="16" rx="4" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          <circle cx="98" cy="104" r="12" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
          <circle cx="98" cy="104" r="4" fill="#0f172a"/>
          ${S.text(98, 134, p.mode === "door" ? "Hinge" : "Bolt", 11.5, "700", "#475569")}
          ${S.text(230, 186, label, 11.5, "600", "#64748b")}

          ${S.arrow(348, 96, 348, 34, "#2563eb", "blu", 2.4)}
          ${S.text(348, 25, "1 (90°)", 11.5, "700", "#2563eb")}

          ${S.arrow(348, 112, 386, 152, "#059669", "grn", 2.2)}
          ${S.text(405, 162, "2 (angled)", 11.5, "700", "#059669")}

          ${S.arrow(225, 96, 225, 34, "#0f172a", "blk", 2.2)}
          ${S.text(225, 25, "3 (mid)", 11.5, "700", "#0f172a")}

          ${S.arrow(360, 104, 422, 104, "#dc2626", "red", 2.2)}
          ${S.text(428, 94, "4 (along)", 11, "700", "#dc2626")}
        `);
      }
    },

    // 5. TWO-SUPPORT BEAM / LOAD SHARING
    {
      id: "two-support-load-sharing",
      label: "Two-Support Beam: Load Sharing",
      stories: [
        {
          key: "painter",
          generate() {
            const K = window.PhysicsKit;
            const dL = pick([2.0, 2.5, 4.5, 5.0]);
            const L = 7.0;
            const dR = L - dL;
            const closer = dL < dR ? "left" : "right";
            return {
              params: { mode: "painter", dL, dR, L },
              prompt: `A painter stands motionless on a uniform ${fmtNum(L)} m scaffold plank supported by two stepladders at its ends. The painter stands ${fmtNum(dL)} m from the left stepladder and ${fmtNum(dR)} m from the right stepladder. How do the upward forces exerted by the two stepladders compare?`,
              hints: [
                `The uniform plank splits its own weight 50/50 between the two end supports.`,
                `Take torques about the painter's position (${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}) to compare the support forces needed to balance the painter.`
              ],
              solMath: `
                <div class="part-heading">Torque Balance About Painter</div>
                <div class="step-box"><strong>Compare Lever Arms:</strong>
                  <div class="math-callout">${K.tex(`F_L\\,(${fmtNum(dL)}\\text{ m}) = F_R\\,(${fmtNum(dR)}\\text{ m}) + \\text{plank symmetry}`)}</div>
                </div>
                <div class="final-box">The ${closer} stepladder (closer to the painter) exerts a greater upward force.</div>
              `
            };
          }
        },
        {
          key: "log",
          generate() {
            const K = window.PhysicsKit;
            const inwardSide = pick(["right", "left"]);
            return {
              params: { mode: "log", inwardSide },
              prompt: `Two workers carry a uniform horizontal log at constant height. The worker on the ${inwardSide === "right" ? "left" : "right"} holds the very end of the log, while the worker on the ${inwardSide} positions their shoulder partway inward from the end (closer to the log's center). How does the weight each worker carries compare?`,
              hints: [
                `Choose the log's center of mass (CM) as your pivot so gravity produces zero torque.`,
                `For ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")} about the CM, the worker with the smaller distance ${K.tex("r")} from the CM must exert a larger upward force.`
              ],
              solMath: `
                <div class="part-heading">Torque Balance About Center of Mass</div>
                <div class="step-box"><strong>Apply ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")} about CM:</strong>
                  <div class="math-callout">${K.tex(`F_L r_L = F_R r_R \\implies \\text{Smaller } r \\text{ requires larger } F`)}</div>
                </div>
                <div class="final-box">The worker on the ${inwardSide} carries more weight.</div>
              `
            };
          }
        },
        {
          key: "sliding",
          generate() {
            const K = window.PhysicsKit;
            const dir = pick(["right", "left"]);
            const incSup = dir === "right" ? "Support 2" : "Support 1";
            const decSup = dir === "right" ? "Support 1" : "Support 2";
            return {
              params: { mode: "sliding", dir },
              prompt: `A uniform beam rests horizontally on Support 1 (left end) and Support 2 (right end) while a heavy crate sits near the middle. If the crate is slid closer to the ${dir} support, how do the upward normal forces from Support 1 and Support 2 change?`,
              hints: [
                `Check vertical equilibrium: ${K.tex("F_1 + F_2 = F_{g,\\text{beam}} + F_{g,\\text{crate}}")} always stays constant.`,
                `As the crate gets closer to the ${dir} end, which support takes on a larger share of the crate's weight?`
              ],
              solMath: `
                <div class="part-heading">Load Shift &amp; Vertical Equilibrium</div>
                <div class="step-box"><strong>Check ${K.tex("F_{\\text{up}} = F_{\\text{down}}")} &amp; Torque:</strong>
                  <div class="math-callout">${K.tex(`F_1 + F_2 = F_{g,\\text{total}} \\text{ (constant), while } ${incSup} \\uparrow,\\; ${decSup} \\downarrow`)}</div>
                </div>
                <div class="final-box">${incSup} increases and ${decSup} decreases (sum stays constant).</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "log") {
          const winner = p.inwardSide === "right" ? "right" : "left";
          return {
            correct: {
              text: `The worker on the ${winner} is carrying more weight.`,
              reason: `Because the ${winner} worker is closer to the log's center of mass, torque balance about the CM requires them to exert a larger upward force.`
            },
            distractors: [
              {
                text: `The worker on the ${winner === "right" ? "left" : "right"} is carrying more weight.`,
                reason: "Assumes a longer distance from the center of mass requires supporting more weight rather than less."
              },
              {
                text: "Both workers are sharing the weight equally.",
                reason: "Assumes any uniform log held horizontally always splits its weight 50/50 regardless of hand positions."
              },
              {
                text: "It cannot be determined without knowing the mass of the log.",
                reason: "Fails to see that the ratio of forces depends strictly on the lever arms from the center of mass."
              }
            ]
          };
        }
        if (p.mode === "sliding") {
          const incSup = p.dir === "right" ? "Support 2" : "Support 1";
          const decSup = p.dir === "right" ? "Support 1" : "Support 2";
          return {
            correct: {
              text: `${incSup} increases and ${decSup} decreases, while their sum stays equal to the total weight.`,
              reason: "Moving the load toward one support shifts a greater share of the vertical load onto it, while ΣFy = 0 keeps the total unchanged."
            },
            distractors: [
              {
                text: `${decSup} increases and ${incSup} decreases, because the farther support must balance the longer lever arm.`,
                reason: "Confuses needing greater torque from the crate with needing a larger upward force on the far support."
              },
              {
                text: "Both Support 1 and Support 2 remain unchanged as long as the crate stays between them.",
                reason: "Treats the beam as equally sharing loads regardless of load position."
              },
              {
                text: `Both Support 1 and Support 2 increase because the crate adds torque near the ${p.dir} end.`,
                reason: "Forgets vertical equilibrium: total upward support force cannot exceed total weight."
              }
            ]
          };
        }
        const closer = p.dL < p.dR ? "left" : "right";
        const farther = p.dL < p.dR ? "right" : "left";
        return {
          correct: {
            text: `The force on the ${closer} stepladder is greater than on the ${farther} stepladder.`,
            reason: `Because the painter is closer to the ${closer} stepladder, that support carries a larger share of the painter's weight.`
          },
          distractors: [
            {
              text: `The force on the ${farther} stepladder is greater than on the ${closer} stepladder.`,
              reason: "Confuses longer distance to the support with a larger reaction force."
            },
            {
              text: "The forces on both stepladders are equal.",
              reason: "Assumes a uniform plank always splits the load equally."
            },
            {
              text: "There is not enough information without knowing the plank's mass.",
              reason: "The uniform plank splits its own weight 50/50, so whichever side the painter is closer to always carries more total load."
            }
          ]
        };
      },
      renderSVG(p) {
        const S = makeSvgHelpers();
        if (p.mode === "log") {
          const xL = p.inwardSide === "left" ? 165 : 100;
          const xR = p.inwardSide === "right" ? 295 : 360;
          return S.wrap(`
            <rect x="90" y="78" width="280" height="22" rx="6" fill="#d6b89c" stroke="#0f172a" stroke-width="2"/>
            <circle cx="230" cy="89" r="3.5" fill="#dc2626"/>
            ${S.text(230, 68, "CM", 11, "700", "#dc2626")}
            ${S.arrow(xL, 148, xL, 102, "#2563eb", "blu", 2.4)}
            ${S.text(xL, 166, "Left Worker", 11.5, "700", "#2563eb")}
            ${S.arrow(xR, 148, xR, 102, "#059669", "grn", 2.4)}
            ${S.text(xR, 166, "Right Worker", 11.5, "700", "#059669")}
          `);
        }
        if (p.mode === "sliding") {
          const targetX = p.dir === "right" ? 305 : 155;
          return S.wrap(`
            <rect x="90" y="106" width="280" height="16" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
            <polygon points="95,122 80,152 110,152" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            <polygon points="365,122 350,152 380,152" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            ${S.text(95, 172, "Support 1", 11.5, "700", "#0f172a")}
            ${S.text(365, 172, "Support 2", 11.5, "700", "#0f172a")}
            <rect x="208" y="66" width="44" height="40" rx="2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2" stroke-dasharray="4,3"/>
            ${S.arrow(230, 86, targetX, 86, "#2563eb", "blu", 2.4)}
            ${S.text((230 + targetX) / 2, 56, `Slide ${p.dir}`, 11.5, "700", "#2563eb")}
          `);
        }
        const frac = Math.max(0.15, Math.min(0.85, p.dL / Math.max(0.1, p.L)));
        const px = 95 + 270 * frac;
        return S.wrap(`
          <rect x="85" y="100" width="290" height="14" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          <polygon points="95,114 80,158 110,158" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
          <polygon points="365,114 350,158 380,158" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
          ${S.text(95, 176, "Left", 11.5, "700", "#475569")}
          ${S.text(365, 176, "Right", 11.5, "700", "#475569")}
          <circle cx="${px}" cy="58" r="10" fill="#fde68a" stroke="#0f172a" stroke-width="1.8"/>
          <rect x="${px - 9}" y="68" width="18" height="32" rx="3" fill="#2563eb" stroke="#0f172a" stroke-width="1.5"/>
          <line x1="95" y1="136" x2="${px - 3}" y2="136" stroke="#0f172a" stroke-width="1.5"/>
          ${S.text((95 + px) / 2, 131, `${fmtNum(p.dL)} m`, 11, "700", "#0f172a")}
          <line x1="${px + 3}" y1="136" x2="365" y2="136" stroke="#0f172a" stroke-width="1.5"/>
          ${S.text((px + 365) / 2, 131, `${fmtNum(p.dR)} m`, 11, "700", "#0f172a")}
        `);
      }
    },

    // 6. HINGED BEAM & CABLE: MOVING LOAD OR ATTACHMENT
    {
      id: "hinged-beam-cable",
      label: "Hinged Beam & Cable: Load Distance",
      stories: [
        {
          key: "move_out",
          generate() {
            const K = window.PhysicsKit;
            const theta = pick([32, 37, 42, 48]);
            return {
              params: { mode: "move_out", theta },
              prompt: `A uniform horizontal beam is hinged to a wall at A and supported at its outer end B by a cable angled at ${theta}° above the beam. A mass hangs from the beam at distance x from hinge A. As x increases (the mass is moved closer to B), what happens to the tension in the cable?`,
              hints: [
                `Take torques about hinge A (${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}) so the unknown hinge reaction drops out.`,
                `As ${K.tex("x")} increases, the hanging mass creates a larger clockwise torque ${K.tex("F_g x")}.`
              ],
              solMath: `
                <div class="part-heading">Torque Balance About Hinge A</div>
                <div class="step-box"><strong>Set ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}:</strong>
                  <div class="math-callout">${K.tex(`T L \\sin ${theta}^\\circ = F_{g,\\text{beam}}\\left(\\frac{L}{2}\\right) + F_{g,\\text{mass}} x`)}</div>
                </div>
                <div class="step-box"><strong>Trend as ${K.tex("x")} increases:</strong>
                  <div class="math-callout">${K.tex(`x \\uparrow \\implies \\tau_{\\text{cw}} \\uparrow \\implies T \\uparrow`)}</div>
                </div>
                <div class="final-box">The cable tension increases as x increases.</div>
              `
            };
          }
        },
        {
          key: "move_in",
          generate() {
            const K = window.PhysicsKit;
            const theta = pick([30, 35, 40, 45]);
            return {
              params: { mode: "move_in", theta },
              prompt: `A uniform horizontal boom is hinged at a wall at A and held up at end B by a cable making a ${theta}° angle with the boom. A hanging crate is slid inward from end B toward hinge A (so distance x decreases). What happens to the tension in the cable?`,
              hints: [
                `Take torques about hinge A (${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}).`,
                `Sliding the crate closer to the hinge shrinks its lever arm ${K.tex("x")}, reducing its clockwise torque.`
              ],
              solMath: `
                <div class="part-heading">Torque Balance About Hinge A</div>
                <div class="step-box"><strong>Set ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}:</strong>
                  <div class="math-callout">${K.tex(`T L \\sin ${theta}^\\circ = F_{g,\\text{boom}}\\left(\\frac{L}{2}\\right) + F_{g,\\text{crate}} x \\implies x \\downarrow \\implies T \\downarrow`)}</div>
                </div>
                <div class="final-box">The cable tension decreases as x decreases.</div>
              `
            };
          }
        },
        {
          key: "half_weight",
          generate() {
            const K = window.PhysicsKit;
            const L = pick([2.0, 2.4, 3.0]);
            return {
              params: { mode: "half_weight", L },
              prompt: `A uniform ${fmtNum(L)} m beam is hinged at the left wall and kept horizontal by a single cord in four ways: Setup 1 attaches vertically at the center; Setup 2 attaches at 45° at the right end; Setup 3 attaches at 45° at the center; Setup 4 attaches vertically at the right end. In which setup is the cord tension equal to one-half of the beam's weight?`,
              hints: [
                `Set the pivot at the left hinge and write ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}.`,
                `The beam's weight acts at ${K.tex("L/2")}; to get ${K.tex("T = \\frac{1}{2} F_g")}, the cord needs twice the perpendicular lever arm (${K.tex("r_\\perp = L")}).`
              ],
              solMath: `
                <div class="part-heading">Torque Balance About Hinge</div>
                <div class="step-box"><strong>Check Setup 4 (Vertical at Right End):</strong>
                  <div class="math-callout">${K.tex(`T(L)\\sin 90^\\circ = F_g\\left(\\frac{L}{2}\\right) \\implies T = \\frac{1}{2}F_g`)}</div>
                </div>
                <div class="final-box">Setup 4 (vertical cord at the right end) gives ${K.tex("T = \\frac{1}{2} F_g")}.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "half_weight") {
          return {
            correct: {
              text: "Setup 4 (vertical cord at the right end).",
              reason: "Taking torques about the hinge: Fg(L/2) = T·L·sin(90°), which simplifies to T = ½ Fg."
            },
            distractors: [
              {
                text: "Setup 1 (vertical cord at the center).",
                reason: "At the center, the cord has the same L/2 lever arm as gravity, so T = Fg (full weight)."
              },
              {
                text: "Setup 2 (45° cord at the right end).",
                reason: "At 45° at the end, T sin(45°) = ½ Fg, making T = Fg / (2 sin 45°) ≈ 0.71 Fg (more than half)."
              },
              {
                text: "Setup 3 (45° cord at the center).",
                reason: "Requires T = Fg / sin(45°) ≈ 1.41 Fg, much greater than half the weight."
              }
            ]
          };
        }
        const inc = p.mode === "move_out";
        return {
          correct: {
            text: inc ? "The tension increases as x increases." : "The tension decreases as x decreases.",
            reason: `Moving the mass ${inc ? "farther from" : "closer to"} hinge A ${inc ? "increases" : "decreases"} its clockwise torque (Fg·x), so the cable's counter-torque and tension must ${inc ? "increase" : "decrease"}.`
          },
          distractors: [
            {
              text: inc ? "The tension decreases as x increases." : "The tension increases as x decreases.",
              reason: "Reverses the effect of lever arm x on required counter-torque."
            },
            {
              text: "The tension remains the same because the hanging weight and angle do not change.",
              reason: "Uses ΣFy = 0 while ignoring rotational equilibrium (Στ = 0) and the hinge reaction force."
            },
            {
              text: inc
                ? "The tension drops to 0 N when the mass reaches end B."
                : "The tension drops to 0 N as soon as the mass moves inward from B.",
              reason: "Assumes the hinge alone supports the beam whenever the load shifts."
            }
          ]
        };
      },
      renderSVG(p) {
        const S = makeSvgHelpers();
        if (p.mode === "half_weight") {
          function mini(ox, oy, label, attachFrac, angDeg) {
            const bx = ox + 12, by = oy + 46, len = 120;
            const ax = bx + len * attachFrac;
            const topY = oy + 12;
            const topX = angDeg === 90 ? ax : ax - (by - topY);
            return `
              <line x1="${bx}" y1="${oy + 8}" x2="${bx}" y2="${oy + 64}" stroke="#0f172a" stroke-width="2"/>
              <rect x="${bx}" y="${by}" width="${len}" height="9" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.5"/>
              <circle cx="${bx + 2}" cy="${by + 4.5}" r="3.5" fill="#0f172a"/>
              <line x1="${topX - 18}" y1="${topY}" x2="${topX + 18}" y2="${topY}" stroke="#0f172a" stroke-width="2"/>
              <line x1="${topX}" y1="${topY}" x2="${ax}" y2="${by}" stroke="#2563eb" stroke-width="2"/>
              ${angDeg !== 90 ? S.text(ax - 22, by - 6, "45°", 10, "700", "#2563eb") : ""}
              ${S.text(ox + 78, oy + 76, label, 11, "700", "#0f172a")}
            `;
          }
          return S.wrap(`
            ${mini(28, 12, "Setup 1", 0.5, 90)}
            ${mini(242, 12, "Setup 2", 1.0, 45)}
            ${mini(28, 112, "Setup 3", 0.5, 45)}
            ${mini(242, 112, "Setup 4", 1.0, 90)}
          `, 460, 210);
        }
        const ang = Math.max(20, Math.min(60, p.theta));
        const rad = (ang * Math.PI) / 180;
        const wallX = 95, beamY = 128, beamLen = 250;
        const endX = wallX + beamLen;
        const cableTopY = Math.max(24, beamY - beamLen * Math.tan(rad) * 0.55);
        const mx = p.mode === "move_out" ? wallX + 95 : wallX + 195;
        const arrowEnd = p.mode === "move_out" ? mx + 52 : mx - 52;
        return S.wrap(`
          ${S.wallLeft(wallX, 20, 190)}
          <rect x="${wallX}" y="${beamY}" width="${beamLen}" height="12" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          <circle cx="${wallX + 3}" cy="${beamY + 6}" r="4.5" fill="#0f172a"/>
          ${S.text(wallX - 18, beamY + 10, "A", 12, "700", "#0f172a")}
          ${S.text(endX + 12, beamY + 10, "B", 12, "700", "#0f172a")}
          <line x1="${wallX}" y1="${cableTopY}" x2="${endX}" y2="${beamY}" stroke="#0f172a" stroke-width="2.2"/>
          ${S.text(endX - 42, beamY - 8, `${fmtNum(p.theta)}°`, 11.5, "700", "#0f172a")}

          <line x1="${mx}" y1="${beamY + 12}" x2="${mx}" y2="162" stroke="#0f172a" stroke-width="1.8"/>
          <circle cx="${mx}" cy="174" r="12" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          ${S.text(mx, 178, "m", 11.5, "700", "#0f172a")}
          ${S.arrow(mx + (p.mode === "move_out" ? 16 : -16), 174, arrowEnd, 174, "#2563eb", "blu", 2.2)}
          ${S.text((wallX + mx) / 2, beamY + 28, "x", 12, "700", "#dc2626")}
        `);
      }
    },

    // 7. SEESAW / LEVER BALANCE SCALING
    {
      id: "seesaw-balance-scaling",
      label: "Seesaw & Lever Balance: Mass vs. Distance",
      stories: [
        {
          key: "ratio",
          generate() {
            const K = window.PhysicsKit;
            const factor = pick([2, 3]);
            const fracWord = factor === 2 ? "half" : "one-third";
            return {
              params: { mode: "ratio", factor },
              prompt: `Two children sit on a uniform seesaw pivoted at its center. Child A has ${factor === 2 ? "twice" : "three times"} the mass of Child B. Where must Child A sit relative to Child B for the seesaw to balance horizontally?`,
              hints: [
                `Set ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}: ${K.tex("(m_A g) r_A = (m_B g) r_B")}.`,
                `Since ${K.tex(`m_A = ${factor}m_B`)}, solve for ${K.tex("r_A")} in terms of ${K.tex("r_B")}.`
              ],
              solMath: `
                <div class="part-heading">Seesaw Torque Balance</div>
                <div class="step-box"><strong>Set ${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}:</strong>
                  <div class="math-callout">${K.tex(`(${factor}m_B g)r_A = (m_B g)r_B \\implies r_A = \\frac{1}{${factor}}r_B`)}</div>
                </div>
                <div class="final-box">Child A must sit at ${fracWord} the distance from the pivot.</div>
              `
            };
          }
        },
        {
          key: "shift_out",
          generate() {
            const K = window.PhysicsKit;
            const mH = pick([48, 54, 60]);
            const mL = pick([24, 28, 32]);
            const dShift = pick([0.40, 0.50, 0.60]);
            return {
              params: { mode: "shift_out", mH, mL, dShift },
              prompt: `A ${mH} kg student on the left and a ${mL} kg student on the right sit in perfect horizontal balance on a centered seesaw. Both students then scoot outward away from the pivot by the exact same distance (${fmtNum(dShift)} m). What happens to the seesaw?`,
              hints: [
                `Initially ${K.tex("m_H g r_H = m_L g r_L")}. Now calculate the extra torque ${K.tex("\\Delta\\tau = m g \\Delta r")} gained by each side.`,
                `Since ${K.tex("\\Delta r")} is equal for both, which student gains more extra torque?`
              ],
              solMath: `
                <div class="part-heading">Extra Torque Gained (${K.tex("\\Delta\\tau = mg\\Delta r")})</div>
                <div class="step-box"><strong>Compare Added Torques:</strong>
                  <div class="math-callout">${K.tex(`\\Delta\\tau_{\\text{left}} = (${mH}\\text{ kg})g(${fmtNum(dShift)}\\text{ m}) > \\Delta\\tau_{\\text{right}} = (${mL}\\text{ kg})g(${fmtNum(dShift)}\\text{ m})`)}</div>
                </div>
                <div class="final-box">It tips downward on the left (heavier student's) side.</div>
              `
            };
          }
        },
        {
          key: "off_center",
          generate() {
            const K = window.PhysicsKit;
            const m = pick([25, 30, 35]);
            return {
              params: { mode: "off_center", m },
              prompt: `A uniform plank rests horizontally on an off-center pivot shifted toward the left end, balanced solely by a ${m} kg child sitting at the far left end. Which torque balances the child's counter-clockwise torque?`,
              hints: [
                `Forces passing straight through the pivot (like the pivot's normal force) produce zero torque.`,
                `Where does the plank's own gravity force act on a uniform plank?`
              ],
              solMath: `
                <div class="part-heading">Off-Center Plank Balance</div>
                <div class="step-box"><strong>Identify Torque About Pivot:</strong>
                  <div class="math-callout">${K.tex(`\\tau_{\\text{ccw}} = (m_{\\text{child}} g)r_{\\text{left}} = \\tau_{\\text{cw}} = (m_{\\text{plank}} g)r_{\\text{CM}}`)}</div>
                </div>
                <div class="final-box">Clockwise torque from the plank's weight acting at its CM to the right of the pivot.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "off_center") {
          return {
            correct: {
              text: "Clockwise torque from the plank's own weight acting at its center of mass to the right of the pivot.",
              reason: "Because the pivot is left of center, the plank's center of mass lies to the right of the pivot and creates clockwise torque."
            },
            distractors: [
              {
                text: "Clockwise torque from the upward normal force exerted by the pivot.",
                reason: "A force acting directly through the pivot has zero lever arm and produces zero torque."
              },
              {
                text: "Counter-clockwise torque from the shorter left portion of the plank.",
                reason: "The plank's weight acts as a single resultant at its center of mass (on the right), not opposing itself with extra counter-clockwise torque."
              },
              {
                text: "No torque is needed because uniform planks always balance regardless of pivot position.",
                reason: "A uniform plank balances by itself only when the pivot is at its exact center of mass."
              }
            ]
          };
        }
        if (p.mode === "shift_out") {
          return {
            correct: {
              text: "It tips downward on the left (heavier student's) side.",
              reason: `Moving both by equal distance Δr adds Δτ = mgΔr to each side; the heavier mass gains more torque (${fmtNum(p.mH)}gΔr > ${fmtNum(p.mL)}gΔr).`
            },
            distractors: [
              {
                text: "It stays perfectly balanced because both students moved the same distance.",
                reason: "Confuses equal change in distance with equal change in torque."
              },
              {
                text: "It tips downward on the lighter student's side because that student was already farther out.",
                reason: "Assumes starting farther from the pivot makes additional distance count for more torque."
              },
              {
                text: "It tips upward on both ends because the center of mass shifts.",
                reason: "Physically impossible; net torque tips one side down and the other up."
              }
            ]
          };
        }
        const fracWord = p.factor === 2 ? "half" : "one-third";
        return {
          correct: {
            text: `At ${fracWord} the distance from the pivot compared to Child B.`,
            reason: `Torque balance mA rA = mB rB requires rA = (mB / mA) rB = ${fracWord} rB.`
          },
          distractors: [
            {
              text: `At ${p.factor === 2 ? "twice" : "three times"} the distance from the pivot compared to Child B.`,
              reason: "Inverts the inverse proportion between mass and lever arm."
            },
            {
              text: "At the exact same distance from the pivot as Child B.",
              reason: "Assumes equal distances balance unequal masses."
            },
            {
              text: "At the pivot itself so Child A's extra weight produces no torque.",
              reason: "Sitting at r = 0 produces zero torque, leaving Child B unbalanced."
            }
          ]
        };
      },
      renderSVG(p, forSolution) {
        const S = makeSvgHelpers();
        if (p.mode === "off_center") {
          return S.wrap(`
            <rect x="85" y="102" width="290" height="14" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
            <polygon points="155,116 140,152 170,152" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
            <rect x="88" y="66" width="32" height="36" rx="3" fill="#2563eb" stroke="#0f172a" stroke-width="1.8"/>
            ${S.text(104, 88, `${fmtNum(p.m)}kg`, 10.5, "700", "#ffffff")}
            ${forSolution ? `
              <circle cx="230" cy="109" r="3.5" fill="#dc2626"/>
              ${S.arrow(230, 114, 230, 168, "#dc2626", "red", 2.2)}
              ${S.text(278, 152, "Plank CM (Fg)", 11.5, "700", "#dc2626")}
            ` : `
              ${S.text(230, 178, "Uniform Plank on Off-Center Pivot", 11.5, "700", "#475569")}
            `}
          `);
        }
        const leftLabel = p.mode === "shift_out" ? `${fmtNum(p.mH)} kg` : `${p.factor}m`;
        const rightLabel = p.mode === "shift_out" ? `${fmtNum(p.mL)} kg` : "m";
        const leftPos = p.mode === "shift_out" ? 155 : (p.factor === 2 ? 165 : 185);
        const rightPos = 345;
        return S.wrap(`
          <rect x="80" y="106" width="300" height="12" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
          <polygon points="230,118 214,154 246,154" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
          <rect x="${leftPos - 22}" y="68" width="44" height="38" rx="3" fill="#2563eb" stroke="#0f172a" stroke-width="1.8"/>
          ${S.text(leftPos, 91, leftLabel, 11.5, "700", "#ffffff")}
          <rect x="${rightPos - 18}" y="76" width="36" height="30" rx="3" fill="#059669" stroke="#0f172a" stroke-width="1.8"/>
          ${S.text(rightPos, 95, rightLabel, 11.5, "700", "#ffffff")}
          ${p.mode === "shift_out" ? `
            ${S.arrow(leftPos - 24, 87, leftPos - 58, 87, "#dc2626", "red", 2)}
            ${S.arrow(rightPos + 20, 87, rightPos + 54, 87, "#dc2626", "red", 2)}
            ${S.text(230, 178, `Both move outward by ${fmtNum(p.dShift)} m`, 11.5, "700", "#dc2626")}
          ` : S.text(230, 178, "Balanced Seesaw", 11.5, "700", "#475569")}
        `);
      }
    },

    // 8. LEANING LADDER: WALL NORMAL FORCE & FLOOR FRICTION
    {
      id: "leaning-ladder-friction",
      label: "Leaning Ladder: Wall Push & Floor Friction",
      stories: [
        {
          key: "climb_up",
          generate() {
            const K = window.PhysicsKit;
            const theta = pick([62, 68, 72, 75]);
            return {
              params: { mode: "climb_up", theta },
              prompt: `A uniform ladder leans at an angle of ${theta}° above a rough horizontal floor against a smooth (frictionless) vertical wall. As a painter climbs steadily higher toward the top of the ladder, what happens to the minimum static friction force needed at the floor to keep the ladder from slipping?`,
              hints: [
                `First check horizontal equilibrium: ${K.tex("F_{\\text{left}} = F_{\\text{right}} \\implies F_f = F_{N,\\text{wall}}")}.`,
                `Choose the floor base as your pivot so ${K.tex("F_f")} and ${K.tex("F_{N,\\text{floor}}")} drop out. As the painter climbs higher, their horizontal lever arm from the base increases.`
              ],
              solMath: `
                <div class="part-heading">Leaning Ladder Torque Balance</div>
                <div class="step-box"><strong>Step 1 — Horizontal Balance (${K.tex("F_{\\text{left}} = F_{\\text{right}}")}):</strong>
                  <div class="math-callout">${K.tex(`F_f = F_{N,\\text{wall}}`)}</div>
                </div>
                <div class="step-box"><strong>Step 2 — Pivot at Floor Base (${K.tex("\\tau_{\\text{ccw}} = \\tau_{\\text{cw}}")}):</strong>
                  <div class="math-callout">${K.tex(`F_{N,\\text{wall}}(L\\sin ${theta}^\\circ) = F_{g,\\text{ladder}}\\left(\\frac{L}{2}\\cos ${theta}^\\circ\\right) + F_{g,\\text{painter}}(d\\cos ${theta}^\\circ)`)}</div>
                </div>
                <div class="final-box">As climb distance ${K.tex("d")} increases, ${K.tex("F_{N,\\text{wall}}")} and ${K.tex("F_f")} both increase.</div>
              `
            };
          }
        },
        {
          key: "shallower",
          generate() {
            const K = window.PhysicsKit;
            const a1 = pick([70, 74]);
            const a2 = pick([52, 56]);
            return {
              params: { mode: "shallower", a1, a2 },
              prompt: `A worker leans a uniform ladder against a frictionless vertical wall at an angle of ${a1}° with the rough floor. The worker then pulls the base farther out so the ladder makes a shallower ${a2}° angle with the floor. How does the minimum floor friction needed to prevent slipping change?`,
              hints: [
                `Horizontal equilibrium gives ${K.tex("F_f = F_{N,\\text{wall}}")}.`,
                `Taking torques about the base gives ${K.tex("F_{N,\\text{wall}} = \\frac{1}{2} F_g \\cot\\theta")}. What happens to ${K.tex("\\cot\\theta")} when ${K.tex("\\theta")} becomes shallower?`
              ],
              solMath: `
                <div class="part-heading">Ladder Angle vs. Floor Friction</div>
                <div class="step-box"><strong>Torque Balance About Floor Base:</strong>
                  <div class="math-callout">${K.tex(`F_{N,\\text{wall}}(L\\sin\\theta) = F_g\\left(\\frac{L}{2}\\cos\\theta\\right) \\implies F_f = F_{N,\\text{wall}} = \\frac{F_g}{2\\tan\\theta}`)}</div>
                </div>
                <div class="step-box"><strong>Compare ${a1}° to ${a2}°:</strong>
                  <div class="math-callout">${K.tex(`\\tan ${a2}^\\circ < \\tan ${a1}^\\circ \\implies F_f \\text{ increases}`)}</div>
                </div>
                <div class="final-box">Minimum floor friction increases at shallower angles.</div>
              `
            };
          }
        },
        {
          key: "horizontal_eq",
          generate() {
            const K = window.PhysicsKit;
            const theta = pick([58, 65, 70]);
            return {
              params: { mode: "horizontal_eq", theta },
              prompt: `A uniform ladder rests motionless at a ${theta}° angle against a frictionless vertical wall on a rough horizontal floor, with a climber standing partway up. How does the magnitude of the floor's static friction force compare to the normal force exerted by the wall?`,
              hints: [
                `List every horizontal force acting on the ladder (remember the wall is frictionless!).`,
                `Apply translational equilibrium horizontally: ${K.tex("F_{\\text{left}} = F_{\\text{right}}")}.`
              ],
              solMath: `
                <div class="part-heading">Horizontal Force Gathering</div>
                <div class="step-box"><strong>Apply ${K.tex("F_{\\text{left}} = F_{\\text{right}}")}:</strong>
                  <div class="math-callout">${K.tex(`\\Sigma F_x = 0 \\implies F_f\\text{ [toward wall]} = F_{N,\\text{wall}}\\text{ [away from wall]}`)}</div>
                </div>
                <div class="final-box">Floor static friction is equal in magnitude to the wall normal force.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "horizontal_eq") {
          return {
            correct: {
              text: "Equal in magnitude, because they are the only two horizontal forces acting on the ladder.",
              reason: "Horizontal equilibrium (ΣFx = 0) requires static friction from the floor to exactly balance the horizontal normal push from the frictionless wall."
            },
            distractors: [
              {
                text: "Greater than the wall normal force, because floor friction must also support the ladder's weight.",
                reason: "Confuses vertical normal force (supporting weight) with horizontal friction."
              },
              {
                text: "Less than the wall normal force, because the wall pushes against both the ladder and the climber.",
                reason: "Ignores horizontal force balance: any push from the wall must be matched equally at the base."
              },
              {
                text: "Zero, because the ladder is not sliding.",
                reason: "Assumes static friction acts only once sliding begins."
              }
            ]
          };
        }
        if (p.mode === "shallower") {
          return {
            correct: {
              text: "It increases, because a shallower angle increases gravity's torque while shrinking the wall's vertical lever arm.",
              reason: "Since Ff = FN,wall ∝ cot θ, decreasing θ increases the horizontal push needed from the wall and floor."
            },
            distractors: [
              {
                text: "It decreases, because leaning the ladder lower reduces the tendency to tip backward.",
                reason: "Confuses stability against tipping backward with resistance against slipping outward at the base."
              },
              {
                text: "It stays the same, because neither the ladder's mass nor the floor material changed.",
                reason: "Confuses static friction adjusting to torque equilibrium with a fixed value."
              },
              {
                text: "It drops to zero at 45° because horizontal and vertical forces become equal.",
                reason: "Misapplies 45° symmetry."
              }
            ]
          };
        }
        return {
          correct: {
            text: "It increases, because the climber's increasing lever arm creates more torque about the base.",
            reason: "As the climber moves up, their horizontal distance from the base increases, requiring a larger wall normal force and matching floor friction."
          },
          distractors: [
            {
              text: "It decreases, because the climber's weight shifts closer to the wall.",
              reason: "Forgets that the pivot for slipping torque is the floor base, not the wall."
            },
            {
              text: "It stays the same, because the combined weight on the floor does not change.",
              reason: "Assumes Ff = μFN is fixed regardless of torque balance about the base."
            },
            {
              text: "It becomes zero at the top because all the weight rests directly against the wall.",
              reason: "Assumes a frictionless vertical wall can support vertical weight."
            }
          ]
        };
      },
      renderSVG(p) {
        const S = makeSvgHelpers();
        const ang = p.mode === "shallower" ? (p.a2 || 54) : (p.theta || 68);
        const clamped = Math.max(40, Math.min(78, ang));
        const rad = (clamped * Math.PI) / 180;
        const wallX = 115, floorY = 178, L = 148;
        const baseX = wallX + L * Math.cos(rad);
        const topY = floorY - L * Math.sin(rad);
        const mx = wallX + (baseX - wallX) * 0.42;
        const my = topY + (floorY - topY) * 0.42;
        return S.wrap(`
          ${S.wallLeft(wallX, 24, floorY)}
          ${S.floor(wallX, 380, floorY)}
          ${S.text(wallX + 34, 42, "μwall = 0", 11, "700", "#475569")}
          <line x1="${wallX}" y1="${topY}" x2="${baseX}" y2="${floorY}" stroke="#0f172a" stroke-width="5"/>
          <line x1="${wallX}" y1="${topY}" x2="${baseX}" y2="${floorY}" stroke="#cbd5e1" stroke-width="2"/>
          <path d="M ${baseX - 30} ${floorY} A 30 30 0 0 0 ${baseX - 30 * Math.cos(rad)} ${floorY - 30 * Math.sin(rad)}" fill="none" stroke="#0f172a" stroke-width="1.5"/>
          ${S.text(baseX - 44, floorY - 8, `${fmtNum(ang)}°`, 11.5, "700", "#0f172a")}

          ${S.arrow(wallX, topY, wallX + 46, topY, "#dc2626", "red", 2.2)}
          ${S.text(wallX + 74, topY + 4, "FN,wall", 11, "700", "#dc2626")}
          ${S.arrow(baseX, floorY - 4, baseX - 48, floorY - 4, "#059669", "grn", 2.2)}
          ${S.text(baseX - 30, floorY + 18, "Ff (floor)", 11, "700", "#059669")}

          ${p.mode === "climb_up" ? `
            <circle cx="${mx}" cy="${my - 12}" r="7" fill="#2563eb" stroke="#0f172a" stroke-width="1.5"/>
            ${S.arrow(mx + 14, my, mx - 14, my - 38, "#2563eb", "blu", 2.2)}
            ${S.text(mx + 34, my - 22, "climbs up", 11, "700", "#2563eb")}
          ` : p.mode === "horizontal_eq" ? `
            <circle cx="${mx}" cy="${my - 10}" r="7" fill="#2563eb" stroke="#0f172a" stroke-width="1.5"/>
          ` : S.text(295, 76, `Steeper (${fmtNum(p.a1)}°) → Shallower (${fmtNum(p.a2)}°)`, 11.5, "700", "#2563eb")}
        `);
      }
    },

    // 9. INCLINE GEOMETRY: NORMAL FORCE & PARALLEL GRAVITY VS ANGLE
    {
      id: "incline-geometry-components",
      label: "Inclined Plane: Angle Effects on FN & Fg∥",
      stories: [
        {
          key: "fn_fric",
          generate() {
            const K = window.PhysicsKit;
            const a1 = pick([15, 20]);
            const a2 = pick([35, 42]);
            return {
              params: { mode: "fn_fric", a1, a2 },
              prompt: `A wooden block rests on an adjustable ramp. As a worker tilts the ramp from ${a1}° up to a steeper ${a2}° angle, how do the normal force on the block and the maximum possible static friction force change?`,
              hints: [
                `Write the normal force formula on an incline: ${K.tex("F_N = F_{g\\perp} = mg\\cos\\theta")}.`,
                `Since ${K.tex("F_{f,\\max} = \\mu_s F_N")}, both ${K.tex("F_N")} and ${K.tex("F_{f,\\max}")} follow the trend of ${K.tex("\\cos\\theta")}.`
              ],
              solMath: `
                <div class="part-heading">Normal Force &amp; Maximum Static Friction</div>
                <div class="step-box"><strong>Check Perpendicular Equilibrium:</strong>
                  <div class="math-callout">
                    <span class="math-line">${K.tex(`F_N = mg\\cos\\theta \\implies \\text{As } \\theta: ${a1}^\\circ \\to ${a2}^\\circ,\\; \\cos\\theta\\downarrow \\;\\text{so } F_N\\downarrow`)}</span>
                    <span class="math-line math-gap">${K.tex(`F_{f,\\max} = \\mu_s F_N \\implies F_{f,\\max}\\downarrow`)}</span>
                  </div>
                </div>
                <div class="final-box">Both normal force and maximum static friction decrease.</div>
              `
            };
          }
        },
        {
          key: "par_vs_fn",
          generate() {
            const K = window.PhysicsKit;
            const a1 = pick([18, 22]);
            const a2 = pick([38, 45]);
            return {
              params: { mode: "par_vs_fn", a1, a2 },
              prompt: `A crate sits on a ramp whose angle with the horizontal is increased from ${a1}° to ${a2}°. How do the component of gravity parallel to the ramp (Fg∥) and the normal force (FN) change?`,
              hints: [
                `Resolve gravity into incline axes: ${K.tex("F_{g\\parallel} = mg\\sin\\theta")} and ${K.tex("F_N = F_{g\\perp} = mg\\cos\\theta")}.`,
                `As ${K.tex("\\theta")} grows from ${a1}° to ${a2}°, ${K.tex("\\sin\\theta")} increases while ${K.tex("\\cos\\theta")} decreases.`
              ],
              solMath: `
                <div class="part-heading">Gravity Components vs. Ramp Angle</div>
                <div class="step-box"><strong>Compare ${a1}° to ${a2}°:</strong>
                  <div class="math-callout">
                    <span class="math-line">${K.tex(`F_{g\\parallel} = mg\\sin\\theta \\quad (\\sin\\theta\\uparrow \\implies F_{g\\parallel}\\uparrow)`)}</span>
                    <span class="math-line math-gap">${K.tex(`F_N = mg\\cos\\theta \\quad (\\cos\\theta\\downarrow \\implies F_N\\downarrow)`)}</span>
                  </div>
                </div>
                <div class="final-box">${K.tex("F_{g\\parallel}")} increases and ${K.tex("F_N")} decreases.</div>
              `
            };
          }
        },
        {
          key: "flat_vs_ramp",
          generate() {
            const K = window.PhysicsKit;
            const theta = pick([25, 30, 35]);
            return {
              params: { mode: "flat_vs_ramp", theta },
              prompt: `A block of weight Fg is moved from a flat horizontal floor onto a smooth inclined plane tilted at ${theta}°. How does the normal force acting on the block on the incline compare to Fg?`,
              hints: [
                `The normal force acts perpendicular to the ramp surface, balancing ${K.tex("F_{g\\perp}")}.`,
                `Use trigonometry on the gravity triangle: ${K.tex(`F_N = F_g\\cos(${theta}^\\circ)`)}.`
              ],
              solMath: `
                <div class="part-heading">Normal Force on an Incline</div>
                <div class="step-box"><strong>Balance Perpendicular Forces:</strong>
                  <div class="math-callout">${K.tex(`F_N = F_{g\\perp} = F_g\\cos ${theta}^\\circ < F_g`)}</div>
                </div>
                <div class="final-box">Less than ${K.tex("F_g")}, because ${K.tex(`F_N = F_g\\cos(${theta}^\\circ)`)}.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "flat_vs_ramp") {
          return {
            correct: {
              text: `Less than Fg, because the normal force equals Fg cos(${fmtNum(p.theta)}°).`,
              reason: "On an incline, the surface only supports the perpendicular component of gravity (FN = Fg cos θ < Fg)."
            },
            distractors: [
              {
                text: "Equal to Fg, because the block's weight has not changed.",
                reason: "Overgeneralizes FN = Fg from flat surfaces to inclined planes."
              },
              {
                text: "Greater than Fg, because the ramp pushes both upward and sideways against the block.",
                reason: "Assumes tilting adds extra contact force."
              },
              {
                text: `Equal to Fg sin(${fmtNum(p.theta)}°), because only the slope component acts on the ramp.`,
                reason: "Swaps sin θ (parallel component) and cos θ (perpendicular/normal component)."
              }
            ]
          };
        }
        if (p.mode === "par_vs_fn") {
          return {
            correct: {
              text: "Fg∥ increases and FN decreases.",
              reason: "As θ increases (0° to 90°), sin θ increases (raising Fg∥ = mg sin θ) while cos θ decreases (lowering FN = mg cos θ)."
            },
            distractors: [
              {
                text: "Both Fg∥ and FN increase.",
                reason: "Assumes both gravity components grow when the ramp becomes steeper."
              },
              {
                text: "Fg∥ decreases and FN increases.",
                reason: "Swaps sin θ and cos θ dependencies."
              },
              {
                text: "Fg∥ increases and FN stays equal to mg.",
                reason: "Assumes normal force stays equal to full weight regardless of angle."
              }
            ]
          };
        }
        return {
          correct: {
            text: "Both the normal force and the maximum static friction force decrease.",
            reason: "Raising θ lowers FN = mg cos θ, which directly lowers Ff,max = μs FN."
          },
          distractors: [
            {
              text: "Both the normal force and the maximum static friction force remain constant.",
              reason: "Assumes FN = mg on any ramp angle."
            },
            {
              text: "The normal force decreases, while the maximum static friction force increases.",
              reason: "Confuses needing more friction to stay put with having more maximum friction available."
            },
            {
              text: "Both the normal force and the maximum static friction force increase.",
              reason: "Reverses cos θ behavior as θ increases."
            }
          ]
        };
      },
      renderSVG(p) {
        return drawInclineSystemSVG({
          mode: "single_incline",
          theta: p.mode === "flat_vs_ramp" ? p.theta : p.a2,
          muIncline: p.mode === "fn_fric" ? 0.3 : 0,
          m1Label: "m",
          showComponents: true
        });
      }
    },

    // 10. FRICTIONLESS INCLINE + HANGING MASS: EQUILIBRIUM & DIRECTION
    {
      id: "incline-pulley-equilibrium",
      label: "Incline + Hanging Mass: Equilibrium & Motion",
      stories: [
        {
          key: "formula",
          generate() {
            const K = window.PhysicsKit;
            const theta = pick([28, 32, 37]);
            return {
              params: { mode: "formula", theta },
              prompt: `Two blocks are at rest in a frictionless pulley system tilted at angle θ = ${theta}°. Block 1 (weight W₁) hangs vertically and Block 2 (weight W₂) rests on the incline. Which equation must be true for equilibrium?`,
              hints: [
                `Along the string, the hanging weight ${K.tex("W_1")} pulls one way while Block 2's parallel weight component ${K.tex("W_2\\sin\\theta")} pulls the other way.`,
                `Set the opposing driving forces equal at equilibrium and solve for ${K.tex("W_2")}.`
              ],
              solMath: `
                <div class="part-heading">System Equilibrium (${K.tex("F_{\\text{net}} = 0")})</div>
                <div class="step-box"><strong>Balance Along the Rope:</strong>
                  <div class="math-callout">${K.tex(`W_1 = T = W_2\\sin\\theta \\implies W_2 = \\frac{W_1}{\\sin\\theta}`)}</div>
                </div>
                <div class="final-box">${K.tex("W_2 = W_1 / \\sin\\theta")}</div>
              `
            };
          }
        },
        {
          key: "equal_mass",
          generate() {
            const K = window.PhysicsKit;
            const m = pick([4.0, 5.0, 6.0]);
            const theta = pick([25, 30, 35]);
            return {
              params: { mode: "equal_mass", m, theta },
              prompt: `Two identical ${fmtNum(m)} kg blocks are connected over a frictionless pulley: Block 1 hangs vertically and Block 2 sits on a frictionless ${theta}° incline. When released from rest, which way does the system accelerate?`,
              hints: [
                `Compare the two competing driving forces along the string: ${K.tex("F_{g1} = mg")} vs. ${K.tex(`F_{g2\\parallel} = mg\\sin(${theta}^\\circ)`)}.`,
                `Since ${K.tex(`\\sin(${theta}^\\circ) < 1`)}, which side wins?`
              ],
              solMath: `
                <div class="part-heading">Compare System Driving Forces</div>
                <div class="step-box"><strong>Compare Hanging Weight vs. Slope Component:</strong>
                  <div class="math-callout">${K.tex(`F_{g1} = mg > F_{g2\\parallel} = mg\\sin ${theta}^\\circ \\implies F_{\\text{net}} > 0 \\text{ (Block 1 down)}`)}</div>
                </div>
                <div class="final-box">Block 1 accelerates downward, pulling Block 2 up the incline.</div>
              `
            };
          }
        },
        {
          key: "steepened",
          generate() {
            const K = window.PhysicsKit;
            const theta1 = pick([25, 30]);
            const theta2 = pick([45, 52]);
            return {
              params: { mode: "steepened", theta1, theta2 },
              prompt: `A hanging mass (Block 1) and a ramp mass (Block 2) sit in static equilibrium when a frictionless ramp is tilted at ${theta1}°. Without changing either mass, the ramp is tilted steeper to ${theta2}°. What happens when the system is released?`,
              hints: [
                `Initially ${K.tex(`W_1 = W_2\\sin(${theta1}^\\circ)`)}.`,
                `Raising the angle to ${theta2}° makes ${K.tex(`W_2\\sin(${theta2}^\\circ) > W_1`)}.`
              ],
              solMath: `
                <div class="part-heading">Effect of Steepening Ramp</div>
                <div class="step-box"><strong>Compare Driving Forces at ${theta2}°:</strong>
                  <div class="math-callout">${K.tex(`W_2\\sin ${theta2}^\\circ > W_2\\sin ${theta1}^\\circ = W_1 \\implies F_{\\text{net}} \\text{ points down the incline}`)}</div>
                </div>
                <div class="final-box">Block 2 slides down the incline, pulling Block 1 upward.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "formula") {
          return {
            correct: {
              text: "W₂ = W₁ / sin θ",
              reason: "At rest, tension T = W₁ balances the parallel component on the incline: W₁ = W₂ sin θ, so W₂ = W₁ / sin θ."
            },
            distractors: [
              {
                text: "W₂ = W₁ sin θ",
                reason: "Multiplies by sin θ instead of dividing, implying the ramp block is lighter than the hanging block."
              },
              {
                text: "W₂ = W₁ cos θ",
                reason: "Uses cos θ (normal component) instead of sin θ (parallel component)."
              },
              {
                text: "W₂ = W₁ / cos θ",
                reason: "Uses cos θ instead of sin θ when resolving gravity along the slope."
              }
            ]
          };
        }
        if (p.mode === "steepened") {
          return {
            correct: {
              text: "Block 2 slides down the incline, pulling Block 1 upward.",
              reason: "Increasing θ increases W₂ sin θ while W₁ stays unchanged, creating a net driving force down the incline."
            },
            distractors: [
              {
                text: "Block 1 accelerates downward, pulling Block 2 up the incline.",
                reason: "Reverses how increasing the ramp angle changes the parallel gravity component."
              },
              {
                text: "The system remains at rest because neither mass was changed.",
                reason: "Assumes equilibrium depends only on masses, ignoring the ramp angle."
              },
              {
                text: "Both blocks move at constant velocity instead of accelerating.",
                reason: "Confuses an unbalanced net force with constant-velocity motion."
              }
            ]
          };
        }
        return {
          correct: {
            text: "Block 1 accelerates downward, pulling Block 2 up the incline.",
            reason: `For equal masses, Block 1's full weight (mg) exceeds Block 2's parallel gravity component (mg sin ${fmtNum(p.theta)}°).`
          },
          distractors: [
            {
              text: "The system stays at rest because the two blocks have equal mass.",
              reason: "Assumes equal masses balance on a pulley regardless of the ramp."
            },
            {
              text: "Block 2 slides down the incline, pulling Block 1 upward.",
              reason: "Believes the ramp gives Block 2 an advantage over free-hanging gravity."
            },
            {
              text: "Block 1 moves downward at constant speed with zero acceleration.",
              reason: "Mistakes unbalanced forces (mg > mg sin θ) for uniform motion."
            }
          ]
        };
      },
      renderSVG(p) {
        return drawInclineSystemSVG({
          mode: "hanging_incline",
          theta: p.mode === "steepened" ? p.theta2 : p.theta,
          muIncline: 0,
          m1Label: p.mode === "formula" ? "W₁" : p.mode === "equal_mass" ? `${fmtNum(p.m)} kg` : "Block 1",
          m2Label: p.mode === "formula" ? "W₂" : p.mode === "equal_mass" ? `${fmtNum(p.m)} kg` : "Block 2",
          motionDir: p.mode === "formula" ? "at_rest" : null
        });
      }
    },

    // 11. STRING TENSION VS WEIGHT DURING ACCELERATION
    {
      id: "tension-vs-weight-accel",
      label: "String Tension vs. Weight During Acceleration",
      stories: [
        {
          key: "hang_up",
          generate() {
            const K = window.PhysicsKit;
            const mHang = pick([1.2, 1.5, 2.0]);
            const mCart = pick([3.6, 4.5, 5.5]);
            const theta = pick([26, 30, 34]);
            return {
              params: { mode: "hang_up", mHang, mCart, theta },
              prompt: `A ${fmtNum(mHang)} kg hanging mass is connected over a pulley to a ${fmtNum(mCart)} kg cart on a frictionless ${theta}° incline. When released, the cart slides down the incline and accelerates the ${fmtNum(mHang)} kg mass upward. How does the string tension T compare to the hanging mass's weight Fg?`,
              hints: [
                `Isolate only the ${fmtNum(mHang)} kg hanging mass and draw its free body diagram.`,
                `Since it accelerates UPWARD, ${K.tex("F_{\\text{larger}} - F_{\\text{smaller}} = ma")} means the upward force (${K.tex("T")}) must beat the downward force (${K.tex("F_g")}).`
              ],
              solMath: `
                <div class="part-heading">Isolate the Hanging Mass</div>
                <div class="step-box"><strong>Apply Newton's 2nd Law (${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}):</strong>
                  <div class="math-callout">${K.tex(`\\text{Accelerating UP} \\implies T - F_g = m_{\\text{hang}} a > 0 \\implies T > F_g`)}</div>
                </div>
                <div class="final-box">T is greater than Fg.</div>
              `
            };
          }
        },
        {
          key: "hang_down",
          generate() {
            const K = window.PhysicsKit;
            const mHang = pick([6.0, 8.0, 10]);
            const mRamp = pick([3.0, 4.0, 5.0]);
            const theta = pick([25, 30]);
            return {
              params: { mode: "hang_down", mHang, mRamp, theta },
              prompt: `A ${fmtNum(mHang)} kg hanging block accelerates downward, pulling a ${fmtNum(mRamp)} kg block up a ${theta}° incline. How does the tension T in the connecting string compare to the hanging block's weight Fg?`,
              hints: [
                `Isolate only the ${fmtNum(mHang)} kg hanging block.`,
                `Because it accelerates DOWNWARD, the downward force (${K.tex("F_g")}) must be greater than the upward tension (${K.tex("T")}).`
              ],
              solMath: `
                <div class="part-heading">Isolate the Hanging Block</div>
                <div class="step-box"><strong>Apply Newton's 2nd Law (${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}):</strong>
                  <div class="math-callout">${K.tex(`\\text{Accelerating DOWN} \\implies F_g - T = m_{\\text{hang}} a > 0 \\implies T < F_g`)}</div>
                </div>
                <div class="final-box">T is less than Fg.</div>
              `
            };
          }
        },
        {
          key: "ramp_down_table",
          generate() {
            const K = window.PhysicsKit;
            const m1 = pick([6.0, 7.0, 9.0]);
            const m2 = pick([4.0, 5.0]);
            const theta = pick([32, 38, 42]);
            return {
              params: { mode: "ramp_down_table", m1, m2, theta },
              prompt: `A ${fmtNum(m1)} kg block accelerates down a frictionless ${theta}° incline while pulling a ${fmtNum(m2)} kg block across a flat table. How does the rope tension T compare to the incline block's parallel gravity component (m₁g sin ${theta}°)?`,
              hints: [
                `Isolate the ${fmtNum(m1)} kg block sliding down the incline.`,
                `For it to accelerate down the ramp, ${K.tex(`m_1 g\\sin ${theta}^\\circ - T = m_1 a > 0`)}.`
              ],
              solMath: `
                <div class="part-heading">Isolate the Incline Block</div>
                <div class="step-box"><strong>Apply Newton's 2nd Law Along the Slope:</strong>
                  <div class="math-callout">${K.tex(`m_1 g\\sin ${theta}^\\circ - T = m_1 a > 0 \\implies T < m_1 g\\sin ${theta}^\\circ`)}</div>
                </div>
                <div class="final-box">${K.tex(`T \\text{ is less than } m_1 g\\sin(${theta}^\\circ)`)}.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "ramp_down_table") {
          return {
            correct: {
              text: `T is less than m₁g sin(${fmtNum(p.theta)}°), because the incline block accelerates down the ramp.`,
              reason: "By Newton's 2nd Law on Block 1: m₁g sin θ - T = m₁a > 0, so T must be smaller than m₁g sin θ."
            },
            distractors: [
              {
                text: `T is equal to m₁g sin(${fmtNum(p.theta)}°), because the string transmits the entire slope force.`,
                reason: "Assumes T equals the driving force even when the block is accelerating."
              },
              {
                text: `T is greater than m₁g sin(${fmtNum(p.theta)}°), because the rope must pull both blocks.`,
                reason: "Reverses the net force inequality (if T > m₁g sin θ, the block would accelerate UP the ramp)."
              },
              {
                text: "T is zero because the incline is frictionless.",
                reason: "Confuses frictionless surface with slack/zero-tension rope."
              }
            ]
          };
        }
        if (p.mode === "hang_up") {
          return {
            correct: {
              text: "T is greater than Fg, because the hanging mass is accelerating upward.",
              reason: "Upward acceleration requires a net upward force: T - Fg = ma > 0, so T > Fg."
            },
            distractors: [
              {
                text: "T is equal to Fg, because tension in a vertical string always equals the hanging weight.",
                reason: "Classic misconception: T = mg applies only when acceleration is zero."
              },
              {
                text: "T is less than Fg, because the cart on the incline shares some of the hanging weight.",
                reason: "Reverses the net force direction needed to accelerate upward."
              },
              {
                text: "T is zero while the cart moves freely down the incline.",
                reason: "Assumes a downward-sliding cart puts no tension in the rope."
              }
            ]
          };
        }
        return {
          correct: {
            text: "T is less than Fg, because the hanging block is accelerating downward.",
            reason: "Downward acceleration requires a net downward force: Fg - T = ma > 0, so T < Fg."
          },
          distractors: [
            {
              text: "T is equal to Fg, because the hanging block pulls the string with its full weight.",
              reason: "Assumes tension always equals the hanging block's weight even during acceleration."
            },
            {
              text: "T is greater than Fg, because the rope must lift the ramp block uphill.",
              reason: "Forgets that if T > Fg, the hanging block would accelerate upward instead of downward."
            },
            {
              text: "T is zero because the hanging block is falling.",
              reason: "Confuses accelerating while tethered with free fall."
            }
          ]
        };
      },
      renderSVG(p) {
        if (p.mode === "ramp_down_table") {
          return drawInclineSystemSVG({
            mode: "table_incline",
            theta: p.theta,
            muIncline: 0,
            muTable: 0.2,
            m1Label: `${fmtNum(p.m1)} kg`,
            m2Label: `${fmtNum(p.m2)} kg`,
            motionDir: "down_incline"
          });
        }
        return drawInclineSystemSVG({
          mode: "hanging_incline",
          theta: p.theta,
          muIncline: 0,
          m1Label: `${fmtNum(p.mHang)} kg`,
          m2Label: `${fmtNum(p.mode === "hang_up" ? p.mCart : p.mRamp)} kg`,
          motionDir: p.mode === "hang_up" ? "down_incline" : "up_incline"
        });
      }
    },

    // 12. DIRECTION OF FRICTION IN COUPLED INCLINE SYSTEMS
    {
      id: "incline-friction-direction",
      label: "Direction of Friction on an Incline",
      stories: [
        {
          key: "moving_up",
          generate() {
            const K = window.PhysicsKit;
            const m = pick([8.0, 11, 14]);
            const theta = pick([24, 27, 32]);
            return {
              params: { mode: "moving_up", m, theta },
              prompt: `A ${fmtNum(m)} kg block is pulled up a rough ${theta}° incline by a hanging mass connected over a pulley. While the ${fmtNum(m)} kg block slides up the incline, in what direction does kinetic friction act on it?`,
              hints: [
                `Kinetic friction always acts parallel to the contact surface, directly opposing the direction of sliding motion.`,
                `Since the block is sliding UP the ramp, friction points opposite to up-the-ramp motion (alongside ${K.tex("F_{g\\parallel}")}).`
              ],
              solMath: `
                <div class="part-heading">Kinetic Friction Direction</div>
                <div class="step-box"><strong>Oppose Relative Sliding Motion:</strong>
                  <div class="math-callout">${K.tex(`\\vec{v} \\text{ points UP incline} \\implies \\vec{F}_f \\text{ points DOWN incline (with } F_{g\\parallel})`)}</div>
                </div>
                <div class="final-box">Down the incline, in the same direction as the parallel component of gravity.</div>
              `
            };
          }
        },
        {
          key: "moving_down",
          generate() {
            const K = window.PhysicsKit;
            const m = pick([9.0, 12, 15]);
            const theta = pick([30, 35, 40]);
            return {
              params: { mode: "moving_down", m, theta },
              prompt: `A ${fmtNum(m)} kg block slides down a rough ${theta}° incline while connected by a string to a lighter hanging mass (pulling the hanging mass upward). While moving down the incline, which way does kinetic friction act on the ${fmtNum(m)} kg block?`,
              hints: [
                `Kinetic friction always opposes the direction of sliding motion along the ramp.`,
                `Since the block moves DOWN the ramp, friction pushes UP the ramp (the same direction the rope pulls).`
              ],
              solMath: `
                <div class="part-heading">Kinetic Friction Direction</div>
                <div class="step-box"><strong>Oppose Relative Sliding Motion:</strong>
                  <div class="math-callout">${K.tex(`\\vec{v} \\text{ points DOWN incline} \\implies \\vec{F}_f \\text{ points UP incline (with } T)`)}</div>
                </div>
                <div class="final-box">Up the incline, in the same direction as the string tension.</div>
              `
            };
          }
        },
        {
          key: "static_tend_down",
          generate() {
            const K = window.PhysicsKit;
            const m = pick([7.0, 10, 12]);
            const theta = pick([28, 34]);
            return {
              params: { mode: "static_tend_down", m, theta },
              prompt: `A ${fmtNum(m)} kg block sits at rest on a rough ${theta}° incline tethered to a light hanging mass. If friction were suddenly removed, the ${fmtNum(m)} kg block would slide down the incline. Which way does static friction currently act on the ${fmtNum(m)} kg block?`,
              hints: [
                `Static friction always opposes the direction the object WOULD slide if there were no friction.`,
                `Since it tends to slip DOWN the ramp, static friction helps tension hold it UP the ramp.`
              ],
              solMath: `
                <div class="part-heading">Static Friction Direction</div>
                <div class="step-box"><strong>Oppose Impending Slip:</strong>
                  <div class="math-callout">${K.tex(`\\text{Tendency to slip DOWN} \\implies \\vec{F}_s \\text{ points UP incline (assisting } T)`)}</div>
                </div>
                <div class="final-box">Up the incline, assisting tension in preventing the block from sliding down.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "moving_up") {
          return {
            correct: {
              text: "Down the incline, in the same direction as the parallel component of gravity.",
              reason: "Kinetic friction always opposes sliding motion: since the block moves UP the ramp, friction points DOWN the ramp alongside Fg∥."
            },
            distractors: [
              {
                text: "Up the incline, opposite to the parallel component of gravity.",
                reason: "Assumes incline friction always points uphill regardless of motion direction."
              },
              {
                text: "Perpendicular to the incline, in the same direction as the normal force.",
                reason: "Confuses friction direction (parallel to surface) with normal force direction."
              },
              {
                text: "Horizontally to the left, opposing the hanging mass.",
                reason: "Forgets that surface friction acts parallel to the contact surface."
              }
            ]
          };
        }
        if (p.mode === "moving_down") {
          return {
            correct: {
              text: "Up the incline, in the same direction as the string tension.",
              reason: "Since the block slides DOWN the ramp, kinetic friction opposes that motion by pointing UP the ramp alongside tension."
            },
            distractors: [
              {
                text: "Down the incline, in the same direction as the block's motion.",
                reason: "Reverses the rule that kinetic friction opposes sliding motion."
              },
              {
                text: "Straight downward vertically, adding to the block's weight.",
                reason: "Confuses friction direction with gravity direction."
              },
              {
                text: "Perpendicular to the incline, opposite to the normal force.",
                reason: "Confuses friction with a vertical/normal force."
              }
            ]
          };
        }
        return {
          correct: {
            text: "Up the incline, assisting tension in preventing the block from sliding down.",
            reason: "Static friction opposes the impending slip (downhill), so it points uphill."
          },
          distractors: [
            {
              text: "Down the incline, helping the hanging mass balance gravity.",
              reason: "Misidentifies the direction of impending slip."
            },
            {
              text: "Zero, because static friction acts only after the block starts moving.",
              reason: "Assumes friction is absent whenever an object is stationary."
            },
            {
              text: "Perpendicular to the incline, supporting the normal force.",
              reason: "Confuses friction (parallel to surface) with normal force."
            }
          ]
        };
      },
      renderSVG(p) {
        return drawInclineSystemSVG({
          mode: "hanging_incline",
          theta: p.theta,
          muIncline: 0.25,
          m1Label: "m₁",
          m2Label: `${fmtNum(p.m)} kg`,
          motionDir: p.mode === "moving_up" ? "up_incline" : p.mode === "moving_down" ? "down_incline" : "at_rest"
        });
      }
    },

    // 13. COUPLED INCLINE + TABLE: CHANGING MASS, FRICTION, OR ANGLE
    {
      id: "table-incline-changes",
      label: "Incline + Table System: Changing Parameters",
      stories: [
        {
          key: "add_friction",
          generate() {
            const K = window.PhysicsKit;
            const m1 = pick([5.0, 6.0, 8.0]);
            const m2 = pick([4.0, 5.0]);
            const theta = pick([35, 40]);
            return {
              params: { mode: "add_friction", m1, m2, theta },
              prompt: `Block 1 (${fmtNum(m1)} kg) slides down a frictionless ${theta}° incline, pulling Block 2 (${fmtNum(m2)} kg) across a frictionless horizontal table. Friction is then added to the horizontal table (though Block 1 still slides down). How do the system's acceleration and rope tension change?`,
              hints: [
                `First find system acceleration: ${K.tex("a = F_{\\text{net}} / m_{\\text{total}}")}. Adding opposing friction lowers ${K.tex("F_{\\text{net}}")} and therefore lowers ${K.tex("a")}.`,
                `Now isolate Block 1 on the frictionless incline: ${K.tex(`T = m_1(g\\sin ${theta}^\\circ - a)`)}. If ${K.tex("a")} gets smaller, what happens to ${K.tex("T")}?`
              ],
              solMath: `
                <div class="part-heading">System Acceleration &amp; Tension Analysis</div>
                <div class="step-box"><strong>Step 1 — Whole System (${K.tex("F_{\\text{net}} = m_{\\text{total}} a")}):</strong>
                  <div class="math-callout">${K.tex(`a = \\frac{m_1 g\\sin ${theta}^\\circ - F_f}{m_1 + m_2} \\implies \\text{Adding } F_f \\text{ decreases } a`)}</div>
                </div>
                <div class="step-box"><strong>Step 2 — Isolate Block 1:</strong>
                  <div class="math-callout">${K.tex(`m_1 g\\sin ${theta}^\\circ - T = m_1 a \\implies T = m_1(g\\sin ${theta}^\\circ - a) \\implies a\\downarrow \\text{ makes } T\\uparrow`)}</div>
                </div>
                <div class="final-box">Acceleration decreases and rope tension increases.</div>
              `
            };
          }
        },
        {
          key: "add_mass_table",
          generate() {
            const K = window.PhysicsKit;
            const m1 = pick([6.0, 7.5]);
            const m2 = pick([3.0, 4.0]);
            const theta = pick([32, 36]);
            return {
              params: { mode: "add_mass_table", m1, m2, theta },
              prompt: `Block 1 (${fmtNum(m1)} kg) slides down a frictionless ${theta}° incline, pulling Block 2 (${fmtNum(m2)} kg) across a frictionless horizontal table. Extra mass is placed on top of Block 2 so its mass increases. How do the system's acceleration and rope tension change?`,
              hints: [
                `Whole system: the driving force ${K.tex(`m_1 g\\sin ${theta}^\\circ`)} is unchanged, while ${K.tex("m_{\\text{total}}")} increases, so ${K.tex("a")} decreases.`,
                `Isolate Block 1 (whose mass did not change!): ${K.tex(`T = m_1(g\\sin ${theta}^\\circ - a)`)}. Smaller ${K.tex("a")} yields larger ${K.tex("T")}.`
              ],
              solMath: `
                <div class="part-heading">System Acceleration &amp; Tension Analysis</div>
                <div class="step-box"><strong>Step 1 — Whole System:</strong>
                  <div class="math-callout">${K.tex(`a = \\frac{m_1 g\\sin ${theta}^\\circ}{m_1 + m_2} \\implies m_2\\uparrow \\text{ makes } a\\downarrow`)}</div>
                </div>
                <div class="step-box"><strong>Step 2 — Isolate Block 1:</strong>
                  <div class="math-callout">${K.tex(`T = m_1(g\\sin ${theta}^\\circ - a) \\implies a\\downarrow \\text{ makes } T\\uparrow`)}</div>
                </div>
                <div class="final-box">Acceleration decreases and rope tension increases.</div>
              `
            };
          }
        },
        {
          key: "steeper_angle",
          generate() {
            const K = window.PhysicsKit;
            const m1 = pick([6.0, 8.0]);
            const m2 = pick([4.0, 5.0]);
            const theta = pick([25, 30]);
            return {
              params: { mode: "steeper_angle", m1, m2, theta },
              prompt: `Block 1 (${fmtNum(m1)} kg) slides down a frictionless ${theta}° incline, pulling Block 2 (${fmtNum(m2)} kg) across a frictionless horizontal table. If the incline angle is made steeper (same masses, still frictionless), how do the system's acceleration and rope tension change?`,
              hints: [
                `Steepening the ramp increases the driving force ${K.tex("m_1 g\\sin\\theta")} while ${K.tex("m_1 + m_2")} stays constant, so ${K.tex("a")} increases.`,
                `Isolate Block 2 on the frictionless table: ${K.tex("T = m_2 a")}. What happens to ${K.tex("T")} when ${K.tex("a")} increases?`
              ],
              solMath: `
                <div class="part-heading">System Acceleration &amp; Tension Analysis</div>
                <div class="step-box"><strong>Step 1 — Whole System:</strong>
                  <div class="math-callout">${K.tex(`a = \\frac{m_1 g\\sin\\theta}{m_1 + m_2} \\implies \\theta\\uparrow \\text{ makes } a\\uparrow`)}</div>
                </div>
                <div class="step-box"><strong>Step 2 — Isolate Block 2 (Frictionless Table):</strong>
                  <div class="math-callout">${K.tex(`T = m_2 a \\implies a\\uparrow \\text{ makes } T\\uparrow`)}</div>
                </div>
                <div class="final-box">Acceleration increases and rope tension increases.</div>
              `
            };
          }
        }
      ],
      buildChoices(p) {
        if (p.mode === "steeper_angle") {
          return {
            correct: {
              text: "Acceleration increases and rope tension increases.",
              reason: "A steeper angle increases m₁g sin θ, raising system acceleration a; since T = m₂a on the frictionless table, tension also increases."
            },
            distractors: [
              {
                text: "Acceleration increases and rope tension decreases.",
                reason: "Forgets that accelerating Block 2 faster across a frictionless table requires a larger horizontal rope pull (T = m₂a)."
              },
              {
                text: "Acceleration increases and rope tension stays the same.",
                reason: "Assumes tension depends only on Block 2's fixed mass."
              },
              {
                text: "Acceleration decreases and rope tension increases.",
                reason: "Reverses the effect of steepening the driving ramp."
              }
            ]
          };
        }
        const cause = p.mode === "add_friction"
          ? "Adding friction opposes motion and reduces a; for Block 1, T = m₁(g sin θ - a), so smaller a yields larger T."
          : "Adding mass to Block 2 raises total inertia (reducing a); for Block 1, T = m₁(g sin θ - a), so smaller a yields larger T.";
        return {
          correct: {
            text: "Acceleration decreases and rope tension increases.",
            reason: cause
          },
          distractors: [
            {
              text: "Acceleration decreases and rope tension decreases.",
              reason: "Intuitively assumes slower acceleration must mean less tension, forgetting T = m₁(g sin θ - a)."
            },
            {
              text: "Acceleration decreases and rope tension stays the same.",
              reason: "Assumes rope tension is fixed by Block 1's weight alone."
            },
            {
              text: "Acceleration stays the same and rope tension increases.",
              reason: "Ignores the change in net force or total system mass."
            }
          ]
        };
      },
      renderSVG(p) {
        return drawInclineSystemSVG({
          mode: "table_incline",
          theta: p.theta,
          muIncline: 0,
          muTable: p.mode === "add_friction" ? 0.3 : 0,
          m1Label: `${fmtNum(p.m1)} kg`,
          m2Label: p.mode === "add_mass_table" ? `${fmtNum(p.m2)}kg + Δm` : `${fmtNum(p.m2)} kg`,
          motionDir: "down_incline"
        });
      }
    }
  ];

  // --- BUNDLE FACTORY ---
  function makeTopic(arch) {
    return {
      id: arch.id,
      label: arch.label,
      isMC: true,
      targetCount: 2,
      generate: ({ subtypeKey } = {}) => {
        const K = window.PhysicsKit;
        const chosenStory = subtypeKey
          ? (arch.stories.find(s => s.key === subtypeKey) || pick(arch.stories))
          : pick(arch.stories);

        const variant = chosenStory.generate();
        const choices = arch.buildChoices(variant.params);

        const allRaw = [
          { text: choices.correct.text, isCorrect: true, feedback: choices.correct.reason },
          ...choices.distractors.map(d => ({ text: d.text, isCorrect: false, feedback: d.reason }))
        ];

        const letters = ["A", "B", "C", "D"];
        const options = K.smartExamSort(allRaw).map((o, idx) => ({
          letter: letters[idx],
          text: o.text,
          isCorrect: o.isCorrect,
          feedback: o.feedback
        }));

        const svgQ = arch.renderSVG(variant.params, false);
        const svgSol = arch.renderSVG(variant.params, true);

        const solutionHtml = svgSol
          ? `
            <div class="diagram-summary-row">
              <div class="panel">
                <span class="panel-label">Conceptual Diagram</span>
                <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${svgSol}</div>
              </div>
              <div class="panel">
                <span class="panel-label">Key Principle</span>
                <div style="font-size:13px; line-height:1.55; color:#1e293b;">
                  ${choices.correct.reason}
                </div>
              </div>
            </div>
            <div>${variant.solMath}</div>
          `
          : `<div>${variant.solMath}</div>`;

        return {
          type: "mc",
          subtypeKey: chosenStory.key,
          prompt: variant.prompt,
          svgQuestion: svgQ,
          options,
          hints: variant.hints,
          solutionHtml
        };
      }
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "3204-ps07-inclines-equilibrium-conceptual",
    setCode: "ps07",
    course: "Physics 3204",
    courseCode: "3204",
    testCode: "test4",
    testLabel: "Test 4 (PS 07 & PS 08)",
    unit: "Unit 3: Equilibrium & Inclines",
    practiceSet: "PS 07: Inclines & Equilibrium Conceptual",
    isMC: true,
    topics: archetypes.map(makeTopic)
  });
})();
