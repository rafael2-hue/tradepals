import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ScreenContainer, ScreenHeader, Button } from '../components/ui';
import { useKeyboard } from '../hooks/useKeyboardVisible';

export default function EditDetailsScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { electrician, user, refreshProfile } = useAuth();
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();

  const [businessName, setBusinessName] = useState(electrician?.business_name ?? '');
  const [contactName, setContactName] = useState(electrician?.contact_name ?? '');
  const [phone, setPhone] = useState(electrician?.phone ?? '');
  const [email, setEmail] = useState(electrician?.email ?? '');
  const [logoUrl, setLogoUrl] = useState(electrician?.logo_url ?? '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    if (!user?.id) return;

    setUploading(true);
    try {
      const base64Data = asset.base64;
      if (!base64Data) throw new Error('No base64 data returned from image picker');

      // Convert base64 → Uint8Array for Supabase upload
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `logos/${user.id}.${ext}`;
      const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, bytes, {
          contentType,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      // Save URL to profile
      await supabase
        .from('electricians')
        .update({ logo_url: publicUrl })
        .eq('id', user.id);

      setLogoUrl(publicUrl);
      await refreshProfile();
    } catch (e: any) {
      Alert.alert('Upload Failed', e?.message || 'Could not upload image. Please try again.');
    }
    setUploading(false);
  };

  const handleSave = async () => {
    if (!user?.id) return;
    if (!businessName.trim() || !contactName.trim()) {
      Alert.alert('Missing Fields', 'Business name and contact name are required.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('electricians')
        .update({
          business_name: businessName.trim(),
          contact_name: contactName.trim(),
          phone: phone.trim() || null,
          email: email.trim(),
        })
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      // SPT-147 — gate goBack on the alert OK so the success alert is
      // actually visible. Previously goBack ran immediately after
      // Alert.alert and the screen unmount swallowed the alert.
      Alert.alert('Saved', 'Your details have been updated.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save. Please try again.');
    }
    setSaving(false);
  };

  const initial = (businessName?.trim()?.charAt(0) || 'E').toUpperCase();

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Your Details" onBack={() => navigation.goBack()} />

      {/* SPT-56 — removed KeyboardAvoidingView. Stacking its padding on top
          of the footer's dynamic `keyboardHeight` padding was double-lifting
          the Save Changes button well above the keyboard. The footer's
          explicit paddingBottom handles the lift on its own. */}
      <View style={{ flex: 1 }}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          {/* Company image picker */}
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={handlePickImage}
            activeOpacity={0.7}
            disabled={uploading}
          >
            {uploading ? (
              <View style={styles.avatarCircle}>
                <ActivityIndicator size="small" color={colors.text.tertiary} />
              </View>
            ) : logoUrl ? (
              <Image source={{ uri: logoUrl }} style={styles.avatarCircle} />
            ) : (
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={14} color={colors.white} />
            </View>
          </TouchableOpacity>
          <Text style={styles.avatarHint}>Tap to change company image</Text>

          <View style={styles.formCard}>
            <Text style={styles.fieldLabel}>BUSINESS NAME</Text>
            <TextInput
              style={styles.input}
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="e.g. Xtreme Repairs"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="words"
            />

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>YOUR NAME</Text>
            <TextInput
              style={styles.input}
              value={contactName}
              onChangeText={setContactName}
              placeholder="e.g. John Smith"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="words"
            />

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>EMAIL</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="e.g. john@example.com"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>PHONE</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 07700 900123"
              placeholderTextColor={colors.text.tertiary}
              keyboardType="phone-pad"
            />
          </View>
        </ScrollView>

        <View
          style={[
            styles.footer,
            keyboardUp && { paddingBottom: keyboardHeight + spacing.sm },
          ]}
        >
          <Button
            title={saving ? 'Saving...' : 'Save Changes'}
            variant="payment"
            size="lg"
            fullWidth
            onPress={handleSave}
            loading={saving}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },

  // Avatar / company image
  avatarContainer: {
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarInitial: {
    ...typography.display,
    color: colors.text.tertiary,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.payment,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.bg.screen,
  },
  avatarHint: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },

  // Form
  formCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: spacing.lg,
    ...shadows.sm,
  },
  fieldLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  input: {
    ...typography.body,
    color: colors.text.primary,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    height: layout.inputHeight,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginVertical: spacing.sm,
  },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
  },
  // SPT-56 — collapse the home-indicator pad when the keyboard is up.
  footerKeyboard: {
    paddingBottom: spacing.sm,
  },
});
