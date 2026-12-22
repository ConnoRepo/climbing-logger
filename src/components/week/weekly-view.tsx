import { useState } from "react";
import { View } from "react-native";

import { LIST_SIDE } from "@/components/ui";
import { space } from "@/constants/theme";
import { inWeekOf, onDay } from "@/data/sessions";
import type { Session } from "@/data/types";
import { addDays, formatWeek, toKey, weekOf, type DateKey } from "@/lib/dates";
import { useLog } from "@/store/log";

import { DayMarkers } from "./day-markers";
import { DaySection } from "./day-section";
import { DragList } from "./drag-list";
import { DraggableSession } from "./draggable-session";
import { DropZone } from "./drop-zone";
import { UnscheduledSection } from "./unscheduled-section";
import { useSessionDrag } from "./use-session-drag";
import { WeekNav } from "./week-nav";

/** Drop zone 0 is Unscheduled; 1–7 are Sunday–Saturday. */
const UNSCHEDULED = 0;

/**
 * The whole week at once, Sunday to Saturday, with that week's Unscheduled workouts on top.
 * Days start collapsed; tap one to see its workouts. Put a workout on a day with its
 * day markers, or hold any workout and drag it to another day.
 */
export function WeeklyView() {
  const log = useLog();
  const week = weekOf(log.selectedDate);
  const today = toKey(new Date());
  const [expanded, setExpanded] = useState<ReadonlySet<DateKey>>(new Set());

  const expand = (date: DateKey) => setExpanded((prev) => new Set(prev).add(date));
  const toggle = (date: DateKey) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(date)) next.add(date);
      return next;
    });

  /**
   * Puts a workout on a day (expanding it, so you can see where it went) or back in
   * this week's Unscheduled, at `index` among that day's other workouts or at the end.
   */
  const place = (id: string, date: DateKey | null, index?: number) => {
    if (index === undefined && log.session(id)?.date === date) return;
    log.moveSession(id, date ? onDay(date) : inWeekOf(week[0]), index);
    if (date) expand(date);
  };

  const unscheduled = log.unscheduledFor(week[0]);
  const days = week.map((date) => log.sessionsFor(date));
  // The rows each drop zone is showing, in order: collapsed days show none.
  const rowIds = [
    unscheduled.map((s) => s.id),
    ...week.map((date, i) => (expanded.has(date) ? days[i].map((s) => s.id) : [])),
  ];

  const drag = useSessionDrag(rowIds, (id, zone, index) =>
    place(id, zone === UNSCHEDULED ? null : week[zone - 1], index),
  );

  const draggable = (s: Session) => (
    <DraggableSession session={s} gesture={drag.gestureFor(s.id)} lifted={s.id === drag.dragging} />
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: LIST_SIDE, paddingTop: space.md }}>
        <WeekNav
          label={formatWeek(week[0])}
          onPrevious={() => log.selectDate(addDays(log.selectedDate, -7))}
          onNext={() => log.selectDate(addDays(log.selectedDate, 7))}
        />
      </View>

      <DragList drag={drag} contentContainerStyle={{ paddingTop: space.md, gap: space.md }}>
        <DropZone index={UNSCHEDULED} hover={drag.hover} onLayout={drag.registerZone}>
          <UnscheduledSection
            sessions={unscheduled}
            renderSession={(s) => (
              <View key={s.id} style={{ gap: space.xs }} onLayout={(e) => drag.registerRow(s.id, e.nativeEvent.layout)}>
                {draggable(s)}
                <DayMarkers week={week} onPick={(date) => place(s.id, date)} />
              </View>
            )}
          />
        </DropZone>

        {week.map((date, i) => (
          <DropZone key={i} index={i + 1} hover={drag.hover} onLayout={drag.registerZone}>
            <DaySection
              date={date}
              sessions={days[i]}
              isToday={date === today}
              expanded={expanded.has(date)}
              onToggle={() => toggle(date)}
              renderSession={(s) => (
                <View key={s.id} onLayout={(e) => drag.registerRow(s.id, e.nativeEvent.layout)}>
                  {draggable(s)}
                </View>
              )}
            />
          </DropZone>
        ))}
      </DragList>
    </View>
  );
}
