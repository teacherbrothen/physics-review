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

  function drawElevatorQuestionSVG(p) {
    const sf = p.sigFigs;
    const W = 320, H = 195;
    const cabX = 95, cabY = 26, cabW = 110, cabH = 144;
    const floorY = cabY + cabH;
    const boxW = 54, boxH = 44;
    const cx = cabX + cabW / 2;
    const scaleH = 10;
    const boxY = floorY - scaleH - boxH;
    const isUp = (p.direction === "up");

    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%; height:auto; background:#fff;">`;

    // Elevator cable & cab outline
    svg += `<line x1="${cx}" y1="4" x2="${cx}" y2="${cabY}" stroke="#475569" stroke-width="2.2"/>`;
    svg += `<rect x="${cabX}" y="${cabY}" width="${cabW}" height="${cabH}" rx="4" fill="#f8fafc" stroke="#334155" stroke-width="2"/>`;

    // Scale platform
    svg += `<rect x="${cx - 34}" y="${floorY - scaleH}" width="68" height="${scaleH}" rx="2" fill="#cbd5e1" stroke="#000" stroke-width="1.5"/>`;

    // Object / passenger block
    svg += `<rect x="${cx - boxW / 2}" y="${boxY}" width="${boxW}" height="${boxH}" rx="3" fill="#ffffff" stroke="#000" stroke-width="2"/>`;
    const mLbl = (p.type === "findMass") ? "m = ?" : `${K.formatSigFigs(p.mass, sf)} kg`;
    svg += `<text x="${cx}" y="${boxY + boxH / 2 + 4.5}" font-family="Times New Roman, Georgia, serif" font-size="13" font-weight="bold" fill="${p.type === "findMass" ? "#b91c1c" : "#000"}" text-anchor="middle">${mLbl}</text>`;

    // Scale readout tag inside cab
    const fnLbl = (p.type === "findApparent") ? "Scale: ? N" : `Scale: ${K.formatSigFigs(p.fn, sf)} N`;
    svg += `<text x="${cx}" y="${cabY + 22}" font-family="-apple-system, Arial, sans-serif" font-size="11.5" font-weight="bold" fill="${p.type === "findApparent" ? "#b91c1c" : "#1d4ed8"}" text-anchor="middle">${fnLbl}</text>`;

    // Acceleration arrow beside cab
    const ax = cabX + cabW + 24;
    if (p.type === "findAccel") {
      svg += `<text x="${ax + 24}" y="${cabY + cabH / 2 + 4}" font-family="Times New Roman, Georgia, serif" font-size="13.5" font-weight="bold" fill="#b91c1c" text-anchor="middle">a = ?</text>`;
    } else {
      const y1 = isUp ? (cabY + cabH / 2 + 24) : (cabY + cabH / 2 - 24);
      const y2 = isUp ? (cabY + cabH / 2 - 24) : (cabY + cabH / 2 + 24);
      svg += `<line x1="${ax}" y1="${y1}" x2="${ax}" y2="${y2}" stroke="#15803d" stroke-width="2.2"/>`;
      svg += isUp
        ? `<polygon points="${ax},${y2 - 7} ${ax - 4.5},${y2} ${ax + 4.5},${y2}" fill="#15803d"/>`
        : `<polygon points="${ax},${y2 + 7} ${ax - 4.5},${y2} ${ax + 4.5},${y2}" fill="#15803d"/>`;
      svg += `<text x="${ax + 10}" y="${cabY + cabH / 2 - 2}" font-family="Times New Roman, Georgia, serif" font-size="12" font-weight="bold" fill="#15803d" text-anchor="start">a = ${K.formatSigFigs(p.accel, sf)}</text>`;
      svg += `<text x="${ax + 10}" y="${cabY + cabH / 2 + 13}" font-family="Times New Roman, Georgia, serif" font-size="11.5" font-weight="bold" fill="#15803d" text-anchor="start">m/s² [${isUp ? "Up" : "Down"}]</text>`;
    }

    svg += `</svg>`;
    return svg;
  }

  function drawElevatorFBD(p) {
    const svgW = 340, svgH = 205;
    const boxW = 50, boxH = 50;
    const cx = svgW / 2;
    const boxLeft = cx - boxW / 2;
    const boxTop = 75;
    const boxBottom = boxTop + boxH;

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%; height:auto; background:#fff;">`;

    svg += `<line x1="90" y1="${boxBottom}" x2="250" y2="${boxBottom}" stroke="#000" stroke-width="4"/>`;
    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" fill="#ffffff" stroke="#000" stroke-width="2"/>`;

    const tStyle = 'font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#000;';
    const subStyle = 'font-family:-apple-system,sans-serif; font-size:8.5px; font-weight:bold; fill:#000;';

    const isUp = (p.direction === "up");
    const fnLen = isUp ? 56 : 32;
    const fgLen = isUp ? 42 : 54;

    svg += `<line x1="${cx}" y1="${boxTop}" x2="${cx}" y2="${boxTop - fnLen}" stroke="#1d4ed8" stroke-width="2.2"/>`;
    svg += `<polygon points="${cx},${boxTop - fnLen - 8} ${cx - 4},${boxTop - fnLen} ${cx + 4},${boxTop - fnLen}" fill="#1d4ed8"/>`;
    svg += `<text x="${cx + 8}" y="${boxTop - fnLen + 4}" style="font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#1d4ed8;" text-anchor="start">F<tspan dy="3" style="font-size:8.5px; fill:#1d4ed8;">Normal</tspan></text>`;

    svg += `<line x1="${cx}" y1="${boxBottom}" x2="${cx}" y2="${boxBottom + fgLen}" stroke="#000" stroke-width="2.2"/>`;
    svg += `<polygon points="${cx},${boxBottom + fgLen + 8} ${cx - 4},${boxBottom + fgLen} ${cx + 4},${boxBottom + fgLen}" fill="#000"/>`;
    svg += `<text x="${cx + 8}" y="${boxBottom + fgLen - 4}" style="${tStyle}" text-anchor="start">F<tspan dy="3" style="${subStyle}">gravity</tspan></text>`;

    svg += `</svg>`;
    return svg;
  }

  const subjects = ["student", "passenger", "astronaut", "crate", "skater"];

  function createProblem(type) {
    const sf = K.pickRand([2, 3]);
    const direction = K.pickRand(["up", "down"]);
    const subject = K.pickRand(subjects);
    const p = { type, direction, subject, sigFigs: sf };

    p.mass = snapGen(K.randBetween(45, 88), sf);
    p.accel = snapGen(K.randBetween(1.2, 3.6), sf);
    p.fg = p.mass * g;
    p.fnet = p.mass * p.accel;
    p.fn = (direction === "up") ? (p.fg + p.fnet) : (p.fg - p.fnet);

    if (type === "findAccel") {
      p.fn = snapGen(p.fn, sf);
      if (Math.abs(p.fn - p.fg) < 25) {
        p.fn = snapGen(direction === "up" ? p.fg * 1.25 : p.fg * 0.75, sf);
      }
      if (p.fn >= p.fg) {
        p.direction = "up";
        p.fnet = p.fn - p.fg;
      } else {
        p.direction = "down";
        p.fnet = p.fg - p.fn;
      }
      p.accel = p.fnet / p.mass;
    } else if (type === "findMass") {
      p.fn = snapGen(p.fn, sf);
      const denom = (direction === "up") ? (g + p.accel) : (g - p.accel);
      p.mass = p.fn / denom;
      p.fg = p.mass * g;
      p.fnet = p.mass * p.accel;
    }

    const isUp = (p.direction === "up");
    const dirText = isUp ? "upwards" : "downwards";
    const dirTag = isUp ? "[Up]" : "[Down]";

    const mStr = `${K.formatSigFigs(p.mass, sf)} kg`;
    const aStr = `${K.formatSigFigs(p.accel, sf)} m/s²`;
    const fnStr = `${K.formatSigFigs(p.fn, sf)} N`;

    const mTex = K.texSigFigs(p.mass, sf);
    const aTex = K.texSigFigs(p.accel, sf);
    const fnTex = K.texSigFigs(p.fn, sf);
    const fgSix = formatSixDigits(p.fg);
    const fnetSix = formatSixDigits(p.fnet);

    let prompt = "", targets = [], hint1 = "", hint2 = "", mathHtml = "", rows = "";

    if (type === "findApparent") {
      const floorDesc = isUp
        ? "at the bottom floor accelerating upwards"
        : "near the top floor accelerating downwards (or slowing while rising)";
      prompt = `A ${mStr} ${subject} stands on a scale inside an elevator ${floorDesc} at ${aStr}. Find the ${subject}'s apparent weight (normal force).`;
      targets = [{ id: "fn", label: "Apparent Weight (F_N)", expected: p.fn, unit: "N", hasDirection: false, sigFigs: sf }];
      rows = `<tr><td>True Mass (m):</td><td>${mStr}</td></tr><tr><td>Acceleration (a):</td><td>${aStr} ${dirTag}</td></tr><tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;
      hint1 = `Calculate both ${K.tex("F_g = mg")} and ${K.tex("F_{\\text{net}} = ma")}.`;
      hint2 = isUp
        ? `Since acceleration is <strong>upward</strong>, ${K.tex("F_{\\text{Normal}}")} is larger than gravity: ${K.tex("F_{\\text{net}} = F_{\\text{Normal}} - F_g")}.`
        : `Since acceleration is <strong>downward</strong>, gravity is larger than ${K.tex("F_{\\text{Normal}}")}: ${K.tex("F_{\\text{net}} = F_g - F_{\\text{Normal}}")}.`;

      mathHtml = `
        <div class="part-heading">Apparent Weight (${K.tex("F_{\\text{Normal}}")})</div>
        <div class="step-box"><strong>Step 1 — Net Force &amp; True Weight:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = ma = (${mTex}\\text{ kg})(${aTex}\\text{ m/s}^2) = ${fnetSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_g = mg = (${mTex}\\text{ kg})(9.81\\text{ N/kg}) = ${fgSix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Solve for ${K.tex("F_{\\text{Normal}}")} (${isUp ? "accelerating up" : "accelerating down"}):</strong>
          <div class="math-callout">
            <span class="math-line">${isUp ? K.tex(`${fnetSix}\\text{ N} = F_{\\text{Normal}} - ${fgSix}\\text{ N}`) : K.tex(`${fnetSix}\\text{ N} = ${fgSix}\\text{ N} - F_{\\text{Normal}}`)}</span>
            <span class="math-line math-gap">${isUp ? K.tex(`F_{\\text{Normal}} = ${fnetSix}\\text{ N} + ${fgSix}\\text{ N} = ${formatSixDigits(p.fn)}\\text{ N} \\approx ${fnTex}\\text{ N}`) : K.tex(`F_{\\text{Normal}} = ${fgSix}\\text{ N} - ${fnetSix}\\text{ N} = ${formatSixDigits(p.fn)}\\text{ N} \\approx ${fnTex}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="final-box">Apparent Weight (F<sub>Normal</sub>) = ${fnStr}</div>
      `;
    } else if (type === "findAccel") {
      prompt = `A ${mStr} ${subject} stands on a scale inside an elevator. While the elevator is accelerating, the scale reads an apparent weight of ${fnStr}. Calculate the magnitude and direction of the elevator's acceleration.`;
      const signedA = isUp ? p.accel : -p.accel;
      targets = [{ id: "a", label: "Acceleration (a)", expected: signedA, unit: "m/s²", hasDirection: true, dirOptions: ["[Up]", "[Down]"], expectedDir: dirTag, sigFigs: sf }];
      rows = `<tr><td>True Mass (m):</td><td>${mStr}</td></tr><tr><td>Apparent Weight (F_N):</td><td>${fnStr}</td></tr><tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;
      hint1 = `Calculate true weight ${K.tex("F_g = mg")} and compare it with ${K.tex("F_{\\text{Normal}}")} to find ${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}.`;
      hint2 = `If ${K.tex("F_{\\text{Normal}} > F_g")}, acceleration is [Up]; if ${K.tex("F_{\\text{Normal}} < F_g")}, acceleration is [Down]. Then ${K.tex("a = F_{\\text{net}} / m")}.`;

      mathHtml = `
        <div class="part-heading">Elevator Acceleration (${K.tex("a")})</div>
        <div class="step-box"><strong>Step 1 — True Weight (${K.tex("F_g")}) &amp; Net Force (${K.tex("F_{\\text{net}}")}):</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_g = mg = (${mTex}\\text{ kg})(9.81\\text{ N/kg}) = ${fgSix}\\text{ N}`)}</span>
            <span class="math-line math-gap">${isUp ? K.tex(`F_{\\text{net}} = F_{\\text{Normal}} - F_g = ${fnTex}\\text{ N} - ${fgSix}\\text{ N} = ${fnetSix}\\text{ N}`) : K.tex(`F_{\\text{net}} = F_g - F_{\\text{Normal}} = ${fgSix}\\text{ N} - ${fnTex}\\text{ N} = ${fnetSix}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Acceleration (${K.tex("a")}):</strong>
          <div class="math-callout">${K.tex(`a = \\frac{F_{\\text{net}}}{m} = \\frac{${fnetSix}\\text{ N}}{${mTex}\\text{ kg}} = ${formatSixDigits(p.accel)}\\text{ m/s}^2 \\approx ${aTex}\\text{ m/s}^2`)}</div>
        </div>
        <div class="final-box">Acceleration = ${aStr} ${dirTag}</div>
      `;
    } else {
      prompt = `A ${subject} stands on a scale inside an elevator that is accelerating ${dirText} at ${aStr}. If the scale reads an apparent weight of ${fnStr}, what is the true mass of the ${subject}?`;
      targets = [{ id: "m", label: "True Mass (m)", expected: p.mass, unit: "kg", hasDirection: false, sigFigs: sf }];
      rows = `<tr><td>Apparent Weight (F_N):</td><td>${fnStr}</td></tr><tr><td>Acceleration (a):</td><td>${aStr} ${dirTag}</td></tr><tr><td>Grav. Field (g):</td><td>9.81 N/kg</td></tr>`;
      const denomVal = isUp ? (g + p.accel) : (g - p.accel);
      const denomStr = formatSixDigits(denomVal);
      hint1 = isUp
        ? `Since acceleration is <strong>upward</strong>, ${K.tex("F_{\\text{Normal}} = F_g + F_{\\text{net}} = mg + ma")}.`
        : `Since acceleration is <strong>downward</strong>, ${K.tex("F_{\\text{Normal}} = F_g - F_{\\text{net}} = mg - ma")}.`;
      hint2 = `Factor out ${K.tex("m")}: ${K.tex(isUp ? "F_{\\text{Normal}} = m(g + a)" : "F_{\\text{Normal}} = m(g - a)")} and solve for ${K.tex("m")}.`;

      mathHtml = `
        <div class="part-heading">Finding True Mass (${K.tex("m")})</div>
        <div class="step-box"><strong>Step 1 — Factor out ${K.tex("m")} (${dirText}):</strong>
          <div class="math-callout">
            <span class="math-line">${isUp ? K.tex(`F_{\\text{Normal}} = mg + ma = m(g + a)`) : K.tex(`F_{\\text{Normal}} = mg - ma = m(g - a)`)}</span>
            <span class="math-line math-gap">${isUp ? K.tex(`${fnTex}\\text{ N} = m(9.81\\text{ N/kg} + ${aTex}\\text{ m/s}^2) = m(${denomStr})`) : K.tex(`${fnTex}\\text{ N} = m(9.81\\text{ N/kg} - ${aTex}\\text{ m/s}^2) = m(${denomStr})`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Solve for Mass (${K.tex("m")}):</strong>
          <div class="math-callout">${K.tex(`m = \\frac{${fnTex}\\text{ N}}{${denomStr}} = ${formatSixDigits(p.mass)}\\text{ kg} \\approx ${mTex}\\text{ kg}`)}</div>
        </div>
        <div class="final-box">True Mass (m) = ${mStr}</div>
      `;
    }

    return {
      subtypeKey: `${type}:${p.direction}`,
      prompt,
      sigFigs: sf,
      svgQuestion: drawElevatorQuestionSVG(p),
      targets,
      hints: [hint1, hint2],
      diagnose(inputs) {
        if (type === "findApparent") {
          const stu = inputs.fn.val;
          const opp = isUp ? (p.fg - p.fnet) : (p.fg + p.fnet);
          const tol = Math.max(p.fn * 0.03, 2);
          if (Math.abs(stu - opp) <= tol) {
            return isUp
              ? "Watch the acceleration direction! Since the elevator accelerates UPWARD, apparent weight F_Normal must be LARGER than gravity (F_Normal = F_g + F_net)."
              : "Watch the acceleration direction! Since the elevator accelerates DOWNWARD, gravity is larger than apparent weight (F_Normal = F_g − F_net).";
          }
          if (Math.abs(stu - p.fg) <= tol || Math.abs(stu - p.fnet) <= tol) {
            return "That's only F_g (or F_net)! Combine F_g and F_net to find the scale reading F_Normal.";
          }
        } else if (type === "findAccel") {
          const wrongDirect = p.fn / p.mass;
          if (Math.abs(Math.abs(inputs.a.val) - wrongDirect) <= Math.max(wrongDirect * 0.04, 0.1)) {
            return "Use F_net = |F_Normal − F_gravity| (not F_Normal alone) before dividing by mass!";
          }
        } else {
          const oppMass = p.fn / (isUp ? (g - p.accel) : (g + p.accel));
          const noAccelMass = p.fn / g;
          if (Math.abs(inputs.m.val - oppMass) <= 1.0) {
            return isUp
              ? "Since acceleration is UPWARD, F_Normal = m(g + a), so divide by (g + a) rather than (g − a)."
              : "Since acceleration is DOWNWARD, F_Normal = m(g − a), so divide by (g − a) rather than (g + a).";
          }
          if (Math.abs(inputs.m.val - noAccelMass) <= 1.0) {
            return "Don't forget the elevator is accelerating! Factor out m from F_Normal = mg ± ma.";
          }
        }
        return null;
      },
      solutionHtml: `
        <div class="diagram-summary-row">
          <div class="panel">
            <span class="panel-label">Free Body Diagram</span>
            <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawElevatorFBD(p)}</div>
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

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps04-elevators",
    setCode: "ps04",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 04: Elevator Problems",
    topics: [
      { id: "elevator-apparent", label: "Find Apparent Weight (F_N)", targetCount: 2, generate: () => createProblem("findApparent") },
      { id: "elevator-accel", label: "Find Acceleration & Direction", targetCount: 2, generate: () => createProblem("findAccel") },
      { id: "elevator-mass", label: "Find True Mass (m)", targetCount: 2, generate: () => createProblem("findMass") }
    ]
  });
})();
