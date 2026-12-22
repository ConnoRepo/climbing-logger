import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { NativeModules, Platform } from "react-native";
import type { BleManager, Characteristic, Device, State } from "react-native-ble-plx";

import {
  BOARD_SERVICE,
  CHUNK_BYTES,
  LIGHTS_CHARACTERISTIC,
  LIGHTS_SERVICE,
  lightsPacket,
  parseBoardName,
  type Light,
} from "@/data/board-lights";

const SCAN_MS = 30_000;
const CONNECT_MS = 10_000;

export type FoundBoard = { id: string; label: string };

type Status = "off" | "scanning" | "connecting" | "connected";

/** The board being talked to. */
type Link = { device: Device; characteristic: Characteristic; version: number; withResponse: boolean };

/** False in Expo Go and builds made before Bluetooth was added, which lack the native module. */
const canConnect = Platform.OS === "ios" && !!NativeModules.BlePlx;

/** Why Bluetooth can't be used, for the states it can't. */
const BLOCKED: Partial<Record<State, string>> = {
  PoweredOff: "Bluetooth is off. Turn it on to find the board.",
  Unauthorized: "Allow Bluetooth for this app in Settings to find the board.",
  Unsupported: "This device doesn't have Bluetooth.",
};

let manager: BleManager | null = null;

/** Made on first use, since that's when iOS asks for permission. */
function getManager(): BleManager {
  if (!manager) {
    // Importing it throws where the native module is missing (see canConnect).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ble = require("react-native-ble-plx") as typeof import("react-native-ble-plx");
    manager = new ble.BleManager();
  }
  return manager;
}

/** Resolves once Bluetooth is on; rejects with what to do about it if it can't be used. */
function bluetoothReady(ble: BleManager) {
  return new Promise<void>((resolve, reject) => {
    const subscription = ble.onStateChange((state) => {
      const blocked = BLOCKED[state];
      if (state !== "PoweredOn" && !blocked) return; // Still starting up, or waiting on the permission prompt.
      subscription.remove();
      if (blocked) reject(new Error(blocked));
      else resolve();
    }, true);
  });
}

async function write({ characteristic, version, withResponse }: Link, lights: Light[]) {
  const packet = lightsPacket(lights, version);
  for (let i = 0; i < packet.length; i += CHUNK_BYTES) {
    const chunk = btoa(String.fromCharCode(...packet.slice(i, i + CHUNK_BYTES)));
    if (withResponse) await characteristic.writeWithResponse(chunk);
    else await characteristic.writeWithoutResponse(chunk);
  }
}

function useBoardConnectionState() {
  const [status, setStatus] = useState<Status>("off");
  const [found, setFound] = useState<FoundBoard[]>([]);
  const [error, setError] = useState("");
  const names = useRef(new Map<string, string>());
  const link = useRef<Link | null>(null);
  const scanTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Goes up whenever a scan or connection is started or given up, so one that finishes late is ignored. */
  const attempt = useRef(0);
  /** Writes wait for the one before, so two climbs' packets never mix. */
  const writes = useRef<Promise<void>>(Promise.resolve());

  function stopScan() {
    clearTimeout(scanTimer.current);
    if (manager) manager.stopDeviceScan().catch(() => {});
  }

  function fail(message: string) {
    stopScan();
    setStatus("off");
    setError(message);
  }

  /** Lists the boards nearby in `found`, as gyms often have more than one. */
  async function scan() {
    const mine = ++attempt.current;
    names.current.clear();
    setFound([]);
    setError("");
    setStatus("scanning");
    try {
      const ble = getManager();
      await bluetoothReady(ble);
      if (mine !== attempt.current) return;
      scanTimer.current = setTimeout(() => {
        stopScan();
        if (names.current.size === 0) fail("No board found. Stand near it, and disconnect any other phone.");
      }, SCAN_MS);
      await ble.startDeviceScan([BOARD_SERVICE], null, (e, device) => {
        if (mine !== attempt.current) return;
        if (e) return fail(e.message);
        const name = device?.localName ?? device?.name;
        // Other makers' boards advertise the same service, with their own light positions.
        if (!device || !name?.toLowerCase().startsWith("tension") || names.current.has(device.id)) return;
        names.current.set(device.id, name);
        setFound([...names.current].map(([id, n]) => ({ id, label: parseBoardName(n).label })));
      });
    } catch (e) {
      if (mine === attempt.current) fail(e instanceof Error ? e.message : String(e));
    }
  }

  /** Resolves to whether it worked; `error` says why not. */
  async function connect(id: string): Promise<boolean> {
    const mine = ++attempt.current;
    const ble = getManager();
    stopScan();
    setError("");
    setStatus("connecting");
    try {
      const device = await ble.connectToDevice(id, { timeout: CONNECT_MS });
      await device.discoverAllServicesAndCharacteristics();
      const characteristics = await device.characteristicsForService(LIGHTS_SERVICE);
      const characteristic = characteristics.find((c) => c.uuid.toLowerCase() === LIGHTS_CHARACTERISTIC);
      if (!characteristic) throw new Error("This board's lights can't be controlled.");
      if (mine !== attempt.current) {
        device.cancelConnection().catch(() => {});
        return false;
      }

      const { version, needsResponse } = parseBoardName(names.current.get(id) ?? "");
      link.current = { device, characteristic, version, withResponse: needsResponse || !characteristic.isWritableWithoutResponse };
      // Also when another phone takes the board over: it talks to one at a time.
      device.onDisconnected(() => {
        if (link.current?.device !== device) return;
        link.current = null;
        setStatus("off");
      });
      setStatus("connected");
      return true;
    } catch (e) {
      ble.cancelDeviceConnection(id).catch(() => {});
      if (mine === attempt.current) fail(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  /** Lights exactly these holds; none turns the wall off. Does nothing when not connected. */
  function light(lights: Light[]) {
    const to = link.current;
    if (!to) return Promise.resolve();
    writes.current = writes.current
      .then(() => write(to, lights))
      .catch((e) => {
        // A dropped connection reports itself through onDisconnected.
        if (link.current === to) setError(e instanceof Error ? e.message : String(e));
      });
    return writes.current;
  }

  /** Stops looking, or turns the wall off and frees the board for the next phone. */
  async function disconnect() {
    attempt.current++;
    stopScan();
    const from = link.current;
    if (from) await light([]);
    link.current = null;
    setError("");
    setStatus("off");
    await from?.device.cancelConnection().catch(() => {});
  }

  useEffect(
    () => () => {
      clearTimeout(scanTimer.current);
      link.current?.device.cancelConnection().catch(() => {});
    },
    [],
  );

  return { canConnect, status, found, error, scan, connect, light, disconnect };
}

const BoardConnectionContext = createContext<ReturnType<typeof useBoardConnectionState> | null>(null);

export function BoardConnectionProvider({ children }: { children: ReactNode }) {
  return <BoardConnectionContext value={useBoardConnectionState()}>{children}</BoardConnectionContext>;
}

/** The Bluetooth link to a climbing board's lights, kept while moving between screens. */
export function useBoardConnection() {
  const ctx = useContext(BoardConnectionContext);
  if (!ctx) throw new Error("useBoardConnection must be used inside <BoardConnectionProvider>");
  return ctx;
}
