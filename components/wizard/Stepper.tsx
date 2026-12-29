"use client";

import { motion, useReducedMotion } from "motion/react";
import { Check } from "@phosphor-icons/react";
import { useApp, type WizardStep } from "@/lib/store";

export function Stepper() {
  const { step, setStep, data, t } = useApp();
  const reducedMotion = useReducedMotion();
  const steps = [t("stepUpload"), t("stepConfigure"), t("stepPreview"), t("stepGenerate")];

  return (
    <nav aria-label="Progress" className="mx-auto w-full max-w-4xl">
      <ol className="grid grid-cols-4 border-b border-line">
        {steps.map((label, i) => {
        const state = i < step ? "done" : i === step ? "active" : "todo";
        const reachable = i === 0 || (data != null && i <= step + 1 && i !== 3) || (data != null && i < step);
        return (
          <li key={label} className="relative min-w-0">
            <button
              type="button"
              disabled={!reachable || i === step}
              onClick={() => reachable && setStep(i as WizardStep)}
              aria-current={state === "active" ? "step" : undefined}
              className="group flex min-h-14 w-full flex-col items-center justify-center gap-1.5 rounded-t-lg px-0.5 pb-3 pt-2 transition-colors enabled:hover:bg-elev disabled:cursor-default sm:flex-row sm:gap-2"
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                  state === "done"
                    ? "border-transparent bg-[var(--studio-action)] text-white"
                    : state === "active"
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-elev text-dim"
                }`}
              >
                {state === "done" ? <Check size={13} weight="bold" /> : i + 1}
              </span>
              <span
                className={`text-center text-xs leading-tight [overflow-wrap:anywhere] ${
                  state === "active" ? "font-semibold text-ink" : "font-medium text-dim"
                }`}
              >
                {label}
              </span>
            </button>
            <motion.span
              aria-hidden="true"
              className={`absolute inset-x-0 bottom-0 h-0.5 origin-left ${state === "active" ? "bg-accent" : "bg-accent/35"}`}
              initial={false}
              animate={{ scaleX: i <= step ? 1 : 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.22, ease: "easeOut" }}
            />
          </li>
        );
        })}
      </ol>
    </nav>
  );
}
