import { createFileRoute } from "@tanstack/react-router";
import { DyspneaHyperinflationPage } from "@/components/patient-education/DyspneaHyperinflationPage";

export const Route = createFileRoute("/patient-education/dyspnea-hyperinflation")({
  component: DyspneaHyperinflationPage,
  head: () => ({
    meta: [{ title: "Dyspnea & Pulmonary Hyperinflation · Patient Education" }],
  }),
});
