import { CAMPUS, type Place } from "./worldState";

/** `place` uses the same levels as the rooms: galaxy -> system (project) -> inside a planet (service) -> server (method). */
export interface GalaxyState {
  place: Place;
  /** Where the ship is flying, or the developer is running, to; null at rest. */
  target: Place | null;
}

export const INITIAL_GALAXY_STATE: GalaxyState = { place: CAMPUS, target: null };

export type GalaxyAction = { type: "go"; to: Place } | { type: "arrived"; target: Place };

export function galaxyReducer(state: GalaxyState, action: GalaxyAction): GalaxyState {
  if (action.type === "arrived") {
    // A newer destination may have replaced this one mid-flight.
    return state.target === action.target ? { place: action.target, target: null } : state;
  }
  const { to } = action;
  const sameSystem = to.roomId === state.place.roomId;
  const samePlanet = sameSystem && to.serviceId === state.place.serviceId;
  // From the middle of the planet the developer first runs to the server; its screen opens on arrival.
  // With a screen already open the next one shows at once, and the developer catches up.
  if (samePlanet && to.methodId && !state.place.methodId) return { place: state.place, target: to };
  // Looking at something from further away needs no flight.
  if (to.roomId === null || samePlanet || (sameSystem && to.serviceId === null)) return { place: to, target: null };
  return { place: { ...CAMPUS, roomId: sameSystem ? to.roomId : null }, target: to };
}

/** Running to a server inside the planet, as opposed to flying to a planet or system. */
export const isInsidePlanet = ({ place, target }: GalaxyState) =>
  place.serviceId !== null && (!target || target.serviceId === place.serviceId);
