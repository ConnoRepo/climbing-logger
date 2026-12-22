import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, Button, Checkbox, Stepper, TextField } from "@/components/ui";
import { BoardWall } from "@/components/workout/board-wall";
import { borders, colors, holdColors, space } from "@/constants/theme";
import { DEFAULT_BOARD, LAYOUTS } from "@/data/boards";
import { LIGHT_COLORS } from "@/data/board-lights";
import { climbHolds, findClassic, type HoldRole } from "@/data/classics";
import { loggedClimbs, type LoggedClimb } from "@/data/climbs";
import type { Session } from "@/data/types";
import { useBoardConnection } from "@/store/board-connection";
import { useLog } from "@/store/log";

const ROLE_LABELS: Record<HoldRole, string> = { start: "Start", hand: "Hand", finish: "Finish", foot: "Foot" };

/** The wall is never squeezed smaller than this; on a short phone the page scrolls instead. */
const WALL_MIN_HEIGHT = 300;

/**
 * A climb on the wall. Opened from the classics, it can be logged; opened from a session's
 * log (`logged`), what was logged can be fixed or deleted.
 */
export default function ClimbScreen() {
  const { id, session: sessionId, logged: loggedId } = useLocalSearchParams<{ id: string; session: string; logged?: string }>();
  const session = useLog().session(sessionId);
  const logged = session && loggedClimbs(session).find((set) => set.id === loggedId);

  if (!session || (loggedId && !logged)) {
    return (
      <AppText variant="label" align="center" style={{ marginTop: space.xl }}>
        This climb was removed.
      </AppText>
    );
  }
  return <Climb climbId={id} session={session} logged={logged} />;
}

function Climb({ climbId, session, logged }: { climbId: string; session: Session; logged?: LoggedClimb }) {
  const log = useLog();
  const wall = useBoardConnection();
  const { bottom } = useSafeAreaInsets();
  const setup = session.prescription.board ?? DEFAULT_BOARD;
  // What was logged stays on the board it was climbed on, even if the session's has been changed since.
  const board = logged ? { ...setup, layout: logged.climb.layout, angle: logged.climb.angle } : setup;
  // Not found if newer climb data dropped it.
  const climb = findClassic(board.layout, climbId);

  const [mirrored, setMirrored] = useState(logged?.climb.mirrored ?? false);
  const [tries, setTries] = useState(1);
  const [notes, setNotes] = useState("");

  const name = logged?.climb.name ?? climb?.name ?? "";
  const grade = logged?.climb.grade ?? climb?.angles[board.angle]?.grade;

  // Looking back at what was logged leaves the wall as it is: someone may be climbing on it.
  const lit = wall.status === "connected" && !logged;
  useEffect(() => {
    if (!lit || !climb) return;
    const holds = climbHolds(board, climb, mirrored);
    wall.light(holds.map((h) => ({ position: h.light, color: LIGHT_COLORS[h.role] })));
  }, [lit, climb, mirrored, board.layout, board.size]); // eslint-disable-line react-hooks/exhaustive-deps

  function save(sent: boolean) {
    if (!grade) return;
    log.logClimb(session.id, sent, { climbId, name, grade, layout: board.layout, angle: board.angle, mirrored, tries, notes: notes.trim() });
    router.back();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Stack.Screen options={{ title: [grade, `${board.angle}°`].filter(Boolean).join(" · ") }} />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: space.md,
          paddingBottom: Math.max(bottom, space.md),
          gap: space.sm,
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View>
          <AppText variant="heading" align="center" numberOfLines={2}>
            {name}
          </AppText>
          {climb && (
            <AppText variant="note" color={colors.placeholder} align="center">
              {[`Set by ${climb.setter}`, climb.description].filter(Boolean).join(" · ")}
            </AppText>
          )}
        </View>

        {climb ? (
          <>
            <View style={{ flexGrow: 1, minHeight: WALL_MIN_HEIGHT }}>
              <BoardWall board={board} climb={climb} mirrored={mirrored} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "center", gap: space.md }}>
              {(Object.keys(ROLE_LABELS) as HoldRole[]).map((role) => (
                <AppText key={role} variant="note" color={holdColors[role]}>
                  {ROLE_LABELS[role]}
                </AppText>
              ))}
            </View>
            {wall.canConnect && !logged && (
              <AppText variant="note" color={wall.error ? colors.danger : colors.placeholder} align="center">
                {wall.error || (lit ? "Lit up on the board" : "Not connected to a board")}
              </AppText>
            )}
          </>
        ) : (
          <AppText variant="note" color={colors.placeholder} align="center">
            This climb isn&apos;t in the classics any more.
          </AppText>
        )}

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-evenly", paddingVertical: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <AppText variant="button">Tries</AppText>
            <Stepper
              label="tries"
              value={logged?.climb.tries ?? tries}
              min={1}
              onChange={(n) => {
                const whole = Math.round(n);
                if (logged) log.updateClimb(session.id, logged.id, { tries: whole });
                else setTries(whole);
              }}
            />
          </View>
          {/* Which way it was climbed is part of what was logged, so it's only chosen beforehand. */}
          {!logged && LAYOUTS[board.layout].mirrors && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
              <AppText variant="button">Mirror</AppText>
              <Checkbox checked={mirrored} onChange={setMirrored} label="Mirror" />
            </View>
          )}
          {logged && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
              <AppText variant="button">Sent</AppText>
              <Checkbox checked={logged.done} onChange={(sent) => log.updateClimb(session.id, logged.id, { sent })} label="Sent" />
            </View>
          )}
        </View>

        <TextField
          placeholder="Notes"
          accessibilityLabel="Notes"
          value={logged?.climb.notes ?? notes}
          onChangeText={(text) => (logged ? log.updateClimb(session.id, logged.id, { notes: text }) : setNotes(text))}
        />

        {logged ? (
          <DeleteClimb
            onDelete={() => {
              log.deleteClimb(session.id, logged.id);
              router.back();
            }}
          />
        ) : (
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button label="Log attempt" variant="fill" textVariant="label" disabled={!grade} style={LOG_BUTTON} onPress={() => save(false)} />
            <Button
              label="Log send"
              variant="fill"
              textVariant="label"
              disabled={!grade}
              style={[LOG_BUTTON, { backgroundColor: colors.go }]}
              onPress={() => save(true)}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function DeleteClimb({ onDelete }: { onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (confirm ? onDelete() : setConfirm(true))}
      style={{ alignSelf: "center", padding: space.sm }}
    >
      <AppText variant="button" color={colors.danger}>
        {confirm ? "Tap again to delete" : "Delete climb"}
      </AppText>
    </Pressable>
  );
}

/** As tall as the timer's controls, and outlined like them. */
const LOG_BUTTON = { flex: 1, height: 48, borderWidth: borders.thick, borderColor: colors.ink };
