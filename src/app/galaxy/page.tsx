import type { Metadata } from "next";
import { GalaxyWorld } from "@/components/GalaxyWorld";
import { GALAXY_PROJECTS } from "@/lib/server/galaxyCatalog";

export const metadata: Metadata = {
  title: "Ops World: Galaksi",
  description: "Projelerin güneş sistemi, servislerin gezegen olduğu izleme dünyası.",
};

export default function GalaxyPage() {
  return <GalaxyWorld projects={GALAXY_PROJECTS} />;
}
