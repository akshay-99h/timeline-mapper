"use client";

// The 4-step studio wizard.

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { Stepper } from "@/components/wizard/Stepper";
import { UploadStep } from "@/components/wizard/UploadStep";
import { ConfigureStep } from "@/components/wizard/ConfigureStep";
import { PreviewStep } from "@/components/wizard/PreviewStep";
import { GenerateStep } from "@/components/wizard/GenerateStep";
import { useApp, type WizardStep } from "@/lib/store";

export default function StudioPage() {
  const { step, setStep, data, t, loadSamplePreview } = useApp();
  const reduce = useReducedMotion();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("sample")) loadSamplePreview();
  }, [loadSamplePreview]);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select, button, a, [role='slider']"))
      ) return;
      if (e.key === " " && step === 2) {
        e.preventDefault();
        window.dispatchEvent(new Event("roamline:toggleplay"));
      } else if (e.key === "ArrowRight" && data && step < 3) {
        setStep((step + 1) as WizardStep);
      } else if (e.key === "ArrowLeft" && step > 0) {
        setStep((step - 1) as WizardStep);
      } else if ((e.key === "g" || e.key === "G") && data) {
        setStep(3);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, data, setStep]);

  const steps = [
    <UploadStep key="upload" />,
    <ConfigureStep key="configure" />,
    <PreviewStep key="preview" />,
    <GenerateStep key="generate" />,
  ];

  return (
    <div className="mx-auto min-h-[100dvh] max-w-[1180px] px-4 pb-12 pt-20 sm:px-8 sm:pt-24">
      <Stepper />
      <div className={step === 2 ? "mt-5 sm:mt-7" : "mt-6 sm:mt-9"}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: reduce ? 0 : 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            {steps[step]}
          </motion.div>
        </AnimatePresence>
      </div>

      {data && step < 3 && (
        <nav aria-label={t("studioActions")} className="mt-8 flex justify-center">
          <div className="flex w-full max-w-xl flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as WizardStep)}
                className="flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-medium text-dim transition-colors hover:bg-elev hover:text-ink"
              >
                <ArrowLeft size={14} />
                {t("back")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setStep((step + 1) as WizardStep)}
              className="flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--studio-action)] px-5 text-sm font-semibold text-white transition-colors hover:brightness-110"
            >
              {step === 2 ? t("generate") : t("continue")}
              <ArrowRight size={14} weight="bold" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
