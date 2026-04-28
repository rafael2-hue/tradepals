import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import ShimmerText from './ShimmerText';

interface StatusPillProps {
  connected: boolean;
  connecting: boolean;
  aiSpeaking: boolean;
  audioPlaying: boolean;
  holdListening?: boolean;
  aiThinking: boolean;
  muted: boolean;
}

export default function StatusPill({
  connected,
  connecting,
  aiSpeaking,
  audioPlaying,
  holdListening = false,
  aiThinking,
  muted,
}: StatusPillProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  let dotColor = colors.accent;
  let label = 'Offline';
  let bgColor = 'rgba(0,0,0,0.6)';
  let isThinking = false;

  if (connecting) {
    dotColor = colors.status.warning;
    label = 'Connecting...';
  } else if (!connected) {
    dotColor = colors.status.error;
    label = 'Disconnected';
  } else if (aiThinking) {
    dotColor = colors.accent;
    label = 'Thinking';
    isThinking = true;
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (holdListening) {
    dotColor = colors.session.accent;
    label = 'Hold \u2014 Listening';
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (aiSpeaking || audioPlaying) {
    dotColor = colors.status.success;
    label = 'AI Speaking';
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (muted) {
    dotColor = colors.status.error;
    label = 'Muted';
  } else {
    dotColor = colors.status.success;
    label = 'Listening';
  }

  return (
    <View style={styles.statusBar}>
      <View style={[styles.statusPill, { backgroundColor: bgColor }]}>
        <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        {isThinking ? (
          <ShimmerText text={label} style={styles.statusLabel} />
        ) : (
          <Text style={styles.statusLabel}>{label}</Text>
        )}
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  statusBar: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusLabel: {
    color: colors.white,
    ...typography.buttonSm,
  },
});
