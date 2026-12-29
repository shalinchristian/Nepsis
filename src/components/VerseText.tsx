import React from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { splitVerseText } from '../utils/scriptureText';

interface Props {
  text: string;
  style?: StyleProp<TextStyle>;
  markerColor: string;
  numberOfLines?: number;
}

/**
 * Verse text with lettered sub-verse markers "(50a)" shown as small raised
 * labels.
 */
export function VerseText({ text, style, markerColor, numberOfLines }: Props) {
  const segments = splitVerseText(text);
  const flat = StyleSheet.flatten(style) ?? {};
  const baseSize = typeof flat.fontSize === 'number' ? flat.fontSize : 18;
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((seg, i) => {
        if (seg.kind === 'marker') {
          return (
            <Text
              key={i}
              style={{
                color: markerColor,
                fontSize: Math.round(baseSize * 0.62),
                fontFamily: flat.fontFamily,
              }}
            >
              {` ${seg.value} `}
            </Text>
          );
        }
        if (seg.kind === 'supplied') return <Text key={i}>{`[${seg.value}]`}</Text>;
        return <Text key={i}>{seg.value}</Text>;
      })}
    </Text>
  );
}
