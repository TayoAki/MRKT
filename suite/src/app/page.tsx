import "@/components/site/site.css";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Hero } from "@/components/site/Hero";
import { Statement } from "@/components/site/Statement";
import { TrustStrip } from "@/components/site/TrustStrip";
import { ModulesBento } from "@/components/site/ModulesBento";
import { PullQuote } from "@/components/site/PullQuote";
import { OneRecord } from "@/components/site/OneRecord";
import { Workflows } from "@/components/site/Workflows";
import { Agents } from "@/components/site/Agents";
import { Integrations } from "@/components/site/Integrations";
import { OpenSource } from "@/components/site/OpenSource";
import { Pricing } from "@/components/site/Pricing";
import { FinalCta } from "@/components/site/FinalCta";
import { SiteFooter } from "@/components/site/SiteFooter";

/** Marketing homepage (SITE_SPEC 6.0–6.14), sections in page order. */
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Statement />
        <TrustStrip />
        <ModulesBento />
        <PullQuote />
        <OneRecord />
        <Workflows />
        <Agents />
        <Integrations />
        <OpenSource />
        <Pricing />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
