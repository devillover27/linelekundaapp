import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius, shadow } from '@/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = ({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) => (
  <MaterialCommunityIcons name={name} size={size} color={color} />
);

const variants = {
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.text },
  heading: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: colors.text },
  subheading: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 22, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text },
  label: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17, color: colors.muted },
} as const;

export function Text({ v = 'body', color, style, ...p }: TextProps & { v?: keyof typeof variants; color?: string }) {
  return <RNText {...p} style={[variants[v], color ? { color } : null, style]} />;
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: colors.card, borderRadius: radius.card, padding: 16 }, shadow, style]}>
    {children}
  </View>
);

export const IconTile = ({ name, color, bg, size = 40 }: { name: IconName; color: string; bg: string; size?: number }) => (
  <View
    style={{ width: size, height: size, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={name} color={color} size={size * 0.52} />
  </View>
);

const buttonColors = {
  primary: [colors.action, colors.white],
  danger: [colors.danger, colors.white],
  secondary: [colors.tint, colors.navy],
} as const;

export function Button(props: {
  title: string;
  onPress: () => void;
  kind?: keyof typeof buttonColors;
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [bg, fg] = buttonColors[props.kind ?? 'primary'];
  const off = props.disabled || props.busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.title}
      accessibilityState={{ disabled: off, busy: props.busy }}
      disabled={off}
      onPress={props.onPress}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: radius.field,
          minHeight: props.compact ? 40 : 48,
          paddingHorizontal: props.compact ? 14 : 18,
          flexDirection: 'row',
          gap: 8,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: props.disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        props.style,
      ]}>
      {props.busy ? <ActivityIndicator color={fg} /> : props.icon ? <Icon name={props.icon} color={fg} size={18} /> : null}
      <Text v="label" color={fg} style={{ fontSize: props.compact ? 13 : 15 }}>
        {props.title}
      </Text>
    </Pressable>
  );
}

export const fieldBox: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  borderWidth: 1,
  borderRadius: radius.field,
  backgroundColor: colors.field,
  paddingHorizontal: 12,
  minHeight: 48,
};

export function Field({ label, icon, error, multiline, ...p }: TextInputProps & { label: string; icon?: IconName; error?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text v="label">{label}</Text>
      <View
        style={[
          fieldBox,
          { borderColor: error ? colors.danger : focus ? colors.action : colors.border },
          multiline && { alignItems: 'flex-start', paddingTop: 12 },
        ]}>
        {icon ? <Icon name={icon} color={colors.muted} size={18} /> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          {...p}
          multiline={multiline}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={[
            { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 15, color: colors.text, outlineColor: 'transparent' },
            multiline ? { minHeight: 76, textAlignVertical: 'top', paddingTop: 0, paddingBottom: 12 } : { paddingVertical: 10 },
          ]}
        />
      </View>
      {error ? (
        <Text v="small" color={colors.danger}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Select(p: { label: string; icon?: IconName; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text v="label">{p.label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${p.label}: ${p.value}`}
        onPress={() => setOpen(true)}
        style={[fieldBox, { borderColor: colors.border }]}>
        {p.icon ? <Icon name={p.icon} color={colors.muted} size={18} /> : null}
        <Text style={{ flex: 1, fontSize: 15 }}>{p.value}</Text>
        <Icon name="chevron-down" color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityLabel="Close"
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: 'rgba(15,37,55,0.5)', justifyContent: 'center', padding: 24 }}>
          <Card style={{ padding: 8 }}>
            {p.options.map((o) => (
              <Pressable
                key={o}
                accessibilityRole="button"
                accessibilityState={{ selected: o === p.value }}
                onPress={() => {
                  p.onChange(o);
                  setOpen(false);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 12 }}>
                <Text style={{ flex: 1, fontSize: 15 }}>{o}</Text>
                {o === p.value ? <Icon name="check" color={colors.action} /> : null}
              </Pressable>
            ))}
          </Card>
        </Pressable>
      </Modal>
    </View>
  );
}

const tones = {
  success: [colors.successBg, colors.success],
  warning: [colors.warningBg, colors.warning],
  danger: [colors.dangerBg, colors.danger],
  info: [colors.sky, colors.primary],
  neutral: ['#E2E8F0', '#334155'],
} as const;
export type Tone = keyof typeof tones;

export const Badge = ({ text, tone }: { text: string; tone: Tone }) => (
  <View style={{ backgroundColor: tones[tone][0], borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
    <Text v="label" color={tones[tone][1]} style={{ fontSize: 10.5, lineHeight: 14, letterSpacing: 0.4 }}>
      {text}
    </Text>
  </View>
);

export const Notice = ({ text, tone = 'danger', children }: { text: string; tone?: Tone; children?: ReactNode }) => (
  <View
    accessibilityRole="alert"
    accessibilityLiveRegion="polite"
    style={{ backgroundColor: tones[tone][0], borderRadius: radius.field, padding: 12, gap: 10 }}>
    <Text color={tones[tone][1]}>{text}</Text>
    {children}
  </View>
);

export const Empty = ({ icon, title, text }: { icon: IconName; title: string; text: string }) => (
  <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
    <IconTile name={icon} color={colors.primary} bg={colors.sky} size={56} />
    <Text v="subheading">{title}</Text>
    <Text v="small" style={{ textAlign: 'center' }}>
      {text}
    </Text>
  </View>
);

export const Divider = () => <View style={{ height: 1, backgroundColor: colors.border }} />;
