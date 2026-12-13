(function () {
  "use strict";

  const G = 9.81;
  const DEFAULT_SIG_FIGS = 2;

  function tex(mathStr) {
    if (window.PhysicsKit && typeof window.PhysicsKit.tex === "function") {
      return window.PhysicsKit.tex(mathStr);
    }
    if (window.katex && typeof window.katex.renderToString === "function") {
      return window.katex.renderToString(mathStr, { throwOnError: false });
    }
    return mathStr;
  }

  function formatSigFigsText(val, sf = DEFAULT_SIG_FIGS) {
    if (val === 0 || val === "0") return "0";
    const num = Number(val);
    if (isNaN(num)) return String(val);
    const prec = num.toPrecision(sf);
    if (prec.includes("e")) {
      const [mantissa, expRaw] = prec.split("e");
      const exponent = parseInt(expRaw, 10);
      const superDigits = {
        "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³",
        "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹"
      };
      const expStr = String(exponent).split("").map((c) => superDigits[c] || c).join("");
      return `${mantissa} × 10${expStr}`;
    }
    return prec;
  }

  function formatSigFigsLatex(val, sf = DEFAULT_SIG_FIGS) {
    if (val === 0 || val === "0") return "0";
    const num = Number(val);
    if (isNaN(num)) return String(val);
    const prec = num.toPrecision(sf);
    if (prec.includes("e")) {
      const [mantissa, expRaw] = prec.split("e");
      const exponent = parseInt(expRaw, 10);
      return `${mantissa} \\times 10^{${exponent}}`;
    }
    return prec;
  }

  function formatSixDigits(val) {
    if (val === undefined || val === null) return "0";
    const num = Number(val);
    if (isNaN(num)) return String(val);
    return parseFloat(num.toPrecision(6)).toString();
  }

  function sigFigTolerance(expected, sf = DEFAULT_SIG_FIGS) {
    if (expected === 0) return 0.01;
    // Allow minor rounding difference between 2 sig figs and unrounded calculator entry
    const rel = sf <= 2 ? 0.035 : 0.015;
    return Math.max(0.02, Math.abs(expected) * rel);
  }

  function approxMatch(userVal, targetVal, relTol = 0.06) {
    if (isNaN(userVal) || isNaN(targetVal)) return false;
    if (targetVal === 0) return Math.abs(userVal) < 0.05;
    return Math.abs(userVal - targetVal) <= Math.max(0.05, Math.abs(targetVal) * relTol);
  }

  // Question prompt schematic (shows block, floor, motion, and applied force if applicable)
  function drawPromptSVG(p) {
    const svgW = 380;
    const svgH = 140;
    const boxW = 54;
    const boxH = 48;
    const cx = svgW / 2;
    const boxLeft = cx - boxW / 2;
    const boxRight = cx + boxW / 2;
    const boxTop = 58;
    const boxBottom = boxTop + boxH;
    const cy = boxTop + boxH / 2;

    const tStyle = "font-family:-apple-system,sans-serif; font-size:11.5px; font-weight:700; fill:#111;";
    const subStyle = "font-family:-apple-system,sans-serif; font-size:9px; font-weight:700; fill:#111;";

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="background:#fff; max-width:100%; height:auto;">`;

    // Floor with subtle hatching
    svg += `<line x1="25" y1="${boxBottom}" x2="${svgW - 25}" y2="${boxBottom}" stroke="#000" stroke-width="3.5"/>`;
    for (let x = 35; x < svgW - 30; x += 18) {
      svg += `<line x1="${x}" y1="${boxBottom}" x2="${x - 7}" y2="${boxBottom + 9}" stroke="#666" stroke-width="1.2"/>`;
    }

    // Block
    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" fill="#f8fafc" stroke="#000" stroke-width="2"/>`;
    svg += `<text x="${cx}" y="${cy + 4}" style="${tStyle}" text-anchor="middle">${p.mStr} kg</text>`;

    // Motion arrow above block
    const vLen = 46;
    const vStartX = p.dir === "right" ? cx - vLen / 2 : cx + vLen / 2;
    const vEndX = p.dir === "right" ? cx + vLen / 2 : cx - vLen / 2;
    const vPoly = p.dir === "right"
      ? `${vEndX},${boxTop - 22 - 4} ${vEndX + 8},${boxTop - 22} ${vEndX},${boxTop - 22 + 4}`
      : `${vEndX},${boxTop - 22 - 4} ${vEndX - 8},${boxTop - 22} ${vEndX},${boxTop - 22 + 4}`;
    svg += `<line x1="${vStartX}" y1="${boxTop - 22}" x2="${vEndX}" y2="${boxTop - 22}" stroke="#2563eb" stroke-width="2" stroke-dasharray="4,2"/>`;
    svg += `<polygon points="${vPoly}" fill="#2563eb"/>`;
    const motionLabel = p.type === "findNetConstant" ? "v (constant)" : "motion";
    svg += `<text x="${cx}" y="${boxTop - 32}" style="font-family:-apple-system,sans-serif; font-size:10.5px; font-weight:700; fill:#2563eb;" text-anchor="middle">${motionLabel}</text>`;

    // Applied force arrow (only when an applied force exists)
    if (p.type !== "findFriction") {
      const appLen = 68;
      const appStartX = p.dir === "right" ? boxRight : boxLeft;
      const appEndX = p.dir === "right" ? boxRight + appLen : boxLeft - appLen;
      const appPoly = p.dir === "right"
        ? `${appEndX},${cy - 4} ${appEndX + 8},${cy} ${appEndX},${cy + 4}`
        : `${appEndX},${cy - 4} ${appEndX - 8},${cy} ${appEndX},${cy + 4}`;
      const labelX = p.dir === "right" ? appEndX + 4 : appEndX - 4;
      const anchor = p.dir === "right" ? "start" : "end";

      svg += `<line x1="${appStartX}" y1="${cy}" x2="${appEndX}" y2="${cy}" stroke="#000" stroke-width="2.2"/>`;
      svg += `<polygon points="${appPoly}" fill="#000"/>`;
      const appText = p.type === "findNetConstant"
        ? `F<tspan dy="3" style="${subStyle}">applied</tspan>`
        : `F<tspan dy="3" style="${subStyle}">applied</tspan><tspan dy="-3"> = ${p.fappStr} N</tspan>`;
      svg += `<text x="${p.dir === "right" ? boxRight + appLen / 2 + 2 : boxLeft - appLen / 2 - 2}" y="${cy - 10}" style="${tStyle}" text-anchor="middle">${appText}</text>`;
      void labelX;
      void anchor;
    }

    svg += `</svg>`;
    return svg;
  }

  // Solution Free Body Diagram (ported & scaled from FrictionGenerator.html)
  function drawSolutionFBDSVG(p) {
    const svgW = 400;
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
    svg += `<line x1="30" y1="${boxBottom}" x2="${svgW - 30}" y2="${boxBottom}" stroke="#000" stroke-width="4"/>`;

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
    const maxHLen = 105;

    function getHLen(val) {
      const scaled = minH + (val / maxH) * (maxHLen - minH);
      return Math.max(minH, Math.min(maxHLen, scaled));
    }

    const ffLen = getHLen(p.ff);
    const fappLen = p.fapp ? getHLen(p.fapp) : ffLen;

    // Friction Force (always opposite motion)
    const ffDir = p.dir === "right" ? "left" : "right";
    const ffStartX = ffDir === "left" ? boxLeft : boxRight;
    const ffEndX = ffDir === "left" ? boxLeft - ffLen : boxRight + ffLen;
    const ffPoly = ffDir === "left"
      ? `${boxLeft - ffLen},${cy - 4} ${boxLeft - ffLen - 8},${cy} ${boxLeft - ffLen},${cy + 4}`
      : `${boxRight + ffLen},${cy - 4} ${boxRight + ffLen + 8},${cy} ${boxRight + ffLen},${cy + 4}`;

    svg += `<line x1="${ffStartX}" y1="${cy}" x2="${ffEndX}" y2="${cy}" stroke="#000" stroke-width="2"/>`;
    svg += `<polygon points="${ffPoly}" fill="#000"/>`;
    svg += `<text x="${ffDir === "left" ? boxLeft - ffLen - 8 : boxRight + ffLen + 8}" y="${cy - 8}" style="${tStyle}" text-anchor="middle">F<tspan dy="3" style="${subStyle}">friction</tspan></text>`;

    // Applied Force (only for problems with an applied force)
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

  function buildProblem(topicId) {
    const validTopics = ["findFriction", "findNetConstant", "findNetAccel", "findMu"];
    const type = validTopics.includes(topicId)
      ? topicId
      : validTopics[Math.floor(Math.random() * validTopics.length)];

    const dir = Math.random() < 0.5 ? "right" : "left";
    const dirUpper = dir === "right" ? "Right" : "Left";
    const oppDirUpper = dir === "right" ? "Left" : "Right";

    const rawMass = Math.floor(Math.random() * 25) + 5; // 5 to 29 kg
    const rawMu = Math.round((Math.random() * 0.35 + 0.1) * 100) / 100; // 0.10 to 0.45

    const mStr = formatSigFigsText(rawMass);
    const muStr = formatSigFigsText(rawMu);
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
      fappStr = formatSigFigsText(fappRaw);
      fapp = Number(fappStr);
      // Ensure applied force cleanly exceeds friction even after 2-sig-fig rounding
      if (fapp <= ff + 4) {
        fapp = Math.ceil(ff + 15);
        fappStr = formatSigFigsText(fapp);
        fapp = Number(fappStr);
      }
      fnet = fapp - ff;
    } else if (type === "findMu") {
      const fappRaw = Math.round((ff + Math.floor(Math.random() * 30) + 12) * 10) / 10;
      fappStr = formatSigFigsText(fappRaw);
      fapp = Number(fappStr);
      const fnetRaw = Math.max(5, Math.round((fapp - ff) * 10) / 10);
      fnetStr = formatSigFigsText(fnetRaw);
      fnet = Number(fnetStr);
      if (fapp <= fnet + 2) {
        fapp = fnet + Math.max(10, Math.round(ff));
        fappStr = formatSigFigsText(fapp);
        fapp = Number(fappStr);
      }
      muSolved = (fapp - fnet) / fn;
    }

    const p = {
      type,
      dir,
      dirUpper,
      oppDirUpper,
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

    const fgChain = formatSixDigits(fn);
    const ffChain = formatSixDigits(ff);
    const ffFinalTex = formatSigFigsLatex(ff);
    const fbdHtml = `<div style="text-align:center; margin:10px 0;">${drawSolutionFBDSVG(p)}</div>`;

    if (type === "findFriction") {
      const expected = Number(ff.toPrecision(DEFAULT_SIG_FIGS));
      return {
        topicId: "findFriction",
        topicLabel: "Kinetic Friction Force",
        prompt: `A ${mStr} kg block slides across a horizontal floor to the ${dir}. If the coefficient of kinetic friction between the block and the floor is ${muStr}, what is the kinetic friction force acting on the block?`,
        diagramSvg: drawPromptSVG(p),
        inputs: [
          {
            id: "ans",
            label: "Kinetic Friction Force (F_friction)",
            unit: "N",
            answer: expected,
            tolerance: sigFigTolerance(expected)
          },
          {
            id: "dir",
            label: "Direction",
            type: "select",
            options: ["Left", "Right"],
            answer: oppDirUpper
          }
        ],
        hints: [
          `On a flat horizontal surface, the normal force balances gravity: ${tex("F_{\\text{Normal}} = F_{\\text{gravity}} = mg")}. Friction always opposes the direction of motion.`,
          `First find ${tex(`F_{\\text{Normal}} = (${mStr}\\text{ kg})(${G}\\text{ N/kg})`)}, then use ${tex("F_{\\text{friction}} = \\mu F_{\\text{Normal}}")}.`
        ],
        diagnose: (inputs) => {
          const val = parseFloat(inputs.ans);
          if (isNaN(val)) return "Enter a numeric value for the friction force.";
          if (approxMatch(val, expected) && inputs.dir && inputs.dir !== oppDirUpper) {
            return `Your magnitude is correct, but check the direction: the block slides to the <strong>${dir}</strong>, and kinetic friction always opposes motion (<strong>${oppDirUpper}</strong>).`;
          }
          if (val < 0) {
            return "Using the Brothen method, enter the positive magnitude for friction and select its direction separately.";
          }
          if (approxMatch(val, mu * mass)) {
            return `It looks like you used ${tex("F_{\\text{Normal}} = m")} instead of ${tex("mg")}. Multiply mass by ${tex(`g = ${G}\\text{ N/kg}`)} to get ${tex("F_{\\text{Normal}}")} first.`;
          }
          if (approxMatch(val, fn / mu)) {
            return `It looks like you divided ${tex("F_{\\text{Normal}} / \\mu")}. Use ${tex("F_{\\text{friction}} = \\mu F_{\\text{Normal}}")}.`;
          }
          if (approxMatch(val, fn)) {
            return `You calculated ${tex("F_{\\text{Normal}} = mg")}. Don't forget Step 2: multiply by ${tex(`\\mu = ${muStr}`)}.`;
          }
          if (approxMatch(val, mu * mass * 9.8) || approxMatch(val, mu * mass * 10)) {
            return `Check your value of ${tex("g")}: Newfoundland & Labrador Physics 2204 uses ${tex(`g = ${G}\\text{ N/kg}`)}.`;
          }
          return null;
        },
        solutionHtml: `
          ${fbdHtml}
          <div class="step-box">
            <strong>Step 1:</strong> Calculate normal force (${tex("F_{\\text{Normal}}")}), which balances gravity (${tex("F_{\\text{gravity}}")}):
            <div class="math-callout">${tex(`F_{\\text{Normal}} = F_{\\text{gravity}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}</div>
          </div>
          <div class="step-box">
            <strong>Step 2:</strong> Calculate kinetic friction force (${tex("F_{\\text{friction}}")}) opposing the motion (${oppDirUpper}):
            <div class="math-callout">${tex(`F_{\\text{friction}} = \\mu F_{\\text{Normal}} = (${muStr})(${fgChain}\\text{ N}) = ${ffFinalTex}\\text{ N}`)}</div>
          </div>
          <div class="final-box">${tex("F_{\\text{friction}}")} = <strong>${ffFinalTex} N [${oppDirUpper}]</strong></div>
        `
      };
    }

    if (type === "findNetConstant") {
      return {
        topicId: "findNetConstant",
        topicLabel: "Constant Velocity (Equilibrium)",
        prompt: `A ${mStr} kg block is pulled across a floor to the ${dir} at a constant velocity by an applied force. If the coefficient of kinetic friction is ${muStr}, what is the net force acting on the block?`,
        diagramSvg: drawPromptSVG(p),
        inputs: [
          {
            id: "ans",
            label: "Net Force (F_net)",
            unit: "N",
            answer: 0,
            tolerance: 0.01
          }
        ],
        hints: [
          `Read the motion keyword carefully: the block moves at a <strong>constant velocity</strong>. What does Newton's First/Second Law say about ${tex("a")} and ${tex("F_{\\text{net}}")}?`,
          `Constant velocity means zero acceleration (${tex("a = 0")}), so ${tex("F_{\\text{applied}}")} and ${tex("F_{\\text{friction}}")} are equal and balanced: ${tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = 0\\text{ N}")}.`
        ],
        diagnose: (inputs) => {
          const val = parseFloat(inputs.ans);
          if (isNaN(val)) return "Enter a numeric value for the net force.";
          if (approxMatch(val, ff)) {
            return `You calculated ${tex(`F_{\\text{friction}} = ${formatSigFigsText(ff)}\\text{ N}`)} (which also equals ${tex("F_{\\text{applied}}")}). Because the velocity is <strong>constant</strong>, those two forces balance out so ${tex("F_{\\text{net}} = 0\\text{ N}")}!`;
          }
          if (approxMatch(val, fn)) {
            return `You calculated ${tex("F_{\\text{Normal}} = mg")}. Because the block moves at a <strong>constant velocity</strong>, all forces are balanced and ${tex("F_{\\text{net}} = 0\\text{ N}")}.`;
          }
          if (approxMatch(val, mu * mass)) {
            return `Watch out for two things: constant velocity means balanced forces (${tex("F_{\\text{net}} = 0\\text{ N}")}), and ${tex("F_{\\text{Normal}} = mg")} (not ${tex("m")}).`;
          }
          return null;
        },
        solutionHtml: `
          ${fbdHtml}
          <div class="step-box">
            <strong>Step 1:</strong> Calculate normal force and kinetic friction force (for reference):
            <div class="math-callout">
              ${tex(`F_{\\text{Normal}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}<br/>
              ${tex(`F_{\\text{friction}} = \\mu F_{\\text{Normal}} = (${muStr})(${fgChain}\\text{ N}) = ${ffFinalTex}\\text{ N}`)}
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2:</strong> Apply Newton's First Law for <strong>constant velocity</strong> (${tex("a = 0")}, balanced forces):
            <div class="math-callout">${tex(`F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}} = 0\\text{ N}`)}</div>
          </div>
          <div class="final-box">${tex("F_{\\text{net}}")} = <strong>0 N</strong> (Constant Velocity)</div>
        `
      };
    }

    if (type === "findNetAccel") {
      const expected = Number(fnet.toPrecision(DEFAULT_SIG_FIGS));
      const fnetFinalTex = formatSigFigsLatex(fnet);
      return {
        topicId: "findNetAccel",
        topicLabel: "Accelerating Net Force",
        prompt: `A ${mStr} kg block is pulled to the ${dir} with an applied force of ${fappStr} N across a floor. If the coefficient of kinetic friction is ${muStr}, find the net force acting on the block.`,
        diagramSvg: drawPromptSVG(p),
        inputs: [
          {
            id: "ans",
            label: "Net Force (F_net)",
            unit: "N",
            answer: expected,
            tolerance: sigFigTolerance(expected)
          },
          {
            id: "dir",
            label: "Direction",
            type: "select",
            options: ["Left", "Right"],
            answer: dirUpper
          }
        ],
        hints: [
          `Step 1: Find ${tex("F_{\\text{Normal}} = mg")} and then ${tex("F_{\\text{friction}} = \\mu F_{\\text{Normal}}")}.`,
          `Step 2 (Brothen Method): Since ${tex("F_{\\text{applied}}")} and ${tex("F_{\\text{friction}}")} act in opposite directions, ${tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = F_{\\text{applied}} - F_{\\text{friction}}")}.`
        ],
        diagnose: (inputs) => {
          const val = parseFloat(inputs.ans);
          if (isNaN(val)) return "Enter a numeric value for the net force.";
          if (approxMatch(val, expected) && inputs.dir && inputs.dir !== dirUpper) {
            return `Your magnitude is correct, but check the direction: ${tex("F_{\\text{applied}}")} (${fappStr} N) is larger than ${tex("F_{\\text{friction}}")} (${formatSigFigsText(ff)} N), so the net force points <strong>${dirUpper}</strong>.`;
          }
          if (val < 0) {
            return "Using the Brothen method, compute the positive magnitude with F_larger - F_smaller and select the direction separately.";
          }
          if (approxMatch(val, fapp + ff)) {
            return `It looks like you added ${tex("F_{\\text{applied}} + F_{\\text{friction}}")}. Friction opposes motion, so you must subtract: ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}.`;
          }
          if (approxMatch(val, ff)) {
            return `You found ${tex(`F_{\\text{friction}} = ${formatSigFigsText(ff)}\\text{ N}`)}, which is only Step 1! Now subtract from ${tex("F_{\\text{applied}}")}: ${tex(`${fappStr} - ${ffChain}`)}.`;
          }
          if (approxMatch(val, fapp)) {
            return `You entered ${tex("F_{\\text{applied}}")}. Remember to subtract the opposing kinetic friction force!`;
          }
          if (approxMatch(val, fapp - mu * mass)) {
            return `It looks like you forgot ${tex(`g = ${G}\\text{ N/kg}`)} when calculating ${tex("F_{\\text{Normal}} = mg")}.`;
          }
          if (approxMatch(val, fnet / mass)) {
            return `You divided by mass and found acceleration (${tex("a = F_{\\text{net}} / m")}). The question only asks for the net force ${tex("F_{\\text{net}}")} in N.`;
          }
          return null;
        },
        solutionHtml: `
          ${fbdHtml}
          <div class="step-box">
            <strong>Step 1:</strong> Calculate normal force and kinetic friction force (${tex("F_{\\text{friction}}")}):
            <div class="math-callout">
              ${tex(`F_{\\text{Normal}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}<br/>
              ${tex(`F_{\\text{friction}} = \\mu F_{\\text{Normal}} = (${muStr})(${fgChain}\\text{ N}) = ${ffChain}\\text{ N}`)}
            </div>
          </div>
          <div class="step-box">
            <strong>Step 2:</strong> Find net force using ${tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}:
            <div class="math-callout">
              ${tex(`F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}`)}<br/>
              ${tex(`F_{\\text{net}} = ${fappStr}\\text{ N} - ${ffChain}\\text{ N} = ${fnetFinalTex}\\text{ N}`)}
            </div>
          </div>
          <div class="final-box">${tex("\\vec{F}_{\\text{net}}")} = <strong>${fnetFinalTex} N [${dirUpper}]</strong></div>
        `
      };
    }

    // Type 4: findMu
    const solvedFf = fapp - fnet;
    const solvedFfChain = formatSixDigits(solvedFf);
    const expectedMu = Number(muSolved.toPrecision(DEFAULT_SIG_FIGS));
    const muFinalTex = formatSigFigsLatex(muSolved);

    return {
      topicId: "findMu",
      topicLabel: "Coefficient of Friction (μ)",
      prompt: `A ${mStr} kg block is pulled with a horizontal force of ${fappStr} N to the ${dir}. If the resulting net force is ${fnetStr} N to the ${dir}, calculate the coefficient of kinetic friction (μ) between the block and the floor.`,
      diagramSvg: drawPromptSVG(p),
      inputs: [
        {
          id: "ans",
          label: "Coefficient of Kinetic Friction (μ)",
          unit: "",
          answer: expectedMu,
          tolerance: sigFigTolerance(expectedMu)
        }
      ],
      hints: [
        `First find the friction force using ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}.`,
        `Next calculate ${tex("F_{\\text{Normal}} = mg")}, then solve ${tex("\\mu = \\frac{F_{\\text{friction}}}{F_{\\text{Normal}}}")}.`
      ],
      diagnose: (inputs) => {
        const val = parseFloat(inputs.ans);
        if (isNaN(val)) return "Enter a numeric value for μ (dimensionless).";
        if (approxMatch(val, fnet / fn)) {
          return `It looks like you divided ${tex("F_{\\text{net}} / F_{\\text{Normal}}")}. First find ${tex("F_{\\text{friction}} = F_{\\text{applied}} - F_{\\text{net}}")}.`;
        }
        if (approxMatch(val, fapp / fn)) {
          return `It looks like you divided ${tex("F_{\\text{applied}} / F_{\\text{Normal}}")}. Subtract ${tex("F_{\\text{net}}")} from ${tex("F_{\\text{applied}}")} first to isolate ${tex("F_{\\text{friction}}")}.`;
        }
        if (approxMatch(val, (fapp + fnet) / fn)) {
          return `It looks like you added ${tex("F_{\\text{applied}} + F_{\\text{net}}")}. Since ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}, we get ${tex("F_{\\text{friction}} = F_{\\text{applied}} - F_{\\text{net}}")}.`;
        }
        if (approxMatch(val, fn / solvedFf)) {
          return `Your ratio is upside down! Use ${tex("\\mu = F_{\\text{friction}} / F_{\\text{Normal}}")}, not ${tex("F_{\\text{Normal}} / F_{\\text{friction}}")}.`;
        }
        if (approxMatch(val, solvedFf / mass)) {
          return `It looks like you divided by mass (${tex("m")}) instead of normal force (${tex("F_{\\text{Normal}} = mg")}). Multiply mass by ${tex(`${G}\\text{ N/kg}`)} first.`;
        }
        if (val > 1) {
          return `For standard sliding blocks, ${tex("\\mu")} is almost always less than 1. Check that you divided ${tex("F_{\\text{friction}} / F_{\\text{Normal}}")} and included ${tex(`g = ${G}\\text{ N/kg}`)}.`;
        }
        return null;
      },
      solutionHtml: `
        ${fbdHtml}
        <div class="step-box">
          <strong>Step 1:</strong> Find friction force (${tex("F_{\\text{friction}}")}) using ${tex("F_{\\text{net}} = F_{\\text{applied}} - F_{\\text{friction}}")}:
          <div class="math-callout">
            ${tex(`${fnetStr}\\text{ N} = ${fappStr}\\text{ N} - F_{\\text{friction}}`)}<br/>
            ${tex(`F_{\\text{friction}} = ${fappStr}\\text{ N} - ${fnetStr}\\text{ N} = ${solvedFfChain}\\text{ N}`)}
          </div>
        </div>
        <div class="step-box">
          <strong>Step 2:</strong> Calculate normal force (${tex("F_{\\text{Normal}}")}):
          <div class="math-callout">${tex(`F_{\\text{Normal}} = mg = (${mStr}\\text{ kg})(${G}\\text{ N/kg}) = ${fgChain}\\text{ N}`)}</div>
        </div>
        <div class="step-box">
          <strong>Step 3:</strong> Solve for the coefficient of kinetic friction (${tex("\\mu")}):
          <div class="math-callout">${tex(`\\mu = \\frac{F_{\\text{friction}}}{F_{\\text{Normal}}} = \\frac{${solvedFfChain}\\text{ N}}{${fgChain}\\text{ N}} = ${muFinalTex}`)}</div>
        </div>
        <div class="final-box">${tex("\\mu")} = <strong>${muFinalTex}</strong></div>
      `
    };
  }

  const bundle = {
    id: "2204-ps05-friction",
    course: "2204",
    title: "1D Kinetic Friction",
    description: "Horizontal kinetic friction, constant-velocity equilibrium, net force, and solving for μ.",
    topics: [
      { id: "findFriction", label: "Kinetic Friction Force", targetCount: 2 },
      { id: "findNetConstant", label: "Constant Velocity (Equilibrium)", targetCount: 2 },
      { id: "findNetAccel", label: "Accelerating Net Force", targetCount: 2 },
      { id: "findMu", label: "Coefficient of Friction (μ)", targetCount: 2 }
    ],
    generate: function (topicId) {
      return buildProblem(topicId);
    }
  };

  if (Array.isArray(window.PHYSICS_BUNDLES)) {
    window.PHYSICS_BUNDLES.push(bundle);
  } else {
    window.PHYSICS_BUNDLES = window.PHYSICS_BUNDLES || {};
    window.PHYSICS_BUNDLES[bundle.id] = bundle;
  }
})();
