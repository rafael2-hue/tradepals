// SPT-217 / SPT-232 — electrician picks invoice branding. Four things:
//
//   1. LOGO — optional PNG/JPG uploaded to Supabase Storage
//      (avatars bucket, invoice-logos/<userId>.<ext>), persisted on
//      electricians.invoice_logo_url. Renders at the top of every
//      invoice (in-app preview + PDF + customer-facing view).
//      (SPT-232 — the part missing from the original MVP.)
//      (SPT-235 — moved off the shared logo_url column so changing
//      the invoice logo here no longer also changes the in-app
//      profile avatar in EditDetailsScreen / tab-root header.)
//   2. PRIMARY COLOUR — drives the Pay button + the letter-avatar
//      fallback when no logo. Persisted to
//      electricians.invoice_brand_color (migration 029). Picked via
//      the shared HSV ColorPicker — full colour space, not 8 presets.
//   3. SECONDARY COLOUR — drives the divider line under the
//      header + line work. Persisted to
//      electricians.invoice_secondary_color (migration 030).
//   4. PAY BUTTON TEXT — optional override for the customer-facing
//      Pay button label. Empty / null = fall back to auto "Pay £{amount}".
//      Persisted to electricians.invoice_button_text (migration 030).
//
// Save semantics: text + colour fields are STAGED in local draft
// state and only written to the DB when the user taps the sticky
// Save button at the bottom. Closing the sheet with a dirty draft
// surfaces a "Discard changes?" confirm. Logo upload is the one
// exception — it commits immediately because file upload is async
// and visible (shows uploading spinner). On Save we also call
// refreshProfile so the cached `electrician` in AuthContext picks
// up the new values everywhere it's read (e.g. CustomerInvoiceScreen,
// invoice-pdf.ts wiring in OfficialQuoteScreen).

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../hooks/useColors';
import { colors as staticColors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import Button from '../components/ui/Button';
import ColorPicker from '../components/ui/ColorPicker';

// SPT-276 — defaults pull from the static design tokens so a palette
// shift in colors.ts cascades here too. Static (not useColors) because
// module-level constants can't subscribe to a hook.
const DEFAULT_PRIMARY = staticColors.payment;
const DEFAULT_SECONDARY = staticColors.accent;

export default function InvoiceBrandingScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, electrician, refreshProfile } = useAuth();
  const { visible: keyboardVisible, height: keyboardHeight, meta } = useKeyboard();

  // Saved values from the server — what the form is "clean" against.
  // The dirty check compares draft vs. these to decide whether Save
  // is enabled and whether to confirm-discard on close.
  const saved = useMemo(() => {
    const e = electrician as any;
    return {
      primaryColor: e?.invoice_brand_color || DEFAULT_PRIMARY,
      secondaryColor: e?.invoice_secondary_color || DEFAULT_SECONDARY,
      buttonText: e?.invoice_button_text ?? '',
    };
  }, [electrician]);

  // Draft state — what the user is editing, not yet committed.
  const [primaryColor, setPrimaryColor] = useState<string>(saved.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState<string>(saved.secondaryColor);
  const [buttonText, setButtonText] = useState<string>(saved.buttonText);
  // Logo lives outside the draft model — it commits immediately.
  const [logoUrl, setLogoUrl] = useState<string | null>(
    (electrician as any)?.invoice_logo_url ?? null,
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Re-hydrate when the electrician record loads/changes externally.
  useEffect(() => {
    setPrimaryColor(saved.primaryColor);
    setSecondaryColor(saved.secondaryColor);
    setButtonText(saved.buttonText);
    setLogoUrl((electrician as any)?.invoice_logo_url ?? null);
  }, [electrician, saved.primaryColor, saved.secondaryColor, saved.buttonText]);

  const isDirty =
    primaryColor.toUpperCase() !== saved.primaryColor.toUpperCase() ||
    secondaryColor.toUpperCase() !== saved.secondaryColor.toUpperCase() ||
    buttonText !== saved.buttonText;

  // Sticky Save bar — slides flush to the keyboard. Same animation
  // pattern as ManualAuthoringScreen (CLAUDE.md canonical reference).
  const padBottom = useRef(new Animated.Value(34)).current;
  useEffect(() => {
    Animated.timing(padBottom, {
      toValue: keyboardVisible ? keyboardHeight + spacing.sm : 34,
      duration: meta.duration,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [keyboardVisible, keyboardHeight, meta.duration, padBottom]);

  // Save: write all three text/colour fields in one update, refresh
  // the AuthContext electrician cache, then dismiss.
  const onSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    const { error } = await supabase
      .from('electricians')
      .update({
        invoice_brand_color: primaryColor,
        invoice_secondary_color: secondaryColor,
        invoice_button_text: buttonText.trim() || null,
      })
      .eq('id', user.id);
    setSaving(false);
    if (error) {
      Alert.alert('Could not save', error.message || 'Please try again.');
      return;
    }
    await refreshProfile();
    navigation.goBack();
  };

  const onClose = () => {
    if (!isDirty) {
      navigation.goBack();
      return;
    }
    Alert.alert(
      'Discard changes?',
      'Your branding edits will be lost.',
      [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => navigation.goBack() },
      ],
    );
  };

  // ── Logo (immediate-save, async file upload) ────────────────────
  const onPickLogo = async () => {
    if (!user?.id) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      Alert.alert('Upload failed', 'Could not read the image. Please try again.');
      return;
    }

    setUploading(true);
    try {
      const binary = atob(asset.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
      // SPT-235 — separate storage path from the profile avatar so
      // uploading an invoice logo doesn't overwrite the avatar file.
      // Profile avatar continues to live at avatars/logos/<id>.<ext>.
      const filePath = `invoice-logos/${user.id}.${ext}`;
      const contentType = ext === 'png' ? 'image/png' : 'image/jpeg';

      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(filePath, bytes, { contentType, upsert: true });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
      // Cache-buster — same path overwrites, but RN Image cache would
      // otherwise keep showing the old logo until a full reload.
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      await supabase
        .from('electricians')
        .update({ invoice_logo_url: publicUrl })
        .eq('id', user.id);

      setLogoUrl(publicUrl);
      await refreshProfile();
    } catch (e: any) {
      Alert.alert('Upload failed', e?.message || 'Could not upload your logo. Please try again.');
    }
    setUploading(false);
  };

  const onRemoveLogo = () => {
    if (!user?.id) return;
    Alert.alert(
      'Remove logo?',
      'Your invoices will show your business initial in your brand colour instead.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            // SPT-235 — only clears the invoice logo. Profile avatar
            // (logo_url) is untouched by removing the invoice logo.
            await supabase
              .from('electricians')
              .update({ invoice_logo_url: null })
              .eq('id', user.id);
            setLogoUrl(null);
            await refreshProfile();
          },
        },
      ],
    );
  };

  const businessName = electrician?.business_name || 'Your Business';
  const initial = businessName.trim().charAt(0).toUpperCase() || 'B';

  // The preview's Pay button label mirrors what the customer sees:
  // explicit override if set, else auto "Pay £{amount}".
  const previewButtonLabel = buttonText.trim() || 'Pay £550.00';

  return (
    <View style={styles.root}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Invoice branding</Text>
        <TouchableOpacity
          onPress={onClose}
          hitSlop={10}
          style={styles.closeBtn}
          activeOpacity={0.7}
         accessibilityRole="button">
          <Ionicons name="close" size={18} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* PREVIEW — faithful invoice header, mirrors invoice-pdf.ts so
            the electrician sees exactly what the customer will get. */}
        <Text style={styles.sectionLabel}>PREVIEW</Text>
        <View style={styles.invoicePreview}>
          <View style={styles.previewHeaderRow}>
            <View style={styles.previewHeaderLeft}>
              {logoUrl ? (
                <Image
                  source={{ uri: logoUrl }}
                  style={styles.previewLogo}
                  resizeMode="contain"
                />
              ) : (
                <View style={[styles.previewAvatar, { backgroundColor: primaryColor }]}>
                  <Text style={styles.previewAvatarLetter}>{initial}</Text>
                </View>
              )}
              <Text style={styles.previewBusinessName} numberOfLines={1}>
                {businessName}
              </Text>
              <Text style={styles.previewSubtitle}>Electrical Services</Text>
            </View>
            <View style={styles.previewHeaderRight}>
              <Text style={styles.previewInvoiceLabel}>INVOICE</Text>
              <Text style={styles.previewInvoiceNumber}>#INV-0001</Text>
            </View>
          </View>

          <View style={[styles.previewDivider, { backgroundColor: secondaryColor }]} />

          <View style={styles.previewItemRow}>
            <Text style={styles.previewItemDesc}>Consumer unit replacement</Text>
            <Text style={styles.previewItemPrice}>£550.00</Text>
          </View>

          <View style={styles.previewTotalRow}>
            <Text style={styles.previewTotalLabel}>Total</Text>
            <Text style={styles.previewTotalValue}>£550.00</Text>
          </View>

          <View style={[styles.previewPayButton, { backgroundColor: primaryColor }]}>
            <Text style={styles.previewPayLabel}>{previewButtonLabel}</Text>
          </View>
        </View>

        {/* LOGO */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>LOGO</Text>
        {logoUrl ? (
          <View style={styles.logoFilledRow}>
            <Image source={{ uri: logoUrl }} style={styles.logoThumb} resizeMode="contain" />
            <View style={styles.logoFilledActions}>
              <TouchableOpacity
                onPress={onPickLogo}
                style={styles.logoActionBtn}
                activeOpacity={0.7}
                disabled={uploading}
               accessibilityRole="button">
                <Text style={styles.logoActionText}>Replace</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onRemoveLogo}
                style={[styles.logoActionBtn, styles.logoActionBtnDestructive]}
                activeOpacity={0.7}
                disabled={uploading}
               accessibilityRole="button">
                <Text style={[styles.logoActionText, styles.logoActionTextDestructive]}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            onPress={onPickLogo}
            style={styles.logoUploadCard}
            activeOpacity={0.7}
            disabled={uploading}
           accessibilityRole="button">
            {uploading ? (
              <ActivityIndicator color={colors.text.secondary} />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={28} color={colors.text.secondary} />
                <Text style={styles.logoUploadTitle}>Upload your logo</Text>
                <Text style={styles.logoUploadHint}>PNG or JPG, shown on every invoice</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* PAY BUTTON TEXT — moved up so it's not buried below the
            colour pickers. Most electricians want a quick override
            ("Pay deposit", "Settle account") — they shouldn't have to
            scroll to find it. */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>PAY BUTTON TEXT</Text>
        <Text style={styles.sectionHint}>
          Leave blank to auto-show "Pay £{'{amount}'}"
        </Text>
        <TextInput
          style={styles.buttonTextInput}
          value={buttonText}
          onChangeText={setButtonText}
          placeholder='e.g. "Pay deposit" or "Settle account"'
          placeholderTextColor={colors.text.tertiary}
          maxLength={30}
          returnKeyType="done"
        />

        {/* PRIMARY COLOUR — drives the Pay button + letter-avatar. */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>PRIMARY COLOUR</Text>
        <Text style={styles.sectionHint}>Pay button + accents</Text>
        <ColorPicker value={primaryColor} onChange={setPrimaryColor} />

        {/* SECONDARY COLOUR — drives the divider + line work. */}
        <Text style={[styles.sectionLabel, { marginTop: spacing.xl }]}>SECONDARY COLOUR</Text>
        <Text style={styles.sectionHint}>Divider lines + line work</Text>
        <ColorPicker value={secondaryColor} onChange={setSecondaryColor} />
      </ScrollView>

      {/* Sticky Save bar — pinned to the bottom, slides with the
          keyboard so the button never hides behind it. */}
      <Animated.View style={[styles.saveBar, { paddingBottom: padBottom }]}>
        <Button
          title={isDirty ? 'Save branding' : 'Saved'}
          onPress={onSave}
          variant="payment"
          fullWidth
          disabled={!isDirty || saving}
          loading={saving}
        />
      </Animated.View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.bg.screen,
    },
    sheetHeader: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetTitle: {
      ...typography.h2,
      color: colors.text.primary,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.bg.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scroll: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: spacing.xxxl + 64, // clear the sticky save bar
    },
    sectionLabel: {
      ...typography.overline,
      color: colors.text.tertiary,
      marginBottom: spacing.xs,
    },
    sectionHint: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginBottom: spacing.md,
    },
    buttonTextInput: {
      backgroundColor: colors.bg.input,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      ...typography.body,
      color: colors.text.primary,
    },
    // Invoice header preview — mirrors invoice-pdf.ts.
    invoicePreview: {
      backgroundColor: colors.bg.card,
      borderRadius: radii.lg,
      padding: spacing.lg,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 2,
    },
    previewHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    previewHeaderLeft: { flex: 1 },
    previewHeaderRight: { alignItems: 'flex-end' },
    previewLogo: {
      height: 40,
      width: 120,
      marginBottom: spacing.sm,
    },
    previewAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    previewAvatarLetter: {
      ...typography.h3,
      color: colors.white,
    },
    previewBusinessName: {
      ...typography.h3,
      color: colors.text.primary,
      letterSpacing: -0.3,
    },
    previewSubtitle: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 2,
    },
    previewInvoiceLabel: {
      ...typography.overline,
      color: colors.text.primary,
      fontSize: 13,
      letterSpacing: 1.8,
    },
    previewInvoiceNumber: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 2,
    },
    previewDivider: {
      height: 2,
      marginTop: spacing.md,
      marginBottom: spacing.md,
    },
    previewItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
    },
    previewItemDesc: {
      ...typography.body,
      color: colors.text.primary,
      flex: 1,
    },
    previewItemPrice: {
      ...typography.body,
      color: colors.text.primary,
    },
    previewTotalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingTop: spacing.sm,
      marginTop: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
    },
    previewTotalLabel: {
      ...typography.label,
      color: colors.text.primary,
    },
    previewTotalValue: {
      ...typography.label,
      color: colors.text.primary,
    },
    previewPayButton: {
      borderRadius: radii.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
      marginTop: spacing.md,
    },
    previewPayLabel: {
      ...typography.label,
      color: colors.white,
    },
    // Logo upload affordance — passive surface, no border.
    logoUploadCard: {
      backgroundColor: colors.bg.input,
      borderRadius: radii.lg,
      paddingVertical: spacing.xl,
      alignItems: 'center',
      gap: spacing.sm,
    },
    logoUploadTitle: {
      ...typography.label,
      color: colors.text.primary,
    },
    logoUploadHint: {
      ...typography.caption,
      color: colors.text.tertiary,
    },
    logoFilledRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: colors.bg.input,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    logoThumb: {
      width: 80,
      height: 56,
    },
    logoFilledActions: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    logoActionBtn: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.pill,
      backgroundColor: colors.bg.card,
    },
    logoActionBtnDestructive: {
      backgroundColor: 'transparent',
    },
    logoActionText: {
      ...typography.label,
      color: colors.text.primary,
      fontSize: 14,
    },
    logoActionTextDestructive: {
      color: colors.status.error,
    },
    // Sticky bottom Save bar.
    saveBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.md,
      backgroundColor: colors.bg.screen,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border.light,
    },
  });
