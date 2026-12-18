import React, { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Modal, NativeScrollEvent, NativeSyntheticEvent, ScrollView, ScrollViewInstance, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, useNativeGesture, usePanGesture } from 'react-native-gesture-handler';
import { Appbar, Button, IconButton, Text, useTheme } from 'react-native-paper';
import * as Haptics from 'expo-haptics';
import { spacing } from '../constants/theme';

type Drag = { id: string; from: number; to: number; height: number };
type RowLayout = { y: number; height: number };
type ScrollRef = React.RefObject<ScrollViewInstance | null>;

export function useWorkoutReorder(ids: string[], scrollRef: ScrollRef, onMove: (from: number, to: number) => void) {
  const scrollGesture = useNativeGesture({});
  const layouts = useRef(new Map<string, RowLayout>());
  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const viewport = useRef({ top: 0, height: 0 });
  const frame = useRef<number | null>(null);
  const pointer = useRef({ y: 0, translation: 0, startScroll: 0 });
  const active = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const translation = useRef(new Animated.Value(0)).current;

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  const updateDrag = () => {
    const current = active.current;
    if (!current) return;
    const row = layouts.current.get(current.id);
    const last = layouts.current.get(ids[ids.length - 1]);
    if (!row || !last) return;
    const delta = pointer.current.translation + scrollY.current - pointer.current.startScroll;
    translation.setValue(Math.max(-row.y, Math.min(delta, last.y + last.height - row.y - row.height)));

    const center = row.y + row.height / 2 + delta;
    let to = current.from;
    const direction = Math.sign(delta);
    for (let index = to + direction; direction && index >= 0 && index < ids.length; index += direction) {
      const neighbor = layouts.current.get(ids[index]);
      if (!neighbor || direction * (center - neighbor.y - neighbor.height / 2) <= 0) break;
      to = index;
    }
    if (to !== current.to) {
      active.current = { ...current, to };
      setDrag(active.current);
    }
  };

  const autoScroll = () => {
    if (!active.current) return;
    const { top, height } = viewport.current;
    if (height > 0) {
      const edge = Math.min(64, height / 4);
      const y = pointer.current.y - top;
      const speed = 16 * (Math.max(0, Math.min(1, (y - height + edge) / edge))
        - Math.max(0, Math.min(1, (edge - y) / edge)));
      const offset = Math.max(0, Math.min(scrollY.current + speed, contentHeight.current - height));
      if (speed && offset !== scrollY.current) {
        scrollY.current = offset;
        scrollRef.current?.scrollTo({ y: offset, animated: false });
        updateDrag();
      }
    }
    frame.current = requestAnimationFrame(autoScroll);
  };

  return {
    scrollGesture, drag, translation,
    setLayout: (id: string, layout: RowLayout) => layouts.current.set(id, layout),
    onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = nativeEvent.contentOffset.y;
      if (active.current) updateDrag();
    },
    onContentSizeChange: (_width: number, height: number) => { contentHeight.current = height; },
    start: (id: string, y: number) => {
      const from = ids.indexOf(id);
      const row = layouts.current.get(id);
      if (active.current || ids.length < 2 || from < 0 || !row) return;
      viewport.current.height = 0;
      scrollRef.current?.measureInWindow((_x, top, _width, height) => { viewport.current = { top, height }; });
      pointer.current = { y, translation: 0, startScroll: scrollY.current };
      active.current = { id, from, to: from, height: row.height };
      translation.setValue(0);
      setDrag(active.current);
      Haptics.selectionAsync().catch(() => undefined);
      frame.current = requestAnimationFrame(autoScroll);
    },
    update: (id: string, y: number, delta: number) => {
      if (active.current?.id !== id) return;
      pointer.current.y = y;
      pointer.current.translation = delta;
      updateDrag();
    },
    end: (id: string, canceled: boolean) => {
      const current = active.current;
      if (current?.id !== id) return;
      active.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      setDrag(null);
      if (!canceled && current.from !== current.to) onMove(current.from, current.to);
    },
  };
}

type RowProps = {
  id: string;
  index: number;
  label: string;
  reorder: ReturnType<typeof useWorkoutReorder>;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onPress?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  highlighted?: boolean;
  children: (handle: React.ReactNode, dragging: boolean) => React.ReactNode;
};

export function WorkoutReorderRow({ id, index, label, reorder, onMoveUp, onMoveDown, onPress, onLayout, highlighted, children }: RowProps) {
  const theme = useTheme();
  const { drag } = reorder;
  const dragging = drag?.id === id;
  const offset = useRef(new Animated.Value(0)).current;
  const shift = !drag ? 0
    : index > drag.from && index <= drag.to ? -drag.height
    : index < drag.from && index >= drag.to ? drag.height : 0;

  const isReordering = drag !== null;
  useEffect(() => {
    if (!isReordering) {
      offset.setValue(0);
      return;
    }
    const animation = Animated.timing(offset, { toValue: shift, duration: 130, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [isReordering, shift, offset]);

  const enabled = Boolean(onMoveUp || onMoveDown);
  const pan = usePanGesture({
    enabled, block: reorder.scrollGesture, activateAfterLongPress: 200, maxPointers: 1, runOnJS: true,
    onActivate: event => reorder.start(id, event.absoluteY),
    onUpdate: event => reorder.update(id, event.absoluteY, event.translationY),
    onDeactivate: event => reorder.end(id, event.canceled),
  });
  const handle = enabled && (
    <GestureDetector gesture={pan}>
      <View collapsable={false}>
        <IconButton
          icon="drag-vertical"
          accessible={Boolean(onPress)}
          accessibilityLabel={`Reorder ${label}`}
          accessibilityHint={onPress ? 'Opens reorder list. Hold and drag to move.' : 'Hold and drag to move.'}
          accessibilityActions={[
            ...(onMoveUp ? [{ name: 'moveUp', label: 'Move up' }] : []),
            ...(onMoveDown ? [{ name: 'moveDown', label: 'Move down' }] : []),
          ]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === 'moveUp') onMoveUp?.();
            if (nativeEvent.actionName === 'moveDown') onMoveDown?.();
          }}
          onPress={onPress}
        />
      </View>
    </GestureDetector>
  );
  return (
    <Animated.View
      testID="workout-reorder-row"
      onLayout={event => {
        reorder.setLayout(id, event.nativeEvent.layout);
        onLayout?.(event);
      }}
      style={[
        { transform: [{ translateY: dragging ? reorder.translation : drag ? offset : 0 }] },
        dragging && styles.dragging,
        (highlighted || dragging) && { backgroundColor: theme.colors.secondaryContainer, borderRadius: 12 },
      ]}
    >
      {children(handle, dragging)}
      {highlighted && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.highlight, { borderColor: theme.colors.primary }]} />}
    </Animated.View>
  );
}

export interface WorkoutReorderItem {
  id: string;
  name: string;
  summary?: string;
  summaryAtPosition?: (position: number) => string | undefined;
}

type ReorderProps = {
  items: WorkoutReorderItem[];
  intervals: boolean;
  christmas: boolean;
  initialIndex: number;
  onCancel: () => void;
  onDone: (ids: string[]) => void;
};

const COMPACT_ROW_HEIGHT = 64;

export function WorkoutReorderModal({ items, intervals, christmas, initialIndex, onCancel, onDone }: ReorderProps) {
  const theme = useTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [ids, setIds] = useState(() => items.map(item => item.id));
  const move = (from: number, to: number) => setIds(current => moveWorkoutItem(current, from, to));
  const reorder = useWorkoutReorder(ids, scrollRef, move);
  const title = intervals ? 'Reorder intervals' : 'Reorder exercises';

  return (
    <Modal onRequestClose={onCancel} animationType="slide" onShow={() => {
      if (initialIndex > 0) scrollRef.current?.scrollTo({ y: Math.max(0, initialIndex - 1) * COMPACT_ROW_HEIGHT, animated: false });
    }}>
      <GestureHandlerRootView style={[styles.fill, { backgroundColor: theme.colors.background }]}>
        <Appbar.Header>
          <Button compact onPress={onCancel}>Cancel</Button>
          <Appbar.Content title={title} titleStyle={styles.modalTitle} />
          <Button compact onPress={() => onDone(ids)} disabled={Boolean(reorder.drag)}>Done</Button>
        </Appbar.Header>
        {christmas && <Text variant="bodySmall" style={styles.notice}>Each exercise starts in the round shown. Moving an exercise can change its reps or distance.</Text>}
        <GestureDetector gesture={reorder.scrollGesture}>
          <ScrollView
            ref={scrollRef}
            style={styles.fill}
            contentContainerStyle={styles.list}
            onScroll={reorder.onScroll}
            scrollEventThrottle={16}
            onContentSizeChange={reorder.onContentSizeChange}
          >
            <View>
              {ids.map((id, index) => {
                const item = items.find(row => row.id === id)!;
                const label = `${item.name}, position ${index + 1}`;
                const summary = christmas
                  ? [item.summaryAtPosition?.(index + 1), `Starts in round ${index + 1}`].filter(Boolean).join(' · ')
                  : item.summary;
                const up = index > 0 ? () => move(index, index - 1) : undefined;
                const down = index < ids.length - 1 ? () => move(index, index + 1) : undefined;
                return (
                  <WorkoutReorderRow key={id} id={id} index={index} label={label} reorder={reorder} onMoveUp={up} onMoveDown={down}>
                    {handle => (
                      <View style={[styles.compactRow, { borderBottomColor: theme.colors.outlineVariant }]}>
                        {handle}
                        <Text variant="labelLarge">{index + 1}</Text>
                        <View style={styles.rowText}>
                          <Text variant="titleSmall" numberOfLines={1}>{item.name}</Text>
                          {summary && (
                            <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                              {summary}
                            </Text>
                          )}
                        </View>
                        <IconButton icon="arrow-up" accessibilityLabel={`Move ${label} up`} disabled={!up || Boolean(reorder.drag)} onPress={up} style={styles.arrow} />
                        <IconButton icon="arrow-down" accessibilityLabel={`Move ${label} down`} disabled={!down || Boolean(reorder.drag)} onPress={down} style={styles.arrow} />
                      </View>
                    )}
                  </WorkoutReorderRow>
                );
              })}
            </View>
          </ScrollView>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

export function moveWorkoutItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const order = [...items];
  const [item] = order.splice(from, 1);
  order.splice(to, 0, item);
  return order;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dragging: { zIndex: 2, elevation: 5, opacity: 0.96, boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.18)' },
  highlight: { borderWidth: 1.5, borderRadius: 12 },
  modalTitle: { fontSize: 18 },
  list: { paddingHorizontal: spacing.sm, paddingBottom: 32 },
  notice: { marginHorizontal: spacing.md, marginVertical: spacing.sm },
  compactRow: { height: COMPACT_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, marginHorizontal: spacing.sm },
  arrow: { margin: 0 },
});
