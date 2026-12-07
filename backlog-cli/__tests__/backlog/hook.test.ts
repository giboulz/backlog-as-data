import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import {
  planTransitions,
  type HookTicket,
} from "@/lib/backlog/hook";
import { runBacklogHook, runBacklogCommand } from "@/lib/backlog/cli";
import { parseTicketFile } from "@/lib/backlog/ticket-frontmatter";

// BLG-20 — `mature` refuse un corps scaffoldé : on remplace chaque
// ligne-placeholder avant de maturer. Aucune assertion retirée.
const fillPlaceholders = async (root: string, id: string) => {
  const f = path.join(root, "specs", `${id.toLowerCase()}.md`);
  const raw = await readFile(f, "utf8");
  await writeFile(f, raw.replace(/^[ \t]*_\(à remplir\)_[ \t]*$/gm, "Rédigé."), "utf8");
};

// INFRA-11 — Cœur pur `planTransitions` (K1-K6) + intégration `runBacklogHook` (K7).

const t = (id: string, status: HookTicket["status"]): HookTicket => ({ id, status });

describe("planTransitions (cœur pur)", () => {
  // K1 — start id sur un ticket todo → todo → wip.
  it("K1 — start sur un todo planifie todo → wip", () => {
    const tickets = [t("INFRA-11", "todo"), t("INFRA-09", "shipped")];
    expect(planTransitions("start", { tickets, id: "INFRA-11" })).toEqual([
      { id: "INFRA-11", from: "todo", to: "wip" },
    ]);
  });

  // K2 — start id sur un ticket non-todo (ex. wip) → [] (skip).
  it("K2 — start sur un non-todo ne planifie rien", () => {
    const tickets = [t("INFRA-11", "wip")];
    expect(planTransitions("start", { tickets, id: "INFRA-11" })).toEqual([]);
  });

  // K3 — merge : un wip ∈ mainIds → merged ; un wip hors mainIds → inchangé.
  it("K3 — merge ne promeut que les wip présents dans mainIds", () => {
    const tickets = [t("INFRA-11", "wip"), t("INFRA-12", "wip"), t("INFRA-09", "todo")];
    expect(
      planTransitions("merge", { tickets, mainIds: ["INFRA-11", "INFRA-09"] }),
    ).toEqual([{ id: "INFRA-11", from: "wip", to: "merged" }]);
  });

  // K4 — ship : tout merged → shipped ; les autres statuts inchangés.
  it("K4 — ship promeut tous les merged", () => {
    const tickets = [
      t("INFRA-11", "merged"),
      t("INFRA-12", "merged"),
      t("INFRA-09", "todo"),
      t("INFRA-08", "shipped"),
    ];
    expect(planTransitions("ship", { tickets })).toEqual([
      { id: "INFRA-11", from: "merged", to: "shipped" },
      { id: "INFRA-12", from: "merged", to: "shipped" },
    ]);
  });

  // BLG-16 K8 — ship borné : seuls les merged ∈ uptoIds.
  it("K8 — ship avec uptoIds ne promeut que les merged listés", () => {
    const tickets = [t("A-01", "merged"), t("A-02", "merged"), t("A-03", "todo")];
    expect(planTransitions("ship", { tickets, uptoIds: ["A-01"] })).toEqual([
      { id: "A-01", from: "merged", to: "shipped" },
    ]);
  });

  // BLG-16 K9 — un tableau vide n'est pas « absent ».
  it("K9 — ship avec uptoIds vide ne promeut rien", () => {
    const tickets = [t("A-01", "merged"), t("A-02", "merged")];
    expect(planTransitions("ship", { tickets, uptoIds: [] })).toEqual([]);
  });

  // BLG-16 K10 — un id listé mais todo/shipped reste inchangé.
  it("K10 — ship avec uptoIds ignore les ids todo ou shipped", () => {
    const tickets = [t("A-01", "todo"), t("A-02", "shipped"), t("A-03", "merged")];
    expect(
      planTransitions("ship", { tickets, uptoIds: ["A-01", "A-02", "A-03"] }),
    ).toEqual([{ id: "A-03", from: "merged", to: "shipped" }]);
  });

  // K5 — no-op legacy : un id absent de tickets → aucune transition, pas d'erreur.
  it("K5 — un id absent ne produit aucune transition (legacy no-op)", () => {
    const tickets = [t("INFRA-11", "todo")];
    // start sur un id inconnu
    expect(planTransitions("start", { tickets, id: "LEGACY-99" })).toEqual([]);
    // merge avec un mainId qui ne matche aucun ticket
    expect(planTransitions("merge", { tickets, mainIds: ["LEGACY-99"] })).toEqual([]);
  });

  // K6 — idempotence : re-jouer le même event sur l'état résultant → [].
  it("K6 — re-jouer l'event sur l'état déjà transité ne planifie rien", () => {
    // start : après todo → wip, re-start sur wip → []
    const afterStart = [t("INFRA-11", "wip")];
    expect(planTransitions("start", { tickets: afterStart, id: "INFRA-11" })).toEqual([]);
    // merge : après wip → merged, re-merge sur merged → []
    const afterMerge = [t("INFRA-11", "merged")];
    expect(
      planTransitions("merge", { tickets: afterMerge, mainIds: ["INFRA-11"] }),
    ).toEqual([]);
    // ship : après merged → shipped, re-ship sur shipped → []
    const afterShip = [t("INFRA-11", "shipped")];
    expect(planTransitions("ship", { tickets: afterShip })).toEqual([]);
  });
});

describe("runBacklogHook (intégration CLI)", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "backlog-hook-"));
    await mkdir(path.join(root, "specs"), { recursive: true });
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  // K7 — ship applique réellement merged → shipped via le CLI et régénère backlog.json.
  it("K7 — runBacklogHook ship applique merged → shipped", async () => {
    await runBacklogCommand(["new", "INFRA-77", "--epic", "backlog-as-data"], { root });
    await fillPlaceholders(root, "INFRA-77");
    await runBacklogCommand(
      [
        "mature",
        "INFRA-77",
        "--model",
        "opus",
        "--effort",
        "think",
        "--review",
        "light",
        "--date",
        "2026-06-08",
      ],
      { root },
    );
    await runBacklogCommand(["set", "INFRA-77", "status=merged"], { root });

    const res = await runBacklogHook("ship", { root });

    expect(res.warnings).toEqual([]);
    expect(res.applied).toEqual([{ id: "INFRA-77", from: "merged", to: "shipped" }]);

    const fm = parseTicketFile(
      await readFile(path.join(root, "specs", "infra-77.md"), "utf8"),
    ).frontmatter;
    expect(fm.status).toBe("shipped");

    const snap = JSON.parse(await readFile(path.join(root, "backlog.json"), "utf8"));
    expect(
      snap.tickets.find((x: { id: string }) => x.id === "INFRA-77").status,
    ).toBe("shipped");
  });

  // K7b — événement sur un id présent mais pas dans le bon statut → warn ciblé, aucune mutation.
  it("K7b — start sur un ticket pas-todo n'applique rien et warn", async () => {
    await runBacklogCommand(["new", "INFRA-77", "--epic", "e"], { root }); // maturing

    const res = await runBacklogHook("start", { root, id: "INFRA-77" });

    expect(res.applied).toEqual([]);
    expect(res.warnings.join(" ")).toMatch(/INFRA-77/);
    const fm = parseTicketFile(
      await readFile(path.join(root, "specs", "infra-77.md"), "utf8"),
    ).frontmatter;
    expect(fm.status).toBe("maturing");
  });
});

// BLG-16 — `hook ship --upto <ref>` : dépôt git réel, A-01 mergé avant X, A-02 après.
describe("backlog CLI — hook ship --upto (BLG-16)", () => {
  let root: string;
  let X: string;
  const git = (args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const statusOf = async (id: string) =>
    parseTicketFile(
      await readFile(path.join(root, "specs", `${id.toLowerCase()}.md`), "utf8"),
    ).frontmatter.status;

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "backlog-ship-upto-"));
    await mkdir(path.join(root, "specs"), { recursive: true });
    for (const id of ["A-01", "A-02"]) {
      await runBacklogCommand(["new", id, "--epic", "e"], { root });
      await fillPlaceholders(root, id);
      await runBacklogCommand(
        ["mature", id, "--model", "opus", "--effort", "think", "--review", "light", "--date", "2026-06-08"],
        { root },
      );
      await runBacklogCommand(["set", id, "status=merged"], { root });
    }
    git(["init", "-b", "main"]);
    git(["config", "user.email", "t@example.com"]);
    git(["config", "user.name", "t"]);
    git(["commit", "--allow-empty", "-m", "feat(A-01): impl"]);
    X = git(["rev-parse", "HEAD"]);
    git(["commit", "--allow-empty", "-m", "feat(A-02): impl"]);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("H1 — --upto <sha> borne le ship et annonce le SHA complet en première ligne", async () => {
    const r = await runBacklogCommand(["hook", "ship", "--upto", X], { root });
    expect(r.code).toBe(0);
    expect(r.stdout.split("\n")[0]).toBe(`[backlog:hook] ship : borné à ${X}`);
    expect(await statusOf("A-01")).toBe("shipped");
    expect(await statusOf("A-02")).toBe("merged");
  });

  it("H2 — --upto HEAD résout un nom de ref", async () => {
    const r = await runBacklogCommand(["hook", "ship", "--upto", "HEAD"], { root });
    expect(r.code).toBe(0);
    expect(await statusOf("A-01")).toBe("shipped");
    expect(await statusOf("A-02")).toBe("shipped");
  });

  it("H3 — ref inexistante : warn, aucune transition, pas de ligne borné", async () => {
    const r = await runBacklogCommand(["hook", "ship", "--upto", "deadbeef"], { root });
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("commit introuvable");
    expect(r.stdout).not.toContain("borné à");
    expect(await statusOf("A-01")).toBe("merged");
    expect(await statusOf("A-02")).toBe("merged");
  });

  it("H4 — --upto sans valeur : warn, aucune transition", async () => {
    const r = await runBacklogCommand(["hook", "ship", "--upto"], { root });
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("warn");
    expect(await statusOf("A-01")).toBe("merged");
    expect(await statusOf("A-02")).toBe("merged");
  });

  it("H5 — positionnel inconnu : warn qui le nomme, aucune transition", async () => {
    const r = await runBacklogCommand(["hook", "ship", "foo"], { root });
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("foo");
    expect(await statusOf("A-01")).toBe("merged");
    expect(await statusOf("A-02")).toBe("merged");
  });

  it("H6 — sans argument : ship en masse, pas de ligne borné", async () => {
    const r = await runBacklogCommand(["hook", "ship"], { root });
    expect(r.code).toBe(0);
    expect(r.stdout).not.toContain("borné à");
    expect(await statusOf("A-01")).toBe("shipped");
    expect(await statusOf("A-02")).toBe("shipped");
  });

  it("H7 — rejoué : rien à faire après la ligne borné", async () => {
    await runBacklogCommand(["hook", "ship", "--upto", X], { root });
    const r = await runBacklogCommand(["hook", "ship", "--upto", X], { root });
    expect(r.code).toBe(0);
    expect(r.stdout.split("\n")).toEqual([
      `[backlog:hook] ship : borné à ${X}`,
      "[backlog:hook] ship : rien à faire",
    ]);
  });

  it("H8 — chore(backlog)/docs(A-02) ancêtres de la ref ne rendent pas A-02 éligible", async () => {
    git(["checkout", "-q", "-b", "side", X]);
    git(["commit", "--allow-empty", "-m", "chore(backlog): merge A-02"]);
    git(["commit", "--allow-empty", "-m", "docs(A-02): note"]);
    await runBacklogCommand(["hook", "ship", "--upto", "side"], { root });
    expect(await statusOf("A-01")).toBe("shipped");
    expect(await statusOf("A-02")).toBe("merged");
  });
});
