import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { CachedProfile } from '@/auth/session';
import { palette, radius, spacing, font, gradients, glow, fonts } from '@/theme';

interface Props {
  profile: CachedProfile;
}

export function ProfileHeader({ profile }: Props) {
  return (
    <LinearGradient
      colors={gradients.card}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <LinearGradient
          colors={gradients.brandSoft}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.ring}
        >
          <View style={styles.ringInner}>
            <Avatar uri={profile.pic} seed={profile.username} size={54} />
          </View>
        </LinearGradient>
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={styles.username} numberOfLines={1}>@{profile.username}</Text>
            {profile.verified && <Icon name="checkmark-circle" size={16} color={palette.info} />}
          </View>
          {!!profile.fullName && <Text style={styles.fullName} numberOfLines={1}>{profile.fullName}</Text>}
        </View>
      </View>
      <View style={styles.counts}>
        <Count label="posts" value={profile.posts} />
        <View style={styles.sep} />
        <Count label="seguidores" value={profile.followers} />
        <View style={styles.sep} />
        <Count label="seguidos" value={profile.following} />
      </View>
    </LinearGradient>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  const short = value >= 1000 ? (value / 1000).toFixed(1).replace('.0', '') + 'k' : String(value);
  return (
    <View style={styles.count}>
      <Text style={styles.countValue}>{short}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: palette.border,
    ...glow.soft,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  ring: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    ...glow.accent,
  },
  ringInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.bgAlt,
  },
  info: { flex: 1, gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  username: { color: palette.text, fontFamily: fonts.extrabold, fontSize: font.h2 },
  fullName: { color: palette.textDim, fontSize: font.small },
  counts: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  count: { alignItems: 'center', flex: 1 },
  sep: { width: 1, height: 28, backgroundColor: palette.border },
  countValue: { color: palette.text, fontFamily: fonts.extrabold, fontSize: font.title },
  countLabel: { color: palette.textDim, fontSize: font.small, marginTop: 2 },
});
