(function () {
  const K = window.PhysicsKit;

  function snapGen(val, sf) {
    return Number(Number(val).toPrecision(sf));
  }

  function formatSixDigits(val) {
    if (Math.abs(val) < 1e-12) return "0";
    return parseFloat(Number(val).toPrecision(5)).toString();
  }

  function getDirMeta(axis, convention) {
    if (axis === "vertical") {
      return convention === "compass"
        ? { pos: "north", neg: "south", posLbl: "N", negLbl: "S", posTag: "[N]", negTag: "[S]" }
        : { pos: "up", neg: "down", posLbl: "Up", negLbl: "Down", posTag: "[Up]", negTag: "[Down]" };
    }
    return convention === "compass"
      ? { pos: "east", neg: "west", posLbl: "E", negLbl: "W", posTag: "[E]", negTag: "[W]" }
      : { pos: "right", neg: "left", posLbl: "Right", negLbl: "Left", posTag: "[Right]", negTag: "[Left]" };
  }

  function isPosDir(d) {
    if (!d) return true;
    const s = d.toLowerCase();
    return s === "up" || s === "right" || s === "north" || s === "east" || s === "n" || s === "e";
  }

  function fmtTag(d, meta) {
    return isPosDir(d) ? meta.posTag : meta.negTag;
  }

  function fmtLbl(d, meta) {
    return isPosDir(d) ? meta.posLbl : meta.negLbl;
  }

  function drawFBD(p) {
    const sf = p.sigFigs;
    const isVert = (p.axis === "vertical");
    const svgW = isVert ? 220 : 320;
    const svgH = isVert ? 250 : 140;
    const boxW = 74, boxH = 44;
    const cx = svgW / 2, cy = svgH / 2;
    const boxLeft = cx - boxW / 2, boxRight = cx + boxW / 2;
    const boxTop = cy - boxH / 2, boxBottom = cy + boxH / 2;

    let svg = `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="max-width:100%; height:auto; background:#fff;">`;
    svg += `<rect x="${boxLeft}" y="${boxTop}" width="${boxW}" height="${boxH}" rx="3" fill="#ffffff" stroke="#000" stroke-width="2"/>`;

    const tStyle = 'font-family:-apple-system,sans-serif; font-size:10.5px; font-weight:bold; fill:#000;';
    const subStyle = 'font-family:-apple-system,sans-serif; font-size:7.5px; font-weight:bold; fill:#000;';

    let forcesToDraw = [];
    if (p.scope === "netForce") {
      if (p.type === "findNet") {
        forcesToDraw = p.forces.map(f => ({
          val: f.val, isPos: isPosDir(f.dir), labelSvg: `${K.formatSigFigs(f.val, sf)} N`, isUnknown: false
        }));
      } else if (p.type === "findMissing") {
        const vKnown = isPosDir(p.givenDir) ? p.givenVal : -p.givenVal;
        const vNet = isPosDir(p.netDir) ? p.netVal : -p.netVal;
        const vF1 = vNet - vKnown;
        forcesToDraw = [
          { val: p.givenVal, isPos: isPosDir(p.givenDir), labelSvg: `${K.formatSigFigs(p.givenVal, sf)} N`, isUnknown: false },
          { val: "?", isPos: vF1 >= 0, labelSvg: `F<tspan dy="3" style="${subStyle}">1</tspan>`, isUnknown: true }
        ];
      } else if (p.type === "findMissing3") {
        const vL = isPosDir(p.knownLargerDir) ? p.knownLargerVal : -p.knownLargerVal;
        const vS = isPosDir(p.knownSmallerDir) ? p.knownSmallerVal : -p.knownSmallerVal;
        const vNet = isPosDir(p.netDir) ? p.netVal : -p.netVal;
        const vF1 = vNet - vL - vS;
        forcesToDraw = [
          { val: p.knownLargerVal, isPos: isPosDir(p.knownLargerDir), labelSvg: `${K.formatSigFigs(p.knownLargerVal, sf)} N`, isUnknown: false },
          { val: p.knownSmallerVal, isPos: isPosDir(p.knownSmallerDir), labelSvg: `${K.formatSigFigs(p.knownSmallerVal, sf)} N`, isUnknown: false },
          { val: "?", isPos: vF1 >= 0, labelSvg: `F<tspan dy="3" style="${subStyle}">1</tspan>`, isUnknown: true }
        ];
      } else {
        forcesToDraw = [
          { val: p.left1, isPos: false, labelSvg: `${K.formatSigFigs(p.left1, sf)} N`, isUnknown: false },
          { val: p.left2, isPos: false, labelSvg: `${K.formatSigFigs(p.left2, sf)} N`, isUnknown: false },
          { val: p.right1, isPos: true, labelSvg: `${K.formatSigFigs(p.right1, sf)} N`, isUnknown: false },
          { val: p.right2, isPos: true, labelSvg: `${K.formatSigFigs(p.right2, sf)} N`, isUnknown: false }
        ];
      }
    } else {
      if (p.type === "forcesToA") {
        forcesToDraw = p.forces.map(f => ({
          val: f.val, isPos: isPosDir(f.dir), labelSvg: `${K.formatSigFigs(f.val, sf)} N`, isUnknown: false
        }));
      } else if (p.type === "aToMissingForce") {
        forcesToDraw = [
          { val: p.knownVal, isPos: isPosDir(p.knownDir), labelSvg: `${K.formatSigFigs(p.knownVal, sf)} N`, isUnknown: false },
          { val: "?", isPos: isPosDir(p.missingDir), labelSvg: `F<tspan dy="3" style="${subStyle}">1</tspan>`, isUnknown: true }
        ];
      } else if (p.type === "forcesToMass") {
        forcesToDraw = [
          { val: p.mainForce, isPos: isPosDir(p.mainDir), labelSvg: `${K.formatSigFigs(p.mainForce, sf)} N`, isUnknown: false },
          { val: p.oppForce, isPos: isPosDir(p.oppDir), labelSvg: `${K.formatSigFigs(p.oppForce, sf)} N`, isUnknown: false }
        ];
      } else {
        forcesToDraw = [
          { val: p.fNet, isPos: isPosDir(p.dir), labelSvg: `${K.formatSigFigs(p.fNet, sf)} N`, isUnknown: false }
        ];
      }
    }

    if (p.type === "forcesToMass") {
      svg += `<text x="${cx}" y="${cy + 4}" style="font-family:-apple-system,sans-serif; font-size:11px; font-weight:bold; fill:#b91c1c;" text-anchor="middle">m = ?</text>`;
    } else if (p.mass) {
      svg += `<text x="${cx}" y="${cy + 4}" style="font-family:-apple-system,sans-serif; font-size:10.5px; font-weight:bold; fill:#111;" text-anchor="middle">${K.formatSigFigs(p.mass, sf)} kg</text>`;
    }

    const numericVals = forcesToDraw.filter(f => !f.isUnknown).map(f => f.val);
    const maxVal = Math.max(...numericVals, 10);
    const minVal = Math.min(...numericVals, 5);
    const minLen = 38, maxLen = 92, unknownLen = 44;

    function getLen(f) {
      if (f.isUnknown) return unknownLen;
      if (maxVal === minVal) return 62;
      const scaled = minLen + ((f.val - minVal) / (maxVal - minVal)) * (maxLen - minLen);
      return Math.max(minLen, Math.min(maxLen, scaled));
    }

    if (isVert) {
      const posForces = forcesToDraw.filter(f => f.isPos);
      const negForces = forcesToDraw.filter(f => !f.isPos);

      posForces.forEach((f, idx) => {
        const xOff = (posForces.length === 2) ? (idx === 0 ? cx - 14 : cx + 14) : cx;
        const len = getLen(f);
        const endY = boxTop - len;
        const col = f.isUnknown ? "#b91c1c" : "#000";
        svg += `<line x1="${xOff}" y1="${boxTop}" x2="${xOff}" y2="${endY}" stroke="${col}" stroke-width="2"/>`;
        svg += `<polygon points="${xOff - 4},${endY} ${xOff},${endY - 8} ${xOff + 4},${endY}" fill="${col}"/>`;
        svg += `<text x="${xOff + 8}" y="${boxTop - len / 2 + 4}" style="${tStyle}; fill:${col};" text-anchor="start">${f.labelSvg}</text>`;
      });

      negForces.forEach((f, idx) => {
        const xOff = (negForces.length === 2) ? (idx === 0 ? cx - 14 : cx + 14) : cx;
        const len = getLen(f);
        const endY = boxBottom + len;
        const col = f.isUnknown ? "#b91c1c" : "#000";
        svg += `<line x1="${xOff}" y1="${boxBottom}" x2="${xOff}" y2="${endY}" stroke="${col}" stroke-width="2"/>`;
        svg += `<polygon points="${xOff - 4},${endY} ${xOff},${endY + 8} ${xOff + 4},${endY}" fill="${col}"/>`;
        svg += `<text x="${xOff + 8}" y="${boxBottom + len / 2 + 4}" style="${tStyle}; fill:${col};" text-anchor="start">${f.labelSvg}</text>`;
      });
    } else {
      const negForces = forcesToDraw.filter(f => !f.isPos);
      const posForces = forcesToDraw.filter(f => f.isPos);

      negForces.forEach((f, idx) => {
        const yOff = (negForces.length === 2) ? (idx === 0 ? cy - 14 : cy + 14) : cy;
        const len = getLen(f);
        const endX = boxLeft - len;
        const col = f.isUnknown ? "#b91c1c" : "#000";
        svg += `<line x1="${boxLeft}" y1="${yOff}" x2="${endX}" y2="${yOff}" stroke="${col}" stroke-width="2"/>`;
        svg += `<polygon points="${endX},${yOff - 4} ${endX - 8},${yOff} ${endX},${yOff + 4}" fill="${col}"/>`;
        svg += `<text x="${boxLeft - len / 2}" y="${yOff - 7}" style="${tStyle}; fill:${col};" text-anchor="middle">${f.labelSvg}</text>`;
      });

      posForces.forEach((f, idx) => {
        const yOff = (posForces.length === 2) ? (idx === 0 ? cy - 14 : cy + 14) : cy;
        const len = getLen(f);
        const endX = boxRight + len;
        const col = f.isUnknown ? "#b91c1c" : "#000";
        svg += `<line x1="${boxRight}" y1="${yOff}" x2="${endX}" y2="${yOff}" stroke="${col}" stroke-width="2"/>`;
        svg += `<polygon points="${endX},${yOff - 4} ${endX + 8},${yOff} ${endX},${yOff + 4}" fill="${col}"/>`;
        svg += `<text x="${boxRight + len / 2}" y="${yOff - 7}" style="${tStyle}; fill:${col};" text-anchor="middle">${f.labelSvg}</text>`;
      });
    }

    svg += `</svg>`;
    return svg;
  }

  function buildSolCard(p, mathHtml, rows) {
    return `
      <div class="diagram-summary-row">
        <div class="panel">
          <span class="panel-label">Free Body Diagram</span>
          <div style="display:flex; justify-content:center; align-items:center; flex-grow:1;">${drawFBD(p)}</div>
        </div>
        <div class="panel">
          <span class="panel-label">Given &amp; Identified Quantities</span>
          <table class="data-table">${rows}</table>
        </div>
      </div>
      <div>${mathHtml}</div>
    `;
  }

  // =========================================================================
  // TOPIC 1: NET FORCE (2 FORCES — FIND NET OR MISSING)
  // =========================================================================
  function genNetForce2(opts) {
    const sf = K.pickRand([2, 3]);
    const axis = K.pickRand(["horizontal", "horizontal", "vertical"]);
    const convention = K.pickRand(["screen", "compass"]);
    const meta = getDirMeta(axis, convention);
    const type = (opts && opts.subtypeKey) ? opts.subtypeKey : K.pickRand(["findNet", "findMissing"]);

    const p = { scope: "netForce", type, axis, convention, sigFigs: sf };

    if (type === "findNet") {
      const f1 = snapGen(K.randBetween(12, 48), sf);
      let f2 = snapGen(K.randBetween(12, 48), sf);
      while (Math.abs(f1 - f2) < 4) f2 = snapGen(K.randBetween(12, 48), sf);
      const d1 = K.pickRand([meta.pos, meta.neg]);
      const d2 = (Math.random() < 0.75) ? (d1 === meta.pos ? meta.neg : meta.pos) : d1;
      p.forces = [{ val: f1, dir: d1 }, { val: f2, dir: d2 }];

      const sameDir = (d1 === d2);
      const net = sameDir ? (f1 + f2) : Math.abs(f1 - f2);
      const netDir = sameDir ? d1 : (f1 > f2 ? d1 : d2);
      const signedExpected = isPosDir(netDir) ? net : -net;
      const expectedDirTag = fmtTag(netDir, meta);

      const f1Tex = K.texSigFigs(f1, sf), f2Tex = K.texSigFigs(f2, sf);
      const largerTex = f1 >= f2 ? f1Tex : f2Tex, smallerTex = f1 >= f2 ? f2Tex : f1Tex;
      const netStr = K.formatSigFigs(net, sf), netTex = K.texSigFigs(net, sf);

      const prompt = `An object experiences two forces: ${K.formatSigFigs(f1, sf)} N ${fmtTag(d1, meta)} and ${K.formatSigFigs(f2, sf)} N ${fmtTag(d2, meta)}. Find the net force.`;
      const rows = `<tr><td>Force 1:</td><td>${K.formatSigFigs(f1, sf)} N ${fmtTag(d1, meta)}</td></tr><tr><td>Force 2:</td><td>${K.formatSigFigs(f2, sf)} N ${fmtTag(d2, meta)}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Net Force Solution</div>
        <div class="step-box"><strong>${sameDir ? "Add forces acting in the same direction" : "Subtract opposing forces"}:</strong>
          <div class="math-callout">${K.tex(`F_{\\text{net}} = ${sameDir ? `${f1Tex}\\text{ N} + ${f2Tex}\\text{ N}` : `F_{\\text{larger}} - F_{\\text{smaller}} = ${largerTex}\\text{ N} - ${smallerTex}\\text{ N}`} = ${formatSixDigits(net)}\\text{ N} \\approx ${netTex}\\text{ N}`)}</div>
        </div>
        <div class="final-box">Net Force = ${netStr} N ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "fnet", label: "Net Force", expected: signedExpected, unit: "N", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          sameDir ? "When two forces act in the same direction, add their magnitudes." : "When two forces act in opposite directions, subtract the smaller force from the larger one.",
          sameDir ? `The net force points in the shared direction (${expectedDirTag}).` : "The net force always points in the direction of the larger force."
        ],
        diagnose(inputs) {
          const wrongOpp = sameDir ? Math.abs(f1 - f2) : (f1 + f2);
          if (Math.abs(Math.abs(inputs.fnet.val) - wrongOpp) <= Math.max(wrongOpp * 0.04, 0.5)) {
            return sameDir
              ? "Check the directions—both forces point the SAME way, so add them together!"
              : "Check the directions—the two forces oppose each other, so subtract F_larger − F_smaller!";
          }
          return null;
        },
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    } else {
      const netVal = snapGen(K.randBetween(8, 35), sf);
      const netDir = K.pickRand([meta.pos, meta.neg]);
      const givenVal = snapGen(K.randBetween(12, 45), sf);
      const givenDir = (netDir === meta.pos) ? meta.neg : meta.pos;
      p.netVal = netVal; p.netDir = netDir; p.givenVal = givenVal; p.givenDir = givenDir;

      const f1Val = netVal + givenVal;
      const f1Dir = netDir;
      const signedExpected = isPosDir(f1Dir) ? f1Val : -f1Val;
      const expectedDirTag = fmtTag(f1Dir, meta);

      const netTex = K.texSigFigs(netVal, sf), givenTex = K.texSigFigs(givenVal, sf);
      const f1Str = K.formatSigFigs(f1Val, sf), f1Tex = K.texSigFigs(f1Val, sf);

      const prompt = `An object has a known force of ${K.formatSigFigs(givenVal, sf)} N ${fmtTag(givenDir, meta)} and an unknown force F₁. If the resulting net force is ${K.formatSigFigs(netVal, sf)} N ${fmtTag(netDir, meta)}, what is F₁?`;
      const rows = `<tr><td>Known Force:</td><td>${K.formatSigFigs(givenVal, sf)} N ${fmtTag(givenDir, meta)}</td></tr><tr><td>Net Force:</td><td>${K.formatSigFigs(netVal, sf)} N ${fmtTag(netDir, meta)}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Finding Missing Force (${K.tex("F_1")})</div>
        <div class="step-box"><strong>Set up ${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = F_1 - F_{\\text{known}}`)}</span>
            <span class="math-line math-gap">${K.tex(`${netTex}\\text{ N} = F_1 - ${givenTex}\\text{ N} \\implies F_1 = ${netTex}\\text{ N} + ${givenTex}\\text{ N} = ${formatSixDigits(f1Val)}\\text{ N} \\approx ${f1Tex}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="final-box">Missing Force (F₁) = ${f1Str} N ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "f1", label: "Force F₁", expected: signedExpected, unit: "N", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          `Since the net force points opposite to the known force, ${K.tex("F_1")} must be the larger force pointing ${expectedDirTag}.`,
          `Use ${K.tex("F_{\\text{net}} = F_1 - F_{\\text{known}}")} and solve for ${K.tex("F_1")}.`
        ],
        diagnose(inputs) {
          const wrongSub = Math.abs(givenVal - netVal);
          if (Math.abs(Math.abs(inputs.f1.val) - wrongSub) <= Math.max(wrongSub * 0.04, 0.5)) {
            return "Careful! Because the known force opposes the net force, F₁ must overcome it AND still leave F_net: F_net = F₁ − F_known.";
          }
          return null;
        },
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    }
  }

  // =========================================================================
  // TOPIC 2: MULTI-FORCE NET FORCE (3 OR 4 FORCES)
  // =========================================================================
  function genNetForceMulti(opts) {
    const sf = K.pickRand([2, 3]);
    const axis = K.pickRand(["horizontal", "horizontal", "vertical"]);
    const convention = K.pickRand(["screen", "compass"]);
    const meta = getDirMeta(axis, convention);
    const type = (opts && opts.subtypeKey) ? opts.subtypeKey : K.pickRand(["findMissing3", "multiForce"]);

    const p = { scope: "netForce", type, axis, convention, sigFigs: sf };

    if (type === "findMissing3") {
      const netDir = K.pickRand([meta.pos, meta.neg]);
      const oppDir = (netDir === meta.pos) ? meta.neg : meta.pos;
      const netVal = snapGen(K.randBetween(10, 30), sf);
      const knownSmaller = snapGen(K.randBetween(8, 22), sf);
      let knownLarger = snapGen(K.randBetween(10, 20), sf);
      let f1Val = (netVal + knownSmaller) - knownLarger;
      if (f1Val <= 5) {
        knownLarger = Math.max(5, snapGen((netVal + knownSmaller) * 0.45, sf));
        f1Val = (netVal + knownSmaller) - knownLarger;
      }

      p.netVal = netVal; p.netDir = netDir;
      p.knownSmallerVal = knownSmaller; p.knownSmallerDir = oppDir;
      p.knownLargerVal = knownLarger; p.knownLargerDir = netDir;
      p.f1Val = f1Val; p.f1Dir = netDir;

      const signedExpected = isPosDir(netDir) ? f1Val : -f1Val;
      const expectedDirTag = fmtTag(netDir, meta);

      const prompt = `An object experiences two known forces (${K.formatSigFigs(knownLarger, sf)} N ${fmtTag(netDir, meta)} and ${K.formatSigFigs(knownSmaller, sf)} N ${fmtTag(oppDir, meta)}) along with an unknown force F₁. If the net force is ${K.formatSigFigs(netVal, sf)} N ${fmtTag(netDir, meta)}, what is F₁?`;
      const rows = `<tr><td>Known Force A:</td><td>${K.formatSigFigs(knownLarger, sf)} N ${fmtTag(netDir, meta)}</td></tr><tr><td>Known Force B:</td><td>${K.formatSigFigs(knownSmaller, sf)} N ${fmtTag(oppDir, meta)}</td></tr><tr><td>Net Force:</td><td>${K.formatSigFigs(netVal, sf)} N ${fmtTag(netDir, meta)}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Finding Missing Force (${K.tex("F_1")})</div>
        <div class="step-box"><strong>Combine forces along the axis:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}`)}</span>
            <span class="math-line math-gap">${K.tex(`${K.texSigFigs(netVal, sf)}\\text{ N} = (${K.texSigFigs(knownLarger, sf)}\\text{ N} + F_1) - ${K.texSigFigs(knownSmaller, sf)}\\text{ N}`)}</span>
            <span class="math-line math-gap">${K.tex(`F_1 = ${K.texSigFigs(netVal, sf)}\\text{ N} + ${K.texSigFigs(knownSmaller, sf)}\\text{ N} - ${K.texSigFigs(knownLarger, sf)}\\text{ N} = ${formatSixDigits(f1Val)}\\text{ N} \\approx ${K.texSigFigs(f1Val, sf)}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="final-box">Missing Force (F₁) = ${K.formatSigFigs(f1Val, sf)} N ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "f1", label: "Force F₁", expected: signedExpected, unit: "N", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          `Since ${K.formatSigFigs(knownLarger, sf)} N ${expectedDirTag} minus ${K.formatSigFigs(knownSmaller, sf)} N ${fmtTag(oppDir, meta)} is not enough to equal ${K.formatSigFigs(netVal, sf)} N ${expectedDirTag}, ${K.tex("F_1")} must pull in the ${expectedDirTag} direction.`,
          `Set up ${K.tex("F_{\\text{net}} = (F_{\\text{known, same}} + F_1) - F_{\\text{opposing}}")}.`
        ],
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    } else {
      p.left1 = snapGen(K.randBetween(10, 32), sf);
      p.left2 = snapGen(K.randBetween(10, 32), sf);
      p.right1 = snapGen(K.randBetween(10, 32), sf);
      p.right2 = snapGen(K.randBetween(10, 32), sf);
      if (Math.abs((p.left1 + p.left2) - (p.right1 + p.right2)) < 3) {
        p.right1 = snapGen(p.right1 + 8, sf);
      }

      const lSum = p.left1 + p.left2, rSum = p.right1 + p.right2;
      const net = Math.abs(lSum - rSum);
      const netDir = (lSum > rSum) ? meta.neg : meta.pos;
      const signedExpected = isPosDir(netDir) ? net : -net;
      const expectedDirTag = fmtTag(netDir, meta);

      const prompt = `Four forces act on an object: ${K.formatSigFigs(p.left1, sf)} N ${meta.negTag}, ${K.formatSigFigs(p.left2, sf)} N ${meta.negTag}, ${K.formatSigFigs(p.right1, sf)} N ${meta.posTag}, and ${K.formatSigFigs(p.right2, sf)} N ${meta.posTag}. Find the net force.`;
      const rows = `<tr><td>Forces ${meta.negTag}:</td><td>${K.formatSigFigs(p.left1, sf)} N, ${K.formatSigFigs(p.left2, sf)} N</td></tr><tr><td>Forces ${meta.posTag}:</td><td>${K.formatSigFigs(p.right1, sf)} N, ${K.formatSigFigs(p.right2, sf)} N</td></tr>`;

      const mathHtml = `
        <div class="part-heading">4-Force Net Force Solution</div>
        <div class="step-box"><strong>Step 1 — Sum forces on each side:</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{${meta.negLbl}} = ${K.texSigFigs(p.left1, sf)}\\text{ N} + ${K.texSigFigs(p.left2, sf)}\\text{ N} = ${formatSixDigits(lSum)}\\text{ N}`)}</span>
            <span class="math-line">${K.tex(`F_{${meta.posLbl}} = ${K.texSigFigs(p.right1, sf)}\\text{ N} + ${K.texSigFigs(p.right2, sf)}\\text{ N} = ${formatSixDigits(rSum)}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="step-box"><strong>Step 2 — Subtract smaller from larger:</strong>
          <div class="math-callout">${K.tex(`F_{\\text{net}} = ${formatSixDigits(Math.max(lSum, rSum))}\\text{ N} - ${formatSixDigits(Math.min(lSum, rSum))}\\text{ N} = ${formatSixDigits(net)}\\text{ N} \\approx ${K.texSigFigs(net, sf)}\\text{ N}`)}</div>
        </div>
        <div class="final-box">Net Force = ${K.formatSigFigs(net, sf)} N ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "fnet", label: "Net Force", expected: signedExpected, unit: "N", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          `Add the forces pulling ${meta.negTag} together, and add the forces pulling ${meta.posTag} together.`,
          `Subtract the smaller side total from the larger side total to get ${K.tex("F_{\\text{net}}")}.`
        ],
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    }
  }

  // =========================================================================
  // TOPIC 3: NEWTON'S 2ND LAW — FIND ACCELERATION OR UNBALANCED FORCE
  // =========================================================================
  function genFmaAccelOrForce(opts) {
    const sf = K.pickRand([2, 3]);
    const axis = K.pickRand(["horizontal", "horizontal", "vertical"]);
    const convention = K.pickRand(["screen", "compass"]);
    const meta = getDirMeta(axis, convention);
    const type = (opts && opts.subtypeKey) ? opts.subtypeKey : K.pickRand(["forcesToA", "forcesToA", "simpleFma"]);

    const p = { scope: "fma", type, axis, convention, sigFigs: sf };

    if (type === "forcesToA") {
      p.mass = snapGen(K.randBetween(15, 80), sf);
      const f1 = snapGen(K.randBetween(45, 140), sf);
      let f2 = snapGen(K.randBetween(15, 95), sf);
      if (Math.abs(f1 - f2) < 12) f2 = snapGen(f1 * 0.5, sf);
      const d1 = K.pickRand([meta.pos, meta.neg]);
      const d2 = (d1 === meta.pos) ? meta.neg : meta.pos;
      p.forces = [{ val: f1, dir: d1 }, { val: f2, dir: d2 }];

      const netVal = Math.abs(f1 - f2);
      const netDir = (f1 > f2) ? d1 : d2;
      const aVal = netVal / p.mass;
      const signedA = isPosDir(netDir) ? aVal : -aVal;
      const expectedDirTag = fmtTag(netDir, meta);

      const largeTex = f1 >= f2 ? K.texSigFigs(f1, sf) : K.texSigFigs(f2, sf);
      const smallTex = f1 >= f2 ? K.texSigFigs(f2, sf) : K.texSigFigs(f1, sf);

      const prompt = `A ${K.formatSigFigs(p.mass, sf)} kg object is acted upon by ${axis} forces: ${K.formatSigFigs(f1, sf)} N ${fmtTag(d1, meta)} and ${K.formatSigFigs(f2, sf)} N ${fmtTag(d2, meta)}. Calculate the acceleration.`;
      const rows = `<tr><td>Mass (m):</td><td>${K.formatSigFigs(p.mass, sf)} kg</td></tr><tr><td>Force 1:</td><td>${K.formatSigFigs(f1, sf)} N ${fmtTag(d1, meta)}</td></tr><tr><td>Force 2:</td><td>${K.formatSigFigs(f2, sf)} N ${fmtTag(d2, meta)}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Newton's 2nd Law (${K.tex("F_{\\text{net}} = ma")})</div>
        <div class="step-box"><strong>Step 1 — Net Force:</strong>
          <div class="math-callout">${K.tex(`F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = ${largeTex}\\text{ N} - ${smallTex}\\text{ N} = ${formatSixDigits(netVal)}\\text{ N}`)}</div>
        </div>
        <div class="step-box"><strong>Step 2 — Acceleration (${K.tex("a")}):</strong>
          <div class="math-callout">${K.tex(`a = \\frac{F_{\\text{net}}}{m} = \\frac{${formatSixDigits(netVal)}\\text{ N}}{${K.texSigFigs(p.mass, sf)}\\text{ kg}} = ${formatSixDigits(aVal)}\\text{ m/s}^2 \\approx ${K.texSigFigs(aVal, sf)}\\text{ m/s}^2`)}</div>
        </div>
        <div class="final-box">Acceleration = ${K.formatSigFigs(aVal, sf)} m/s² ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "a", label: "Acceleration (a)", expected: signedA, unit: "m/s²", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          `Find the net force first: ${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}.`,
          `Then divide by mass: ${K.tex("a = F_{\\text{net}} / m")}. Acceleration points in the same direction as ${K.tex("F_{\\text{net}}")}.`
        ],
        diagnose(inputs) {
          const wrongAdd = (f1 + f2) / p.mass;
          const wrongMult = netVal * p.mass;
          if (Math.abs(Math.abs(inputs.a.val) - wrongAdd) <= Math.max(wrongAdd * 0.04, 0.05)) {
            return "Remember to subtract opposing forces first (F_larger − F_smaller), rather than adding them!";
          }
          if (Math.abs(Math.abs(inputs.a.val) - wrongMult) <= Math.max(wrongMult * 0.04, 1)) {
            return "Check your rearrangement of F_net = ma: to find acceleration, divide F_net by mass (a = F_net / m).";
          }
          return null;
        },
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    } else {
      p.mass = snapGen(K.randBetween(120, 950), sf);
      p.aVal = snapGen(K.randBetween(1.2, 4.5), sf);
      p.fNet = p.mass * p.aVal;
      p.dir = K.pickRand([meta.pos, meta.neg]);
      const signedF = isPosDir(p.dir) ? p.fNet : -p.fNet;
      const expectedDirTag = fmtTag(p.dir, meta);

      const prompt = `What unbalanced force is required to accelerate a ${K.formatSigFigs(p.mass, sf)} kg object at ${K.formatSigFigs(p.aVal, sf)} m/s² ${expectedDirTag}?`;
      const rows = `<tr><td>Mass (m):</td><td>${K.formatSigFigs(p.mass, sf)} kg</td></tr><tr><td>Acceleration (a):</td><td>${K.formatSigFigs(p.aVal, sf)} m/s² ${expectedDirTag}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Newton's 2nd Law (${K.tex("F_{\\text{net}} = ma")})</div>
        <div class="step-box"><strong>Calculate Net Force:</strong>
          <div class="math-callout">${K.tex(`F_{\\text{net}} = ma = (${K.texSigFigs(p.mass, sf)}\\text{ kg})(${K.texSigFigs(p.aVal, sf)}\\text{ m/s}^2) = ${formatSixDigits(p.fNet)}\\text{ N} \\approx ${K.texSigFigs(p.fNet, sf)}\\text{ N}`)}</div>
        </div>
        <div class="final-box">Unbalanced Force = ${K.formatSigFigs(p.fNet, sf)} N ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: null,
        targets: [{ id: "fnet", label: "Net Force", expected: signedF, unit: "N", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          `Use Newton's 2nd Law: ${K.tex("F_{\\text{net}} = ma")}.`,
          `The unbalanced force points in the same direction as the acceleration (${expectedDirTag}).`
        ],
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    }
  }

  // =========================================================================
  // TOPIC 4: NEWTON'S 2ND LAW — FIND MASS OR MISSING FORCE
  // =========================================================================
  function genFmaMassOrMissing(opts) {
    const sf = K.pickRand([2, 3]);
    const axis = K.pickRand(["horizontal", "horizontal", "vertical"]);
    const convention = K.pickRand(["screen", "compass"]);
    const meta = getDirMeta(axis, convention);
    const type = (opts && opts.subtypeKey) ? opts.subtypeKey : K.pickRand(["aToMissingForce", "forcesToMass"]);

    const p = { scope: "fma", type, axis, convention, sigFigs: sf };

    if (type === "aToMissingForce") {
      p.mass = snapGen(K.randBetween(400, 1400), sf);
      p.aVal = snapGen(K.randBetween(1.2, 4.0), sf);
      const netVal = p.mass * p.aVal;
      p.missingVal = snapGen(K.randBetween(150, 450), sf);
      p.knownVal = snapGen(netVal + p.missingVal, sf);
      p.missingVal = p.knownVal - netVal;

      const dir = K.pickRand([meta.pos, meta.neg]);
      const oppDir = (dir === meta.pos) ? meta.neg : meta.pos;
      p.aDir = dir; p.knownDir = dir; p.missingDir = oppDir;

      const signedF1 = isPosDir(oppDir) ? p.missingVal : -p.missingVal;
      const expectedDirTag = fmtTag(oppDir, meta);

      const prompt = `A ${K.formatSigFigs(p.mass, sf)} kg object accelerates at ${K.formatSigFigs(p.aVal, sf)} m/s² ${fmtTag(dir, meta)}. If an applied force provides ${K.formatSigFigs(p.knownVal, sf)} N ${fmtTag(dir, meta)}, what opposing force F₁ is acting on it?`;
      const rows = `<tr><td>Mass (m):</td><td>${K.formatSigFigs(p.mass, sf)} kg</td></tr><tr><td>Acceleration (a):</td><td>${K.formatSigFigs(p.aVal, sf)} m/s² ${fmtTag(dir, meta)}</td></tr><tr><td>Applied Force:</td><td>${K.formatSigFigs(p.knownVal, sf)} N ${fmtTag(dir, meta)}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Finding Opposing Force (${K.tex("F_1")})</div>
        <div class="step-box"><strong>Step 1 — Net Unbalanced Force:</strong>
          <div class="math-callout">${K.tex(`F_{\\text{net}} = ma = (${K.texSigFigs(p.mass, sf)}\\text{ kg})(${K.texSigFigs(p.aVal, sf)}\\text{ m/s}^2) = ${formatSixDigits(netVal)}\\text{ N}`)}</div>
        </div>
        <div class="step-box"><strong>Step 2 — Opposing Force (${K.tex("F_1")}):</strong>
          <div class="math-callout">
            <span class="math-line">${K.tex(`F_{\\text{net}} = F_{\\text{applied}} - F_1 \\implies ${formatSixDigits(netVal)}\\text{ N} = ${K.texSigFigs(p.knownVal, sf)}\\text{ N} - F_1`)}</span>
            <span class="math-line math-gap">${K.tex(`F_1 = ${K.texSigFigs(p.knownVal, sf)}\\text{ N} - ${formatSixDigits(netVal)}\\text{ N} = ${formatSixDigits(p.missingVal)}\\text{ N} \\approx ${K.texSigFigs(p.missingVal, sf)}\\text{ N}`)}</span>
          </div>
        </div>
        <div class="final-box">Opposing Force (F₁) = ${K.formatSigFigs(p.missingVal, sf)} N ${expectedDirTag}</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "f1", label: "Opposing Force (F₁)", expected: signedF1, unit: "N", hasDirection: true, dirOptions: [meta.posTag, meta.negTag], expectedDir: expectedDirTag, sigFigs: sf }],
        hints: [
          `First find the net force required for this acceleration: ${K.tex("F_{\\text{net}} = ma")}.`,
          `Since ${K.tex("F_1")} opposes the applied force, ${K.tex("F_{\\text{net}} = F_{\\text{applied}} - F_1")}.`
        ],
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    } else {
      p.mass = snapGen(K.randBetween(6, 26), sf);
      p.aVal = snapGen(K.randBetween(1.2, 3.6), sf);
      const netVal = p.mass * p.aVal;
      p.oppForce = snapGen(K.randBetween(12, 42), sf);
      p.mainForce = snapGen(netVal + p.oppForce, sf);
      const trueNet = p.mainForce - p.oppForce;
      p.mass = trueNet / p.aVal;

      const mainDir = K.pickRand([meta.pos, meta.neg]);
      const oppDir = (mainDir === meta.pos) ? meta.neg : meta.pos;
      p.aDir = mainDir; p.mainDir = mainDir; p.oppDir = oppDir;

      const prompt = `An unknown mass accelerates at ${K.formatSigFigs(p.aVal, sf)} m/s² ${fmtTag(mainDir, meta)} when subjected to an applied force of ${K.formatSigFigs(p.mainForce, sf)} N ${fmtTag(mainDir, meta)} against an opposing force of ${K.formatSigFigs(p.oppForce, sf)} N ${fmtTag(oppDir, meta)}. Calculate the mass.`;
      const rows = `<tr><td>Acceleration (a):</td><td>${K.formatSigFigs(p.aVal, sf)} m/s² ${fmtTag(mainDir, meta)}</td></tr><tr><td>Applied Force:</td><td>${K.formatSigFigs(p.mainForce, sf)} N ${fmtTag(mainDir, meta)}</td></tr><tr><td>Opposing Force:</td><td>${K.formatSigFigs(p.oppForce, sf)} N ${fmtTag(oppDir, meta)}</td></tr>`;

      const mathHtml = `
        <div class="part-heading">Finding Mass (${K.tex("m")})</div>
        <div class="step-box"><strong>Step 1 — Net Force:</strong>
          <div class="math-callout">${K.tex(`F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}} = ${K.texSigFigs(p.mainForce, sf)}\\text{ N} - ${K.texSigFigs(p.oppForce, sf)}\\text{ N} = ${formatSixDigits(trueNet)}\\text{ N}`)}</div>
        </div>
        <div class="step-box"><strong>Step 2 — Mass (${K.tex("m")}):</strong>
          <div class="math-callout">${K.tex(`m = \\frac{F_{\\text{net}}}{a} = \\frac{${formatSixDigits(trueNet)}\\text{ N}}{${K.texSigFigs(p.aVal, sf)}\\text{ m/s}^2} = ${formatSixDigits(p.mass)}\\text{ kg} \\approx ${K.texSigFigs(p.mass, sf)}\\text{ kg}`)}</div>
        </div>
        <div class="final-box">Mass (m) = ${K.formatSigFigs(p.mass, sf)} kg</div>
      `;

      return {
        subtypeKey: type,
        prompt,
        sigFigs: sf,
        svgQuestion: drawFBD(p),
        targets: [{ id: "m", label: "Mass (m)", expected: p.mass, unit: "kg", hasDirection: false, sigFigs: sf }],
        hints: [
          `Find the net force first: ${K.tex("F_{\\text{net}} = F_{\\text{larger}} - F_{\\text{smaller}}")}.`,
          `Rearrange ${K.tex("F_{\\text{net}} = ma")} to solve for mass: ${K.tex("m = F_{\\text{net}} / a")}.`
        ],
        diagnose(inputs) {
          const wrongAdd = (p.mainForce + p.oppForce) / p.aVal;
          if (Math.abs(inputs.m.val - wrongAdd) <= Math.max(wrongAdd * 0.04, 0.5)) {
            return "Watch the force directions—the opposing force pulls in the opposite direction, so subtract it instead of adding!";
          }
          return null;
        },
        solutionHtml: buildSolCard(p, mathHtml, rows)
      };
    }
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps03-net-force",
    setCode: "ps03",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 03: Net Force & Newton's 2nd Law",
    topics: [
      { id: "net-force-2", label: "Net Force (2 Forces)", targetCount: 2, generate: genNetForce2 },
      { id: "net-force-multi", label: "Multi-Force (3–4 Forces)", targetCount: 2, generate: genNetForceMulti },
      { id: "fma-accel-force", label: "F = ma (Find a or F_net)", targetCount: 2, generate: genFmaAccelOrForce },
      { id: "fma-missing-mass", label: "F = ma (Find Mass or Missing Force)", targetCount: 2, generate: genFmaMassOrMissing }
    ]
  });
})();
