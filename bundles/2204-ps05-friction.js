(function () {
  "use strict";

  const G = 9.81;
  const SIG_FIGS = 2;

  function fmtSix(val) {
    if (val === undefined || val === null) return "0";
    const num = Number(val);
    if (isNaN(num)) return String(val);
    return parseFloat(num.toPrecision(6)).toString();
  }

  function approxMatch(userVal, targetVal, relTol = 0.06) {
    if (isNaN(userVal) || isNaN(targetVal)) return false;
    if (targetVal === 0) return Math.abs(userVal) < 0.05;
    return Math.abs(userVal - targetVal) <= Math.max(0.05, Math.abs(targetVal) * relTol);
  }

  // Schematic SVG shown alongside the question prompt
  function drawPromptSVG(p) {
    const svgW = 360;
    const svgH = 145;
    const boxW = 54;
    const boxH = 48;
    const cx = svgW / 2;
    const boxLeft = cx - boxW / 2;
    const boxRight = cx + boxW / 2;
    const boxTop = 60;
    const boxBottom = boxTop + boxH;
    const cy = boxTop + boxH / 2;

    const tStyle = "font-family:-apple-system,sans-serif; font-size:11.5px; font-weight:700; fill:#0f172a;";
    const subStyle = "font-family:-apple-system,sans-serif; font-size:9px; font-weight:700; fill:#0f172a;";

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="background:#fff; max-width:100%; height:auto;">`;

    // Floor + hatching
    svg += `<line x1="20" y1="${boxBottom}" x2="${svgW - 20}" y2="${boxBottom}" stroke="#000" stroke-width="3.5"/>`;
    for (let x = 30; x < svgW - 25; x += 18) {
      svg += `<line x1="${x}" y1="${boxBottom}" x2="${x - 7}" y2="${boxBottom + 9}" stroke="#64748b" stroke-width="1.2"/>`;
    }

    // Block
    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" fill="#f8fafc" stroke="#000" stroke-width="2"/>`;
    svg += `<text x="${cx}" y="${cy + 4}" style="${tStyle}" text-anchor="middle">${p.mStr} kg</text>`;

    // Motion arrow
    const vLen = 46;
    const vStartX = p.dir === "right" ? cx - vLen / 2 : cx + vLen / 2;
    const vEndX = p.dir === "right" ? cx + vLen / 2 : cx - vLen / 2;
    const vPoly = p.dir === "right"
      ? `${vEndX},${boxTop - 22 - 4} ${vEndX + 8},${boxTop - 22} ${vEndX},${boxTop - 22 + 4}`
      : `${vEndX},${boxTop - 22 - 4} ${vEndX - 8},${boxTop - 22} ${vEndX},${boxTop - 22 + 4}`;
    svg += `<line x1="${vStartX}" y1="${boxTop - 22}" x2="${vEndX}" y2="${boxTop - 22}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4,2"/>`;
    svg += `<polygon points="${vPoly}" fill="#0284c7"/>`;
    const motionLbl = p.type === "findNetConstant" ? "v (constant)" : "motion";
    svg += `<text x="${cx}" y="${boxTop - 32}" style="font-family:-apple-system,sans-serif; font-size:10.5px; font-weight:700; fill:#0284c7;" text-anchor="middle">${motionLbl}</text>`;

    // Applied force arrow (omitted when simply sliding)
    if (p.type !== "findFriction") {
      const appLen = 68;
      const appStartX = p.dir === "right" ? boxRight : boxLeft;
      const appEndX = p.dir === "right" ? boxRight + appLen : boxLeft - appLen;
      const appPoly = p.dir === "right"
        ? `${appEndX},${cy - 4} ${appEndX + 8},${cy} ${appEndX},${cy + 4}`
        : `${appEndX},${cy - 4} ${appEndX - 8},${cy} ${appEndX},${cy + 4}`;

      svg += `<line x1="${appStartX}" y1="${cy}" x2="${appEndX}" y2="${cy}" stroke="#000" stroke-width="2.2"/>`;
      svg += `<polygon points="${appPoly}" fill="#000"/>`;
      const appText = p.type === "findNetConstant"
        ? `F<tspan dy="3" style="${subStyle}">applied</tspan>`
        : `F<tspan dy="3" style="${subStyle}">applied</tspan><tspan dy="-3"> = ${p.fappStr} N</tspan>`;
      svg += `<text x="${p.dir === "right" ? boxRight + appLen / 2 + 4 : boxLeft - appLen / 2 - 4}" y="${cy - 10}" style="${tStyle}" text-anchor="middle">${appText}</text>`;
    }

    svg += `</svg>`;
    return svg;
  }

  // Scaled Free Body Diagram SVG shown in the Worked Solution Key
  function drawSolutionFBDSVG(p) {
    const svgW = 380;
    const svgH = 175;
    const boxW = 50;
    const boxH = 50;
    const cx = svgW / 2;
    const boxLeft = cx - boxW / 2;
    const boxRight = cx + boxW / 2;
    const boxTop = 60;
    const boxBottom = boxTop + boxH;
    const cy = boxTop + boxH / 2;

    const tStyle = "font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#000;";
    const subStyle = "font-family:-apple-system,sans-serif; font-size:8.5px; font-weight:bold; fill:#000;";

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="background:#fff; max-width:100%; height:auto;">`;

    // Ground
    svg += `<line x1="25" y1="${boxBottom}" x2="${svgW - 25}" y2="${boxBottom}" stroke="#000" stroke-width="4"/>`;
    // Box
    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" fill="#ffffff" stroke="#000" stroke-width="2"/>`;

    const vertLen = 42;

    // Normal Force (Up)
    svg += `<line x1="${cx}" y1="${boxTop}" x2="${cx}" y2="${boxTop - vertLen}" stroke="#000" stroke-width="2"/>`;
    svg += `<polygon points="${cx},${boxTop - vertLen - 8} ${cx - 4},${boxTop - vertLen} ${cx + 4},${boxTop - vertLen}" fill="#000"/>`;
    svg += `<text x="${cx + 26}" y="${boxTop - vertLen + 4}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">Normal</tspan></text>`;

    // Gravity Force (Down)
    svg += `<line x1="${cx}" y1="${boxBottom}" x2="${cx}" y2="${boxBottom + vertLen}" stroke="#000" stroke-width="2"/>`;
    svg += `<polygon points="${cx},${boxBottom + vertLen + 8} ${cx - 4},${boxBottom + vertLen} ${cx + 4},${boxBottom + vertLen}" fill="#000"/>`;
    svg += `<text x="${cx + 28}" y="${boxBottom + vertLen - 4}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">gravity</tspan></text>`;

    // Horizontal force scaling
    const fappVal = p.type === "findFriction" ? p.ff : (p.fapp || p.ff);
    const maxH = Math.max(fappVal, p.ff, 20);
    const minH = 38;
    const maxHLen = 100;

    function getHLen(val) {
      const scaled = minH + (val / maxH) * (maxHLen - minH);
      return Math.max(minH, Math.min(maxHLen, scaled));
    }

    const ffLen = getHLen(p.ff);
    const fappLen = p.fapp ? getHLen(p.fapp) : ffLen;

    // Friction Force (opposite motion)
    const ffDir = p.dir === "right" ? "left" : "right";
    const ffStartX = ffDir === "left" ? boxLeft : boxRight;
    const ffEndX = ffDir === "left" ? boxLeft - ffLen : boxRight + ffLen;
    const ffPoly = ffDir === "left"
      ? `${boxLeft - ffLen},${cy - 4} ${boxLeft - ffLen - 8},${cy} ${boxLeft - ffLen},${cy + 4}`
      : `${boxRight + ffLen},${cy - 4} ${boxRight + ffLen + 8},${cy} ${boxRight + ffLen},${cy + 4}`;

    svg += `<line x1="${ffStartX}" y1="${cy}" x2="${ffEndX}" y2="${cy}" stroke="#000" stroke-width="2"/>`;
    svg += `<polygon points="${ffPoly}" fill="#000"/>`;
    svg += `<text x="${ffDir === "left" ? boxLeft - ffLen - 8 : boxRight + ffLen + 8}" y="${cy - 8}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">friction</tspan></text>`;

    // Applied Force (along motion)
    if (p.type !== "findFriction") {
      const appStartX = p.dir === "right" ? boxRight : boxLeft;
      const appEndX = p.dir === "right" ? boxRight + fappLen : boxLeft - fappLen;
      const appPoly = p.dir === "right"
        ? `${boxRight + fappLen},${cy - 4} ${boxRight + fappLen + 8},${cy} ${boxRight + fappLen},${cy + 4}`
        : `${boxLeft - fappLen},${cy - 4} ${boxLeft - fappLen - 8},${cy} ${boxLeft - fappLen},${cy + 4}`;

      svg += `<line x1="${appStartX}" y1="${cy}" x2="${appEndX}" y2="${cy}" stroke="#000" stroke-width="2"/>`;
      svg += `<polygon points="${appPoly}" fill="#000"/>`;
      svg += `<text x="${p.dir === "right" ? boxRight + fappLen + 8 : boxLeft - fappLen - 8}" y="${cy - 8}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">applied</tspan></text>`;
    }

    svg += `</svg>`;
    return svg;
  }

  function makeSolutionPanel(p, fbdSvg, givenRowsHtml, methodNote) {
    return `
      <div class="diagram-summary-row">
        <div class="panel">
          <div class="panel-label">Free Body Diagram</div>
          <div style="display:flex; justify-content:center; align-items:center; flex:1;">
            ${fbdSvg}
          </div>
        </div>
        <div class="panel">
          <div class="panel-label">Given Data</div>
          <table class="data-table">
            ${givenRowsHtml}
          </table>
          <div class="sign-conv-box">${methodNote}</div>
        </div>
      </div>
    `;
  }

  function buildProblem(type) {
    const tex = (s) => PhysicsKit.tex(s);
    const dir = Math.random() < 0.5 ? "right" : "left";
    const dirTag = dir === "right" ? "[Right]" : "[Left]";
    const oppDirTag = dir === "right" ? "[Left]" : "[Right]";

    const rawMass = Math.floor(Math.random() * 25) + 5; // 5–29 kg
    const rawMu = Math.round((Math.random() * 0.35 + 0.1) * 100) / 100; // 0.10–0.45

    const mStr = PhysicsKit.formatSigFigs(rawMass, SIG_FIGS);
    const muStr = PhysicsKit.formatSigFigs(rawMu, SIG_FIGS);
    const mass = Number(mStr);
    const mu = Number(muStr);

    const fn = mass * G;
    const ff = mu * fn;

    let fapp = 0;
    let fappStr = "";
    let fnet = 0;
    let fnetStr = "";
    let muSolved = mu;

    if (type === "findNetConstant") {
      fapp = ff;
      fnet = 0;
    } else if (type === "findNetAccel") {
      const fappRaw = Math.round((ff + Math.floor(Math.random() * 40) + 15) * 10) / 10;
      fappStr = PhysicsKit.formatSigFigs(fappRaw, SIG_FIGS);
      fapp = Number(fappStr);
      if (fapp <= ff + 4) {
        fapp = Math.ceil(ff + 15);
        fappStr = PhysicsKit.formatSigFigs(fapp, SIG_FIGS);
        fapp = Number(fappStr);
      }
      fnet = fapp - ff;
    } else if (type === "findMu") {
      const fappRaw = Math.round((ff + Math.floor(Math.random() * 30) + 12) * 10) / 10;
      fappStr = PhysicsKit.formatSigFigs(fappRaw, SIG_FIGS);
      fapp = Number(fappStr);
      const fnetRaw = Math.max(5, Math.round((fapp - ff) * 10) / 10);
      fnetStr = PhysicsKit.formatSigFigs(fnetRaw, SIG_FIGS);
      fnet = Number(fnetStr);
      if (fapp <= fnet + 2) {
        fapp = fnet + Math.max(10, Math.round(ff));
        fappStr = PhysicsKit.formatSigFigs(fapp, SIG_FIGS);
        fapp = Number(fappStr);
      }
      muSolved = (fapp - fnet) / fn;
    }

    const p = {
      type,
      dir,
      mass,
      mStr,
      mu,
      muStr,
      fn,
      ff,
      fapp,
      fappStr,
      fnet,
      fnetStr,
      muSolved
    };

    const fgChain = fmtSix(fn);
    const ffChain = fmtSix(ff);
    const ffTex = PhysicsKit.texSigFigs(ff, SIG_FIGS);
    const svgQuestion = drawPromptSVG(p);
    const fbdSvg = drawSolutionFBDSVG(p);

    if (type === "findFriction") {
      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "findFriction",
        prompt: `A <strong>${mStr} kg</strong> block slides across a horizontal floor to the <strong>${dir}</strong>. If the coefficient of kinetic friction between the block and the floor is <strong>${muStr}</strong>, what is the kinetic friction force acting on the block?`,
        svgQuestion,
        targets: [
          {
            id: "ff",
            label: "Kinetic Friction (F_f)",
            unit: "N",
            expected: ff,
            sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["[Right]", "[Left]"],
            expectedDir: oppDirTag
          }
        ],
        hints: [
          `On a horizontal surface, ${tex("F_{\\text{Normal}} = F_{\\text{gravity}} = mg")}. Friction always opposes the direction of motion.`,
          `Calculate ${tex(`F_{\\text{Normal}} = (${mStr}\\text{ kg})(${G}\\text{ N/kg})`)}, then multiply by ${tex(`\\mu = ${muStr}`)} using ${tex("F_{\\text{friction}} = \\mu F_{\\text{Normal}}")}.`
        ],
        diagnose: (userInputs) => {
          const val = userInputs.ff.val;
          const stuDir = userInputs.ff.dir;
          if (approxMatch(Math.abs(val), ff, 0.03) && stuDir !== oppDirTag) {
            return `Your magnitude is correct, but check the direction: the block slides to the <strong>${dir}</strong>, so kinetic friction opposes motion and points <strong>${oppDirTag}</strong>.`;
          }
          if (approxMatch(val, mu * mass)) {
            return `It looks like you used ${tex("F_{\\text{Normal}} = m")} instead of ${tex("mg")}. Multiply mass by ${tex(`g = ${G}\\text{ N/kg}`)} first.`;
          }
          if (approxMatch(val, fn / mu)) {
            return `It looks like you divided ${tex("F_{\\text{Normal}} / \\mu")}. Use ${tex("F_{\\text{friction}} = \\mu F_{\\text{Normal}}")}.`;
          }
          if (approxMatch(val, fn)) {
            return `You calculated ${tex("F_{\\text{Normal}} = mg")}. Remember Step 2: multiply by ${tex(`\\mu = ${muStr}`)}.`;
          }
          if (approxMatch(val, mu * mass * 9.8) || approxMatch(val, mu * mass * 10)) {
            return `Check your value of ${tex("g")}: Physics 2204 uses ${tex(`g = ${G}\\text{ N/kg}`)}.`;
          }
          return null;
        },
        solutionHtml: `
          ${makeSolutionPanel(
            p,
            fbdSvg,
            `<tr><td>Mass (${tex("m")})</td><td>${mStr} kg</td></tr>
             <tr><td>Motion</td><td>${dir}</td></tr>
             <tr><td>Coeff. (${tex("\\mu")})</td><td>${muStr}</td></tr>
             <tr><td>Gravity (${tex("g")})</td><td>${G} N/kg</td></tr>`,
            `Friction opposes motion → <strong>${oppDirTag}</strong>`
          )}
          <div class="step-box">
            <strong>Step 1:</strong> Calculate normal force (${tex("F_{\\text{Normal}}")}), which balances gravity (${tex("F_{\\text{gravity}}")}):
            <div class="math-callout">
              <span class="math-line">${tex(`F_{\\text{Normal}} = F_{\\text{gravity}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2:</strong> Calculate kinetic friction force (${tex("F_{\\text{friction}}")}):
            <div class="math-callout">
              <span class="math-line">${tex(`F_{\\text{friction}} = \\mu F_{\\text{Normal}} = (${muStr})(${fgChain}\\text{ N}) = ${ffTex}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="final-box">${tex("F_{\\text{friction}}")} = ${ffTex} N ${oppDirTag}</div>
        `
      };
    }

    if (type === "findNetConstant") {
      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "findNetConstant",
        prompt: `A <strong>${mStr} kg</strong> block is pulled across a floor to the <strong>${dir}</strong> at a <strong>constant velocity</strong> by an applied force. If the coefficient of kinetic friction is <strong>${muStr}</strong>, what is the net force acting on the block?`,
        svgQuestion,
        targets: [
          {
            id: "fnet",
            label: "Net Force (F_net)",
            unit: "N",
            expected: 0,
            sigFigs: SIG_FIGS,
            hasDirection: false
          }
        ],
        hints: [
          `Look at the motion keyword: <strong>constant velocity</strong>. What does that tell you about acceleration ${tex("a")} and ${tex("F_{\\text{net}}")}?`,
          `At constant velocity, forces are balanced (${tex("F_{\\text{applied}} = F_{\\text{friction}}")}), so ${tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = 0\\text{ N}")}.`
        ],
        diagnose: (userInputs) => {
          const val = userInputs.fnet.val;
          if (approxMatch(Math.abs(val), ff)) {
            return `You calculated ${tex(`F_{\\text{friction}} = ${PhysicsKit.formatSigFigs(ff, SIG_FIGS)}\\text{ N}`)} (which also equals ${tex("F_{\\text{applied}}")}). Because the velocity is <strong>constant</strong>, those opposing forces balance out so ${tex("F_{\\text{net}} = 0\\text{ N}")}.`;
          }
          if (approxMatch(Math.abs(val), fn)) {
            return `You calculated ${tex("F_{\\text{Normal}} = mg")}. Because the block moves at a <strong>constant velocity</strong>, all forces are balanced and ${tex("F_{\\text{net}} = 0\\text{ N}")}.`;
          }
          if (approxMatch(Math.abs(val), mu * mass)) {
            return `Constant velocity means balanced forces (${tex("F_{\\text{net}} = 0\\text{ N}")}) — and remember ${tex("F_{\\text{Normal}} = mg")}, not ${tex("m")}.`;
          }
          return null;
        },
        solutionHtml: `
          ${makeSolutionPanel(
            p,
            fbdSvg,
            `<tr><td>Mass (${tex("m")})</td><td>${mStr} kg</td></tr>
             <tr><td>Motion</td><td>Constant v (${dir})</td></tr>
             <tr><td>Coeff. (${tex("\\mu")})</td><td>${muStr}</td></tr>`,
            `Constant velocity → Equilibrium (${tex("F_{\\text{net}} = 0")})`
          )}
          <div class="step-box">
            <strong>Step 1:</strong> Calculate normal force and friction force (for reference):
            <div class="math-callout">
              <span class="math-line">${tex(`F_{\\text{Normal}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}</span>
              <span class="math-line math-gap">${tex(`F_{\\text{friction}} = \\mu F_{\\text{Normal}} = (${muStr})(${fgChain}\\text{ N}) = ${ffTex}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2:</strong> Because the block moves at a <strong>constant velocity</strong>, acceleration is zero and horizontal forces balance:
            <div class="math-callout">
              <span class="math-line">${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}} = 0\\text{ N}")}</span>
            </div>
          </div>
          <div class="final-box">${tex("F_{\\text{net}}")} = 0 N (Constant Velocity)</div>
        `
      };
    }

    if (type === "findNetAccel") {
      const fnetTex = PhysicsKit.texSigFigs(fnet, SIG_FIGS);
      return {
        type: "numeric",
        sigFigs: SIG_FIGS,
        subtypeKey: "findNetAccel",
        prompt: `A <strong>${mStr} kg</strong> block is pulled to the <strong>${dir}</strong> with an applied force of <strong>${fappStr} N</strong> across a floor. If the coefficient of kinetic friction is <strong>${muStr}</strong>, find the net force acting on the block.`,
        svgQuestion,
        targets: [
          {
            id: "fnet",
            label: "Net Force (F_net)",
            unit: "N",
            expected: fnet,
            sigFigs: SIG_FIGS,
            hasDirection: true,
            dirOptions: ["[Right]", "[Left]"],
            expectedDir: dirTag
          }
        ],
        hints: [
          `Step 1: Find ${tex("F_{\\text{Normal}} = mg")} and then ${tex("F_{\\text{friction}} = \\mu F_{\\text{Normal}}")}.`,
          `Step 2 (Brothen Method): Since ${tex("F_{\\text{applied}}")} and ${tex("F_{\\text{friction}}")} oppose each other, ${tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = F_{\\text{applied}} - F_{\\text{friction}}")}.`
        ],
        diagnose: (userInputs) => {
          const val = userInputs.fnet.val;
          const stuDir = userInputs.fnet.dir;
          if (approxMatch(Math.abs(val), fnet, 0.03) && stuDir !== dirTag) {
            return `Your magnitude is correct, but check the direction: ${tex("F_{\\text{applied}}")} (${fappStr} N) is larger than ${tex("F_{\\text{friction}}")} (${PhysicsKit.formatSigFigs(ff, SIG_FIGS)} N), so ${tex("\\vec{F}_{\\text{net}}")} points <strong>${dirTag}</strong>.`;
          }
          if (approxMatch(val, fapp + ff)) {
            return `It looks like you added ${tex("F_{\\text{applied}} + F_{\\text{friction}}")}. Friction opposes motion, so subtract: ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}.`;
          }
          if (approxMatch(val, ff)) {
            return `You calculated ${tex(`F_{\\text{friction}} = ${PhysicsKit.formatSigFigs(ff, SIG_FIGS)}\\text{ N}`)} (Step 1). Now subtract from ${tex("F_{\\text{applied}}")}: ${tex(`${fappStr} - ${ffChain}`)}.`;
          }
          if (approxMatch(val, fapp)) {
            return `You entered ${tex("F_{\\text{applied}}")}. Remember to subtract the opposing kinetic friction force.`;
          }
          if (approxMatch(val, fapp - mu * mass)) {
            return `It looks like you forgot ${tex(`g = ${G}\\text{ N/kg}`)} when calculating ${tex("F_{\\text{Normal}} = mg")}.`;
          }
          if (approxMatch(val, fnet / mass)) {
            return `You divided by mass and found acceleration (${tex("a = F_{\\text{net}} / m")}). The question asks for ${tex("F_{\\text{net}}")} in N.`;
          }
          return null;
        },
        solutionHtml: `
          ${makeSolutionPanel(
            p,
            fbdSvg,
            `<tr><td>Mass (${tex("m")})</td><td>${mStr} kg</td></tr>
             <tr><td>Applied (${tex("F_{\\text{app}}")})</td><td>${fappStr} N ${dirTag}</td></tr>
             <tr><td>Coeff. (${tex("\\mu")})</td><td>${muStr}</td></tr>`,
            `${tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")} → <strong>${dirTag}</strong>`
          )}
          <div class="step-box">
            <strong>Step 1:</strong> Calculate normal force and friction force (${tex("F_{\\text{friction}}")}):
            <div class="math-callout">
              <span class="math-line">${tex(`F_{\\text{Normal}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}</span>
              <span class="math-line math-gap">${tex(`F_{\\text{friction}} = \\mu F_{\\text{Normal}} = (${muStr})(${fgChain}\\text{ N}) = ${ffChain}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2:</strong> Find the net force:
            <div class="math-callout">
              <span class="math-line">${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}</span>
              <span class="math-line math-gap">${tex(`F_{\\text{net}} = ${fappStr}\\text{ N} - ${ffChain}\\text{ N} = ${fnetTex}\\text{ N}`)}</span>
            </div>
          </div>
          <div class="final-box">${tex("\\vec{F}_{\\text{net}}")} = ${fnetTex} N ${dirTag}</div>
        `
      };
    }

    // Type 4: findMu
    const solvedFf = fapp - fnet;
    const solvedFfChain = fmtSix(solvedFf);
    const muTex = PhysicsKit.texSigFigs(muSolved, SIG_FIGS);

    return {
      type: "numeric",
      sigFigs: SIG_FIGS,
      subtypeKey: "findMu",
      prompt: `A <strong>${mStr} kg</strong> block is pulled with a horizontal force of <strong>${fappStr} N</strong> to the <strong>${dir}</strong>. If the resulting net force is <strong>${fnetStr} N</strong> to the <strong>${dir}</strong>, calculate the coefficient of kinetic friction (${tex("\\mu")}) between the block and the floor.`,
      svgQuestion,
      targets: [
        {
          id: "mu",
          label: "Coeff. of Friction (μ)",
          unit: "(no unit)",
          expected: muSolved,
          sigFigs: SIG_FIGS,
          hasDirection: false
        }
      ],
      hints: [
        `Step 1: Find ${tex("F_{\\text{friction}}")} using ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}.`,
        `Step 2: Find ${tex("F_{\\text{Normal}} = mg")}, then solve ${tex("\\mu = \\frac{F_{\\text{friction}}}{F_{\\text{Normal}}}")}.`
      ],
      diagnose: (userInputs) => {
        const val = userInputs.mu.val;
        if (approxMatch(val, fnet / fn)) {
          return `It looks like you divided ${tex("F_{\\text{net}} / F_{\\text{Normal}}")}. First solve for ${tex("F_{\\text{friction}} = F_{\\text{applied}} - F_{\\text{net}}")}.`;
        }
        if (approxMatch(val, fapp / fn)) {
          return `It looks like you divided ${tex("F_{\\text{applied}} / F_{\\text{Normal}}")}. Subtract ${tex("F_{\\text{net}}")} from ${tex("F_{\\text{applied}}")} first to find ${tex("F_{\\text{friction}}")}.`;
        }
        if (approxMatch(val, (fapp + fnet) / fn)) {
          return `It looks like you added ${tex("F_{\\text{applied}} + F_{\\text{net}}")}. Since ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}, rearrange to ${tex("F_{\\text{friction}} = F_{\\text{applied}} - F_{\\text{net}}")}.`;
        }
        if (approxMatch(val, fn / solvedFf)) {
          return `Your ratio is inverted! Use ${tex("\\mu = F_{\\text{friction}} / F_{\\text{Normal}}")}, not ${tex("F_{\\text{Normal}} / F_{\\text{friction}}")}.`;
        }
        if (approxMatch(val, solvedFf / mass)) {
          return `It looks like you divided by mass (${tex("m")}) instead of normal force (${tex("F_{\\text{Normal}} = mg")}). Multiply mass by ${tex(`${G}\\text{ N/kg}`)} first.`;
        }
        if (val > 1) {
          return `For typical sliding surfaces, ${tex("\\mu")} is less than 1. Check that you divided ${tex("F_{\\text{friction}} / F_{\\text{Normal}}")} and included ${tex(`g = ${G}\\text{ N/kg}`)}.`;
        }
        return null;
      },
      solutionHtml: `
        ${makeSolutionPanel(
          p,
          fbdSvg,
          `<tr><td>Mass (${tex("m")})</td><td>${mStr} kg</td></tr>
           <tr><td>Applied (${tex("F_{\\text{app}}")})</td><td>${fappStr} N ${dirTag}</td></tr>
           <tr><td>Net (${tex("F_{\\text{net}}")})</td><td>${fnetStr} N ${dirTag}</td></tr>`,
          `${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}`
        )}
        <div class="step-box">
          <strong>Step 1:</strong> Determine friction force (${tex("F_{\\text{friction}}")}) using ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}:
          <div class="math-callout">
            <span class="math-line">${tex(`${fnetStr}\\text{ N} = ${fappStr}\\text{ N} - F_{\\text{friction}}`)}</span>
            <span class="math-line math-gap">${tex(`F_{\\text{friction}} = ${fappStr}\\text{ N} - ${fnetStr}\\text{ N} = ${solvedFfChain}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box">
          <strong>Step 2:</strong> Find normal force (${tex("F_{\\text{Normal}}")}):
          <div class="math-callout">
            <span class="math-line">${tex(`F_{\\text{Normal}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box">
          <strong>Step 3:</strong> Solve for coefficient of kinetic friction (${tex("\\mu")}):
          <div class="math-callout">
            <span class="math-line">${tex(`\\mu = \\frac{F_{\\text{friction}}}{F_{\\text{Normal}}} = \\frac{${solvedFfChain}\\text{ N}}{${fgChain}\\text{ N}} = ${muTex}`)}</span>
          </div>
        </div>
        <div class="final-box">${tex("\\mu")} = ${muTex}</div>
      `
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps04-friction",
    courseCode: "2204",
    course: "Physics 2204",
    testCode: "test2",
    testLabel: "Test 2 (PS 03 & PS 04)",
    setCode: "PS 04",
    practiceSet: "PS 04: 1D Kinetic Friction",
    topics: [
      {
        id: "findFriction",
        label: "Kinetic Friction Force (F_f)",
        targetCount: 2,
        generate: () => buildProblem("findFriction")
      },
      {
        id: "findNetConstant",
        label: "Constant Velocity (Equilibrium)",
        targetCount: 2,
        generate: () => buildProblem("findNetConstant")
      },
      {
        id: "findNetAccel",
        label: "Accelerating Motion & Net Force",
        targetCount: 2,
        generate: () => buildProblem("findNetAccel")
      },
      {
        id: "findMu",
        label: "Find Coefficient of Friction (μ)",
        targetCount: 2,
        generate: () => buildProblem("findMu")
      }
    ]
  });
})();
