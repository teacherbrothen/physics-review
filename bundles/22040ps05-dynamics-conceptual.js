(function () {
  const K = window.PhysicsKit;

  function fmtNum(v) {
    if (Math.abs(v) < 1e-9) return "0";
    const abs = Math.abs(v);
    if (abs >= 100) return String(Math.round(v));
    if (abs >= 10) return String(Math.round(v * 10) / 10).replace(/\.0$/, "");
    return v.toPrecision(2);
  }

  function factorWord(f) {
    if (Math.abs(f - 0.5) < 0.01) return "halved";
    if (Math.abs(f - 2) < 0.01) return "doubled";
    if (Math.abs(f - 3) < 0.01) return "tripled";
    if (Math.abs(f - 1 / 3) < 0.01) return "cut to one-third";
    if (Math.abs(f - 1) < 0.01) return "kept unchanged";
    return `multiplied by ${fmtNum(f)}`;
  }

  const archetypes = {
    mass_vs_weight: {
      hint1: `Distinguish between <strong>mass</strong> (amount of matter, in kg) and <strong>weight</strong> (${K.tex("F_g = mg")}, in N).`,
      hint2: `Does moving an object to another planet change how much matter is inside it, or only the gravitational pull on it?`,
      stories: [
        () => {
          const mass = K.pickRand([65, 95, 120, 180, 240]);
          return {
            prompt: `An automated rover has a mass of ${mass} kg on Earth. Crews ship the rover to the Moon, where gravity is one-sixth as strong as on Earth. How do the rover's mass and weight on the Moon compare to their values on Earth?`,
            params: { direction: "weaker" }
          };
        },
        () => {
          const mass = K.pickRand([55, 85, 140, 210]);
          const mult = K.pickRand(["2.5 times stronger than", "more than twice as strong as"]);
          return {
            prompt: `A weather probe has a mass of ${mass} kg on Earth. Engineers send it to Jupiter's upper atmosphere, where gravity is ${mult} on Earth. How do the probe's mass and weight there compare to their values on Earth?`,
            params: { direction: "stronger" }
          };
        },
        () => {
          const mass = K.pickRand([45, 75, 110, 160]);
          const isStronger = Math.random() > 0.5;
          const world = isStronger
            ? "a super-Earth exoplanet where gravity is twice as strong as on Earth"
            : "Mars, where the gravitational field strength is roughly 38% as strong as Earth's";
          return {
            prompt: `A supply pod has a mass of ${mass} kg on Earth. After landing on ${world}, how do the pod's mass and weight compare to what they were on Earth?`,
            params: { direction: isStronger ? "stronger" : "weaker" }
          };
        }
      ],
      buildChoices: ({ direction }) => {
        const verb = direction === "stronger" ? "increases" : "decreases";
        const pluralVerb = direction === "stronger" ? "increase" : "decrease";
        const gravNote = direction === "stronger" ? "stronger" : "weaker";
        return {
          correct: {
            text: `Its mass stays the same, while its weight ${verb}.`,
            feedback: `Mass measures how much matter is inside the object, so it stays constant anywhere in the universe. Weight is the force of gravity (Fg = mg), so it ${verb} where gravity is ${gravNote}.`
          },
          distractors: [
            { text: `Both its mass and its weight ${pluralVerb} by the same factor.`, feedback: `Only one of them depends on gravity! Mass (kg) counts the amount of matter, while weight (N) is the gravitational pull.` },
            { text: `Its mass ${verb}, while its weight stays the same.`, feedback: `Almost backwards—mass (kg) stays constant anywhere, whereas weight (Fg = mg) changes whenever local gravity changes.` },
            { text: `Both its mass and its weight stay the same.`, feedback: `Mass stays constant, but weight is the local pull of gravity (Fg = mg), which changes on a world with ${gravNote} gravity.` }
          ]
        };
      }
    },

    inertia_mass_only: {
      hint1: `Inertia is an object's resistance to any change in motion.`,
      hint2: `Ask yourself: does inertia depend on speed, acceleration, or strictly on mass?`,
      stories: [
        () => {
          const mMed = K.pickRand([4.0, 5.0, 7.5]), vMed = K.pickRand([6.0, 8.0, 12]);
          const mLight = K.pickRand([0.15, 0.25, 0.40]), vFast = K.pickRand([35, 40, 55]);
          const mAccel = K.pickRand([18, 25, 32]), aVal = K.pickRand([2.0, 3.0, 4.5]);
          const mHeavy = K.pickRand([55, 65, 80, 95]);
          return {
            prompt: `Four objects are moving or sitting at rest: a ${mMed} kg bowling ball rolling at ${vMed} m/s, a ${mLight} kg baseball flying at ${vFast} m/s, a ${mAccel} kg toolbox accelerating at ${aVal} m/s², and a ${mHeavy} kg crate sitting motionless on a loading dock. Which object has the most inertia?`,
            params: { masses: [mMed, mLight, mAccel, mHeavy], vMed, vFast, aVal }
          };
        },
        () => {
          const mMed = K.pickRand([4.5, 6.0, 9.0]), vMed = K.pickRand([5.0, 8.0, 10]);
          const mLight = K.pickRand([0.12, 0.20, 0.35]), vFast = K.pickRand([32, 45, 60]);
          const mAccel = K.pickRand([20, 28, 36]), aVal = K.pickRand([2.5, 3.5, 5.0]);
          const mHeavy = K.pickRand([60, 75, 90, 110]);
          return {
            prompt: `Compare four objects near a runway: a ${mMed} kg suitcase rolling at ${vMed} m/s, a ${mLight} kg model drone flying at ${vFast} m/s, a ${mAccel} kg baggage cart accelerating at ${aVal} m/s², and a ${mHeavy} kg steel container sitting still on the tarmac. Which object has the greatest inertia?`,
            params: { masses: [mMed, mLight, mAccel, mHeavy], vMed, vFast, aVal }
          };
        },
        () => {
          const mMed = K.pickRand([3.5, 5.0, 8.0]), vMed = K.pickRand([7.0, 9.0, 11]);
          const mLight = K.pickRand([0.17, 0.22, 0.30]), vFast = K.pickRand([38, 44, 50]);
          const mAccel = K.pickRand([16, 22, 30]), aVal = K.pickRand([2.0, 3.0, 4.0]);
          const mHeavy = K.pickRand([50, 70, 85, 100]);
          return {
            prompt: `Consider four items: a ${mMed} kg medicine ball rolling at ${vMed} m/s, a ${mLight} kg hockey puck sliding at ${vFast} m/s, a ${mAccel} kg training sled accelerating at ${aVal} m/s², and a ${mHeavy} kg barbell resting motionless on the gym floor. Which item has the largest inertia?`,
            params: { masses: [mMed, mLight, mAccel, mHeavy], vMed, vFast, aVal }
          };
        }
      ],
      buildChoices: ({ masses, vMed, vFast, aVal }) => {
        const labels = [
          `The ${masses[0]} kg object moving at ${vMed} m/s`,
          `The ${masses[1]} kg object moving at ${vFast} m/s`,
          `The ${masses[2]} kg object accelerating at ${aVal} m/s²`,
          `The ${masses[3]} kg stationary object`
        ];
        const misFeedback = [
          "Combining moderate mass with speed describes momentum, not inertia! Even at 0 m/s, a much heavier object has more inertia.",
          "A fast-moving light object has high speed, not high inertia. Inertia depends ONLY on mass, not velocity.",
          "Acceleration shows a net force is acting right now—it does not give the object extra inertia. Compare masses alone.",
          "Even when sitting still, an object's inertia is determined solely by how much mass it has."
        ];
        let maxIdx = 0;
        for (let i = 1; i < 4; i++) if (masses[i] > masses[maxIdx]) maxIdx = i;
        const distractors = [];
        for (let i = 0; i < 4; i++) {
          if (i === maxIdx) continue;
          const tail = i === 0 ? "because it combines significant mass and motion." : i === 1 ? "because it has the highest speed." : i === 2 ? "because only accelerating objects show inertia." : "because it resists starting from rest.";
          distractors.push({ text: `${labels[i]}, ${tail}`, feedback: misFeedback[i] });
        }
        return {
          correct: { text: `${labels[maxIdx]}, because inertia depends only on mass.`, feedback: "Inertia is an object's resistance to changes in motion, and it depends strictly on mass—not speed or acceleration." },
          distractors
        };
      }
    },

    newtons_second_scaling: {
      hint1: `Use Newton's 2nd Law in ratio form: ${K.tex("a = \\frac{F_{\\text{net}}}{m}")}.`,
      hint2: `Multiply the original acceleration by the force factor and divide by the mass factor.`,
      stories: [
        () => {
          const v = K.pickRand([
            { a0: K.pickRand([4.0, 8.0, 12, 16]), mF: 2, fF: 0.5, mText: "double the cart's mass", fText: "cut the net force in half" },
            { a0: K.pickRand([3.0, 6.0, 8.0, 10]), mF: 2, fF: 1, mText: "double the cart's mass", fText: "keep the net force the same" },
            { a0: K.pickRand([1.5, 2.0, 2.5, 3.0]), mF: 0.5, fF: 2, mText: "cut the cart's mass in half", fText: "double the net force" },
            { a0: K.pickRand([2.4, 3.6, 4.8, 6.0]), mF: 0.5, fF: 0.5, mText: "cut the cart's mass in half", fText: "cut the net force in half" }
          ]);
          return { prompt: `A lab cart speeds up at ${fmtNum(v.a0)} m/s² when pulled by a constant net force on a frictionless track. If you ${v.mText} and ${v.fText}, what is the cart's new acceleration?`, params: { a0: v.a0, mFactor: v.mF, fFactor: v.fF } };
        },
        () => {
          const v = K.pickRand([
            { a0: K.pickRand([4.0, 8.0, 12]), mF: 2, fF: 0.5, phrase: "switch to a puck with twice the mass and apply half as much net force" },
            { a0: K.pickRand([4.0, 6.0, 10]), mF: 2, fF: 1, phrase: "switch to a puck with twice the mass while keeping the net force unchanged" },
            { a0: K.pickRand([2.0, 3.0, 4.0]), mF: 0.5, fF: 2, phrase: "use a puck with half the mass and double the net force" },
            { a0: K.pickRand([3.6, 4.4, 5.2]), mF: 0.5, fF: 0.5, phrase: "use a puck with half the mass and apply half the net force" }
          ]);
          return { prompt: `A net force gives a sliding puck an acceleration of ${fmtNum(v.a0)} m/s² on a frictionless air table. Suppose you ${v.phrase}. What is the puck's new acceleration?`, params: { a0: v.a0, mFactor: v.mF, fFactor: v.fF } };
        }
      ],
      buildChoices: ({ a0, mFactor, fFactor }) => {
        const ans = a0 * (fFactor / mFactor);
        const ansStr = `${fmtNum(ans)} m/s²`;
        const candidates = [
          { val: a0 * fFactor, feedback: `You applied the force change (${factorWord(fFactor)}), but don't forget mass also changed (${factorWord(mFactor)}) in a = Fnet / m.` },
          { val: a0 / mFactor, feedback: `You accounted for mass (${factorWord(mFactor)}), but remember net force also changed (${factorWord(fFactor)}).` },
          { val: a0 * (mFactor / fFactor), feedback: `Your ratio is upside down! In a = Fnet / m, net force is on top and mass is on the bottom.` },
          { val: a0, feedback: `Check a = Fnet / m: multiply by the force factor (${fmtNum(fFactor)}) and divide by the mass factor (${fmtNum(mFactor)}).` },
          ...[0.25, 0.5, 2, 4, 3, 1.5].map(m => ({ val: a0 * m, feedback: `Multiply starting acceleration by the force factor and divide by the mass factor.` }))
        ];
        const used = new Set([ansStr]);
        const distractors = [];
        for (const c of candidates) {
          const cStr = `${fmtNum(c.val)} m/s²`;
          if (!used.has(cStr) && c.val > 0) {
            used.add(cStr);
            distractors.push({ text: cStr, feedback: c.feedback });
            if (distractors.length === 3) break;
          }
        }
        return {
          correct: { text: ansStr, feedback: `By a = Fnet / m, new acceleration = ${fmtNum(a0)} × (${fmtNum(fFactor)} / ${fmtNum(mFactor)}) = ${ansStr}.` },
          distractors
        };
      }
    },

    uniform_motion_balanced: {
      hint1: `What is the acceleration when an object moves at a <strong>steady, constant velocity</strong>?`,
      hint2: `Since ${K.tex("a = 0\\text{ m/s}^2")}, Newton's 1st/2nd Law tells us ${K.tex("F_{\\text{net}} = 0\\text{ N}")}. Forward and backward forces must balance!`,
      stories: [
        () => {
          const m = K.pickRand([25, 40, 55, 70]), v = K.pickRand([1.2, 1.5, 2.0, 2.4]), F = K.pickRand([55, 75, 95, 120, 145]);
          return { prompt: `You push a ${m} kg crate across a concrete floor at a steady speed of ${v} m/s by applying a horizontal force of ${F} N. How strong is the kinetic friction force opposing the crate?`, params: { F } };
        },
        () => {
          const m = K.pickRand([180, 220, 260]), v = K.pickRand([12, 18, 22]), F = K.pickRand([85, 115, 140, 175]);
          return { prompt: `A ${m} kg snowmobile cruises straight across a flat lake at a constant speed of ${v} m/s while its engine delivers a forward driving force of ${F} N. What is the total resistive drag and friction force acting against the snowmobile?`, params: { F } };
        }
      ],
      buildChoices: ({ F }) => {
        const fStr = fmtNum(F).replace(/\.0$/, "");
        return {
          correct: { text: `${fStr} N`, feedback: `Constant velocity means acceleration is 0 m/s², so Fnet = 0 N. Backward friction must balance the ${fStr} N forward push exactly.` },
          distractors: [
            { text: "0 N", feedback: `Constant velocity means NET force is 0 N—not that friction is 0 N! If friction were 0 N while you pushed with ${fStr} N, the object would speed up.` },
            { text: `Less than ${fStr} N`, feedback: `You only need a stronger forward push to SPEED UP. At constant speed, forward and backward forces must balance completely.` },
            { text: `Greater than ${fStr} N`, feedback: `If backward friction were stronger than ${fStr} N, the net force would point backward and the object would slow down.` }
          ]
        };
      }
    },

    opposing_forces_net: {
      hint1: `Always keep <strong>horizontal</strong> (east/west) and <strong>vertical</strong> (up/down) forces completely separate.`,
      hint2: `Check if the east and west forces cancel each other first, then subtract the smaller vertical force from the larger one.`,
      stories: [
        () => {
          const fg = K.pickRand([24, 30, 40, 50]), diff = K.pickRand([-12, -8, 8, 12, 15]), fhoriz = K.pickRand([5.0, 6.0, 8.0, 10]);
          return { prompt: `A delivery drone has a weight of ${fg} N downward. Its rotors generate ${fg + diff} N of upward lift while a ${fmtNum(fhoriz)} N crosswind pushes it east and ${fmtNum(fhoriz)} N of air drag pushes it west. What is the net force on the drone?`, params: { fg, fup: fg + diff, feast: fhoriz, fwest: fhoriz } };
        },
        () => {
          const fg = K.pickRand([30, 42, 60]), diff = K.pickRand([-12, -8, 8, 12]), fhoriz = K.pickRand([6.0, 8.0, 12]);
          return { prompt: `A tool bucket weighing ${fg} N downward hangs from a cable pulling upward with ${fg + diff} N. Two guide rails push horizontally: ${fmtNum(fhoriz)} N east and ${fmtNum(fhoriz)} N west. What is the net force on the bucket?`, params: { fg, fup: fg + diff, feast: fhoriz, fwest: fhoriz } };
        }
      ],
      buildChoices: ({ fg, fup, feast, fwest }) => {
        const vDiff = fup - fg, vDir = vDiff >= 0 ? "up" : "down", vNet = Math.abs(vDiff);
        return {
          correct: { text: `${fmtNum(vNet)} N [${vDir}]`, feedback: `Horizontally, ${fmtNum(feast)} N [east] and ${fmtNum(fwest)} N [west] cancel to 0 N. Vertically, |${fmtNum(fup)} N - ${fmtNum(fg)} N| = ${fmtNum(vNet)} N [${vDir}].` },
          distractors: [
            { text: "0 N", feedback: `Opposing forces only cancel to 0 N if they have equal sizes. Check the upward and downward forces.` },
            { text: `${fmtNum(vNet + feast + fwest)} N [${vDir}]`, feedback: `Never add east/west forces into a vertical net force! Handle each axis separately.` },
            { text: `${fmtNum(fup + fg)} N [${vDir}]`, feedback: `Because upward and downward forces point in opposite directions, subtract the smaller from the larger.` }
          ]
        };
      }
    },

    slowing_down_net_force: {
      hint1: `Does net force match the direction of <strong>velocity</strong> or the direction of <strong>acceleration</strong>?`,
      hint2: `When an object slows down, its acceleration points <strong>opposite</strong> to its velocity.`,
      stories: [
        () => {
          const dir = K.pickRand(["east", "west", "north", "south"]);
          return { prompt: `A hockey player glides ${dir} across an ice rink, digs in their skate blades, and slows down to a stop. While the skater is still moving ${dir} and slowing down, what is the direction of the net force acting on them?`, params: { dir } };
        },
        () => {
          const dir = K.pickRand(["east", "west", "north", "south"]);
          return { prompt: `A delivery van drives straight ${dir} along a flat highway when the driver gently applies the brakes. While the van is still rolling ${dir} and losing speed, which way does the net force on the van point?`, params: { dir } };
        }
      ],
      buildChoices: ({ dir }) => {
        const opp = { east: "west", west: "east", north: "south", south: "north" }[dir];
        const capDir = dir.charAt(0).toUpperCase() + dir.slice(1);
        const capOpp = opp.charAt(0).toUpperCase() + opp.slice(1);
        return {
          correct: { text: `${capOpp}, opposite to the direction of motion.`, feedback: `Slowing down means acceleration points opposite to velocity—and by Fnet = ma, net force always points in the same direction as acceleration (${opp}).` },
          distractors: [
            { text: `${capDir}, because an object can only move in the direction of its net force.`, feedback: `Net force matches ACCELERATION, not velocity! An object can coast ${dir} while a net force pulls ${opp} to slow it down.` },
            { text: `${capDir}, though weaker than when the object was speeding up.`, feedback: `Even a small net force pointing ${dir} would still speed the object up ${dir}.` },
            { text: "There is 0 N of net force, because the object is losing speed rather than gaining speed.", feedback: `0 N of net force keeps an object at CONSTANT speed. Slowing down requires a non-zero net force!` }
          ]
        };
      }
    },

    elevator_apparent_weight: {
      hint1: `A bathroom/floor scale measures the upward <strong>normal force</strong> (${K.tex("F_N")}).`,
      hint2: `At a <strong>constant speed</strong> in either direction, acceleration is ${K.tex("0\\text{ m/s}^2")}, so ${K.tex("F_{\\text{net}} = 0\\text{ N}")}.`,
      stories: [
        () => {
          const fg = K.pickRand([480, 540, 600, 680, 750]), v = K.pickRand([1.5, 2.0, 2.5, 3.2]), dir = K.pickRand(["upward", "downward"]);
          return { prompt: `A student whose true weight is ${fg} N stands on a Newton scale inside an elevator traveling ${dir} at a steady ${v} m/s. What does the scale read during this steady ${dir} ride?`, params: { fg, dir } };
        },
        () => {
          const fg = K.pickRand([500, 600, 800, 950]), v = K.pickRand([2.0, 3.0, 4.0]), dir = K.pickRand(["upward", "downward"]);
          return { prompt: `A ${fg} N crate rests on a calibrated floor scale inside a mine hoist moving ${dir} at a constant velocity of ${v} m/s. What force does the floor scale register?`, params: { fg, dir } };
        }
      ],
      buildChoices: ({ fg, dir }) => {
        const fgStr = fmtNum(fg).replace(/\.0$/, "");
        return {
          correct: { text: `Exactly ${fgStr} N, because constant velocity means 0 m/s² acceleration and balanced vertical forces.`, feedback: `A scale reads FN. At any constant velocity (0 m/s² acceleration), Fnet = 0 N, so FN balances Fg at exactly ${fgStr} N.` },
          distractors: [
            { text: "0 N, because moving inside the elevator removes contact with the floor.", feedback: `A scale only reads 0 N during free fall! During steady elevator travel, the floor supports the full weight.` },
            { text: dir === "upward" ? `Greater than ${fgStr} N, because the floor must push harder to keep the object moving upward.` : `Greater than ${fgStr} N, because descending forces the scale harder against gravity.`, feedback: `Don't confuse steady VELOCITY with ACCELERATION! You only feel heavier when accelerating upward.` },
            { text: dir === "upward" ? `Less than ${fgStr} N, because upward motion reduces the gravitational pull on the scale.` : `Less than ${fgStr} N, because the floor drops away beneath the object as it moves downward.`, feedback: `You only feel lighter when an elevator ACCELERATES downward. At steady speed, acceleration is 0 m/s².` }
          ]
        };
      }
    },

    angled_normal_force: {
      hint1: `Think about the <strong>vertical component</strong> (${K.tex("F_y")}) of an angled push vs. an angled pull.`,
      hint2: `Since ${K.tex("F_f = \\mu F_N")}, pulling slightly upward reduces ${K.tex("F_N")}, while pushing slightly downward increases ${K.tex("F_N")}.`,
      stories: [
        () => {
          const theta = K.pickRand([20, 25, 30, 35]);
          const askMore = Math.random() > 0.65;
          return {
            prompt: `You want to slide a heavy loaded sled across flat, snowy ground. Compare pulling the sled with a rope angled ${theta}° above the horizontal versus pushing from behind with a pole angled ${theta}° below the horizontal (same total force). ${askMore ? "Which option creates a larger normal force (and more friction)?" : "Which option makes the sled easier to slide, and why?"}`,
            params: { theta, target: askMore ? "greater" : "less" }
          };
        },
        () => {
          const theta = K.pickRand([22, 28, 32, 38]);
          const askMore = Math.random() > 0.65;
          return {
            prompt: `A groundskeeper slides a heavy equipment box across flat turf using the same applied force, either pulled at ${theta}° above the horizontal or pushed at ${theta}° below the horizontal. ${askMore ? "Which choice creates more kinetic friction?" : "Which choice produces less kinetic friction?"}`,
            params: { theta, target: askMore ? "greater" : "less" }
          };
        }
      ],
      buildChoices: ({ theta, target }) => {
        const pullOpt = { text: `Pulling upward at ${theta}°, because the upward force component lowers the normal force and reduces friction.`, feedback: `An upward component helps support the weight (FN = Fg - Fy), lowering FN and cutting down friction (Ff = μFN).` };
        const pushOpt = { text: `Pushing downward at ${theta}°, because the downward force component increases the normal force and friction.`, feedback: `A downward component presses harder into the ground (FN = Fg + Fy), increasing FN and friction (Ff = μFN).` };
        const correct = target === "less" ? pullOpt : pushOpt;
        const wrongDir = target === "less"
          ? { text: `Pushing downward at ${theta}°, because pressing into the ground makes it slide more easily.`, feedback: `Pushing downward presses the object harder into the surface, which INCREASES FN and friction!` }
          : { text: `Pulling upward at ${theta}°, because lifting slightly increases contact with the ground.`, feedback: `Pulling upward relieves part of the weight from the floor, which DECREASES the normal force.` };
        return {
          correct,
          distractors: [
            { text: "Neither makes a difference, because the normal force always equals the object's weight on flat ground.", feedback: `FN = Fg only works when there are no vertical push/pull components!` },
            { text: `Neither makes a difference, because the horizontal force component is identical at ${theta}° in both cases.`, feedback: `Fx is equal, but don't ignore Fy! Because Ff = μFN, changing FN changes friction.` },
            wrongDir
          ]
        };
      }
    },

    static_friction_threshold: {
      hint1: `Because the object <strong>does not budge</strong>, its acceleration is ${K.tex("0\\text{ m/s}^2")} and ${K.tex("F_{\\text{net}} = 0\\text{ N}")}.`,
      hint2: `Static friction only pushes back as hard as needed to stop slipping—up to its maximum breakaway limit.`,
      stories: [
        () => {
          const max = K.pickRand([120, 150, 180, 220, 260]);
          let push = Math.round((max * (0.35 + Math.random() * 0.4)) / 5) * 5;
          if (push === max / 2) push += 10;
          return { prompt: `A heavy steel safe sits motionless on a garage floor. The maximum possible static friction is ${max} N. You push horizontally with a steady ${push} N, and the safe does not budge. How much static friction acts on the safe while you push?`, params: { max, push } };
        },
        () => {
          const max = K.pickRand([140, 180, 200, 240]);
          let push = Math.round((max * (0.35 + Math.random() * 0.4)) / 5) * 5;
          if (push === max / 2) push -= 10;
          return { prompt: `A vending machine rests on a floor where it takes ${max} N to start it sliding. A worker pushes horizontally with ${push} N, and the machine stays still. What is the static friction force acting right now?`, params: { max, push } };
        }
      ],
      buildChoices: ({ max, push }) => {
        const pushStr = `${fmtNum(push).replace(/\.0$/, "")} N`;
        const maxStr = `${fmtNum(max).replace(/\.0$/, "")} N`;
        const diffStr = `${fmtNum(max - push).replace(/\.0$/, "")} N`;
        return {
          correct: { text: pushStr, feedback: `Since the object stays at rest (0 m/s²), forces balance to 0 N. Static friction adjusts to match your ${pushStr} push exactly.` },
          distractors: [
            { text: "0 N", feedback: `If friction were 0 N, your ${pushStr} push would immediately accelerate the object!` },
            { text: diffStr, feedback: `Don't subtract (${maxStr} - ${pushStr})—use Fnet = 0 N: backward static friction must match the forward push.` },
            { text: maxStr, feedback: `${maxStr} is only the MAXIMUM limit before slipping. If static friction pushed back with ${maxStr} against ${pushStr}, the object would fly backward at you!` }
          ]
        };
      }
    },

    kinetic_friction_dependencies: {
      hint1: `Look at the kinetic friction formula: ${K.tex("F_f = \\mu F_N")}.`,
      hint2: `Which two quantities appear in ${K.tex("F_f = \\mu F_N")}? Does contact area or sliding speed appear in it?`,
      stories: [
        () => {
          const v = K.pickRand([0.80, 1.2, 1.5, 2.0]);
          return { prompt: `You slide a solid rectangular brick across a flat wooden workbench at a steady ${v} m/s. Next, you flip the brick onto its narrowest edge—cutting the contact area in half—and pull it at the same ${v} m/s. How does the kinetic friction force change?`, params: { mode: "half_area" } };
        },
        () => {
          const v = K.pickRand([1.0, 1.4, 1.8]);
          return { prompt: `A rectangular oak block slides across a flat lab table at a steady ${v} m/s on its narrowest side. You flip the block onto its largest flat face—doubling the contact area—and slide it at the same ${v} m/s. What happens to the kinetic friction?`, params: { mode: "double_area" } };
        },
        () => {
          const v1 = K.pickRand([1.0, 1.2, 1.5]);
          return { prompt: `Workers drag a shipping box across a smooth warehouse floor at a steady ${fmtNum(v1)} m/s, then drag the same box across the same floor at twice the steady speed (${fmtNum(v1 * 2)} m/s). How does the kinetic friction force compare?`, params: { mode: "double_speed" } };
        }
      ],
      buildChoices: ({ mode }) => {
        if (mode === "double_speed") {
          return {
            correct: { text: "It stays the same, because kinetic friction depends on surface materials and normal force, not sliding speed.", feedback: "By Ff = μFN, neither μ nor FN changes when sliding at a higher constant speed." },
            distractors: [
              { text: "It doubles, because dragging twice as fast doubles the friction force.", feedback: "Dry surface friction (Ff = μFN) has no speed variable in it." },
              { text: "It drops by half, because moving faster gives surfaces less time to catch.", feedback: "For dry surfaces, Ff = μFN depends only on μ and FN." },
              { text: "It drops to 0 N, because steady motion requires balanced forces.", feedback: "Steady motion means Fnet = 0 N, not that friction disappears!" }
            ]
          };
        }
        return {
          correct: { text: "It stays the same, because kinetic friction depends on surface materials and normal force, not contact area.", feedback: "By Ff = μFN, neither μ nor total normal force FN changes when you flip the block onto another face." },
          distractors: [
            { text: "It doubles, because changing contact area concentrates or spreads the rubbing surface.", feedback: "Changing contact area changes PRESSURE (force per area), not total normal force FN! Ff = μFN has no area term." },
            { text: "It drops by half, because changing contact area changes the force per square centimetre.", feedback: "Less area means higher pressure, and larger area means lower pressure—the two effects cancel so total Ff = μFN stays the same!" },
            { text: "It drops to 0 N, because flipping the object turns sliding friction into rolling friction.", feedback: "The block is still sliding across the surface, so kinetic friction still acts." }
          ]
        };
      }
    }
  };

  function generateFromList(archetypeIds, opts) {
    const archId = (opts && opts.subtypeKey && archetypes[opts.subtypeKey])
      ? opts.subtypeKey
      : K.pickRand(archetypeIds);
    const arch = archetypes[archId];
    const variant = K.pickRand(arch.stories)();
    const choices = arch.buildChoices(variant.params);
    const letters = ["A", "B", "C", "D"];

    const all = [
      { text: choices.correct.text, isCorrect: true, feedback: choices.correct.feedback },
      ...choices.distractors.map(d => ({ text: d.text, isCorrect: false, feedback: d.feedback }))
    ];
    const sorted = K.smartExamSort(all).map((opt, idx) => ({
      letter: letters[idx],
      text: opt.text,
      isCorrect: opt.isCorrect,
      feedback: opt.feedback
    }));
    const correctOpt = sorted.find(o => o.isCorrect);

    return {
      type: "mc",
      subtypeKey: archId,
      prompt: variant.prompt,
      svgQuestion: null,
      options: sorted,
      hints: [arch.hint1, arch.hint2],
      solutionHtml: `
        <div class="part-heading">Conceptual Breakdown</div>
        <div class="final-box" style="margin-bottom:12px;">Correct Answer: (${correctOpt.letter}) ${correctOpt.text}</div>
        <div class="step-box">
          <div class="math-callout">${correctOpt.feedback}</div>
        </div>
      `
    };
  }

  window.PHYSICS_BUNDLES.push({
    id: "2204-ps05-dynamics-conceptual",
    setCode: "ps05",
    course: "Physics 2204",
    courseCode: "2204",
    unit: "Unit 2: Dynamics",
    practiceSet: "PS 05: Dynamics Conceptual (MC)",
    topics: [
      { id: "mc-mass-inertia-2nd", label: "Mass, Weight, Inertia & 2nd Law", targetCount: 2, generate: (opts) => generateFromList(["mass_vs_weight", "inertia_mass_only", "newtons_second_scaling"], opts) },
      { id: "mc-net-force-motion", label: "Net Force & Constant/Slowing Motion", targetCount: 2, generate: (opts) => generateFromList(["uniform_motion_balanced", "opposing_forces_net", "slowing_down_net_force"], opts) },
      { id: "mc-elevators-angled", label: "Elevators & Angled Forces", targetCount: 2, generate: (opts) => generateFromList(["elevator_apparent_weight", "angled_normal_force"], opts) },
      { id: "mc-friction-concepts", label: "Static & Kinetic Friction Concepts", targetCount: 2, generate: (opts) => generateFromList(["static_friction_threshold", "kinetic_friction_dependencies"], opts) }
    ]
  });
})();
