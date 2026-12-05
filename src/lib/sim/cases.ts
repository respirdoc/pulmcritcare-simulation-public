import type { SimCase } from "./types";

const g = (assess: SimCase["guided"]["assess"], intervene: SimCase["guided"]["intervene"], synthesize: SimCase["guided"]["synthesize"]): SimCase["guided"] => ({
	assess,
	intervene,
	synthesize
});
export const cases: SimCase[] = [
	{
		id: "ecmo-01",
		title: "Case 01 — Freshly cannulated",
		stem: "Severe ARDS, just started on VV-ECMO. SpO₂ 82%, pH 7.18, PaCO₂ 68. Console: RPM 2500, flow 2.8 L, FdO₂ 0.6, sweep 2 L.",
		difficulty: "intro",
		durationMin: 6,
		mode: "VV",
		initial: {
			spo2: 82,
			map: 72,
			hr: 110,
			ph: 7.18,
			paco2: 68,
			lactate: 2.8,
			flow: 2.8,
			rpm: 2500,
			fdo2: .6,
			sweep: 2,
			deltaP: 14,
			pven: -35,
			svo2: 58,
			pp: 40,
			cvp: 10,
			hb: 9.5,
			pfhb: 8,
			act: 180,
			nativeCO: 5.2,
			vaMode: false,
			recirculation: false,
			oxyFail: false
		},
		help: [
			"Compare RPM, flow, FdO₂, and sweep with typical post-cannulation targets.",
			"Oxygen delivery and CO₂ clearance are different knobs.",
			"Increase flow/RPM and FdO₂ for hypoxemia; raise sweep for hypercapnia."
		],
		goals: {
			checks: [
				{
					key: "spo2",
					op: "gte",
					value: 88,
					label: "SpO₂ ≥ 88%"
				},
				{
					key: "ph",
					op: "gte",
					value: 7.25,
					label: "pH ≥ 7.25"
				},
				{
					key: "flow",
					op: "gte",
					value: 3.5,
					label: "Flow ≥ 3.5 L/min"
				}
			],
			failChecks: [{
				key: "spo2",
				op: "lte",
				value: 70,
				label: "Critical hypoxemia"
			}]
		},
		debrief: {
			diagnosis: "Inadequate initial VV-ECMO support settings",
			teaching: [
				"Titrate flow toward ~60% of cardiac output and raise FdO₂ as needed.",
				"Sweep primarily clears CO₂; FdO₂ and effective flow drive oxygenation.",
				"If flow does not rise with RPM, reassess cannulas and volume."
			],
			keys: [
				"↑ RPM/flow",
				"↑ FdO₂",
				"↑ Sweep"
			]
		},
		preferredActions: [
			"rpm_up",
			"fdo2_up",
			"sweep_up"
		],
		harmfulActions: [
			"rpm_down",
			"fdo2_down",
			"sweep_down",
			"diurese"
		],
		guided: g({
			prompt: "Why is this patient still hypoxemic and acidotic minutes after cannulation?",
			choices: [
				"Oxygenator thrombosis",
				"Support settings are too low",
				"Recirculation",
				"Pump failure"
			],
			answer: 1
		}, {
			prompt: "First titration?",
			choices: [
				"Wean trial",
				"Raise RPM / FdO₂ / sweep",
				"Exchange the oxygenator",
				"Hold anticoagulation"
			],
			answer: 1
		}, {
			prompt: "Which knob primarily clears CO₂?",
			choices: [
				"FdO₂",
				"RPM only",
				"Sweep gas",
				"Vasopressors"
			],
			answer: 2
		})
	},
	{
		id: "ecmo-02",
		title: "Case 02 — Still hypoxemic",
		stem: "VV-ECMO day 1. FdO₂ 1.0, RPM 3800, flow 4.2 L. SpO₂ stuck ~84%. Pre-oxygenator SvO₂ reads 88%. ΔP modest. Post-membrane gas not drawn.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VV",
		initial: {
			spo2: 84,
			map: 70,
			hr: 105,
			ph: 7.32,
			paco2: 42,
			lactate: 2.2,
			flow: 4.2,
			rpm: 3800,
			fdo2: 1,
			sweep: 5,
			deltaP: 18,
			pven: -45,
			svo2: 88,
			pp: 38,
			cvp: 12,
			hb: 10,
			pfhb: 10,
			act: 190,
			nativeCO: 5,
			vaMode: false,
			recirculation: true,
			oxyFail: false
		},
		help: [
			"High pre-oxy saturation with a desaturated patient points at circuit geometry.",
			"Compare drainage color and cannula distance; trial a small RPM reduction.",
			"Recirculation: oxygenated return re-enters the drainage cannula."
		],
		goals: { checks: [{
			key: "spo2",
			op: "gte",
			value: 90,
			label: "SpO₂ ≥ 90%"
		}, {
			key: "recirculation",
			op: "false",
			label: "Recirculation resolved"
		}] },
		debrief: {
			diagnosis: "VV-ECMO recirculation",
			teaching: [
				"High pre-oxy SvO₂ + patient hypoxemia = recirculation until proven otherwise.",
				"Increase distance between return and drainage; avoid maxing RPM blindly.",
				"A second drainage cannula can help if repositioning fails."
			],
			keys: ["Reposition cannulas", "Avoid blind RPM maxing"]
		},
		preferredActions: ["check_cannulas", "rpm_down"],
		harmfulActions: ["rpm_up", "exchange_oxygenator"],
		onAction: (state, actionId) => {
			if (actionId === "rpm_up" && state.flags.recirculation) return {
				values: {
					...state.values,
					spo2: Math.max(75, (state.values.spo2 ?? 84) - 2),
					svo2: Math.min(96, (state.values.svo2 ?? 88) + 2)
				},
				log: [...state.log, "Higher RPM worsened recirculation."]
			};
			return null;
		},
		guided: g({
			prompt: "Pre-oxy SvO₂ is 88% while the patient is 84%. Best explanation?",
			choices: [
				"Oxygenator failure",
				"Recirculation",
				"Anemia",
				"Fever only"
			],
			answer: 1
		}, {
			prompt: "Best next move?",
			choices: [
				"Max RPM",
				"Exchange oxygenator",
				"Reposition cannulas / reduce excessive RPM",
				"Wean"
			],
			answer: 2
		}, {
			prompt: "Blindly raising RPM in recirculation typically…",
			choices: [
				"Fixes saturation",
				"Worsens effective delivery",
				"Clears CO₂",
				"Unloads the LV"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-03",
		title: "Case 03 — Persistent hypercarbia",
		stem: "VV-ECMO. Monitor SpO₂ 92% but ABG: pH 7.10, PaCO₂ 78. Flow 4.0 L, FdO₂ 0.8, sweep still 1.5 L from cannulation.",
		difficulty: "intro",
		durationMin: 5,
		mode: "VV",
		initial: {
			spo2: 92,
			map: 74,
			hr: 118,
			ph: 7.1,
			paco2: 78,
			lactate: 1.8,
			flow: 4,
			rpm: 3400,
			fdo2: .8,
			sweep: 1.5,
			deltaP: 16,
			pven: -40,
			svo2: 65,
			pp: 42,
			cvp: 9,
			hb: 10.5,
			pfhb: 6,
			act: 185,
			vaMode: false
		},
		help: [
			"Oxygenation and CO₂ clearance are controlled by different knobs.",
			"Look at sweep relative to PaCO₂.",
			"Increase sweep to blow off CO₂."
		],
		goals: { checks: [{
			key: "ph",
			op: "gte",
			value: 7.28,
			label: "pH ≥ 7.28"
		}, {
			key: "paco2",
			op: "lte",
			value: 50,
			label: "PaCO₂ ≤ 50"
		}] },
		debrief: {
			diagnosis: "Inadequate sweep gas — hypercapnic acidosis",
			teaching: ["Sweep primarily determines CO₂ removal.", "Titrate to pH/PaCO₂; avoid extreme hypocapnia."],
			keys: ["↑ Sweep"]
		},
		preferredActions: ["sweep_up"],
		harmfulActions: ["sweep_down", "fdo2_down"],
		guided: g({
			prompt: "Sats are acceptable but pH is 7.10. What is missing?",
			choices: [
				"More FdO₂",
				"Sweep gas",
				"PRBC",
				"Impella"
			],
			answer: 1
		}, {
			prompt: "Immediate action?",
			choices: [
				"Increase sweep",
				"Decrease sweep",
				"Wean ECMO",
				"Stop the pump"
			],
			answer: 0
		}, {
			prompt: "FdO₂ primarily affects…",
			choices: [
				"CO₂ clearance",
				"Oxygenation",
				"ACT",
				"Pven"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-04",
		title: "Case 04 — Chattering circuit",
		stem: "VV-ECMO after aggressive diuresis. Flow falling at fixed RPM, Pven deeply negative, tubing chatters. CVP 4.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VV",
		initial: {
			spo2: 88,
			map: 62,
			hr: 120,
			ph: 7.3,
			paco2: 44,
			lactate: 3.2,
			flow: 2.6,
			rpm: 3600,
			fdo2: .9,
			sweep: 4,
			deltaP: 15,
			pven: -95,
			svo2: 52,
			pp: 35,
			cvp: 4,
			hb: 8.2,
			pfhb: 22,
			act: 200,
			vaMode: false,
			volumeOk: false
		},
		help: [
			"Deeply negative inlet pressure with chatter means the pump is starving.",
			"Raising RPM often worsens hemolysis.",
			"Restore preload, reduce RPM briefly, check cannulas."
		],
		goals: {
			checks: [
				{
					key: "pven",
					op: "gte",
					value: -60,
					label: "Pven ≥ −60"
				},
				{
					key: "flow",
					op: "gte",
					value: 3.5,
					label: "Flow ≥ 3.5"
				},
				{
					key: "volumeOk",
					op: "true",
					label: "Preload restored"
				}
			],
			failChecks: [{
				key: "pfhb",
				op: "gte",
				value: 80,
				label: "Severe hemolysis from suction"
			}]
		},
		debrief: {
			diagnosis: "Drainage insufficiency / hypovolemia",
			teaching: ["Treat volume, abdominal pressure, cannula issues.", "Reduce RPM while correcting preload."],
			keys: [
				"Fluid/transfuse",
				"↓ RPM temporarily",
				"Cannula check"
			]
		},
		preferredActions: [
			"fluid_bolus",
			"transfuse",
			"rpm_down",
			"check_cannulas"
		],
		harmfulActions: ["rpm_up", "diurese"],
		onAction: (state, actionId) => {
			if (actionId === "rpm_up") return {
				values: {
					...state.values,
					pven: (state.values.pven ?? -95) - 10,
					pfhb: (state.values.pfhb ?? 22) + 15
				},
				log: [...state.log, "Higher RPM deepened suction — hemolysis rising."]
			};
			return null;
		},
		guided: g({
			prompt: "Chatter + Pven −95 after diuresis. Mechanism?",
			choices: [
				"Air embolism",
				"Drainage insufficiency",
				"North-South",
				"Pump thrombosis only"
			],
			answer: 1
		}, {
			prompt: "Safest first move?",
			choices: [
				"Max RPM",
				"Restore preload and ease RPM",
				"Wean",
				"Increase sweep only"
			],
			answer: 1
		}, {
			prompt: "Why not just spin faster?",
			choices: [
				"It always works",
				"It worsens suction and hemolysis",
				"It lowers ACT",
				"It unloads the RV"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-05",
		title: "Case 05 — Rising circuit gradient",
		stem: "Hours into VV-ECMO. Same RPM, lower flow. ΔP alarming. Membrane looks mottled. ACT 160.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VV",
		initial: {
			spo2: 86,
			map: 68,
			hr: 108,
			ph: 7.28,
			paco2: 48,
			lactate: 2.5,
			flow: 3,
			rpm: 3500,
			fdo2: 1,
			sweep: 6,
			deltaP: 55,
			pven: -42,
			svo2: 60,
			pp: 40,
			cvp: 11,
			hb: 9.8,
			pfhb: 35,
			act: 160,
			vaMode: false,
			oxyFail: true
		},
		help: [
			"Rising transmembrane pressure with falling flow points at the membrane.",
			"Confirm with post-membrane blood gas.",
			"Plan oxygenator exchange; AC is only a bridge."
		],
		goals: { checks: [
			{
				key: "oxyFail",
				op: "false",
				label: "Membrane failure corrected"
			},
			{
				key: "deltaP",
				op: "lte",
				value: 25,
				label: "ΔP ≤ 25"
			},
			{
				key: "spo2",
				op: "gte",
				value: 90,
				label: "SpO₂ ≥ 90%"
			}
		] },
		debrief: {
			diagnosis: "Oxygenator thrombosis / membrane failure",
			teaching: ["ΔP rise + poor post-membrane O₂ = exchange.", "Sweep tricks do not fix a clotted membrane."],
			keys: ["Exchange oxygenator", "Post-membrane ABG"]
		},
		preferredActions: [
			"exchange_oxygenator",
			"abg_postmem",
			"adjust_anticoag_up"
		],
		harmfulActions: ["wean_trial", "diurese"],
		guided: g({
			prompt: "ΔP 55 with falling flow. Most likely?",
			choices: [
				"Hypovolemia only",
				"Membrane failure",
				"Recirculation",
				"Tamponade"
			],
			answer: 1
		}, {
			prompt: "Definitive therapy?",
			choices: [
				"More sweep",
				"Oxygenator exchange",
				"Nitroprusside",
				"Proning only"
			],
			answer: 1
		}, {
			prompt: "Which test confirms membrane transfer failure?",
			choices: [
				"ACT",
				"Post-membrane ABG",
				"CVP",
				"CXR"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-06",
		title: "Case 06 — Console emergency",
		stem: "VA-ECMO. Abrupt air-detect alarm. Flow plummets, MAP falling, foam in the tubing.",
		difficulty: "advanced",
		durationMin: 7,
		mode: "VA",
		initial: {
			spo2: 90,
			spo2Upper: 90,
			map: 48,
			hr: 50,
			ph: 7.22,
			paco2: 40,
			lactate: 5.5,
			flow: .8,
			rpm: 3200,
			fdo2: 1,
			sweep: 4,
			deltaP: 20,
			pven: -30,
			svo2: 55,
			pp: 8,
			cvp: 14,
			hb: 10,
			pfhb: 12,
			act: 200,
			nativeCO: 1.2,
			vaMode: true,
			airAlarm: true,
			airCleared: false
		},
		help: [
			"Air in the circuit is a stop-the-line emergency.",
			"Clamp, position, de-air — do not spin RPM into air.",
			"Restore MAP after the circuit is safe."
		],
		goals: {
			checks: [
				{
					key: "airCleared",
					op: "true",
					label: "Air cleared"
				},
				{
					key: "flow",
					op: "gte",
					value: 3,
					label: "Flow restored ≥ 3 L"
				},
				{
					key: "map",
					op: "gte",
					value: 65,
					label: "MAP ≥ 65"
				}
			]
		},
		debrief: {
			diagnosis: "Circuit air emergency",
			teaching: ["Clamp return first in VA, Trendelenburg, de-air or replace.", "Find the entrainment source after stabilization."],
			keys: ["Clamp & de-air", "Support MAP"]
		},
		preferredActions: [
			"deair_circuit",
			"vasopressor_up",
			"fluid_bolus"
		],
		harmfulActions: ["rpm_up", "wean_trial"],
		guided: g({
			prompt: "Air-detect + collapsing flow. Priority?",
			choices: [
				"Increase RPM",
				"Clamp and de-air",
				"Give heparin",
				"Start wean"
			],
			answer: 1
		}, {
			prompt: "After the circuit is safe?",
			choices: [
				"Ignore MAP",
				"Restore flow and support MAP",
				"Turn off sweep",
				"Proning"
			],
			answer: 1
		}, {
			prompt: "Spinning RPM into air typically…",
			choices: [
				"Clears bubbles",
				"Embolizes more air",
				"Fixes ΔP",
				"Raises ACT"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-07",
		title: "Case 07 — Low-flow shock",
		stem: "Refractory cardiogenic shock on VA-ECMO. Left at RPM 2200, flow 2.2 L, MAP 52, lactate 6.5.",
		difficulty: "intro",
		durationMin: 6,
		mode: "VA",
		initial: {
			spo2: 96,
			spo2Upper: 95,
			map: 52,
			hr: 95,
			ph: 7.2,
			paco2: 38,
			lactate: 6.5,
			flow: 2.2,
			rpm: 2200,
			fdo2: 1,
			sweep: 3,
			deltaP: 12,
			pven: -38,
			svo2: 48,
			pp: 12,
			cvp: 16,
			hb: 11,
			pfhb: 10,
			act: 190,
			nativeCO: 1.8,
			vaMode: true,
			lvDistend: false
		},
		help: [
			"VA flow is often the main determinant of MAP in pure cardiogenic shock.",
			"Under-support leaves lactate rising.",
			"Up-titrate RPM/flow and support SVR; watch LV loading."
		],
		goals: { checks: [
			{
				key: "map",
				op: "gte",
				value: 65,
				label: "MAP ≥ 65"
			},
			{
				key: "flow",
				op: "gte",
				value: 3.5,
				label: "Flow ≥ 3.5"
			},
			{
				key: "lactate",
				op: "lte",
				value: 5.5,
				label: "Lactate trending ≤ 5.5"
			}
		] },
		debrief: {
			diagnosis: "Inadequate VA-ECMO flow for cardiogenic shock",
			teaching: ["Match flow to metabolic demand.", "Watch for LV distension as afterload rises."],
			keys: ["↑ RPM/flow", "Vasopressors as needed"]
		},
		preferredActions: [
			"rpm_up",
			"vasopressor_up",
			"fluid_bolus"
		],
		harmfulActions: [
			"rpm_down",
			"wean_trial",
			"diurese"
		],
		guided: g({
			prompt: "MAP 52, flow 2.2, lactate 6.5 on VA. Problem?",
			choices: [
				"Too much support",
				"Inadequate VA flow",
				"Recirculation",
				"High sweep"
			],
			answer: 1
		}, {
			prompt: "First move?",
			choices: [
				"Wean",
				"Increase RPM/flow",
				"Stop pressors",
				"Exchange oxygenator"
			],
			answer: 1
		}, {
			prompt: "As VA flow rises you must also watch for…",
			choices: [
				"LV loading",
				"Recirculation only",
				"High FdO₂",
				"Low ACT only"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-08",
		title: "Case 08 — Differential saturations",
		stem: "Femoral VA-ECMO. Native output recovering. Legs well saturated; right-hand SpO₂ 78%. Membrane looks fine.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VA",
		initial: {
			spo2: 88,
			spo2Upper: 78,
			map: 78,
			hr: 100,
			ph: 7.35,
			paco2: 36,
			lactate: 2,
			flow: 4,
			rpm: 3500,
			fdo2: 1,
			sweep: 4,
			deltaP: 14,
			pven: -40,
			svo2: 70,
			pp: 28,
			cvp: 12,
			hb: 10,
			pfhb: 8,
			act: 185,
			nativeCO: 3.5,
			vaMode: true,
			northSouth: true,
			lungFail: true
		},
		help: [
			"Upper–lower saturation gradient on femoral VA is a mixing phenomenon.",
			"Improve native lung O₂ content and/or change the mixing point.",
			"Recruit lungs or convert to hybrid V-AV."
		],
		goals: { checks: [{
			key: "spo2Upper",
			op: "gte",
			value: 90,
			label: "Upper body SpO₂ ≥ 90%"
		}, {
			key: "northSouth",
			op: "false",
			label: "Differential hypoxemia resolved"
		}] },
		debrief: {
			diagnosis: "North-South (Harlequin) syndrome",
			teaching: ["Deoxygenated native LV output supplies head/coronaries when lungs are bad.", "Fix lungs, reduce competitive native flow, or reconfigure (V-AV/central)."],
			keys: [
				"Vent recruitment",
				"V-AV",
				"Modulate inotropes"
			]
		},
		preferredActions: [
			"vent_recruit",
			"vav_config",
			"inotrope_down"
		],
		harmfulActions: ["inotrope_up", "wean_trial"],
		guided: g({
			prompt: "Pink legs, blue right hand on femoral VA. Diagnosis?",
			choices: [
				"Recirculation",
				"North-South / Harlequin",
				"Pump air",
				"Anemia only"
			],
			answer: 1
		}, {
			prompt: "Which intervention helps upper-body O₂?",
			choices: [
				"More inotrope blindly",
				"Recruit lungs or convert to V-AV",
				"Hold AC",
				"Raise sweep only"
			],
			answer: 1
		}, {
			prompt: "The mixing point is between…",
			choices: [
				"ECMO return and native LV output",
				"Two oxygenators",
				"CVP and Pven",
				"ACT and pfHb"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-09",
		title: "Case 09 — Narrow pulse pressure",
		stem: "VA-ECMO with rising support. Pulse pressure 6 mmHg, high CVP, climbing lactate. Yesterday’s echo: AV barely opening.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VA",
		initial: {
			spo2: 97,
			spo2Upper: 96,
			map: 70,
			hr: 90,
			ph: 7.25,
			paco2: 35,
			lactate: 5.8,
			flow: 4.5,
			rpm: 3800,
			fdo2: 1,
			sweep: 4,
			deltaP: 16,
			pven: -48,
			svo2: 55,
			pp: 6,
			cvp: 20,
			hb: 10.5,
			pfhb: 15,
			act: 190,
			nativeCO: 1.4,
			vaMode: true,
			lvDistend: true,
			lvUnloaded: false
		},
		help: [
			"Loss of pulsatility with congestion: LV is not ejecting against ECMO afterload.",
			"More RPM alone can worsen LV loading.",
			"Unload the LV; confirm on echo."
		],
		goals: { checks: [
			{
				key: "lvUnloaded",
				op: "true",
				label: "LV unloaded"
			},
			{
				key: "pp",
				op: "gte",
				value: 15,
				label: "Pulse pressure ≥ 15"
			},
			{
				key: "lactate",
				op: "lte",
				value: 4.5,
				label: "Lactate improving"
			}
		] },
		debrief: {
			diagnosis: "LV distension on VA-ECMO",
			teaching: ["VA-ECMO increases LV afterload.", "Unload early to prevent thrombosis and pulmonary edema."],
			keys: [
				"LV unload",
				"Echo",
				"Afterload reduction"
			]
		},
		preferredActions: [
			"lv_unload",
			"echo",
			"vasopressor_down",
			"inotrope_up"
		],
		harmfulActions: ["rpm_up", "vasopressor_up"],
		guided: g({
			prompt: "PP 6 mmHg, high CVP, rising lactate on high VA flow. Worry?",
			choices: [
				"Recirculation",
				"LV distension",
				"Too little afterload",
				"Low sweep"
			],
			answer: 1
		}, {
			prompt: "Best intervention?",
			choices: [
				"More RPM",
				"LV unload + afterload reduction",
				"Wean immediately",
				"Stop sweep"
			],
			answer: 1
		}, {
			prompt: "Why does more RPM sometimes worsen this?",
			choices: [
				"It always helps",
				"It raises LV afterload",
				"It drops FdO₂",
				"It causes recirculation"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-10",
		title: "Case 10 — Overnight change",
		stem: "VV-ECMO overnight. SpO₂ falling despite high RPM and FdO₂ 1.0. Patient febrile and agitated. Hb drifted down. ΔP only modestly up.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VV",
		initial: {
			spo2: 83,
			map: 66,
			hr: 125,
			ph: 7.3,
			paco2: 45,
			lactate: 3,
			flow: 3.8,
			rpm: 3900,
			fdo2: 1,
			sweep: 5,
			deltaP: 28,
			pven: -55,
			svo2: 48,
			pp: 36,
			cvp: 8,
			hb: 7.5,
			pfhb: 18,
			act: 175,
			nativeCO: 6.2,
			vaMode: false,
			recirculation: false,
			oxyFail: false
		},
		help: [
			"Night deterioration is often DO₂/VO₂ imbalance: anemia, fever, agitation.",
			"Lower consumption and raise delivery.",
			"Treat fever, transfuse, ensure effective flow."
		],
		goals: { checks: [
			{
				key: "spo2",
				op: "gte",
				value: 90,
				label: "SpO₂ ≥ 90%"
			},
			{
				key: "hb",
				op: "gte",
				value: 8.5,
				label: "Hb restored"
			},
			{
				key: "vo2Reduced",
				op: "true",
				label: "VO₂ addressed"
			}
		] },
		debrief: {
			diagnosis: "Increased VO₂ + anemia on VV-ECMO (DO₂ mismatch)",
			teaching: ["SpO₂ is delivery vs consumption.", "Optimize Hb, flow, temperature/sedation."],
			keys: [
				"Transfuse",
				"Treat fever",
				"Flow optimization"
			]
		},
		preferredActions: [
			"transfuse",
			"treat_fever",
			"rpm_up",
			"fluid_bolus"
		],
		harmfulActions: ["diurese", "wean_trial"],
		guided: g({
			prompt: "Fever, anemia, falling sats on max FdO₂. Framework?",
			choices: [
				"DO₂ / VO₂ mismatch",
				"Always membrane failure",
				"Always recirculation",
				"Tamponade"
			],
			answer: 0
		}, {
			prompt: "Two high-yield moves?",
			choices: [
				"Wean + diurese",
				"Transfuse + treat fever",
				"Stop the pump",
				"Raise ACT only"
			],
			answer: 1
		}, {
			prompt: "Fever raises…",
			choices: [
				"Oxygen consumption",
				"Only Pven",
				"Only ΔP",
				"Sweep requirement to zero"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-11",
		title: "Case 11 — Limb check",
		stem: "VA-ECMO day 2, femoral arterial cannula. Foot cooler, weak Doppler. Systemic MAP acceptable. No distal perfusion catheter at cannulation.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VA",
		initial: {
			spo2: 96,
			spo2Upper: 95,
			map: 72,
			hr: 88,
			ph: 7.36,
			paco2: 38,
			lactate: 2.4,
			flow: 4,
			rpm: 3400,
			fdo2: 1,
			sweep: 4,
			deltaP: 14,
			pven: -40,
			svo2: 62,
			pp: 18,
			cvp: 12,
			hb: 10,
			pfhb: 12,
			act: 195,
			nativeCO: 2.2,
			vaMode: true,
			limbIschemia: true,
			limbPerfused: false
		},
		help: [
			"Limb threat is time-sensitive.",
			"Systemic MAP does not guarantee distal flow past a large cannula.",
			"Place a distal perfusion catheter."
		],
		goals: { checks: [{
			key: "limbPerfused",
			op: "true",
			label: "Distal perfusion restored"
		}, {
			key: "limbIschemia",
			op: "false",
			label: "Ischemia resolved"
		}] },
		debrief: {
			diagnosis: "Lower-limb ischemia from arterial cannula",
			teaching: ["Monitor NIRS/Doppler.", "Delayed recognition risks compartment syndrome."],
			keys: ["Distal perfusion catheter"]
		},
		preferredActions: ["distal_perfusion", "vasopressor_down"],
		harmfulActions: ["vasopressor_up", "wean_trial"],
		guided: g({
			prompt: "Cool foot, good MAP on femoral VA. Diagnosis?",
			choices: [
				"North-South",
				"Limb ischemia from arterial cannula",
				"Recirculation",
				"Air"
			],
			answer: 1
		}, {
			prompt: "Specific fix?",
			choices: [
				"More vasopressor",
				"Distal perfusion catheter",
				"Raise FdO₂",
				"Wean trial"
			],
			answer: 1
		}, {
			prompt: "Why MAP can look fine…",
			choices: [
				"It always equals foot flow",
				"The cannula can obstruct distal flow despite systemic MAP",
				"Pven equals MAP",
				"Sweep perfuses the foot"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-12",
		title: "Case 12 — Dark urine",
		stem: "VA-ECMO. Tea-colored urine, pfHb up, high negative Pven at RPM 4000. Flowsheet still says stable.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VA",
		initial: {
			spo2: 95,
			spo2Upper: 94,
			map: 68,
			hr: 95,
			ph: 7.32,
			paco2: 40,
			lactate: 2.8,
			flow: 3.2,
			rpm: 4e3,
			fdo2: 1,
			sweep: 4,
			deltaP: 35,
			pven: -88,
			svo2: 55,
			pp: 14,
			cvp: 6,
			hb: 8.5,
			pfhb: 65,
			act: 180,
			nativeCO: 2,
			vaMode: true,
			volumeOk: false
		},
		help: [
			"Hemolysis is often mechanical — suction, thrombosis, high shear.",
			"Correct extreme negative pressures.",
			"Volume, reduce excessive RPM, exchange if clots."
		],
		goals: { checks: [
			{
				key: "pven",
				op: "gte",
				value: -55,
				label: "Pven improved"
			},
			{
				key: "pfhb",
				op: "lte",
				value: 50,
				label: "pfHb trending down"
			},
			{
				key: "volumeOk",
				op: "true",
				label: "Preload optimized"
			}
		] },
		debrief: {
			diagnosis: "Mechanical hemolysis from suction / high shear",
			teaching: ["Treat the cause, not just the number.", "pfHb guides urgency; protect the kidneys."],
			keys: [
				"Fluid",
				"↓ extreme RPM",
				"Circuit inspection"
			]
		},
		preferredActions: [
			"fluid_bolus",
			"rpm_down",
			"exchange_oxygenator"
		],
		harmfulActions: ["rpm_up", "diurese"],
		onAction: (state, actionId) => {
			if (actionId === "fluid_bolus" || actionId === "rpm_down") return { values: {
				...state.values,
				pfhb: Math.max(15, (state.values.pfhb ?? 65) - 12)
			} };
			return null;
		},
		guided: g({
			prompt: "Dark urine + pfHb 65 + Pven −88. Cause class?",
			choices: [
				"Mechanical hemolysis",
				"Always autoimmune",
				"Low sweep",
				"High FdO₂"
			],
			answer: 0
		}, {
			prompt: "First mechanical fix?",
			choices: [
				"Spin faster",
				"Restore preload / ease RPM",
				"Wean",
				"Give more heparin only"
			],
			answer: 1
		}, {
			prompt: "pfHb is most useful as…",
			choices: [
				"A vent setting",
				"A marker of hemolysis severity",
				"A CO₂ target",
				"A MAP goal"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-13",
		title: "Case 13 — Bleeding on circuit",
		stem: "Day 3 VV-ECMO. Cannula sites and NG bleeding. ACT 320, Hb falling, MAP soft. Circuit flowing well, ΔP quiet.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VV",
		initial: {
			spo2: 91,
			map: 58,
			hr: 112,
			ph: 7.34,
			paco2: 42,
			lactate: 2.6,
			flow: 4,
			rpm: 3400,
			fdo2: .8,
			sweep: 5,
			deltaP: 16,
			pven: -42,
			svo2: 62,
			pp: 40,
			cvp: 9,
			hb: 7,
			pfhb: 10,
			act: 320,
			vaMode: false,
			bleeding: true
		},
		help: [
			"Balance thrombosis risk against active hemorrhage.",
			"When bleeding dominates, reverse AC intensity and support DO₂.",
			"Hold AC, transfuse, keep flow high if AC is held."
		],
		goals: { checks: [
			{
				key: "bleeding",
				op: "false",
				label: "Bleeding controlled"
			},
			{
				key: "act",
				op: "lte",
				value: 220,
				label: "ACT moderated"
			},
			{
				key: "hb",
				op: "gte",
				value: 8,
				label: "Hb improved"
			},
			{
				key: "map",
				op: "gte",
				value: 65,
				label: "MAP ≥ 65"
			}
		] },
		debrief: {
			diagnosis: "Over-anticoagulation with clinically significant bleeding",
			teaching: ["ECMO without full AC is sometimes required short-term with higher flows.", "Local control + products matter."],
			keys: [
				"Hold AC",
				"Transfuse",
				"Support MAP"
			]
		},
		preferredActions: [
			"adjust_anticoag_down",
			"transfuse",
			"vasopressor_up",
			"fluid_bolus"
		],
		harmfulActions: ["adjust_anticoag_up"],
		guided: g({
			prompt: "ACT 320 with active bleeding. Priority?",
			choices: [
				"More heparin",
				"Hold AC and resuscitate",
				"Wean immediately",
				"Exchange oxygenator"
			],
			answer: 1
		}, {
			prompt: "Oxygen delivery while bleeding?",
			choices: [
				"Ignore Hb",
				"Transfuse and support MAP",
				"Lower flow",
				"Raise sweep only"
			],
			answer: 1
		}, {
			prompt: "If AC is held, you often…",
			choices: [
				"Run higher flow and watch the circuit",
				"Stop monitoring ΔP",
				"Turn off sweep",
				"Max FdO₂ only"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-14",
		title: "Case 14 — Pump stop",
		stem: "Sudden zero flow on VA-ECMO. Console drive error, pump head not spinning. Backup drive and hand crank are on the crash cart.",
		difficulty: "advanced",
		durationMin: 6,
		mode: "VA",
		initial: {
			spo2: 88,
			spo2Upper: 88,
			map: 40,
			hr: 40,
			ph: 7.15,
			paco2: 45,
			lactate: 7,
			flow: 0,
			rpm: 0,
			fdo2: 1,
			sweep: 4,
			deltaP: 0,
			pven: 5,
			svo2: 40,
			pp: 5,
			cvp: 18,
			hb: 10,
			pfhb: 10,
			act: 180,
			nativeCO: .8,
			vaMode: true,
			pumpFail: true,
			pumpRestored: false
		},
		help: [
			"Mechanical drive failure until proven otherwise.",
			"Restore flow with backup drive / hand crank.",
			"Support the patient while you restore the circuit."
		],
		goals: {
			checks: [
				{
					key: "pumpRestored",
					op: "true",
					label: "Drive restored"
				},
				{
					key: "flow",
					op: "gte",
					value: 3,
					label: "Flow ≥ 3 L"
				},
				{
					key: "map",
					op: "gte",
					value: 60,
					label: "MAP ≥ 60"
				}
			]
		},
		debrief: {
			diagnosis: "Pump / console failure",
			teaching: ["Know your emergency drive before you need it.", "Clamp strategy prevents retrograde flow during transitions."],
			keys: ["Hand crank / backup", "Pressors"]
		},
		preferredActions: ["hand_crank", "vasopressor_up"],
		harmfulActions: ["wean_trial", "rpm_up"],
		guided: g({
			prompt: "Zero RPM, zero flow, crashing VA patient. First thought?",
			choices: [
				"Wean",
				"Drive failure — restore pump",
				"Recirculation",
				"Too much sweep"
			],
			answer: 1
		}, {
			prompt: "Immediate action?",
			choices: [
				"Hand crank / backup console",
				"Increase FdO₂ only",
				"Give lasix",
				"Proning"
			],
			answer: 0
		}, {
			prompt: "During console swap, watch for…",
			choices: [
				"Retrograde flow if unclamped",
				"High recirculation only",
				"High ACT only",
				"North-South only"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-15",
		title: "Case 15 — After VA cannulation",
		stem: "VA-ECMO shortly after initiation. Rising CVP, falling flow, narrow pulse pressure. Fluids help for a minute, then don’t.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VA",
		initial: {
			spo2: 94,
			spo2Upper: 93,
			map: 55,
			hr: 120,
			ph: 7.22,
			paco2: 38,
			lactate: 5.2,
			flow: 2.4,
			rpm: 3400,
			fdo2: 1,
			sweep: 4,
			deltaP: 14,
			pven: -70,
			svo2: 50,
			pp: 8,
			cvp: 22,
			hb: 10,
			pfhb: 12,
			act: 200,
			nativeCO: 1.5,
			vaMode: true,
			tamponade: true,
			echoDone: false
		},
		help: [
			"When drainage fails despite volume and RPM, think obstruction to filling.",
			"Bedside imaging is the key diagnostic move.",
			"Tamponade needs drainage, not more RPM."
		],
		goals: { checks: [{
			key: "echoDone",
			op: "true",
			label: "Echo obtained"
		}, {
			key: "map",
			op: "gte",
			value: 65,
			label: "MAP improved after recognition"
		}] },
		debrief: {
			diagnosis: "Cardiac tamponade on VA-ECMO",
			teaching: ["Classic equalization can be masked by ECMO flows.", "High suspicion post-cannulation / post-arrest."],
			keys: ["Echo", "Drainage"]
		},
		preferredActions: [
			"echo",
			"fluid_bolus",
			"rpm_down"
		],
		harmfulActions: ["rpm_up", "diurese"],
		onAction: (state, actionId) => {
			if (actionId === "echo" && state.flags.tamponade) return {
				flags: {
					...state.flags,
					tamponade: false,
					echoDone: true
				},
				values: {
					...state.values,
					cvp: 10,
					map: 70,
					flow: 3.8,
					pven: -40,
					pp: 20,
					lactate: 3.5
				},
				log: [...state.log, "Pericardial drain placed after echo. Immediate improvement."]
			};
			return null;
		},
		guided: g({
			prompt: "High CVP, poor drainage, fluids barely help after cannulation. Next?",
			choices: [
				"Blind more RPM",
				"Bedside echo",
				"Wean",
				"Raise FdO₂"
			],
			answer: 1
		}, {
			prompt: "If tamponade is found?",
			choices: [
				"More diuresis",
				"Drain the pericardium",
				"Max vasopressor only",
				"Exchange oxygenator"
			],
			answer: 1
		}, {
			prompt: "Why fluids fail…",
			choices: [
				"The heart cannot fill",
				"Sweep is low",
				"ACT is high",
				"FdO₂ is 1.0"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-16",
		title: "Case 16 — Membrane check",
		stem: "VV-ECMO with FdO₂ 1.0. Patient SpO₂ low-80s. Post-membrane PaO₂ 90 mmHg. ΔP mildly up. Pre-oxy sat is not high.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VV",
		initial: {
			spo2: 81,
			map: 70,
			hr: 110,
			ph: 7.28,
			paco2: 50,
			lactate: 2.4,
			flow: 4,
			rpm: 3600,
			fdo2: 1,
			sweep: 8,
			deltaP: 42,
			pven: -45,
			svo2: 58,
			pp: 38,
			cvp: 11,
			hb: 10,
			pfhb: 28,
			act: 170,
			vaMode: false,
			oxyFail: true
		},
		help: [
			"If the membrane is not oxygenating blood, the patient cannot be oxygenated by that circuit.",
			"Post-membrane ABG confirms membrane performance.",
			"Exchange the oxygenator."
		],
		goals: { checks: [
			{
				key: "postMemAbg",
				op: "true",
				label: "Post-membrane ABG checked"
			},
			{
				key: "oxyFail",
				op: "false",
				label: "Oxygenator exchanged"
			},
			{
				key: "spo2",
				op: "gte",
				value: 90,
				label: "SpO₂ ≥ 90%"
			}
		] },
		debrief: {
			diagnosis: "Failed membrane gas transfer",
			teaching: ["Pre/post membrane gases separate patient vs membrane problems.", "Plan elective exchange before catastrophe."],
			keys: ["Post-membrane ABG", "Exchange oxygenator"]
		},
		preferredActions: ["abg_postmem", "exchange_oxygenator"],
		harmfulActions: ["wean_trial"],
		guided: g({
			prompt: "Post-mem PaO₂ 90 on FdO₂ 1.0. Meaning?",
			choices: [
				"Normal membrane",
				"Membrane is not transferring O₂",
				"Recirculation only",
				"Anemia only"
			],
			answer: 1
		}, {
			prompt: "Treatment?",
			choices: [
				"More sweep forever",
				"Exchange oxygenator",
				"Stop AC and wait",
				"Proning only"
			],
			answer: 1
		}, {
			prompt: "This test distinguishes…",
			choices: [
				"Patient vs membrane problem",
				"VV vs VA",
				"ACT vs PTT",
				"CVP vs MAP"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-17",
		title: "Case 17 — Hypertension on VA",
		stem: "VA-ECMO. MAP 105 on residual pressors, pulse pressure tight, lungs wetter, CVP high. Flow already 4.8 L. AV barely opening.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VA",
		initial: {
			spo2: 96,
			spo2Upper: 94,
			map: 105,
			hr: 95,
			ph: 7.3,
			paco2: 40,
			lactate: 3.5,
			flow: 4.8,
			rpm: 3900,
			fdo2: 1,
			sweep: 4,
			deltaP: 15,
			pven: -50,
			svo2: 60,
			pp: 10,
			cvp: 18,
			hb: 11,
			pfhb: 12,
			act: 185,
			svr: 1600,
			nativeCO: 1.6,
			vaMode: true,
			lvDistend: true,
			lvUnloaded: false,
			pressors: 2
		},
		help: [
			"High MAP on VA-ECMO is not always safer — it loads the LV.",
			"Reduce afterload and consider unloading rather than maximizing flow.",
			"Wean vasopressors, unload LV."
		],
		goals: { checks: [{
			key: "map",
			op: "between",
			value: 65,
			value2: 85,
			label: "MAP 65–85"
		}, {
			key: "lvUnloaded",
			op: "true",
			label: "LV unloaded"
		}] },
		debrief: {
			diagnosis: "Excessive afterload / LV loading on VA-ECMO",
			teaching: ["Target a reasonable MAP.", "Prevent LV stasis and pulmonary edema."],
			keys: [
				"↓ Vasopressors",
				"LV unload",
				"Diuresis"
			]
		},
		preferredActions: [
			"vasopressor_down",
			"lv_unload",
			"diurese"
		],
		harmfulActions: ["vasopressor_up", "rpm_up"],
		guided: g({
			prompt: "MAP 105, tight PP, wet lungs on VA. Problem?",
			choices: [
				"Too little support",
				"Excess afterload / LV loading",
				"Air",
				"Low sweep"
			],
			answer: 1
		}, {
			prompt: "Best combo?",
			choices: [
				"More pressors + RPM",
				"Wean pressors + unload LV",
				"Wean ECMO now",
				"Hold fluids only"
			],
			answer: 1
		}, {
			prompt: "A ‘safe’ high MAP can still…",
			choices: [
				"Unload the LV",
				"Close the aortic valve and cause stasis",
				"Fix recirculation",
				"Raise Hb"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-18",
		title: "Case 18 — Oliguria on VV",
		stem: "ARDS on VV-ECMO with decent gases. Rising CVP, oliguria. Yesterday’s echo showed RV strain. Sats dip when the vent is dropped.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VV",
		initial: {
			spo2: 89,
			map: 64,
			hr: 115,
			ph: 7.33,
			paco2: 46,
			lactate: 3.8,
			flow: 4.2,
			rpm: 3500,
			fdo2: .9,
			sweep: 5,
			deltaP: 16,
			pven: -40,
			svo2: 55,
			pp: 30,
			cvp: 20,
			hb: 10,
			pfhb: 10,
			act: 180,
			nativeCO: 4.4,
			vaMode: false,
			rvFail: true
		},
		help: [
			"VV-ECMO oxygenates but does not replace RV stroke work.",
			"Optimize RV: reduce PVR, inotropes, avoid volume overload.",
			"Echo-guided RV support."
		],
		goals: { checks: [
			{
				key: "echoDone",
				op: "true",
				label: "Echo for RV assessment"
			},
			{
				key: "cvp",
				op: "lte",
				value: 14,
				label: "CVP improved"
			},
			{
				key: "lactate",
				op: "lte",
				value: 3,
				label: "Lactate improving"
			}
		] },
		debrief: {
			diagnosis: "RV dysfunction during VV-ECMO",
			teaching: ["Protect RV with lung-protective vent + RV-friendly hemodynamics.", "Escalation to VA may be needed."],
			keys: [
				"Echo",
				"Inotrope",
				"Vent optimization",
				"Avoid fluid overload"
			]
		},
		preferredActions: [
			"echo",
			"inotrope_up",
			"vent_recruit",
			"diurese"
		],
		harmfulActions: ["fluid_bolus", "wean_trial"],
		onAction: (state, actionId) => {
			if (actionId === "inotrope_up" || actionId === "vent_recruit" || actionId === "diurese") return { values: {
				...state.values,
				cvp: Math.max(8, (state.values.cvp ?? 20) - 3),
				lactate: Math.max(1.5, (state.values.lactate ?? 3.8) - .5),
				spo2: Math.min(96, (state.values.spo2 ?? 89) + 2)
			} };
			return null;
		},
		guided: g({
			prompt: "Good VV gases, rising CVP, oliguria, prior RV strain. Focus?",
			choices: [
				"Membrane only",
				"RV function",
				"Recirculation only",
				"ACT"
			],
			answer: 1
		}, {
			prompt: "Helpful moves?",
			choices: [
				"Big fluid bolus",
				"Echo + inotrope + unload volume / optimize vent",
				"Wean",
				"Stop sweep"
			],
			answer: 1
		}, {
			prompt: "VV-ECMO does not…",
			choices: [
				"Oxygenate blood",
				"Replace RV stroke work",
				"Clear CO₂",
				"Allow lung rest"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-19",
		title: "Case 19 — Cannula emergency",
		stem: "VA-ECMO. During a turn the arterial cannula comes out. The bed is red, air in the line, no effective flow.",
		difficulty: "advanced",
		durationMin: 6,
		mode: "VA",
		initial: {
			spo2: 70,
			spo2Upper: 70,
			map: 35,
			hr: 40,
			ph: 7.05,
			paco2: 50,
			lactate: 9,
			flow: 0,
			rpm: 3e3,
			fdo2: 1,
			sweep: 4,
			deltaP: 0,
			pven: 0,
			svo2: 35,
			pp: 0,
			cvp: 5,
			hb: 6,
			pfhb: 10,
			act: 220,
			nativeCO: .5,
			vaMode: true,
			airAlarm: true,
			bleeding: true,
			airCleared: false,
			decannulation: true
		},
		help: [
			"Simultaneous hemorrhage, air, and loss of support.",
			"Clamp, control the site, restore oxygen delivery.",
			"De-air, massive transfusion, pressors — not FdO₂ fine-tuning."
		],
		goals: {
			checks: [
				{
					key: "airCleared",
					op: "true",
					label: "Air managed / circuit secured"
				},
				{
					key: "map",
					op: "gte",
					value: 55,
					label: "MAP recovering"
				},
				{
					key: "hb",
					op: "gte",
					value: 8,
					label: "Hb resuscitated"
				}
			]
		},
		debrief: {
			diagnosis: "Accidental decannulation",
			teaching: ["Practice clamp order and hemorrhage control.", "Prevention: secure lines, two-person turns."],
			keys: [
				"Clamp/de-air",
				"Transfuse",
				"Pressors"
			]
		},
		preferredActions: [
			"deair_circuit",
			"transfuse",
			"vasopressor_up",
			"fluid_bolus",
			"adjust_anticoag_down"
		],
		harmfulActions: [
			"rpm_up",
			"adjust_anticoag_up",
			"wean_trial"
		],
		guided: g({
			prompt: "Cannula out, bed red, air alarm. This is…",
			choices: [
				"A sweep problem",
				"Decannulation emergency",
				"Recirculation",
				"Fever"
			],
			answer: 1
		}, {
			prompt: "Sequence?",
			choices: [
				"Raise FdO₂ first",
				"Clamp/de-air, resuscitate, control bleeding",
				"Wean trial",
				"Echo only"
			],
			answer: 1
		}, {
			prompt: "Prevention includes…",
			choices: [
				"Unsecured lines",
				"Two-person turns and continuous observation",
				"Max RPM always",
				"No AC ever"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-20",
		title: "Case 20 — Day 8 fevers",
		stem: "VV-ECMO day 8. New fevers, rising vasopressor need, falling SVR. Gases were stable yesterday. Cultures pending.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VV",
		initial: {
			spo2: 90,
			map: 58,
			hr: 125,
			ph: 7.3,
			paco2: 42,
			lactate: 3.5,
			flow: 4,
			rpm: 3400,
			fdo2: .7,
			sweep: 5,
			deltaP: 18,
			pven: -42,
			svo2: 58,
			pp: 42,
			cvp: 10,
			hb: 9,
			pfhb: 10,
			act: 180,
			svr: 500,
			nativeCO: 7,
			vaMode: false,
			sepsis: true
		},
		help: [
			"Infection on ECMO is common and hard to read through circuit inflammation.",
			"Support perfusion while source workup proceeds.",
			"Fluids/pressors; ensure flow still meets demand; treat fever."
		],
		goals: { checks: [
			{
				key: "map",
				op: "gte",
				value: 65,
				label: "MAP ≥ 65"
			},
			{
				key: "lactate",
				op: "lte",
				value: 2.8,
				label: "Lactate improving"
			},
			{
				key: "vo2Reduced",
				op: "true",
				label: "Fever addressed"
			}
		] },
		debrief: {
			diagnosis: "Sepsis / distributive shock on ECMO",
			teaching: ["ECMO does not treat infection.", "Increased demand may require higher flow."],
			keys: [
				"Pressors",
				"Volume",
				"Treat fever",
				"↑ flow if needed"
			]
		},
		preferredActions: [
			"vasopressor_up",
			"fluid_bolus",
			"treat_fever",
			"rpm_up"
		],
		harmfulActions: [
			"diurese",
			"wean_trial",
			"adjust_anticoag_down"
		],
		guided: g({
			prompt: "Day 8 fever, low SVR, rising lactate. Syndrome?",
			choices: [
				"Pure cardiogenic shock",
				"Sepsis / distributive shock",
				"Tamponade",
				"Recirculation"
			],
			answer: 1
		}, {
			prompt: "While cultures cook?",
			choices: [
				"Wean ECMO",
				"Support MAP, treat fever, keep flow up",
				"Stop all antibiotics conceptually",
				"Exchange oxygenator first"
			],
			answer: 1
		}, {
			prompt: "ECMO…",
			choices: [
				"Treats infection",
				"Does not replace source control / antibiotics",
				"Removes the need for pressors always",
				"Fixes SVR"
			],
			answer: 1
		})
	},
	{
		id: "ecmo-21",
		title: "Case 21 — Weaning trial",
		stem: "VV-ECMO day 10. Native FiO₂ 0.4 / PEEP 10. Circuit FdO₂ 0.3, low sweep, SpO₂ 95%. Team is asking about a wean trial versus pulling it.",
		difficulty: "intro",
		durationMin: 6,
		mode: "VV",
		initial: {
			spo2: 95,
			map: 75,
			hr: 85,
			ph: 7.4,
			paco2: 40,
			lactate: 1.2,
			flow: 3.5,
			rpm: 3e3,
			fdo2: .3,
			sweep: 1,
			deltaP: 12,
			pven: -35,
			svo2: 70,
			pp: 45,
			cvp: 10,
			hb: 10,
			pfhb: 6,
			act: 180,
			nativeCO: 5,
			vaMode: false,
			weanReady: true,
			weanSuccess: false,
			lungsImproved: true
		},
		help: [
			"Weaning requires low native support needs and stable circuit settings.",
			"Perform a formal trial rather than abrupt decannulation.",
			"This patient is a good candidate — run the trial."
		],
		goals: { checks: [{
			key: "weanSuccess",
			op: "true",
			label: "Wean trial passed"
		}] },
		debrief: {
			diagnosis: "Successful VV-ECMO wean readiness",
			teaching: ["Criteria: improved lungs, stable hemodynamics, tolerable off-support gases.", "Have a recannulation plan if the trial fails."],
			keys: ["Structured wean trial"]
		},
		preferredActions: ["wean_trial"],
		harmfulActions: ["rpm_up", "fdo2_up"],
		guided: g({
			prompt: "Low FdO₂, low sweep, good gases, stable MAP. Next?",
			choices: [
				"Max support again",
				"Structured wean trial",
				"Emergency de-air",
				"Distal perfusion"
			],
			answer: 1
		}, {
			prompt: "A wean trial should be…",
			choices: [
				"Abrupt decannulation in the hallway",
				"Structured with a recannulation plan",
				"Done by raising RPM",
				"Skipped if lactate is 1.2"
			],
			answer: 1
		}, {
			prompt: "This patient is ready because…",
			choices: [
				"Lungs recovered and circuit support is already low",
				"ΔP is high",
				"They are in shock",
				"ACT is 400"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-22",
		title: "Case 22 — Two issues at once",
		stem: "Femoral VA-ECMO. Right hand desatting as native output returns. Cannulated foot is cool with a weak Doppler. MAP acceptable.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VA",
		initial: {
			spo2: 90,
			spo2Upper: 80,
			map: 74,
			hr: 98,
			ph: 7.34,
			paco2: 38,
			lactate: 2.2,
			flow: 3.8,
			rpm: 3400,
			fdo2: 1,
			sweep: 4,
			deltaP: 14,
			pven: -40,
			svo2: 68,
			pp: 24,
			cvp: 12,
			hb: 10,
			pfhb: 10,
			act: 185,
			nativeCO: 3.2,
			vaMode: true,
			northSouth: true,
			lungFail: true,
			limbIschemia: true,
			limbPerfused: false
		},
		help: [
			"Compound VA complications often coexist.",
			"Treat each pathophysiology with its specific intervention.",
			"Recruit lungs or hybrid config for upper-body O₂; distal perfusion for the foot."
		],
		goals: { checks: [
			{
				key: "spo2Upper",
				op: "gte",
				value: 90,
				label: "Upper SpO₂ ≥ 90%"
			},
			{
				key: "limbPerfused",
				op: "true",
				label: "Limb perfused"
			},
			{
				key: "northSouth",
				op: "false",
				label: "Harlequin resolved"
			}
		] },
		debrief: {
			diagnosis: "North-South syndrome + limb ischemia",
			teaching: ["Systematic checklists prevent fixation error on a single alarm."],
			keys: ["Vent/V-AV", "Distal perfusion"]
		},
		preferredActions: [
			"vent_recruit",
			"vav_config",
			"distal_perfusion"
		],
		harmfulActions: ["wean_trial"],
		guided: g({
			prompt: "Blue right hand AND cool foot. How many problems?",
			choices: [
				"One — just turn up RPM",
				"Two — Harlequin and limb ischemia",
				"None",
				"Only fever"
			],
			answer: 1
		}, {
			prompt: "Treat both with…",
			choices: [
				"A single knob",
				"Lung/hybrid strategy + distal perfusion",
				"Wean",
				"Only heparin"
			],
			answer: 1
		}, {
			prompt: "Fixation error here would be…",
			choices: [
				"Solving only one threat",
				"Using a checklist",
				"Examining the foot",
				"Looking at right-hand sat"
			],
			answer: 0
		})
	},
	{
		id: "ecmo-23",
		title: "Case 23 — Dual-lumen, still hypoxemic",
		stem: "31-Fr dual-lumen cannula via the right IJ. RPM 3600, flow 3.9 L, FdO₂ 1.0. SpO₂ 83%. Pre-oxy SvO₂ 91%. No imaging since insertion. Return mark rotated toward the pillow.",
		difficulty: "intermediate",
		durationMin: 7,
		mode: "VV",
		config: "avalon",
		initial: {
			spo2: 83, map: 72, hr: 108, ph: 7.32, paco2: 42, lactate: 2.1,
			flow: 3.9, rpm: 3600, fdo2: 1, sweep: 5, deltaP: 16, pven: -42,
			svo2: 91, pp: 40, cvp: 11, hb: 10, pfhb: 9, act: 185, nativeCO: 5.1,
			vaMode: false, avalon: true, jetOff: true, recirculation: true, echoDone: false,
		},
		help: [
			"A dual-lumen cannula only works if the return jet aims at the tricuspid valve.",
			"High pre-oxy sat with patient desaturation is recirculation — often rotation or depth, not membrane failure.",
			"Echo first, then rotate/advance. Raising RPM usually worsens recirc.",
		],
		goals: {
			checks: [
				{ key: "jetOff", op: "false", label: "Return jet on the TV" },
				{ key: "echoDone", op: "true", label: "Position confirmed on echo" },
				{ key: "spo2", op: "gte", value: 90, label: "SpO₂ ≥ 90%" },
			],
		},
		debrief: {
			diagnosis: "Avalon malrotation — return jet off the tricuspid",
			teaching: [
				"Avalon / bicaval DLC: SVC + IVC drainage, RA return aimed at the TV.",
				"Insertion depth and rotation both matter; even small movements change recirc.",
				"Confirm the jet with TTE/TOE. Do not treat this like a membrane problem.",
			],
			keys: ["Echo the jet", "Reposition under imaging"],
		},
		preferredActions: ["echo", "check_cannulas"],
		harmfulActions: ["rpm_up", "exchange_oxygenator"],
		onAction: (state, actionId) => {
			if (actionId === "rpm_up" && (state.flags.jetOff || state.flags.recirculation)) {
				return {
					values: {
						...state.values,
						svo2: Math.min(97, (state.values.svo2 ?? 91) + 2),
					},
					log: [...state.log, "Higher RPM increased DLC recirculation."],
				};
			}
			return null;
		},
		guided: g(
			{ prompt: "Pre-oxy SvO₂ 91% with patient sat 83% on an Avalon. First thought?", choices: ["Oxygenator failure", "Return jet not at the TV / recirculation", "Need VA conversion", "Anemia"], answer: 1 },
			{ prompt: "Best next move?", choices: ["Max RPM", "Exchange the membrane", "Echo and reposition the DLC", "Convert to V-AV"], answer: 2 },
			{ prompt: "The Avalon return port should face…", choices: ["Posterior IVC", "Hepatic vein", "Across the tricuspid valve", "The PA"], answer: 2 },
		),
	},
	{
		id: "ecmo-24",
		title: "Case 24 — After repositioning",
		stem: "Dual-lumen day 3, overnight sats 94%. After sitting for PT the circuit chatters, Pven −92, flow fell at the same RPM, abdomen tense. Pre-oxy SvO₂ climbed.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VV",
		config: "avalon",
		initial: {
			spo2: 86, map: 68, hr: 118, ph: 7.3, paco2: 44, lactate: 2.6,
			flow: 2.4, rpm: 3500, fdo2: 0.9, sweep: 4.5, deltaP: 14, pven: -92,
			svo2: 86, pp: 36, cvp: 18, hb: 9.8, pfhb: 24, act: 190, nativeCO: 5,
			vaMode: false, avalon: true, malposition: true, recirculation: true, jetOff: false,
		},
		help: [
			"DLC position is measured from the skin daily for a reason — they migrate.",
			"Deep/shallow insertion both raise recirc; hepatic-vein malposition tenses the abdomen.",
			"Reposition under imaging. More RPM will chatter harder.",
		],
		goals: {
			checks: [
				{ key: "malposition", op: "false", label: "DLC reseated" },
				{ key: "pven", op: "gte", value: -60, label: "Pven ≥ −60" },
				{ key: "flow", op: "gte", value: 3.4, label: "Flow ≥ 3.4 L" },
			],
		},
		debrief: {
			diagnosis: "Migrated Avalon — suction plus recirculation",
			teaching: [
				"CFD and clinical series: insertion depth dominates recirc; rotation matters when the jet is off-axis.",
				"Too deep or too shallow both fail. Hepatic-vein malposition can drive retrograde hepatic flow.",
				"Secure the cannula; re-image after every move.",
			],
			keys: ["Reposition DLC", "Ease RPM while you do it"],
		},
		preferredActions: ["check_cannulas", "rpm_down", "echo"],
		harmfulActions: ["rpm_up", "diurese"],
		guided: g(
			{ prompt: "Chatter + rising pre-oxy sat after a position change on an Avalon. Mechanism?", choices: ["Pump thrombosis", "Migration / malposition", "Need more sweep only", "Tamponade first"], answer: 1 },
			{ prompt: "Safest first moves?", choices: ["Max RPM", "Reposition under imaging and ease RPM", "Exchange oxygenator", "Convert to central VA"], answer: 1 },
			{ prompt: "Why not just spin faster?", choices: ["DLC flows are unlimited", "It deepens suction and recirc", "It unloads the LV", "It lowers ACT"], answer: 1 },
		),
	},
	{
		id: "ecmo-25",
		title: "Case 25 — Hybrid circuit, falling MAP",
		stem: "Fem-fem VA. Native output recovered and the right hand desatted, so the team spliced a RIJ venous return. Right-hand sat 93% now, MAP 52 and falling. Total flow 4.6 L. No clamp on the Y. Doppler: Qven 3.5 L, Qart 1.1 L.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VA",
		config: "vav",
		initial: {
			spo2: 90, spo2Upper: 93, map: 52, hr: 104, ph: 7.28, paco2: 40, lactate: 3.8,
			flow: 4.6, rpm: 3600, fdo2: 1, sweep: 4.5, deltaP: 16, pven: -38,
			svo2: 70, pp: 18, cvp: 14, hb: 10, pfhb: 11, act: 185, nativeCO: 3.0,
			pressors: 0, gateVen: 88,
			vaMode: true, vavMode: true, northSouth: false,
		},
		help: [
			"One pump, two returns. The venous limb is low-resistance — flow prefers it.",
			"A Hoffman / gate clamp on the venous return is what restores arterial flow. RPM only sets the total.",
			"Keep at least ~1 L/min in each limb (ultrasonic flow probe) or that limb clots.",
		],
		goals: {
			checks: [
				{ key: "qArt", op: "gte", value: 2.2, label: "Qart ≥ 2.2 L" },
				{ key: "qVen", op: "gte", value: 1.0, label: "Qven ≥ 1.0 L" },
				{ key: "map", op: "gte", value: 64, label: "MAP ≥ 64" },
				{ key: "spo2Upper", op: "gte", value: 88, label: "Upper SpO₂ ≥ 88%" },
			],
		},
		debrief: {
			diagnosis: "V-AV outflow steal — unclamped venous return",
			teaching: [
				"ELSO: before the hyphen is drainage, after is return. V-AV = one V drain, A + V return.",
				"Venous return is against low pressure, so the Y defaults to VV support. Gate-clamp the venous limb to push flow back to the artery.",
				"Do not clamp a limb off. Alfred / ELSO practice: ≥1 L/min each limb, watched with a flow probe.",
			],
			keys: ["Tighten V-return clamp", "Watch both limb flows"],
		},
		preferredActions: ["gate_tighten", "gate_tighten", "vasopressor_up", "vent_recruit"],
		harmfulActions: ["gate_ease", "rpm_down", "wean_trial"],
		guided: g(
			{ prompt: "Upper sat fixed after V-AV but MAP collapsed. Qven 3.5 / Qart 1.1. Why?", choices: ["Membrane failure", "Venous-return steal — no gate clamp", "Need more FdO₂", "Decannulation"], answer: 1 },
			{ prompt: "Which knob restores arterial flow?", choices: ["Only RPM", "Hoffman clamp on the venous return limb", "Sweep", "Hold heparin"], answer: 1 },
			{ prompt: "Minimum flow to leave in each return limb?", choices: ["Zero is fine", "About 1 L/min", "Half of cardiac output", "Whatever looks pink"], answer: 1 },
		),
	},
	{
		id: "ecmo-26",
		title: "Case 26 — Hybrid circuit, uneven split",
		stem: "VV-ECMO for ARDS. Overnight MAP 48, rising lactate, echo D-sign. An arterial return was Y’d off the post-membrane tubing. Total flow 4.3 L; almost all of it still returns to the RA. The new 17-Fr arterial cannula barely registers.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VA",
		config: "vva",
		initial: {
			spo2: 91, spo2Upper: 90, map: 48, hr: 122, ph: 7.24, paco2: 46, lactate: 4.4,
			flow: 4.3, rpm: 3500, fdo2: 1, sweep: 5, deltaP: 15, pven: -40,
			svo2: 62, pp: 8, cvp: 18, hb: 9.6, pfhb: 12, act: 180, nativeCO: 1.6,
			pressors: 1, ino: 0, gateVen: 86,
			vaMode: true, vvaMode: true, rvFail: true, lungFail: true, northSouth: false,
		},
		help: [
			"Adding an arterial limb to VV (V-VA) does not automatically send blood to the aorta.",
			"The artery is higher resistance. Without clamping or downsizing the venous return, flow stays VV.",
			"Pinch the venous return until Qart supports MAP — leave ≥1 L in the venous limb so the lungs stay supported.",
		],
		goals: {
			checks: [
				{ key: "qArt", op: "gte", value: 2.0, label: "Qart ≥ 2.0 L" },
				{ key: "map", op: "gte", value: 62, label: "MAP ≥ 62" },
				{ key: "qVen", op: "gte", value: 1.0, label: "Qven ≥ 1.0 L" },
				{ key: "spo2", op: "gte", value: 88, label: "SpO₂ ≥ 88%" },
			],
		},
		debrief: {
			diagnosis: "V-VA conversion with arterial under-filling",
			teaching: [
				"V-VA = arterial cannula added to VV when the heart fails (often RV in ARDS).",
				"Flow still prefers the venous return. Belliato / Deranged: pair a smaller venous with a larger arterial, or gate-clamp the vein.",
				"Clamping to zero makes pure VA and invites Harlequin if the lungs are still wrecked.",
			],
			keys: ["Gate-clamp venous return", "Inotrope for the RV", "Keep both limbs alive"],
		},
		preferredActions: ["gate_tighten", "gate_tighten", "inotrope_up", "vasopressor_up"],
		harmfulActions: ["gate_ease", "wean_trial"],
		guided: g(
			{ prompt: "VV patient, new arterial Y, MAP still 48, Qart near zero. Why?", choices: ["Pump failure", "Arterial limb is higher resistance — venous return stole the flow", "Need more sweep", "Oxygenator clot"], answer: 1 },
			{ prompt: "How do you send blood to the artery?", choices: ["Only raise RPM", "Tighten the venous-return clamp / raise arterial share", "Proning only", "Stop anticoagulation"], answer: 1 },
			{ prompt: "If you clamp the venous return completely you have created…", choices: ["Better V-VA", "Pure VA — Harlequin risk if lungs are still bad", "VV again", "Central ECMO"], answer: 1 },
		),
	},
	{
		id: "ecmo-27",
		title: "Case 27 — Overnight clamp change",
		stem: "Hybrid circuit, both return limbs balanced last night. Overnight the venous-return gate was tightened. Qven 0.3 L, Qart 4.2 L. Right-hand sat sliding, venous limb dark and sluggish.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VA",
		config: "vav",
		initial: {
			spo2: 92, spo2Upper: 82, map: 74, hr: 96, ph: 7.33, paco2: 39, lactate: 2.0,
			flow: 4.5, rpm: 3500, fdo2: 1, sweep: 4, deltaP: 15, pven: -36,
			svo2: 64, pp: 22, cvp: 11, hb: 10.2, pfhb: 10, act: 188, nativeCO: 3.6,
			pressors: 1, gateVen: 10,
			vaMode: true, vavMode: true, northSouth: true,
		},
		help: [
			"The clamp was over-applied. The venous limb is below the 1 L stasis threshold.",
			"Ease the Hoffman clamp until Qven is at least a litre and upper sat recovers.",
			"Do not add RPM as the first move — you will not open a clamped limb.",
		],
		goals: {
			checks: [
				{ key: "qVen", op: "gte", value: 1.0, label: "Qven ≥ 1.0 L" },
				{ key: "spo2Upper", op: "gte", value: 86, label: "Upper SpO₂ ≥ 86%" },
				{ key: "qArt", op: "gte", value: 1.8, label: "Qart still ≥ 1.8 L" },
			],
		},
		debrief: {
			diagnosis: "Over-clamped V-AV venous return — limb stasis and recurrent Harlequin",
			teaching: [
				"Gate clamps are not binary. Titrate to both numbers: upper sat and MAP.",
				"A nearly occluded limb is a clot factory. Flow probe on each return, every time.",
				"If the heart recovers further, simplify to VV (drop the artery) rather than leaving a dead limb.",
			],
			keys: ["Ease the V-return clamp", "Re-balance both limbs"],
		},
		preferredActions: ["gate_ease", "gate_ease", "gate_ease", "vent_recruit"],
		harmfulActions: ["gate_tighten", "wean_trial"],
		guided: g(
			{ prompt: "Qven 0.3 L after someone tightened the clamp. Main risk?", choices: ["Too much VA support only", "Stasis / thrombosis in that limb plus recurrent upper-body hypoxia", "Oxygenator flood", "Air"], answer: 1 },
			{ prompt: "Immediate action?", choices: ["Tighten more", "Ease the venous-return clamp until Qven ≥ 1 L", "Exchange the oxygenator", "Decannulate"], answer: 1 },
			{ prompt: "RPM versus clamp — which sets the split?", choices: ["RPM splits the Y", "The manual gate clamp on the offshoot", "Sweep", "FdO₂"], answer: 1 },
		),
	},
	{
		id: "ecmo-28",
		title: "Case 28 — Hybrid conversion",
		stem: "Fem-fem VA, native output returning. Right-hand sat 76%, legs pink. The RIJ is prepped and a Y is on the field. No clamp is on the table yet. MAP 76 on modest pressor.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VA",
		initial: {
			spo2: 92, spo2Upper: 76, map: 76, hr: 98, ph: 7.34, paco2: 38, lactate: 2.1,
			flow: 4.1, rpm: 3500, fdo2: 1, sweep: 4, deltaP: 15, pven: -38,
			svo2: 68, pp: 26, cvp: 12, hb: 10, pfhb: 9, act: 185, nativeCO: 3.6,
			pressors: 1,
			vaMode: true, northSouth: true, lungFail: true,
		},
		help: [
			"Differential hypoxia on femoral VA: native LV ejects deoxygenated blood to the head.",
			"Alfred: fix the lung first; V-AV is the reconfiguration when you still need VA support.",
			"After you splice the venous return, flow prefers that low-R limb. Clamp it. Leave ≥1 L each side.",
		],
		goals: {
			checks: [
				{ key: "vavMode", op: "true", label: "Converted to V-AV" },
				{ key: "qArt", op: "gte", value: 2.0, label: "Qart ≥ 2.0 L" },
				{ key: "qVen", op: "gte", value: 1.0, label: "Qven ≥ 1.0 L" },
				{ key: "spo2Upper", op: "gte", value: 88, label: "Upper SpO₂ ≥ 88%" },
			],
		},
		debrief: {
			diagnosis: "North-South syndrome reconfigured to V-AV",
			teaching: [
				"ELSO hyphen: V-AV = one venous drain, arterial + venous return.",
				"The new venous return is against low pressure. Unclamped, it steals the artery and you trade Harlequin for shock.",
				"Hoffman / gate clamp on the venous limb is the split. RPM only sets the total. Flow probe on each limb, ≥1 L/min.",
			],
			keys: ["Recruit the lung", "Convert to V-AV", "Balance the clamp"],
		},
		preferredActions: ["vent_recruit", "vav_config"],
		harmfulActions: ["inotrope_up", "wean_trial", "rpm_down"],
		guided: g(
			{ prompt: "Blue right hand, pink legs on fem-fem VA. You are about to add a RIJ return. What have you created?", choices: ["Still VA", "V-AV — one drain, two returns", "VV-A — extra drainage", "Central ECMO"], answer: 1 },
			{ prompt: "The Y is in. Flow dives into the new venous limb. Next?", choices: ["Max RPM only", "Hoffman clamp on the venous return until both limbs are ≥1 L", "Pull the arterial cannula now", "Hold heparin"], answer: 1 },
			{ prompt: "Who sets the V-AV split — pump or clamp?", choices: ["RPM / pump speed", "Manual gate clamp on the offshoot", "Sweep gas", "The blender"], answer: 1 },
		),
	},
	{
		id: "ecmo-29",
		title: "Case 29 — Dual-lumen position check",
		stem: "31-Fr dual-lumen. Morning echo: jet on the tricuspid. Overnight RPM was chased to 4300. Flow 4.7 L, pre-oxy SvO₂ 86%, Pven −78, pfHb 28, circuit starting to chatter. Patient sat 84%.",
		difficulty: "intermediate",
		durationMin: 6,
		mode: "VV",
		config: "avalon",
		initial: {
			spo2: 84, map: 70, hr: 112, ph: 7.31, paco2: 43, lactate: 2.4,
			flow: 4.7, rpm: 4300, fdo2: 1, sweep: 5, deltaP: 20, pven: -78,
			svo2: 86, pp: 38, cvp: 11, hb: 10, pfhb: 28, act: 188, nativeCO: 5.2,
			vaMode: false, avalon: true, jetOff: false, recirculation: false, malposition: false,
		},
		help: [
			"DLC flow is not unlimited. Past ~4 L, recirculation and shear climb even with a good jet.",
			"High pre-oxy sat plus chatter at high RPM is recirc and suction — not a reason to spin faster.",
			"Ease RPM toward 3.2–3.6k. Add volume if Pven is still ugly. Do not exchange a working membrane.",
		],
		goals: {
			checks: [
				{ key: "rpm", op: "lte", value: 3600, label: "RPM ≤ 3600" },
				{ key: "svo2", op: "lte", value: 75, label: "Pre-oxy SvO₂ falling" },
				{ key: "pven", op: "gte", value: -60, label: "Pven ≥ −60" },
				{ key: "spo2", op: "gte", value: 88, label: "SpO₂ ≥ 88%" },
			],
		},
		debrief: {
			diagnosis: "Avalon over-spun — high-flow recirculation and shear",
			teaching: [
				"Parker CFD 2023: DLC recirc stays low at moderate flow but rises at 6 L even with long insertion.",
				"Avalon Elite drains SVC + IVC and jets at the TV. Max RPM fights the geometry.",
				"Targets: adequate Qeff, quiet Pven, recirc fraction you can live with — not a vanity sat.",
			],
			keys: ["Ease RPM", "Protect Pven", "Leave the jet alone"],
		},
		preferredActions: ["rpm_down", "rpm_down", "rpm_down", "rpm_down", "fluid_bolus"],
		harmfulActions: ["rpm_up", "exchange_oxygenator", "check_cannulas"],
		guided: g(
			{ prompt: "Avalon jet on TV, RPM 4300, pre-oxy 86%, chatter. Mechanism?", choices: ["Membrane failure", "High-flow DLC recirculation / suction", "Need VA conversion", "Tamponade"], answer: 1 },
			{ prompt: "First move?", choices: ["More RPM", "Ease RPM; protect drainage", "Exchange the oxygenator", "Convert to V-AV"], answer: 1 },
			{ prompt: "Why is a dual-lumen more flow-limited than two single-lumen cannulas?", choices: ["The pump is weaker", "Drainage and return share one shaft — recirc and shear rise together", "FdO₂ is capped", "Sweep cannot match"], answer: 1 },
		),
	},
	{
		id: "ecmo-30",
		title: "Case 30 — Hybrid circuit, day 2",
		stem: "VV-ECMO day 4 for viral ARDS. Overnight MAP 46, lactate 4.6, D-sign, cool mottled knees. Arterial sheath is in. The team wants to add an arterial return. The existing 21-Fr IJ return is still wide open.",
		difficulty: "advanced",
		durationMin: 8,
		mode: "VV",
		initial: {
			spo2: 90, map: 46, hr: 124, ph: 7.22, paco2: 48, lactate: 4.6,
			flow: 4.2, rpm: 3500, fdo2: 1, sweep: 5.5, deltaP: 16, pven: -42,
			svo2: 58, pp: 12, cvp: 18, hb: 9.4, pfhb: 11, act: 180, nativeCO: 1.7,
			pressors: 1, ino: 0,
			vaMode: false, rvFail: true, lungFail: true,
		},
		help: [
			"VV does not support the circulation. Adding an arterial Y makes V-VA — still one pump.",
			"The arterial tree is higher resistance. Unclamped, blood stays in the venous return.",
			"Tighten the venous-return Hoffman clamp until Qart restores MAP. Leave ≥1 L of VV so the lungs stay supported.",
		],
		goals: {
			checks: [
				{ key: "vvaMode", op: "true", label: "Converted to V-VA" },
				{ key: "qArt", op: "gte", value: 2.0, label: "Qart ≥ 2.0 L" },
				{ key: "qVen", op: "gte", value: 1.0, label: "Qven ≥ 1.0 L" },
				{ key: "map", op: "gte", value: 62, label: "MAP ≥ 62" },
			],
		},
		debrief: {
			diagnosis: "RV failure on VV converted to V-VA",
			teaching: [
				"ELSO: V-VA is an arterial return added to VV when the heart fails (often RV in ARDS).",
				"Belliato / Deranged: pair a smaller venous with a larger arterial, or gate-clamp the vein. Clamps can hemolyze if you occlude.",
				"Clamping the venous return to zero is just VA — and the lungs are still wrecked, so Harlequin is next.",
			],
			keys: ["Add the arterial Y", "Clamp the venous return", "Inotrope the RV"],
		},
		preferredActions: ["vva_config", "gate_tighten", "gate_tighten", "inotrope_up", "vasopressor_up"],
		harmfulActions: ["wean_trial", "rpm_down", "gate_ease"],
		guided: g(
			{ prompt: "VV patient, crashing MAP, RV down. Configuration you want?", choices: ["More drainage only (VV-V)", "V-VA — add an arterial return to the existing VV", "Pull ECMO", "Just bicarbonate"], answer: 1 },
			{ prompt: "Y is in, Qart is 0.4 L. Why?", choices: ["Pump failure", "Arterial limb is high-R — venous return stole the flow", "Need more sweep", "Oxygenator clot"], answer: 1 },
			{ prompt: "How do you send blood to the artery without killing VV support?", choices: ["Only raise RPM", "Tighten the venous-return clamp; keep ≥1 L in each limb", "Proning only", "Stop anticoagulation"], answer: 1 },
		),
	}
];
const DIFFICULTY_ORDER: Record<SimCase["difficulty"], number> = {
	intro: 0,
	intermediate: 1,
	advanced: 2
};
export function sortedCases() {
	return [...cases].sort((a, b) => {
		const d = DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty];
		return d !== 0 ? d : a.id.localeCompare(b.id);
	});
}
export function getCase(id: string) {
	return cases.find((c) => c.id === id);
}

export function circuitName(caseDef: Pick<SimCase, "mode" | "config">) {
	if (caseDef.config === "avalon") return "Avalon";
	if (caseDef.config === "vav") return "V-AV";
	if (caseDef.config === "vva") return "V-VA";
	return caseDef.mode;
}
