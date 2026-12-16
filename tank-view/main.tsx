// codopus.ai: a player's tank as a visitor sees it, drawn by the app's own tank scene (its water, decorations, cove,
// Codopus and fish), so the public tank looks and moves as it does in Codopus. Built into site/tank-view/ by build.sh
// from the app's source; the site loads it only when a tank is opened. It reads nothing itself: it is given the answer
// of tank_public(p_name) and draws it. A visitor looks and changes nothing: no moments, no food in hand, no sound.
import "@design/tokens.css";
import "./tank-view.css";

import { type PointerEvent, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";

import {
  STAGES,
  type SpeciesId,
  TANK_SIZES,
  type TankSize,
  badges,
  breeding,
  fishArt,
  speciesInfo,
  uiAll,
} from "@tank/art";
import { fishBounds, lookOf } from "@tank/art/fishLooks";
import { TANK_GEOMETRY } from "@tank/art/geometry";
import { type StageNo, decorArtOf, stageOf } from "@tank/model";
import { CodopusLayer } from "@tank/scene/CodopusLayer";
import { type Box, type EggView, type FishView, SCENE_H, SCENE_W, type SceneWorld, sceneBus } from "@tank/scene/contract";
import { CoveLayer } from "@tank/scene/CoveLayer";
import { useCropMove } from "@tank/scene/crop";
import { DecorLayer } from "@tank/scene/DecorLayer";
import { FishLayer } from "@tank/scene/FishLayer";
import { WaterBack, WaterFront } from "@tank/scene/Water";

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) ? v : or);
const isSpecies = (id: string): id is SpeciesId => Object.hasOwn(speciesInfo, id);
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"] as const;
type Rarity = (typeof RARITIES)[number];
const rarityOf = (v: unknown): Rarity => (RARITIES.includes(v as Rarity) ? (v as Rarity) : "common");

/** The stage by its name when the server sends one we know, else by the level. */
const stageNoOf = (stage: unknown, level: number): StageNo => {
  const named = STAGES.find((s) => s.name.toLowerCase() === String(stage ?? "").toLowerCase());
  return (named ? named.stage : stageOf(level)) as StageNo;
};

export interface Visit {
  readonly name: string;
  readonly level: number;
  readonly stage: StageNo;
  readonly stageName: string;
  readonly world: SceneWorld;
}

/** tank_public's answer, read leniently, as the scene's world; null when there is no tank to show. Tanks drawn at once on
 * one page (the board's cards) each number their fish and eggs from their own `ids`, as the scene's parts share one bus. */
export function visitOf(answer: unknown, now = Date.now(), ids = 0): Visit | null {
  if (!answer || typeof answer !== "object") return null;
  const t = obj(answer);
  const size = text(t.tank);
  const tank: TankSize = size && (TANK_SIZES as readonly string[]).includes(size) ? (size as TankSize) : "small";
  const level = Math.max(1, Math.floor(num(t.level, 1)));
  const stage = stageNoOf(t.stage, level);
  const night = t.night === true;
  const levelUpAt = text(t.level_up_at) ? Date.parse(t.level_up_at as string) || null : null;
  const wearing = obj(t.wearing);
  const fish = list(t.fish).flatMap((raw, i): FishView[] => {
    const f = obj(raw);
    const species = text(f.species);
    if (!species || !isSpecies(species)) return [];
    const info = speciesInfo[species];
    const grown = f.grown === true;
    return [
      {
        id: ids + i + 1,
        species,
        rarity: info.rarity,
        secret: info.secret,
        golden: f.golden === true && !info.secret,
        grown,
        growth: grown ? 1 : Math.min(1, Math.max(0, num(f.growth, 0))),
        hungry: f.hungry === true,
        pairId: null,
      },
    ];
  });
  const decorAt: Record<string, { x: number; depth: number }> = {};
  for (const [id, at] of Object.entries(obj(t.decor_at))) {
    const p = obj(at);
    const x = num(p.x, Number.NaN);
    const depth = num(p.depth, Number.NaN);
    if (Number.isFinite(x) && Number.isFinite(depth))
      decorAt[id] = { x: Math.min(1, Math.max(0, x)), depth: Math.min(1, Math.max(0, depth)) };
  }
  const c = t.cove && typeof t.cove === "object" ? obj(t.cove) : null;
  // The cove is drawn as the owner sees it, with its eggs; which fish are paired is not public, so they swim with the rest.
  const cove =
    c && c.fits !== false
      ? {
          size: c.size === "big" ? ("big" as const) : ("small" as const),
          pairs: [],
          eggs: list(c.eggs).map(
            (raw, i): EggView => ({
              id: ids + 500 + i,
              pairId: null,
              rarity: rarityOf(obj(raw).rarity),
              golden: obj(raw).golden === true,
              laidAt: now - 3_600_000,
              readyAt: now + 3_600_000,
              ready: false,
            }),
          ),
        }
      : null;
  return {
    name: text(t.name) ?? "",
    level,
    stage,
    stageName: STAGES[stage - 1]!.name,
    world: {
      tank,
      night,
      fish,
      decor: list(t.decorations)
        .map(text)
        .filter((id): id is string => id !== null)
        .map((id) => decorArtOf(id, night, levelUpAt, now)),
      decorAt,
      cove,
      codopus: {
        pose: stage === 1 ? "hatchling" : "idle",
        stage,
        wearing: {
          hat: text(wearing.hat),
          glasses: text(wearing.glasses),
          neck: text(wearing.neck),
          held: text(wearing.held),
          effect: text(wearing.effect),
        },
      },
      levelUpAt,
      hatchDay: t.hatch_day === true,
    },
  };
}

/** What the header beside the tank shows: counts, the rarest fish and the golden ones, with the app's own art. */
export function factsOf(visit: Visit) {
  const fish = visit.world.fish;
  const rank = (f: FishView) => RARITIES.indexOf(f.rarity) * 2 + (f.secret ? 1 : 0);
  const rarest = fish.length ? fish.reduce((a, b) => (rank(b) > rank(a) ? b : a)) : null;
  const golden = fish.filter((f) => f.golden).length;
  return {
    fish: fish.length,
    golden,
    decor: visit.world.decor.length,
    eggs: visit.world.cove?.eggs.length ?? 0,
    cove: visit.world.cove?.size ?? null,
    hatchDay: visit.world.hatchDay,
    rarest: rarest && {
      name: speciesInfo[rarest.species].name,
      rarity: rarest.rarity,
      secret: rarest.secret,
      art: fishArt[rarest.species][lookOf(rarest)],
      bounds: fishBounds(rarest.species, lookOf(rarest)).join(" "),
      file: fishArt[rarest.species].file,
    },
    art: {
      badge: badges[visit.stage],
      fish: uiAll.icon_tab_fish!,
      decor: uiAll.icon_tab_decor!,
      tanks: uiAll.icon_tab_tanks!,
      golden: uiAll.icon_golden!,
      egg: breeding.egg_state_laid,
      rarity: {
        common: uiAll.rarity_common!,
        uncommon: uiAll.rarity_uncommon!,
        rare: uiAll.rarity_rare!,
        epic: uiAll.rarity_epic!,
        legendary: uiAll.rarity_legendary!,
        secret: uiAll.rarity_secret!,
      } as Record<Rarity | "secret", string>,
    },
  };
}

/** Every tank shows in one shape, the small tank's, as in the app: the view grows about its middle to that shape. */
const SHAPE = 728 / 434;
function inShape(view: Box): Box {
  let { w, h } = view;
  if (w / h < SHAPE) w = Math.min(SCENE_W, h * SHAPE);
  else h = Math.min(SCENE_H, w / SHAPE);
  if (w / h < SHAPE) h = w / SHAPE;
  else w = h * SHAPE;
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  return { x: clamp(view.x + view.w / 2 - w / 2, SCENE_W - w), y: clamp(view.y + view.h / 2 - h / 2, SCENE_H - h), w, h };
}

const motionQuery = () => window.matchMedia("(prefers-reduced-motion: reduce)");
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (on) => {
      const q = motionQuery();
      q.addEventListener("change", on);
      return () => q.removeEventListener("change", on);
    },
    () => motionQuery().matches,
    () => false,
  );
}

/** A tap on the glass: the fish near it dart away (no sound on the website). */
function poke(e: PointerEvent<HTMLDivElement>) {
  if (e.button !== 0) return;
  const stage = e.currentTarget.querySelector(".tk-stage")?.getBoundingClientRect();
  if (!stage || stage.width === 0) return;
  sceneBus.poke({
    x: ((e.clientX - stage.left) / stage.width) * SCENE_W,
    y: ((e.clientY - stage.top) / stage.height) * SCENE_H,
  });
}

function PublicTank(props: { readonly visit: Visit; readonly label: string }) {
  const { world } = props.visit;
  const geometry = TANK_GEOMETRY[world.tank];
  const reducedMotion = useReducedMotion();
  const part = { world, geometry, moments: [], reducedMotion };
  const view = inShape(geometry.view);
  const stage = useCropMove(view, reducedMotion);
  return (
    <div
      className="tk-scene tk-crop tv-scene"
      role="img"
      aria-label={props.label}
      onPointerDown={poke}
      onDragStart={(e) => e.preventDefault()}
    >
      <div
        ref={stage}
        className="tk-stage"
        style={{
          left: `${(-view.x / view.w) * 100}%`,
          top: `${(-view.y / view.h) * 100}%`,
          width: `${(SCENE_W / view.w) * 100}%`,
          height: `${(SCENE_H / view.h) * 100}%`,
        }}
      >
        <WaterBack {...part} />
        <DecorLayer {...part} />
        <CoveLayer {...part} />
        <CodopusLayer {...part} />
        <FishLayer {...part} />
        <WaterFront {...part} />
      </div>
    </div>
  );
}

/** Draws the visit into `el` (it fills the element's width); returns a function that takes it down. */
export function mount(el: HTMLElement, visit: Visit, label: string): () => void {
  const root = createRoot(el);
  root.render(<PublicTank visit={visit} label={label} />);
  return () => {
    root.unmount();
    for (const f of visit.world.fish) sceneBus.forgetFish(f.id);
  };
}

const api = { visitOf, factsOf, mount };
(window as unknown as { CodopusTankView?: typeof api }).CodopusTankView = api;
