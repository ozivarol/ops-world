import { useState } from "react";
import { severityOf, STATUS_UI } from "@/lib/health";
import { matchesSearch } from "@/lib/search";
import { CAMPUS, type Place } from "@/lib/worldState";
import type { ProjectSummary } from "@/types/catalog";
import type { HealthStatus, HealthSummary } from "@/types/metrics";
import styles from "./Hud.module.css";

interface HudProps {
  projects: ProjectSummary[];
  state: { place: Place; target: Place | null };
  healthById: Map<string, HealthSummary>;
  statusByProject: Map<string, HealthStatus | null>;
  healthError: string | null;
  /** Name of the outermost view in the breadcrumb. */
  homeLabel?: string;
  /** What to do inside a project. */
  projectHint?: string;
  /** Given when every method can be visited on its own; a service then gets a dock as well. */
  methodHealthById?: Map<string, HealthSummary>;
  onGoTo: (place: Place) => void;
}

/** Longer lists get a search box. */
const SEARCHABLE_ITEMS = 8;

interface DockItem {
  id: string;
  label: string;
  detail?: string;
  place: Place;
  status: HealthStatus | null | undefined;
  /** Only listed when it matches a search. */
  searchOnly?: boolean;
}

interface DockContent {
  title: string;
  hint?: string;
  searchLabel: string;
  items: DockItem[];
}

/** Breadcrumb and a dock that mirrors what can be clicked in the world (also the keyboard route). */
export function Hud({
  projects,
  state,
  healthById,
  statusByProject,
  healthError,
  homeLabel = "Kampüs",
  projectHint = "Ekranını açmak için bir server'a tıkla",
  methodHealthById,
  onGoTo,
}: HudProps) {
  const { place, target } = state;
  const project = projects.find((p) => p.id === place.roomId);
  const service = project?.services.find((s) => s.id === place.serviceId);

  const serviceItems = (owner: ProjectSummary): DockItem[] =>
    owner.services.map(({ id, name }) => ({
      id,
      label: name,
      status: healthById.get(id)?.status,
      place: { ...CAMPUS, roomId: owner.id, serviceId: id },
    }));

  const dockContent = (): DockContent | null => {
    if (service) {
      if (!methodHealthById || place.methodId) return null;
      return {
        title: "Methodlar",
        hint: "Grafiğini görmek için bir server'a tıkla",
        searchLabel: `${service.methods.length} method'da ara`,
        items: service.methods.map(({ id, verb, path }) => ({
          id,
          label: `${verb} ${path}`,
          status: methodHealthById.get(id)?.status,
          place: { ...place, methodId: id },
        })),
      };
    }
    if (project) {
      return {
        title: "Servisler",
        hint: projectHint,
        searchLabel: `${project.services.length} serviste ara`,
        items: serviceItems(project),
      };
    }
    const services = projects.flatMap((p) =>
      serviceItems(p).map((item) => ({ ...item, detail: p.name, searchOnly: true })),
    );
    const own = projects.map((p) => ({
      id: p.id,
      label: p.name,
      status: statusByProject.get(p.id),
      place: { ...CAMPUS, roomId: p.id },
    }));
    return { title: "Projeler", searchLabel: "Proje veya servis ara", items: [...own, ...services] };
  };
  const dock = dockContent();

  return (
    <>
      <nav className={styles.trail} aria-label="Konum">
        <button type="button" disabled={!project && !target} onClick={() => onGoTo(CAMPUS)}>
          {homeLabel}
        </button>
        {project && (
          <button type="button" disabled={!service} onClick={() => onGoTo({ ...CAMPUS, roomId: project.id })}>
            {project.name}
          </button>
        )}
        {service && <span aria-current="location">{service.name}</span>}
      </nav>

      {healthError && (
        <p className={styles.error} role="alert">
          Servis durumları alınamadı: {healthError}
        </p>
      )}

      {/* The key gives every place an empty search to start with. */}
      {dock && <Dock key={`${place.roomId}:${place.serviceId}`} {...dock} onGoTo={onGoTo} />}
    </>
  );
}

function Dock({ title, hint, searchLabel, items, onGoTo }: DockContent & Pick<HudProps, "onGoTo">) {
  const [query, setQuery] = useState("");
  const searchable = items.length > SEARCHABLE_ITEMS;
  const searching = query.trim() !== "";
  const shown = items.filter((item) => (searching || !item.searchOnly) && matchesSearch(item.label, query));
  // Trouble first; the sort is stable, so the rest keeps its order.
  if (searchable) shown.sort((a, b) => severityOf(b.status) - severityOf(a.status));

  return (
    <section className={styles.dock} aria-label={title}>
      {hint && <p>{hint}</p>}
      {searchable && (
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchLabel}
          aria-label={searchLabel}
        />
      )}
      {shown.length === 0 && <p>Aramana uyan sonuç yok.</p>}
      <ul>
        {shown.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                onGoTo(item.place);
              }}
            >
              {item.status && (
                <i
                  role="img"
                  aria-label={STATUS_UI[item.status].label}
                  style={{ background: STATUS_UI[item.status].color }}
                >
                  {STATUS_UI[item.status].icon}
                </i>
              )}
              {item.label}
              {item.detail && <small>{item.detail}</small>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
