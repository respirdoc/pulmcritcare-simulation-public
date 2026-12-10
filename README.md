# PulmCritCare Simulation

Physician-built bedside and ICU teaching simulators by Matthew Tucker, DO, pulmonary and critical care, a companion to [pulmcritcare.com](https://www.pulmcritcare.com).

Built by Matthew Tucker, DO, with Grok.

**Live:** [https://pulmcritcare-simulation.vercel.app](https://pulmcritcare-simulation.vercel.app)

## Simulators

Four labs, each with a case library, a principles page, and a live console:

- **ECMO** — VV, VA, Avalon dual-lumen, and hybrid V-AV / V-VA circuits, with drainage, recirculation, and membrane failure.
- **Impella** — AIC console for CP, 5.5, RP, and ECMELLA, including placement, suction, purge, and waveforms.
- **RHC** — Swan-Ganz tracings, shock profiles, CPO and PAPi, and catheter pitfalls.
- **Ventilator** — Servo-style VC, PC, and PS/CPAP, with scalars, loops, and bedside interventions.

## Tech

React 19, TypeScript, Vite, TanStack Start, Tailwind CSS, and Postgres (with a local PGLite fallback when no database is configured).

## Local development

```bash
npm install
npm run dev
npm run build
```

## Disclaimer

These simulators are for education. They are not a medical device and are not for clinical decision-making.

## License

This project is released under the [MIT License](LICENSE).
