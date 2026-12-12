(function () {
  const K = window.PhysicsKit;
  const g = 9.81;

  function snapGen(val, sf) {
    return Number(Number(val).toPrecision(sf));
  }

  function formatSixDigits(val) {
    if (Math.abs(val) < 1e-12) return "0";
    return parseFloat(Number(val).toPrecision(5)).toString();
  }

  function drawQuestionDiagram(p) {
    const sf = p.sigFigs;
    const svgW = 350, svgH = 175;
    const boxW = 54, boxH = 44;
    const cx = 135;
    const boxLeft = cx - boxW / 2;
    const boxRight = cx + boxW / 2;
    const boxBottom = 138;
    const boxTop = boxBottom - boxH;
    const isPull = (p.action === "pull");

    const angleRad = p.angle * (Math.PI / 180);
    const appLen = 68;
    const startX = boxRight;
    const startY = boxTop + 18;
    const endX = startX + appLen * Math.cos(angleRad);
    const endY = isPull
      ? (startY - appLen * Math.sin(angleRad))
      : (startY + appLen * Math.sin(angleRad));

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%; height:auto; background:#fff;">`;

    const groundRight = isPull ? (svgW - 24) : (boxRight + 36);
    svg += `<line x1="24" y1="${boxBottom}" x2="${groundRight}" y2="${boxBottom}" stroke="#000" stroke-width="3.5"/>`;

    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" rx="3" fill="#fff" stroke="#000" stroke-width="2.1"/>`;
    svg += `<text x="${cx}" y="${boxTop + boxH / 2 + 4.5}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" text-anchor="middle">${K.formatSigFigs(p.mass, sf)} kg</text>`;

    svg += `<line x1="${startX}" y1="${startY}" x2="${startX + 44}" y2="${startY}" stroke="#64748b" stroke-width="1.4" stroke-dasharray="3,3"/>`;
    const arcR = 22;
    const arcX = startX + arcR * Math.cos(angleRad);
    const arcY = isPull ? (startY - arcR * Math.sin(angleRad)) : (startY + arcR * Math.sin(angleRad));
    svg += `<path d="M ${startX + arcR} ${startY} A ${arcR} ${arcR} 0 0 ${isPull ? 0 : 1} ${arcX.toFixed(1)} ${arcY.toFixed(1)}" fill="none" stroke="#334155" stroke-width="1.4"/>`;

    const angLblX = startX + 32 * Math.cos(angleRad * 0.5);
    const angLblY = isPull ? (startY - 32 * Math.sin(angleRad * 0.5) + 4) : (startY + 32 * Math.sin(angleRad * 0.5) + 4);
    svg += `<text x="${angLblX.toFixed(1)}" y="${angLblY.toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="12" font-weight="bold" fill="#334155">${K.formatSigFigs(p.angle, sf)}°</text>`;

    svg += `<line x1="${startX}" y1="${startY}" x2="${endX.toFixed(1)}" y2="${endY.toFixed(1)}" stroke="#1d4ed8" stroke-width="2.3"/>`;
    const headLen = 8.5;
    const ang = Math.atan2(endY - startY, endX - startX);
    const p2x = endX - headLen * Math.cos(ang - Math.PI / 6);
    const p2y = endY - headLen * Math.sin(ang - Math.PI / 6);
    const p3x = endX - headLen * Math.cos(ang + Math.PI / 6);
    const p3y = endY - headLen * Math.sin(ang + Math.PI / 6);
    svg += `<polygon points="${endX.toFixed(1)},${endY.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)}" fill="#1d4ed8"/>`;

    svg += `<text x="${(endX + 7).toFixed(1)}" y="${(isPull ? endY - 5 : endY + 10).toFixed(1)}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" fill="#1d4ed8">${K.formatSigFigs(p.fapp, sf)} N</text>`;

    const muLbl = (p.target === "findMu") ? "μ = ?" : `μ = ${K.formatSigFigs(p.mu, sf)}`;
    svg += `<text x="${cx}" y="${boxBottom + 20}" font-family="Times New Roman, Georgia, serif" font-size="12.5" font-weight="bold" text-anchor="middle">${muLbl}</text>`;

    svg += `</svg>`;
    return svg;
  }

  function drawObliqueFBD(p) {
    const sf = p.sigFigs;
    const svgW = 400, svgH = 205;
    const boxW = 50, boxH = 50;
    const cx = svgW / 2;
    const boxLeft = cx - boxW / 2;
    const boxRight = cx + boxW / 2;
    const boxTop = 75;
    const boxBottom = boxTop + boxH;
    const cy = boxTop + boxH / 2;
    const isPull = (p.action === "pull");

    const fnLen = isPull ? 34 : 54;
    const fgLen = isPull ? 48 : 42;
    const appLen = 70;
    const ffLen = 44;

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%; height:auto; background:#fff;">`;

    const groundRight = isPull ? (svgW - 30) : (boxRight + 40);
    svg += `<line x1="30" y1="${boxBottom}" x2="${groundRight}" y2="${boxBottom}" stroke="#000" stroke-width="4"/>`;
    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" fill="#ffffff" stroke="#000" stroke-width="2"/>`;

    const tStyle = 'font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#000;';
    const subStyle = 'font-family:-apple-system,sans-serif; font-size:8.5px; font-weight:bold; fill:#000;';

    // Friction (Left)
    svg += `<line x1="${boxLeft}" y1="${cy}" x2="${boxLeft - ffLen}" y2="${cy}" stroke="#b91c1c" stroke-width="2"/>`;
    svg += `<polygon points="${boxLeft - ffLen},${cy - 4} ${boxLeft - ffLen - 8},${cy} ${boxLeft - ffLen},${cy + 4}" fill="#b91c1c"/>`;
    svg += `<text x="${boxLeft - ffLen - 8}" y="${cy - 8}" style="font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#b91c1c;" text-anchor="middle">F<tspan dy="3" style="font-size:8.5px; fill:#b91c1c;">friction</tspan></text>`;

    // Normal (Up)
    svg += `<line x1="${cx}" y1="${boxTop}" x2="${cx}" y2="${boxTop - fnLen}" stroke="#000" stroke-width="2"/>`;
    svg += `<polygon points="${cx},${boxTop - fnLen - 8} ${cx - 4},${boxTop - fnLen} ${cx + 4},${boxTop - fnLen}" fill="#000"/>`;
    svg += `<text x="${cx + 28}" y="${boxTop - fnLen + 4}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">normal</tspan></text>`;

    // Gravity (Down)
    svg += `<line x1="${cx}" y1="${boxBottom}" x2="${cx}" y2="${boxBottom + fgLen}" stroke="#000" stroke-width="2"/>`;
    svg += `<polygon points="${cx},${boxBottom + fgLen + 8} ${cx - 4},${boxBottom + fgLen} ${cx + 4},${boxBottom + fgLen}" fill="#000"/>`;
    svg += `<text x="${cx + 28}" y="${boxBottom + fgLen - 4}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">gravity</tspan></text>`;

    // Oblique Applied Force & Components
    const angleRad = p.angle * (Math.PI / 180);
    const startX = boxRight, startY = boxTop + 15;
    const endX = startX + appLen * Math.cos(angleRad);
    const endY = isPull ? (startY - appLen * Math.sin(angleRad)) : (startY + appLen * Math.sin(angleRad));

    svg += `<line x1="${startX}" y1="${startY}" x2="${endX.toFixed(1)}" y2="${startY}" stroke="#666" stroke-width="1.5" stroke-dasharray="3,3"/>`;
    svg += `<line x1="${endX.toFixed(1)}" y1="${startY}" x2="${endX.toFixed(1)}" y2="${endY.toFixed(1)}" stroke="#666" stroke-width="1.5" stroke-dasharray="3,3"/>`;

    const arcR = 18;
    const arcDestX = startX + arcR * Math.cos(angleRad);
    const arcDestY = isPull ? (startY - arcR * Math.sin(angleRad)) : (startY + arcR * Math.sin(angleRad));
    svg += `<path d="M ${startX + arcR} ${startY} A ${arcR} ${arcR} 0 0 ${isPull ? 0 : 1} ${arcDestX.toFixed(1)} ${arcDestY.toFixed(1)}" fill="none" stroke="#444" stroke-width="1.5"/>`;

    svg += `<line x1="${startX}" y1="${startY}" x2="${endX.toFixed(1)}" y2="${endY.toFixed(1)}" stroke="#1d4ed8" stroke-width="2.2"/>`;
    const headLen = 8;
    const ang = Math.atan2(endY - startY, endX - startX);
    const p2x = endX - headLen * Math.cos(ang - Math.PI / 6);
    const p2y = endY - headLen * Math.sin(ang - Math.PI / 6);
    const p3x = endX - headLen * Math.cos(ang + Math.PI / 6);
    const p3y = endY - headLen * Math.sin(ang + Math.PI / 6);
    svg += `<polygon points="${endX.toFixed(1)},${endY.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)}" fill="#1d4ed8"/>`;

    svg += `<text x="${(endX + 8).toFixed(1)}" y="${(isPull ? endY - 4 : endY + 8).toFixed(1)}" style="font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#1d4ed8;">${K.formatSigFigs(p.fapp, sf)} N</text>`;

    svg += `</svg>`;
    return svg;
  }

  function computeOblique(p) {
    const rad = p.angle * (Math.PI / 180);
    p.fx = p.fapp * Math.cos(rad);
    p.fy = p.fapp * Math.sin(rad);
    p.fg = p.mass * g;
    p.fn = (p.action === "pull") ? (p.fg - p.fy) : (p.fg + p.fy);
    p.ff = p.mu * p.fn;
    p.fnet = p.fx - p.ff;
    p.accel = p.fnet / p.mass;
    return p;
  }

  function createProblem(action, target) {
    const sf = K.pickRand([2, 3]);
    const p = { action, target, sigFigs: sf };

    for (let attempt = 0; attempt < 60; attempt++) {
      p.mass = snapGen(K.randBetween(25, 55), sf);
      p.angle = snapGen(K.randBetween(22, 44), sf);
      p.mu = snapGen(K.randBetween(0.12, 0.28), sf);

      const rad = p.angle * (Math.PI / 180);
      const fgApprox = p.mass * g;
      if (action === "pull") {
        const maxSafe = (fgApprox * 0.62) / Math.sin(rad);
        if (maxSafe <= 150) continue;
        p.fapp = snapGen(K.randBetween(140, maxSafe), sf);
      } else {
        p.fapp = snapGen(K.randBetween(170, 290), sf);
      }

      computeOblique(p);
      if (target === "findMu") {
        p.accel = snapGen(p.accel, sf);
        p.fnet = p.mass * p.accel;
        p.ff = p.fx - p.fnet;
        p.mu = p.ff / p.fn;
      }

      if (p.fn > fgApprox * 0.25 && p.accel >= 0.55 && p.mu >= 0.08 && p.ff > 5) break;
    }

    const mStr = `${K.formatSigFigs(p.mass, sf)} kg`;
    const fStr = `${K.formatSigFigs(p.fapp, sf)} N`;
    const angStr = `${K.formatSigFigs(p.angle, sf)}°`;
    const muStr = `${K.formatSigFigs(p.mu, sf)}`;
    const aStr = `${K.formatSigFigs(p.accel, sf)} m/s²`;

    const mTex = K.texSigFigs(p.mass, sf);
    const fTex = K.texSigFigs(p.fapp, sf);
    const angTex = K.texSigFigs(p.angle, sf);
    const muTex = K.texSigFigs(p.mu, sf);
    const aTex = K.texSigFigs(p.accel, sf);

    const fxSix = formatSixDigits(p.fx), fySix = formatSixDigits(p.fy);
    const fgSix = formatSixDigits(p.fg), fnSix = formatSixDigits(p.fn);
    const ffSix = formatSixDigits(p.ff), fnetSix = formatSixDigits(p.fnet);

    let prompt = "", targets = [], hint1 = "", hint2 = "", mathHtml = "", rows = "";
    const verbPhrase = (action === "pull")
      ? `pulled across a horizontal floor by a ${fStr} force acting at ${angStr} above the horizontal`
      : `pushed across a horizontal floor with a force of ${fStr} acting at ${angStr} below the horizontal`;

    rows = `
      <tr><td>Mass (m):</td><td>${mStr}</td></tr>
      <tr><td>Applied Force (F):</td><td>${fStr} at ${angStr} ${action === "pull" ? "above" : "below"} horiz.</td></tr>
    `;

    if (target === "findAccel") {
      prompt = `A ${mStr} box is ${verbPhrase}. If the coefficient of kinetic friction is ${muStr}, calculate the acceleration of the box.`;
      targets = [{ id: "a", label: "Acceleration (a)", expected: p.accel, unit: "m/s²", hasDirection: false, sigFigs: sf }];
      rows += `<tr><td>Friction Coeff. (&mu;):</td><td>${muStr}</td></tr><tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;
      hint1 = `Break the angled force into components first: ${K.tex("F_x = F\\cos\\theta")} and ${K.tex("F_y = F\\sin\\theta")}.`;
      hint2 = (action === "pull")
        ? `Pulling <strong>upward</strong> reduces the normal force: ${K.tex("F_{\\text{normal}} = F_g - F_y")}. Then calculate ${K.tex("F_{\\text{friction}} = \\mu F_{\\text{normal}}")}, ${K.tex("F_{\\text{net}} = F_x - F_{\\text{friction}}")}, and ${K.tex("a = F_{\\text{net}} / m")}.`
        : `Pushing <strong>downward</strong> increases the normal force: ${K.tex("F_{\\text{normal}} = F_g + F_y")}. Then calculate ${K.tex("F_{\\text{friction}} = \\mu F_{\\text{normal}}")}, ${K.tex("F_{\\text{net}} = F_x - F_{\\text{friction}}")}, and ${K.tex("a = F_{\\text{net}} / m")}.`;

      mathHtml = `
        <div class="part-heading">Oblique Force &amp; Friction Solution</div>
        <div class="step-box"><strong>Step 1 — Components of Applied Force:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_x = (\\cos ${angTex}^\\circ)(${fTex}\\text{ N}) = ${fxSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_y = (\\sin ${angTex}^\\circ)(${fTex}\\text{ N}) = ${fySix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Gravity (${K.tex("F_{\\text{gravity}}")}) &amp; Normal Force (${K.tex("F_{\\text{normal}}")}):</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{gravity}} = mg = (${mTex}\\text{ kg})(9.81\\text{ N/kg}) = ${fgSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{normal}} = F_{\\text{gravity}} ${action === "pull" ? "-" : "+"} F_y = ${fgSix}\\text{ N} ${action === "pull" ? "-" : "+"} ${fySix}\\text{ N} = ${fnSix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 3 — Kinetic Friction (${K.tex("F_{\\text{friction}}")}):</strong>
          <div class="math-callout">${K.tex(`F_{\\text{friction}} = \\mu F_{\\text{normal}} = (${muTex})(${fnSix}\\text{ N}) = ${ffSix}\\text{ N}`)}</div>
        </div>
        <div class="step-box"><strong>Step 4 — Net Horizontal Force &amp; Acceleration:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = F_x - F_{\\text{friction}} = ${fxSix}\\text{ N} - ${ffSix}\\text{ N} = ${fnetSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`a = \\frac{F_{\\text{net}}}{m} = \\frac{${fnetSix}\\text{ N}}{${mTex}\\text{ kg}} = ${formatSixDigits(p.accel)}\\text{ m/s}^2 \\approx ${aTex}\\text{ m/s}^2`)}</span>
          </div>
        </div>
        <div class="final-box">Acceleration (a) = ${aStr}</div>
      `;
    } else if (target === "findFnFf") {
      prompt = `A ${mStr} box is ${verbPhrase}. If the coefficient of kinetic friction is ${muStr}, find (a) the normal force on the box and (b) the kinetic friction force.`;
      targets = [
        { id: "fn", label: "(a) Normal Force (F_N)", expected: p.fn, unit: "N", hasDirection: false, sigFigs: sf },
        { id: "ff", label: "(b) Friction Force (F_f)", expected: p.ff, unit: "N", hasDirection: false, sigFigs: sf }
      ];
      rows += `<tr><td>Friction Coeff. (&mu;):</td><td>${muStr}</td></tr><tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;
      hint1 = `Find the vertical force component ${K.tex("F_y = F\\sin\\theta")} and the weight ${K.tex("F_g = mg")}.`;
      hint2 = (action === "pull")
        ? `Pulling upward relieves part of the weight, so ${K.tex("F_{\\text{normal}} = F_g - F_y")}. Then ${K.tex("F_{\\text{friction}} = \\mu F_{\\text{normal}}")}.`
        : `Pushing downward presses harder into the floor, so ${K.tex("F_{\\text{normal}} = F_g + F_y")}. Then ${K.tex("F_{\\text{friction}} = \\mu F_{\\text{normal}}")}.`;

      mathHtml = `
        <div class="part-heading">Normal Force &amp; Friction</div>
        <div class="step-box"><strong>Step 1 — Vertical Component &amp; Gravity:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_y = (\\sin ${angTex}^\\circ)(${fTex}\\text{ N}) = ${fySix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{gravity}} = (${mTex}\\text{ kg})(9.81\\text{ N/kg}) = ${fgSix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Normal Force (${K.tex("F_{\\text{normal}}")}):</strong>
          <div class="math-callout">${K.tex(`F_{\\text{normal}} = F_{\\text{gravity}} ${action === "pull" ? "-" : "+"} F_y = ${fgSix}\\text{ N} ${action === "pull" ? "-" : "+"} ${fySix}\\text{ N} = ${fnSix}\\text{ N} \\approx ${K.texSigFigs(p.fn, sf)}\\text{ N}`)}</div>
        </div>
        <div class="final-box">Normal Force (F<sub>normal</sub>) = ${K.formatSigFigs(p.fn, sf)} N</div>
        <div class="extension-divider"></div>
        <div class="step-box"><strong>Step 3 — Kinetic Friction Force (${K.tex("F_{\\text{friction}}")}):</strong>
          <div class="math-callout">${K.tex(`F_{\\text{friction}} = \\mu F_{\\text{normal}} = (${muTex})(${fnSix}\\text{ N}) = ${ffSix}\\text{ N} \\approx ${K.texSigFigs(p.ff, sf)}\\text{ N}`)}</div>
        </div>
        <div class="final-box">Friction Force (F<sub>friction</sub>) = ${K.formatSigFigs(p.ff, sf)} N</div>
      `;
    } else {
      prompt = `A ${mStr} box is ${verbPhrase}, accelerating across the floor at ${aStr}. Calculate the coefficient of kinetic friction (&mu;) between the box and the floor.`;
      targets = [{ id: "mu", label: "Coefficient (μ)", expected: p.mu, unit: "", hasDirection: false, sigFigs: sf }];
      rows += `<tr><td>Acceleration (a):</td><td>${aStr}</td></tr><tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;
      hint1 = `Find ${K.tex("F_x = F\\cos\\theta")}, ${K.tex("F_y = F\\sin\\theta")}, ${K.tex("F_{\\text{normal}}")}, and ${K.tex("F_{\\text{net}} = ma")}.`;
      hint2 = `Use ${K.tex("F_{\\text{net}} = F_x - F_{\\text{friction}}")} to find ${K.tex("F_{\\text{friction}}")}, then divide by ${K.tex("F_{\\text{normal}}")} (${K.tex("\\mu = F_{\\text{friction}} / F_{\\text{normal}}")}).`;

      mathHtml = `
        <div class="part-heading">Finding Coefficient of Kinetic Friction (${K.tex("\\mu")})</div>
        <div class="step-box"><strong>Step 1 — Components, Gravity &amp; Normal Force:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_x = (\\cos ${angTex}^\\circ)(${fTex}\\text{ N}) = ${fxSix}\\text{ N}, \\quad F_y = (\\sin ${angTex}^\\circ)(${fTex}\\text{ N}) = ${fySix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{gravity}} = (${mTex}\\text{ kg})(9.81\\text{ N/kg}) = ${fgSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{normal}} = F_{\\text{gravity}} ${action === "pull" ? "-" : "+"} F_y = ${fgSix}\\text{ N} ${action === "pull" ? "-" : "+"} ${fySix}\\text{ N} = ${fnSix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Net Force &amp; Friction Force:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = ma = (${mTex}\\text{ kg})(${aTex}\\text{ m/s}^2) = ${fnetSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_{\\text{friction}} = F_x - F_{\\text{net}} = ${fxSix}\\text{ N} - ${fnetSix}\\text{ N} = ${ffSix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 3 — Coefficient of Friction (${K.tex("\\mu")}):</strong>
          <div class="math-callout">${K.tex(`\\mu = \\frac{F_{\\text{friction}}}{F_{\\text{normal}}} = \\frac{${ffSix}\\text{ N}}{${fnSix}\\text{ N}} = ${formatSixDigits(p.mu)} \\approx ${muTex}`)}</div>
        </div>
        <div class="final-box">Coefficient of Kinetic Friction (&mu;) = ${muStr}</div>
      `;
    }

    return {
      subtypeKey: `${action}:${target}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawQuestionDiagram(p),
      targets,
      hints: [hint1, hint2],
      diagnose(inputs) {
        if (target === "findAccel") {
          const stu = inputs.a.val;
          const wrongNoFy = (p.fx - p.mu * p.fg) / p.mass;
          const oppFn = (action === "pull") ? (p.fg + p.fy) : (p.fg - p.fy);
          const wrongOpp = (p.fx - p.mu * oppFn) / p.mass;
          const tol = Math.max(p.accel * 0.03, 0.03);

          if (Math.abs(stu - wrongNoFy) <= tol) {
            return "Don't forget the vertical component F_y = F sin θ! For an angled force, F_normal is not equal to F_gravity.";
          }
          if (Math.abs(stu - wrongOpp) <= tol) {
            return (action === "pull")
              ? "Check the sign on F_y: pulling UPWARD relieves part of the weight, so F_normal = F_gravity − F_y."
              : "Check the sign on F_y: pushing DOWNWARD presses harder into the floor, so F_normal = F_gravity + F_y.";
          }
        } else if (target === "findFnFf") {
          const tolFn = Math.max(p.fn * 0.03, 1);
          const oppFn = (action === "pull") ? (p.fg + p.fy) : (p.fg - p.fy);
          if (Math.abs(inputs.fn.val - p.fg) <= tolFn) {
            return "Check part (a): Remember to include F_y = F sin θ when calculating F_normal!";
          }
          if (Math.abs(inputs.fn.val - oppFn) <= tolFn) {
            return (action === "pull")
              ? "Check part (a): Pulling UPWARD lowers the normal force (F_normal = F_gravity − F_y)."
              : "Check part (a): Pushing DOWNWARD increases the normal force (F_normal = F_gravity + F_y).";
          }
        }
        return null;
      },
      solutionHtml: `
        <div class="diagram-summary-row">
          <div class="panel">
            <span class="panel-label">Free Body Diagram</span>
            <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawObliqueFBD(p)}</div>
          </div>
          <div class="panel">
            <span class="panel-label">Given &amp; Identified Quantities</span>
            <table class="data-table">${rows}</table>
          </div>
        </div>
        <div>${mathHtml}</div>
      `
    };
  }

  function genPullAccel(opts) {
    if (opts && opts.subtypeKey) {
      const [a, t] = opts.subtypeKey.split(":");
      return createProblem(a, t);
    }
    return createProblem("pull", "findAccel");
  }

  function genPushAccel(opts) {
    if (opts && opts.subtypeKey) {
      const [a, t] = opts.subtypeKey.split(":");
      return createProblem(a, t);
    }
    return createProblem("push", "findAccel");
  }

  function genFnFf(opts) {
    if (opts && opts.subtypeKey) {
      const [a, t] = opts.subtypeKey.split(":");
      return createProblem(a, t);
    }
    return createProblem(K.pickRand(["pull", "push"]), "findFnFf");
  }

  function genFindMu(opts) {
    if (opts && opts.subtypeKey) {
      const [a, t] = opts.subtypeKey.split(":");
      return createProblem(a, t);
    }
    return createProblem(K.pickRand(["pull", "push"]), "findMu");
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps04-oblique-forces",
    setCode: "ps04",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 04: Oblique Forces & Friction",
    topics: [
      { id: "oblique-pull-accel", label: "Pulling at an Angle (Find a)", targetCount: 2, generate: genPullAccel },
      { id: "oblique-push-accel", label: "Pushing at an Angle (Find a)", targetCount: 2, generate: genPushAccel },
      { id: "oblique-fn-ff", label: "Normal Force & Friction (F_N, F_f)", targetCount: 2, generate: genFnFf },
      { id: "oblique-find-mu", label: "Find Coefficient of Friction (μ)", targetCount: 2, generate: genFindMu }
    ]
  });
})();
