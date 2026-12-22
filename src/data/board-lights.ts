/**
 * What to send a Tension Board over Bluetooth to light holds up.
 *
 * Adapted from Boardsesh's aurora-ble-protocol (https://github.com/boardsesh/boardsesh), under the
 * Apache License 2.0 (licenses/boardsesh-apache-2.0.txt). Changed: one packet only, and without its
 * power limit, since a climb's few holds are far below both.
 */
import type { HoldRole } from "./classics";

/** What boards advertise, to scan for. */
export const BOARD_SERVICE = "4488b571-7806-4df6-bcff-a2897e4953ff";
/** Where the lights are written. */
export const LIGHTS_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
export const LIGHTS_CHARACTERISTIC = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
/** Boards take a packet in pieces this long. */
export const CHUNK_BYTES = 20;

export type Light = { position: number; color: Rgb };
type Rgb = readonly [red: number, green: number, blue: number];

/** The colours the Tension Board app lights each kind of hold. */
export const LIGHT_COLORS: Record<HoldRole, Rgb> = {
  start: [0, 255, 0],
  hand: [0, 0, 255],
  finish: [255, 0, 0],
  foot: [255, 0, 255],
};

/** What a board's Bluetooth name says: "Tension Board#751737@3" is its name, serial and version. */
export function parseBoardName(name: string) {
  return {
    label: name.replace(/@\d+/, "").replace("#", " #"),
    /** How it expects lights to be encoded. Boards that don't say are the older kind. */
    version: Number(/@(\d+)/.exec(name)?.[1] ?? 2),
    /** Newer boxes with a bare name only take writes they acknowledge; others would drop them silently. */
    needsResponse: !name.includes("#"),
  };
}

/** Version 3 boards: a 16-bit position, then the colour in 3, 3 and 2 bits. */
function encodeV3({ position, color: [r, g, b] }: Light) {
  return [position & 0xff, position >> 8, ((r >> 5) << 5) | ((g >> 5) << 2) | (b >> 6)];
}

/** Version 2 boards: a 10-bit position, with the colour (2 bits each) sharing its second byte. */
function encodeV2({ position, color: [r, g, b] }: Light) {
  return [position & 0xff, ((r >> 6) << 6) | ((g >> 6) << 4) | ((b >> 6) << 2) | (position >> 8)];
}

/** The packet that lights exactly these holds; none turns the wall off. */
export function lightsPacket(lights: Light[], version: number) {
  const older = version < 3;
  // "Only packet" of a message, which each version has its own letter for.
  const body = [older ? 0x50 : 0x54, ...lights.flatMap(older ? encodeV2 : encodeV3)];
  if (body.length > 255) throw new Error("Too many lights for one packet");
  const checksum = ~body.reduce((sum, byte) => sum + byte, 0) & 0xff;
  return [0x01, body.length, checksum, 0x02, ...body, 0x03];
}
