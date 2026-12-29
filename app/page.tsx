"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileMagnifyingGlass,
  FilmReel,
  Play,
  ShieldCheck,
  VideoCamera,
} from "@phosphor-icons/react";
import { Globe } from "@/components/Globe";
import { useApp } from "@/lib/store";

export default function Landing() {
  const { t, loadSamplePreview } = useApp();
  const router = useRouter();

  const loadSample = () => {
    loadSamplePreview();
    router.push("/studio");
  };


  return (
    <div className="night-sky min-h-[100dvh]">
      {/* ------------------------------------------------------------ hero */}
      <section className="night-sky relative min-h-[min(100dvh,48rem)] overflow-hidden md:min-h-[100dvh]">
        <Globe night />

        <div className="relative mx-auto flex min-h-[min(100dvh,48rem)] max-w-[1400px] items-end px-4 pb-10 sm:px-8 md:min-h-[100dvh] md:items-center md:pb-0">
          <div className="max-w-2xl pt-20 md:pt-0">
            <h1 style={{ animationDelay: "0.05s" }} className="hero-rise text-balance text-[2.9rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-[5.4rem]"
            >
              {t("heroTitle")}
            </h1>
            <p style={{ animationDelay: "0.16s" }} className="hero-rise mt-6 max-w-md text-[18px] leading-relaxed text-dim">
              {t("heroBody")}
            </p>
            <div style={{ animationDelay: "0.27s" }} className="hero-rise mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/studio"
                className="group flex items-center gap-2 rounded-full bg-accent px-6 py-3.5 text-[15px] font-semibold text-white shadow-[0_8px_32px_var(--accent-glow)] transition-all hover:brightness-110 active:scale-[0.98]"
              >
                {t("openStudio")}
              </Link>
              <button
                type="button"
                onClick={loadSample}
                className="flex items-center gap-2 rounded-full border border-line-strong bg-[var(--scrim)] px-6 py-3.5 text-[15px] font-medium backdrop-blur-xl transition-colors hover:border-strong hover:bg-elev active:scale-[0.98]"
              >
                <Play size={15} weight="fill" className="text-accent" />
                {t("loadSample")}
              </button>
            </div>
            <p style={{ animationDelay: "0.38s" }} className="hero-rise mt-7 flex max-w-md items-start gap-2 text-[14px] leading-snug text-dim">
              <ShieldCheck size={18} className="shrink-0 text-ok" weight="fill" />
              {t("privacyNote")}
            </p>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- features */}
      <section className="mx-auto max-w-[1400px] px-4 py-24 sm:px-8 md:py-36">
        <div className="grid gap-4 md:grid-cols-12">
          <FeatureCard
            className="md:col-span-7"
            icon={<FilmReel size={22} weight="duotone" />}
            title={t("featCameraTitle")}
            body={t("featCameraBody")}
          />
          <FeatureCard
            className="md:col-span-5"
            icon={<FileMagnifyingGlass size={22} weight="duotone" />}
            title={t("featParseTitle")}
            body={t("featParseBody")}
          />
          <FeatureCard
            className="md:col-span-5"
            icon={<ShieldCheck size={22} weight="duotone" />}
            title={t("privacyTitle")}
            body={t("privacyBody2")}
          />
          <FeatureCard
            className="md:col-span-7"
            icon={<VideoCamera size={22} weight="duotone" />}
            title={t("featVideoTitle")}
            body={t("featVideoBody")}
          />
        </div>
      </section>

      {/* ------------------------------------------------------- final CTA */}
      <section className="hairline-t">
        <div className="mx-auto flex max-w-[1400px] flex-col items-center px-4 py-24 text-center sm:px-8 md:py-32">
          <h2 className="max-w-3xl text-balance text-4xl font-semibold tracking-[-0.04em] sm:text-6xl">
            {t("tagline")}
          </h2>
          <Link
            href="/studio"
            className="mt-8 flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-[15px] font-semibold text-white shadow-[0_8px_32px_var(--accent-glow)] transition-all hover:brightness-110 active:scale-[0.98]"
          >
            {t("openStudio")}
          </Link>
          <p className="mt-5 text-[15px] text-dim">{t("landingLibraryHint")}</p>
        </div>
      </section>

      <footer className="hairline-t">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-[14px] text-dim sm:px-8">
          <span>Roamline</span>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="transition-colors hover:text-ink">
              Privacy
            </Link>
            <span>© OpenStreetMap contributors · © CARTO</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  className,
  icon,
  title,
  body,
}: {
  className?: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <article
      className={`panel p-7 sm:p-10 ${className ?? ""}`}
    >
      <div className="relative">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
          {icon}
        </div>
        <h3 className="mt-6 text-2xl font-semibold tracking-[-0.03em]">{title}</h3>
        <p className="mt-3 max-w-md text-[17px] leading-relaxed text-dim">{body}</p>
      </div>
    </article>
  );
}
