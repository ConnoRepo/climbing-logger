/**
 * Builds src/data/boards/tension.json: the Tension Board 2 classics, where their holds are, and
 * which light sits behind each hold. Run it with `npm run boards`, again whenever you want newer
 * classics.
 *
 * The data is Boardsesh's public snapshots of the climb catalogs, which it invites others to use:
 * https://github.com/boardsesh/boardsesh/blob/main/docs/data/board-snapshots-dataset.md
 * The output is gitignored: this repo is public, and the climbs aren't ours to republish.
 */
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const SNAPSHOTS = "https://snapshots.boardsesh.com/board-snapshots/";
const OUTPUT = fileURLToPath(new URL("../src/data/boards/tension.json", import.meta.url));

/** The app's layout ids, and the catalog's. */
const LAYOUTS = { "tb2-mirror": 10, "tb2-spray": 11 };
/** Tension Board 2 wall sizes in the catalog. */
const SIZES = [6, 7, 8, 9, 10];
const ROLES = { start: "start", middle: "hand", finish: "finish", foot: "foot" };

async function download(url) {
  if (!url.startsWith(SNAPSHOTS)) throw new Error(`Unexpected download address: ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  // fetch usually unzips it, but the host may send the stored gzip as it is.
  return bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
}

const readManifest = async (path) => JSON.parse((await download(SNAPSHOTS + path)).toString("utf8"));

async function openSnapshot(folder, name, entry) {
  const bytes = await download(entry.url);
  if (entry.uncompressedBytes && bytes.length !== entry.uncompressedBytes) {
    throw new Error(`${name}: got ${bytes.length} bytes, expected ${entry.uncompressedBytes}`);
  }
  const file = join(folder, `${name}.db`);
  writeFileSync(file, bytes);
  const db = new DatabaseSync(file, { readOnly: true });
  const { quick_check: check } = db.prepare("PRAGMA quick_check").get();
  if (check !== "ok") throw new Error(`${name} is damaged: ${check}`);
  return db;
}

/** "p561r6p685r8" as [[561, "hand"], [685, "foot"]]. */
function parseFrames(frames, roles) {
  return [...frames.matchAll(/p(\d+)r(\d+)/g)].map(([, hold, role]) => {
    const name = roles.get(Number(role));
    if (!name) throw new Error(`Unknown hold role ${role}`);
    return [Number(hold), name];
  });
}

/** Every hold on a layout: { id: [x, y, id of its mirror image] }, in inches from the bottom centre. */
function readHolds(catalog, layoutId) {
  const rows = catalog
    .prepare(
      `SELECT p.id, h.x, h.y, m.id AS mirror
       FROM board_placements p
       JOIN board_holes h ON h.board_type = p.board_type AND h.id = p.hole_id
       LEFT JOIN board_placements m
         ON m.board_type = p.board_type AND m.layout_id = p.layout_id AND m.hole_id = h.mirrored_hole_id
       WHERE p.board_type = 'tension' AND p.layout_id = ? ORDER BY p.id`,
    )
    .all(layoutId);
  return Object.fromEntries(rows.map((r) => [r.id, [r.x, r.y, r.mirror]]));
}

/** The light behind each hold, which depends on the wall's size: { size: { hold: light } }. */
function readLights(catalog, layoutId) {
  const query = catalog.prepare(
    `SELECT p.id, l.position FROM board_placements p
     JOIN board_leds l ON l.board_type = p.board_type AND l.hole_id = p.hole_id
     WHERE p.board_type = 'tension' AND p.layout_id = ? AND l.product_size_id = ? ORDER BY p.id`,
  );
  return Object.fromEntries(
    SIZES.map((size) => [size, Object.fromEntries(query.all(layoutId, size).map((r) => [r.id, r.position]))]),
  );
}

/** Climbs that are a classic at one angle or more, with the V grade at each of those angles. */
function readClassics(db, holds, roles, vGrades) {
  const rows = db
    .prepare(
      `SELECT c.uuid, c.name, c.setter_username AS setter, c.description, c.frames, c.compatible_size_ids AS sizes,
              s.angle, s.benchmark_difficulty AS difficulty, s.ascensionist_count AS ascents
       FROM board_climbs c JOIN board_climb_stats s ON s.board_type = c.board_type AND s.climb_uuid = c.uuid
       WHERE s.benchmark_difficulty > 0 AND c.is_listed = 1 AND COALESCE(c.is_hidden, 0) = 0 AND c.frames_count = 1
       ORDER BY c.uuid, s.angle`,
    )
    .all();
  const climbs = new Map();
  for (const r of rows) {
    const grade = vGrades.get(Math.round(r.difficulty));
    if (!grade) throw new Error(`${r.name}: unknown grade ${r.difficulty}`);
    let climb = climbs.get(r.uuid);
    if (!climb) {
      const frame = parseFrames(r.frames, roles);
      const missing = frame.find(([hold]) => !holds[hold]);
      if (missing) throw new Error(`${r.name}: hold ${missing[0]} isn't on this board`);
      climb = {
        id: r.uuid,
        name: r.name.trim(),
        setter: r.setter ?? "",
        description: (r.description ?? "").trim(),
        sizes: JSON.parse(r.sizes).filter((size) => SIZES.includes(size)),
        holds: frame,
        angles: {},
      };
      climbs.set(r.uuid, climb);
    }
    climb.angles[r.angle] = { grade, ascents: r.ascents ?? 0 };
  }
  return [...climbs.values()];
}

const folder = mkdtempSync(join(tmpdir(), "boards-"));
try {
  console.log("Downloading Boardsesh's snapshots (about 55 MB)…");
  const manifest = await readManifest("v1-gzip/manifest.json");
  const catalog = await openSnapshot(folder, "catalog", (await readManifest("v1-catalog/manifest.json")).artifact);

  const roles = new Map(
    catalog
      .prepare("SELECT id, name FROM board_placement_roles WHERE board_type = 'tension'")
      .all()
      .map((r) => [r.id, ROLES[r.name]]),
  );
  const vGrades = new Map(
    catalog
      .prepare("SELECT difficulty, boulder_name FROM board_difficulty_grades WHERE board_type = 'tension'")
      .all()
      .map((r) => [r.difficulty, r.boulder_name.split("/")[1]]),
  );

  const layouts = {};
  for (const [id, layoutId] of Object.entries(LAYOUTS)) {
    const entry = manifest.entries.find((e) => e.boardType === "tension" && e.layoutId === layoutId);
    if (!entry) throw new Error(`No snapshot for ${id}`);
    const db = await openSnapshot(folder, id, entry);
    const holds = readHolds(catalog, layoutId);
    const climbs = readClassics(db, holds, roles, vGrades);
    layouts[id] = { holds, lights: readLights(catalog, layoutId), climbs };
    const at40 = climbs.filter((c) => c.angles[40]).length;
    console.log(`${id}: ${climbs.length} classics, ${at40} of them at 40°`);
    db.close();
  }
  catalog.close();

  writeFileSync(OUTPUT, JSON.stringify({ builtAt: manifest.generatedAt, layouts }));
  console.log(`Wrote ${OUTPUT} (${Math.round(statSync(OUTPUT).size / 1024)} KB)`);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
