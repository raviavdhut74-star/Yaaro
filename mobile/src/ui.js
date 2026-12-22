import React from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { initials, useApp } from './store.js';

export function Avatar({ user, size = 42, ring = false, onPress }) {
  const { api, colors } = useApp();
  const photo = user && user.photo;
  const inner = (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.c1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
      ring && { borderWidth: 3, borderColor: colors.c2 }]}>
      {photo ? <Image source={{ uri: api.abs(photo) }} style={{ width: size, height: size }} /> : <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.42 }}>{initials(user && user.name)}</Text>}
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{inner}</Pressable> : inner;
}

export function Screen({ children, edges = ['top'] }) {
  const { colors } = useApp();
  return <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.bg }}>{children}</SafeAreaView>;
}

export function Header({ title, onBack, right, logo }) {
  const { colors } = useApp();
  return (
    <View style={[s.header, { borderBottomColor: colors.line, backgroundColor: colors.bg }]}>
      {onBack && <Pressable onPress={onBack} style={s.hBtn}><Text style={{ color: colors.c1, fontSize: 22 }}>←</Text></Pressable>}
      <Text numberOfLines={1} style={[s.title, { color: logo ? colors.c1 : colors.text, fontSize: logo ? 26 : 20, flex: 1 }]}>{title}</Text>
      {right}
    </View>
  );
}

export function IconBtn({ children, onPress, dot }) {
  const { colors } = useApp();
  return (
    <Pressable onPress={onPress} style={[s.hBtn, { borderColor: colors.line, backgroundColor: colors.card }]}>
      <Text style={{ color: colors.c1, fontSize: 18 }}>{children}</Text>
      {dot && <View style={s.dot} />}
    </Pressable>
  );
}

export function Btn({ title, onPress, primary, disabled, style }) {
  const { colors } = useApp();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[s.btn, { backgroundColor: primary ? colors.c1 : colors.chip, opacity: disabled ? 0.6 : 1 }, style]}>
      <Text style={{ color: primary ? '#fff' : colors.text, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}

export function Empty({ children }) {
  const { colors } = useApp();
  return <Text style={{ textAlign: 'center', color: colors.muted, padding: 40, lineHeight: 24 }}>{children}</Text>;
}

export function Loading() { const { colors } = useApp(); return <ActivityIndicator color={colors.c1} style={{ margin: 30 }} />; }

export function Input(props) {
  const { colors } = useApp();
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[s.input, { borderColor: colors.line, backgroundColor: colors.input, color: colors.text }, props.style]} />;
}

export function Row({ user, title, sub, onPress, buttons = [], right }) {
  const { colors } = useApp();
  return (
    <Pressable onPress={onPress} style={[s.row, { borderBottomColor: colors.line }]}>
      {user && <Avatar user={user} size={40} />}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700' }}>{title}</Text>
        {!!sub && <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12.5 }}>{sub}</Text>}
      </View>
      {right}
      {buttons.map(([label, fn], i) => (
        <Pressable key={i} onPress={fn} style={[s.mini, { backgroundColor: colors.chip }]}><Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>{label}</Text></Pressable>
      ))}
    </Pressable>
  );
}

/** Bottom sheet with buttons: items = [[label, fn], ...] */
export function ActionSheet({ visible, title, items, onClose }) {
  const { colors, t } = useApp();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={[s.sheet, { backgroundColor: colors.card }]}>
          {!!title && <Text style={{ color: colors.text, fontWeight: '700', fontSize: 17, padding: 16 }}>{title}</Text>}
          <ScrollView>
            {items.map(([label, fn], i) => (
              <Pressable key={i} onPress={() => { onClose(); fn(); }} style={s.sheetBtn}><Text style={{ color: colors.text, fontSize: 16 }}>{label}</Text></Pressable>
            ))}
            <Pressable onPress={onClose} style={s.sheetBtn}><Text style={{ color: colors.muted, fontSize: 16 }}>{t('cancel')}</Text></Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Toast() {
  const { toastMsg } = useApp();
  if (!toastMsg) return null;
  return <View pointerEvents="none" style={s.toast}><Text style={{ color: '#fff' }}>{toastMsg}</Text></View>;
}

/** #hashtag aware text */
export function Tagged({ text, onTag, style }) {
  const parts = String(text || '').split(/(#[\p{L}\p{M}\p{N}_]+)/u);
  return (
    <Text style={style}>
      {parts.map((p, i) => (/^#[\p{L}\p{M}\p{N}_]+$/u.test(p)
        ? <Text key={i} style={{ color: '#3b82f6' }} onPress={() => onTag(p.slice(1).toLowerCase())}>{p}</Text>
        : <Text key={i}>{p}</Text>))}
    </Text>
  );
}

export const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontWeight: '700' },
  hBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  dot: { position: 'absolute', top: 5, right: 5, width: 9, height: 9, borderRadius: 5, backgroundColor: '#ff3b5c' },
  btn: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  mini: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,4,24,0.55)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '82%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 24 },
  sheetBtn: { paddingHorizontal: 18, paddingVertical: 14 },
  toast: { position: 'absolute', bottom: 110, alignSelf: 'center', maxWidth: '88%', backgroundColor: '#1b1233', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
});
