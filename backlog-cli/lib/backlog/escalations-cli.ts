import fs from "node:fs/promises";
import path from "node:path";
import {
  ok,
  err,
  parseFlags,
  discoverTickets,
  type CliResult,
  type FlagSpec,
} from "./cli";
import {
  closeEscalation,
  findEscalationsAndWarnings,
  type EscalationWarning,
} from "./escalations";

// BLG-08 — Sous-commandes `npm run backlog -- escalations <…>`, extraites de
// cli.ts (déjà > 800 lignes avant ce ticket — CLAUDE.md global § « Fichier >
// 800 lignes à découper AVANT d'y ajouter ») pour ne pas y ajouter de
// fonctions. Parité avec epic-cli.ts.

const ESCALATIONS_FLAGS: FlagSpec = { all: "boolean" };
const ESCALATIONS_CLOSE_FLAGS: FlagSpec = {
  by: "value",
  date: "value",
  which: "value",
  "on-site": "boolean",
  "by-repo": "value",
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * BLG-11 (D3, finding #1/#3) — une ligne par touche D2, écrite sur stderr :
 * fichier, ligne, titre — de quoi corriger sans relancer d'inventaire.
 * N'affecte ni stdout ni le code de retour (posés par l'appelant). `warnings`
 * arrive déjà trié (`findEscalationsAndWarnings`, point unique — pas de
 * second tri ici, sans quoi le tri redevient un détail d'appelant plutôt
 * qu'une garantie de la lib).
 */
function formatWarnings(warnings: EscalationWarning[]): string {
  return warnings
    .map(
      (w) =>
        `${w.file}:${w.line} : le titre « ${w.title} » contient un token d'escalade (E1/E3) sans commencer par lui — signalé, non listé (corriger le titre à la source)`,
    )
    .join("\n");
}

/**
 * `escalations [--all]` — D5 : liste triée par id de ticket (comparateur
 * PARTAGÉ `byCodeUnit`, celui de `buildSnapshot` — un ordre solidaire du
 * reste du backlog, jamais recodé à la main ici), lisible au grep.
 * ⛔ Aucun positionnel : contrairement à `brief <ID>`/`set <ID>`, `escalations`
 * ne filtre pas par ticket — un token en trop est une INTENTION mal
 * comprise (« je veux restreindre à ce ticket »), pas du bruit à absorber.
 */
async function cmdEscalations(args: string[], specsDir: string): Promise<CliResult> {
  const parsed = parseFlags(args, ESCALATIONS_FLAGS);
  if (!parsed.ok) return err(parsed.error);
  const { positionals, flags } = parsed.value;
  if (positionals.length > 0) {
    return err(
      `escalations n'accepte aucun positionnel (seul --all est reconnu) — superflu : ${positionals.join(", ")}`,
    );
  }
  const showAll = Boolean(flags.all);

  // BLG-11 (finding #3) — UN scan du corpus (escalades + avertissements
  // D2 en une seule passe), pas deux appels séparés qui reparseraient
  // chacun tous les fichiers. Les avertissements vont sur stderr, code 0,
  // quel que soit `--all` (D3/test 9) : ils ne participent ni à la liste ni
  // au filtre ouvertes/closes.
  const { escalations: found, warnings } = await findEscalationsAndWarnings(specsDir);
  const stderr = formatWarnings(warnings);

  const list = showAll ? found : found.filter((e) => !e.closed);
  if (list.length === 0) {
    return { code: 0, stdout: showAll ? "aucune escalade." : "aucune escalade ouverte.", stderr };
  }

  const lines = list.map((e) => {
    const base = `${e.ticketId} · ${e.file}:${e.line} · ${e.title}`;
    if (!e.closed) return base;
    const regime = e.closed.by ? `traitée par ${e.closed.by}` : "traitée sur place";
    return `${base} · ${regime} (${e.closed.date})`;
  });
  return { code: 0, stdout: lines.join("\n"), stderr };
}

/**
 * `escalations close <TICKET-ID> (--by <TICKET-ID> [--by-repo <racine>] | --on-site) --date <YYYY-MM-DD> [--which …]`
 * — D3/D4 : `--date` explicite (invariant du CLI : la date n'est jamais
 * inventée, même règle que `mature`) ; `--which` requis dès que le ticket
 * porte plusieurs escalades (`closeEscalation` liste alors les candidates).
 * BLG-13 (D1) : exactement un des deux régimes — `--by <ID>` (un ticket
 * traite l'escalade) ou `--on-site` (arbitrage fait sur place, aucun ticket
 * traitant) ; ni `--by` rendu simplement optionnel (ça ferait taire le garde
 * dans le cas nominal), ni les deux à la fois.
 * BLG-19 : `--by` doit nommer un ticket connu (`discoverTickets` sur le
 * specs/ courant, ou sur `<racine>/specs` avec `--by-repo`) ; refus avant toute
 * écriture. Le marqueur gravé reste inchangé (le dépôt n'y figure pas).
 * ⛔ Un seul positionnel (l'ID) : un `--which` tapé sans son drapeau (ex.
 * `close SKILL-79 E3 --by …`) doit échouer, pas se faire absorber en silence
 * — même garde que `cmdMature`/`cmdSet` (BLG-06/BLG-05).
 */
async function cmdEscalationsClose(args: string[], specsDir: string): Promise<CliResult> {
  const parsed = parseFlags(args, ESCALATIONS_CLOSE_FLAGS);
  if (!parsed.ok) return err(parsed.error);
  const { positionals, flags } = parsed.value;
  const id = positionals[0];
  if (!id) {
    return err(
      "usage: escalations close <TICKET-ID> (--by <TICKET-ID> [--by-repo <racine>] | --on-site) --date <YYYY-MM-DD> [--which <tag>]",
    );
  }
  if (positionals.length > 1) {
    return err(
      `escalations close n'accepte qu'un seul positionnel (l'ID) — superflu : ${positionals
        .slice(1)
        .join(", ")} (un tag --which doit suivre son drapeau : --which <tag>)`,
    );
  }
  const onSite = Boolean(flags["on-site"]);
  if (onSite && flags.by) {
    return err("--on-site et --by s'excluent (une escalade close a un seul régime)");
  }
  if (!onSite && !flags.by) {
    return err(
      "--by <TICKET-ID> ou --on-site requis (un ticket qui traite l'escalade, ou un arbitrage fait sur place)",
    );
  }
  if (!flags.date) return err("--date <YYYY-MM-DD> requis (le script n'invente pas la date)");
  if (!DATE_RE.test(flags.date)) return err(`--date attend le format YYYY-MM-DD → « ${flags.date} »`);

  const byRepo = flags["by-repo"];
  if (byRepo !== undefined && (onSite || !flags.by)) {
    return err(
      "--by-repo n'a de sens qu'avec --by <TICKET-ID> (il désigne le dépôt où chercher le ticket traitant)",
    );
  }

  const by = onSite ? null : flags.by!;
  if (by) {
    // D2 — dépôt de recherche explicite : un --by-repo relatif se résout
    // contre la racine du projet courant, jamais contre process.cwd().
    const currentRoot = path.dirname(specsDir);
    const repoRoot = byRepo === undefined ? currentRoot : path.resolve(currentRoot, byRepo);
    // D4 — l'exception « traitant dans un autre dépôt » suppose que la racine
    // résolue en est bien un autre : un --by-repo qui désigne le dépôt courant
    // (« . », chemin absolu de la racine) ne la déclenche pas.
    const sameRepo = path.relative(path.resolve(currentRoot), repoRoot) === "";
    if (sameRepo && by === id) {
      return err(
        `--by ${by} : le ticket porteur ne se traite pas lui-même — un arbitrage fait sur place se ferme par --on-site`,
      );
    }
    const searchDir = byRepo === undefined ? specsDir : path.join(repoRoot, "specs");
    if (byRepo !== undefined) {
      const st = await fs.stat(searchDir).catch(() => null);
      if (!st || !st.isDirectory()) {
        return err(`--by-repo ${byRepo} : aucun dossier specs/ sous cette racine`);
      }
    }
    const { tickets, invalid } = await discoverTickets(searchDir);
    if (!tickets.some((t) => t.frontmatter.id === by)) {
      const ign =
        invalid.length > 0
          ? ` — ${invalid.length} fichier(s) ticket invalide(s) ignoré(s) : ${invalid
              .map((i) => i.relPath)
              .join(", ")}`
          : "";
      return err(
        `--by ${by} : aucun ticket « ${by} » dans ${searchDir} (traitant dans un autre dépôt ? --by-repo <racine>)${ign}`,
      );
    }
  }
  const res = await closeEscalation(specsDir, id, {
    by,
    date: flags.date,
    which: flags.which,
  });
  if (!res.ok) return err(res.error);
  const regime = by ? `par ${by}` : "sur place";
  return ok(`${id} → escalade ${res.escalation.which} close (${regime}, ${flags.date})`);
}

export async function runEscalationsCommand(
  args: string[],
  specsDir: string,
): Promise<CliResult> {
  const [sub, ...rest] = args;
  if (sub === "close") return cmdEscalationsClose(rest, specsDir);
  return cmdEscalations(args, specsDir);
}
