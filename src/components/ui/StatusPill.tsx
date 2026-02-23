import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../constants/colors';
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
  let dotColor = '#999';
  let label = 'Offline';
  let bgColor = 'rgba(0,0,0,0.6)';
  let isThinking = false;

  if (connecting) {
    dotColor = '#FFB300';
    label = 'Connecting...';
  } else if (!connected) {
    dotColor = '#EF5350';
    label = 'Disconnected';
  } else if (aiThinking) {
    dotColor = '#999';
    label = 'Thinking';
    isThinking = true;
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (holdListening) {
    dotColor = colors.session.accent;
    label = 'Hold \u2014 Listening';
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (aiSpeaking || audioPlaying) {
    dotColor = '#66BB6A';
    label = 'AI Speaking';
    bgColor = 'rgba(0,0,0,0.7)';
  } else if (muted) {
    dotColor = '#EF5350';
    label = 'Muted';
  } else {
    dotColor = '#66BB6A';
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

const styles = StyleSheet.create({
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
    fontSize: 14,
    fontFamily: 'Mulish_600SemiBold',
  },
});
