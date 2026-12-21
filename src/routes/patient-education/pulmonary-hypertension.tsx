import { createFileRoute } from "@tanstack/react-router";
import { PulmonaryHypertensionPage } from "@/components/patient-education/PulmonaryHypertensionPage";

export const Route = createFileRoute("/patient-education/pulmonary-hypertension")({
  component: PulmonaryHypertensionPage,
  head: () => ({
    meta: [{ title: "Pulmonary Hypertension · Patient Education" }],
  }),
});
