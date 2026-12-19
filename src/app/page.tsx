import { OpsWorld } from "@/components/OpsWorld";
import { PROJECTS } from "@/lib/server/catalog";

export default function Home() {
  return <OpsWorld projects={PROJECTS} />;
}
