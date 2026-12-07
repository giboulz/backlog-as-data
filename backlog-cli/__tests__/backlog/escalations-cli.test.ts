import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runBacklogCommand } from "@/lib/backlog/cli";

// BLG-08 (finding #11, reprise) — vivait dans cli.test.ts ; déplacé ici pour
// correspondre au fichier qui câble réellement le verbe,
// lib/backlog/escalations-cli.ts (règle du dépôt : un fichier neuf de lib/ a
// son __tests__/**/*.test.ts correspondant dans le MÊME commit — parité
// self-update-cli.ts / self-update-cli.test.ts).

let root: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "backlog-escalations-cli-"));
  await mkdir(path.join(root, "specs"), { recursive: true });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const ESC_BODY = "\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n";

/** Un ticket valide (BLG-19 : le traitant doit exister dans specs/). */
async function writeTicket(
  name: string,
  id: string,
  opts: { dir?: string; status?: string } = {},
): Promise<void> {
  const dir = opts.dir ?? path.join(root, "specs");
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, name),
    `---\nid: ${id}\ntitle: t\ntype: ticket\nstatus: ${opts.status ?? "shipped"}\n---\n\n# ${id}\n`,
    "utf8",
  );
}

describe("backlog CLI — escalations (BLG-08)", () => {
  const specFile = (name: string) => path.join(root, "specs", name);

  // R1 — `escalations` atteint le module et rend une escalade ouverte.
  it("R1 — escalations liste une escalade ouverte", async () => {
    await writeFile(
      specFile("skill-90.md"),
      "---\nid: SKILL-90\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(["escalations"], { root });
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("SKILL-90");
    expect(r.stdout).toContain("skill-90.md");
  });

  // R2 — `escalations --all` inclut aussi les closes.
  it("R2 — escalations --all inclut les escalades closes", async () => {
    await writeFile(
      specFile("skill-91.md"),
      "---\nid: SKILL-91\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    await writeTicket("skill-92.md", "SKILL-92");
    await runBacklogCommand(
      ["escalations", "close", "SKILL-91", "--by", "SKILL-92", "--date", "2026-08-24"],
      { root },
    );
    const open = await runBacklogCommand(["escalations"], { root });
    expect(open.stdout).not.toContain("SKILL-91");

    const all = await runBacklogCommand(["escalations", "--all"], { root });
    expect(all.code).toBe(0);
    expect(all.stdout).toContain("SKILL-91");
    expect(all.stdout).toContain("SKILL-92");
  });

  // R3 — `escalations close … --by …` atteint le module et rend un code de sortie.
  it("R3 — escalations close écrit le marqueur et rend code 0", async () => {
    await writeFile(
      specFile("skill-93.md"),
      "---\nid: SKILL-93\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    await writeTicket("skill-94.md", "SKILL-94");
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-93", "--by", "SKILL-94", "--date", "2026-08-24"],
      { root },
    );
    expect(r.code).toBe(0);
    const raw = await readFile(specFile("skill-93.md"), "utf8");
    expect(raw).toContain("→ Traitée par SKILL-94 (2026-08-24).");
  });

  // R4 — close sans --date échoue (la date n'est jamais inventée).
  it("R4 — escalations close sans --date échoue", async () => {
    await writeFile(
      specFile("skill-95.md"),
      "---\nid: SKILL-95\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-95", "--by", "SKILL-96"],
      { root },
    );
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/--date/);
  });

  // R5 — le verbe apparaît dans `help`.
  it("R5 — escalations apparaît dans help", async () => {
    const r = await runBacklogCommand(["help"], { root });
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("escalations");
  });

  // R6 (finding #4) — un positionnel superflu sur `escalations` (forme naturelle
  // « je veux filtrer sur ce ticket ») est REFUSÉ, jamais absorbé en silence.
  it("R6 — escalations SKILL-X (positionnel superflu) échoue", async () => {
    const r = await runBacklogCommand(["escalations", "SKILL-46"], { root });
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/positionnel/);
  });

  // R7 (finding #4) — même garde sur `close` : un tag tapé en positionnel (sans
  // son drapeau --which) est refusé au lieu d'être jeté.
  it("R7 — escalations close <ID> <tag superflu> --by … --date … échoue", async () => {
    await writeFile(
      specFile("skill-79.md"),
      "---\nid: SKILL-79\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — première\nc\n\n### E3 — deuxième\nc\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-79", "E3", "--by", "SKILL-80", "--date", "2026-08-24"],
      { root },
    );
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/positionnel/);
  });

  // Test 8 (spec BLG-11) — l'avertissement D2 va sur stderr, stdout ne contient
  // que la liste des escalades, et le code de retour reste 0 (D3).
  it("test 8 — l'avertissement D2 va sur stderr, stdout inchangé, code 0", async () => {
    await writeFile(
      specFile("skill-56.md"),
      "---\nid: SKILL-56\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### Finding 2 de la gate — E1\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(["escalations"], { root });
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("skill-56.md");
    expect(r.stderr).toContain("Finding 2 de la gate — E1");
    expect(r.stdout).not.toContain("Finding 2 de la gate — E1");
    expect(r.stdout).toBe("aucune escalade ouverte.");
  });

  // Test 9 (spec BLG-11) — même comportement d'avertissement avec --all.
  it("test 9 — --all rend le même avertissement", async () => {
    await writeFile(
      specFile("skill-56.md"),
      "---\nid: SKILL-56\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### Finding 2 de la gate — E1\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(["escalations", "--all"], { root });
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("skill-56.md");
    expect(r.stderr).toContain("Finding 2 de la gate — E1");
  });

  // BLG-13 test 7 — `--on-site` seul ferme l'escalade, exit 0, marqueur dédié.
  it("BLG-13 test 7 — escalations close --on-site : exit 0, marqueur posé", async () => {
    await writeFile(
      specFile("skill-109.md"),
      "---\nid: SKILL-109\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-109", "--on-site", "--date", "2026-09-13"],
      { root },
    );
    expect(r.code).toBe(0);
    const raw = await readFile(specFile("skill-109.md"), "utf8");
    // mutation-témoin : composer le marqueur nominal ici ferait rougir cette assertion.
    expect(raw).toContain("→ Traitée sur place (2026-09-13).");
    // mutation-témoin (finding 1) : câbler `regime` sur `flags.by` directement
    // (au lieu de `by ? ... : "sur place"`) afficherait "par undefined" ici.
    expect(r.stdout).toBe("SKILL-109 → escalade E1 close (sur place, 2026-09-13)");
    expect(r.stdout).not.toContain("undefined");
  });

  // BLG-13 test 8 — `--on-site` ET `--by` ensemble : exit non nul, message
  // nommant l'exclusion.
  it("BLG-13 test 8 — --on-site et --by ensemble échouent, message nomme l'exclusion", async () => {
    await writeFile(
      specFile("skill-110.md"),
      "---\nid: SKILL-110\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-110", "--on-site", "--by", "SKILL-111", "--date", "2026-09-13"],
      { root },
    );
    expect(r.code).not.toBe(0);
    // mutation-témoin : retirer la garde d'exclusion ferait passer ce cas en exit 0.
    expect(r.stderr).toMatch(/--on-site/);
    expect(r.stderr).toMatch(/--by/);
    // mutation-témoin (finding 2) : fusionner cette garde avec celle du test 9
    // (ex. `if (onSite === Boolean(flags.by))`) laisserait ce message identique
    // à celui du cas « ni l'un ni l'autre » — ce `/s'excluent/` les distingue.
    expect(r.stderr).toMatch(/s'excluent/);
  });

  // BLG-13 test 9 — ni `--on-site` ni `--by` : exit non nul, message nommant
  // les deux issues.
  it("BLG-13 test 9 — ni --on-site ni --by échoue, message nomme les deux issues", async () => {
    await writeFile(
      specFile("skill-112.md"),
      "---\nid: SKILL-112\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-112", "--date", "2026-09-13"],
      { root },
    );
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/--on-site/);
    expect(r.stderr).toMatch(/--by/);
    // mutation-témoin (finding 2 et 4) : fusionner cette garde avec celle du
    // test 8 (voir son commentaire) rendrait ce message identique au sien —
    // ce `/requis/` les distingue ; retirer la garde ferait rougir en plus le
    // `r.code`.
    expect(r.stderr).toMatch(/requis/);
  });

  // BLG-13 test 10 — `--on-site` avec une valeur (positionnel superflu),
  // même invariant que R7 (BLG-05/BLG-06) : échoue au lieu d'être absorbé.
  it("BLG-13 test 10 — --on-site foo (positionnel superflu) échoue", async () => {
    await writeFile(
      specFile("skill-113.md"),
      "---\nid: SKILL-113\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-113", "--on-site", "foo", "--date", "2026-09-13"],
      { root },
    );
    expect(r.code).not.toBe(0);
    // mutation-témoin (finding 4) : retirer le contrôle `positionals.length > 1`
    // ferait absorber « foo » en silence — exit 0, garde muette.
    expect(r.stderr).toMatch(/positionnel/);
  });

  // BLG-13 test 11 — `--on-site` avec `--which` cohabitent sur un ticket à
  // plusieurs escalades.
  it("BLG-13 test 11 — --on-site avec --which cible la bonne escalade", async () => {
    await writeFile(
      specFile("skill-114.md"),
      "---\nid: SKILL-114\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — première\nc\n\n### E3 — deuxième\nc\n",
      "utf8",
    );
    const r = await runBacklogCommand(
      ["escalations", "close", "SKILL-114", "--on-site", "--which", "E3", "--date", "2026-09-13"],
      { root },
    );
    expect(r.code).toBe(0);
    const raw = await readFile(specFile("skill-114.md"), "utf8");
    const lines = raw.split("\n");
    const e1Idx = lines.indexOf("### E1 — première");
    const e3Idx = lines.indexOf("### E3 — deuxième");
    expect(lines[e3Idx + 1]).toBe("→ Traitée sur place (2026-09-13).");
    // mutation-témoin : ignorer --which fermerait E1 au lieu de E3.
    expect(lines[e1Idx + 1]).not.toBe("→ Traitée sur place (2026-09-13).");
  });

  // BLG-13 test 12 — `escalations --all` affiche « traitée sur place » et
  // « traitée par <ID> » pour les deux régimes, dans le même run.
  it("BLG-13 test 12 — --all affiche les deux régimes dans le même run", async () => {
    await writeFile(
      specFile("skill-115.md"),
      "---\nid: SKILL-115\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    await writeFile(
      specFile("skill-116.md"),
      "---\nid: SKILL-116\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### E1 — un souci\nconstat…\n",
      "utf8",
    );
    await runBacklogCommand(
      ["escalations", "close", "SKILL-115", "--on-site", "--date", "2026-09-13"],
      { root },
    );
    await writeTicket("skill-117.md", "SKILL-117");
    await runBacklogCommand(
      ["escalations", "close", "SKILL-116", "--by", "SKILL-117", "--date", "2026-09-13"],
      { root },
    );
    const r = await runBacklogCommand(["escalations", "--all"], { root });
    expect(r.code).toBe(0);
    // mutation-témoin : rendre "traitée par null" pour le régime sur place ferait rougir.
    expect(r.stdout).toContain("traitée sur place (2026-09-13)");
    expect(r.stdout).toContain("traitée par SKILL-117 (2026-09-13)");

    // mutation-témoin (finding 3) : remplacer le filtre de `cmdEscalations`
    // (`escalations-cli.ts`, `!e.closed`) par `!e.closed?.by` ferait
    // réapparaître SKILL-115 (close sur place) dans la liste par défaut —
    // exactement le faux positif que BLG-13 supprime. Ce garde-fou porte sur
    // le filtre RÉEL du CLI, pas sur une copie recodée dans le test.
    const defaultList = await runBacklogCommand(["escalations"], { root });
    expect(defaultList.code).toBe(0);
    expect(defaultList.stdout).not.toContain("SKILL-115");
    expect(defaultList.stdout).not.toContain("SKILL-116");
  });

  // Test 7 (spec BLG-11, repris côté câblage — finding #2) — deux touches
  // dans deux fichiers → 2 lignes de stderr, dans un ordre déterministe
  // (byCodeUnit sur ticketId). Exerce directement `formatWarnings` avec plus
  // d'une entrée : un `sortByTicketFileLine` retiré côté CLI ferait rougir
  // CE test (contrairement aux tests 8/9, à une seule touche).
  it("test 7 — deux avertissements sur stderr, dans l'ordre déterministe par ticketId", async () => {
    await writeFile(
      specFile("skill-99.md"),
      "---\nid: SKILL-99\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### Finding — E1\nc\n",
      "utf8",
    );
    await writeFile(
      specFile("skill-56.md"),
      "---\nid: SKILL-56\ntype: ticket\nstatus: shipped\n---\n\n## Escalades (D10)\n\n### Finding 2 de la gate — E1\nconstat…\n",
      "utf8",
    );
    const r = await runBacklogCommand(["escalations"], { root });
    expect(r.code).toBe(0);
    const stderrLines = r.stderr.split("\n");
    expect(stderrLines).toHaveLength(2);
    expect(stderrLines[0]).toContain("skill-56.md");
    expect(stderrLines[1]).toContain("skill-99.md");
  });
});

describe("backlog CLI — escalations close : --by validé (BLG-19)", () => {
  const specFile = (name: string) => path.join(root, "specs", name);
  const DATE = "2026-11-19";
  const carrier = async (id = "BLG-90") => {
    await writeFile(
      specFile(`${id.toLowerCase()}.md`),
      `---\nid: ${id}\ntype: ticket\nstatus: shipped\n---${ESC_BODY}`,
      "utf8",
    );
    return specFile(`${id.toLowerCase()}.md`);
  };
  const close = (...a: string[]) =>
    runBacklogCommand(["escalations", "close", ...a], { root });

  it("1 — --by nomme un ticket présent : code 0, marqueur posé", async () => {
    const f = await carrier();
    await writeTicket("blg-91.md", "BLG-91");
    const r = await close("BLG-90", "--by", "BLG-91", "--date", DATE);
    expect(r.code).toBe(0);
    expect(await readFile(f, "utf8")).toContain(`→ Traitée par BLG-91 (${DATE}).`);
  });

  it("2 — un traitant maturing est connu", async () => {
    await carrier();
    await writeTicket("blg-91.md", "BLG-91", { status: "maturing" });
    const r = await close("BLG-90", "--by", "BLG-91", "--date", DATE);
    expect(r.code).toBe(0);
  });

  it("3 — --by inconnu : code 1, nomme la valeur et --by-repo, fichier inchangé", async () => {
    const f = await carrier();
    const before = await readFile(f);
    const r = await close("BLG-90", "--by", "BLG-99", "--date", DATE);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("BLG-99");
    expect(r.stderr).toContain("--by-repo");
    expect((await readFile(f)).equals(before)).toBe(true);
  });

  it("3 bis — traitant au frontmatter invalide : le fichier invalide est nommé", async () => {
    await carrier();
    await writeFile(
      specFile("blg-91.md"),
      "---\nid: BLG-91\ntitle: t\ntype: ticket\nstatus: todo\n---\n\n# BLG-91\n",
      "utf8",
    );
    const r = await close("BLG-90", "--by", "BLG-91", "--date", DATE);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("blg-91.md");
    expect(r.stderr).toContain("invalide");
  });

  it("4 — --by égal au positionnel : code 1, nomme --on-site, fichier inchangé", async () => {
    const f = await carrier();
    const before = await readFile(f);
    const r = await close("BLG-90", "--by", "BLG-90", "--date", DATE);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("--on-site");
    expect((await readFile(f)).equals(before)).toBe(true);
  });

  it("4 bis — --by égal au positionnel avec --by-repo : code 0", async () => {
    await carrier();
    const other = path.join(root, "autre");
    await writeTicket("blg-90.md", "BLG-90", { dir: path.join(other, "specs") });
    const r = await close("BLG-90", "--by", "BLG-90", "--by-repo", other, "--date", DATE);
    expect(r.code).toBe(0);
  });

  it("4 quater — --by-repo qui désigne le dépôt courant : D4 s'applique encore", async () => {
    const f = await carrier();
    const before = await readFile(f);
    for (const repo of [".", root]) {
      const r = await close("BLG-90", "--by", "BLG-90", "--by-repo", repo, "--date", DATE);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("--on-site");
      expect((await readFile(f)).equals(before)).toBe(true);
    }
  });

  it("4 ter —--by-repo relatif résolu contre root, pas contre cwd", async () => {
    await carrier();
    // root/../<nom> : frère de root
    const sibling = `${path.basename(root)}-sib`;
    const siblingAbs = path.join(path.dirname(root), sibling);
    try {
      await writeTicket("blg-92.md", "BLG-92", { dir: path.join(siblingAbs, "specs") });
      const r = await close("BLG-90", "--by", "BLG-92", "--by-repo", `../${sibling}`, "--date", DATE);
      expect(r.code).toBe(0);
    } finally {
      await rm(siblingAbs, { recursive: true, force: true });
    }
  });

  it("5 — --by X --by-repo : X seulement dans l'autre dépôt, marqueur sans dépôt", async () => {
    const f = await carrier();
    const other = path.join(root, "autre");
    await writeTicket("blg-92.md", "BLG-92", { dir: path.join(other, "specs") });
    const r = await close("BLG-90", "--by", "BLG-92", "--by-repo", other, "--date", DATE);
    expect(r.code).toBe(0);
    const raw = await readFile(f, "utf8");
    expect(raw).toContain(`→ Traitée par BLG-92 (${DATE}).`);
    expect(raw).not.toContain("autre");
  });

  it("6 — --by-repo remplace la recherche locale", async () => {
    await carrier();
    await writeTicket("blg-91.md", "BLG-91");
    const other = path.join(root, "autre");
    await mkdir(path.join(other, "specs"), { recursive: true });
    const r = await close("BLG-90", "--by", "BLG-91", "--by-repo", other, "--date", DATE);
    expect(r.code).toBe(1);
  });

  it("7 — --by-repo avec --on-site : code 1, nomme --by", async () => {
    await carrier();
    const r = await close("BLG-90", "--on-site", "--by-repo", root, "--date", DATE);
    expect(r.code).toBe(1);
    // « --by » comme drapeau à part entière, pas la seule sous-chaîne de « --by-repo ».
    expect(r.stderr).toMatch(/--by(?!-repo)/);
    expect(r.stderr).toContain("--by-repo");
  });

  it("8 — --by-repo sans specs/ : message du contrôle explicite", async () => {
    await carrier();
    const other = path.join(root, "vide");
    await mkdir(other, { recursive: true });
    const r = await close("BLG-90", "--by", "BLG-91", "--by-repo", other, "--date", DATE);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("aucun dossier specs/");
  });

  it("9 — un frontmatter id sans type ne rend pas X connu", async () => {
    await carrier();
    await writeFile(specFile("blg-91.md"), "---\nid: BLG-91\ntitle: t\n---\n\n# x\n", "utf8");
    const r = await close("BLG-90", "--by", "BLG-91", "--date", DATE);
    expect(r.code).toBe(1);
  });
});
