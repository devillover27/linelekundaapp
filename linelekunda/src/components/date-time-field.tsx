import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { formatIst, pickedToIst } from '@/lib/format';
import { colors } from '@/theme';

import { fieldBox, Icon, Text, type IconName } from './ui';

const MAX_DAYS = 60;

/** Date and time boxes that open the phone's own calendar and clock. */
export function DateTimeField({ label, value, onChange, error }: { label: string; value: Date; onChange: (d: Date) => void; error?: string }) {
  const [open, setOpen] = useState<'date' | 'time' | null>(null);
  const [first] = useState(() => new Date());
  const last = new Date(first.getTime() + MAX_DAYS * 86_400_000);
  const [date, time] = formatIst(pickedToIst(value)).replace(')', '').split(' (');
  // Each picker changes only its own part.
  const pick = (mode: 'date' | 'time', d: Date) => {
    const day = mode === 'date' ? d : value;
    const clock = mode === 'time' ? d : value;
    setOpen(null);
    onChange(new Date(day.getFullYear(), day.getMonth(), day.getDate(), clock.getHours(), clock.getMinutes()));
  };
  const box = (mode: 'date' | 'time', icon: IconName, text: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${mode}: ${text}`}
      onPress={() => setOpen(mode)}
      style={[fieldBox, { flex: 1, borderColor: error ? colors.danger : colors.border }]}>
      <Icon name={icon} color={colors.muted} size={18} />
      <Text style={{ flex: 1, fontSize: 15 }}>{text}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 6 }}>
      <Text v="label">{label}</Text>
      {Platform.OS === 'ios' ? (
        // iPhones show their own small date and time buttons.
        <DateTimePicker mode="datetime" display="compact" themeVariant="light" accentColor={colors.action} value={value} minimumDate={first} maximumDate={last} onValueChange={(_, d) => onChange(d)} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {box('date', 'calendar', date)}
          {box('time', 'clock-outline', time)}
        </View>
      )}
      {error ? <Text v="small" color={colors.danger}>{error}</Text> : null}
      {open && Platform.OS !== 'ios' ? (
        <DateTimePicker
          key={open}
          mode={open}
          presentation="dialog"
          themeVariant="light"
          accentColor={colors.action}
          is24Hour={false}
          value={value}
          minimumDate={first}
          maximumDate={last}
          onValueChange={(_, d) => pick(open, d)}
          onDismiss={() => setOpen(null)}
        />
      ) : null}
    </View>
  );
}
