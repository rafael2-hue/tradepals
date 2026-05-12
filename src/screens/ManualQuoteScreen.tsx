import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ScreenContainer, ScreenHeader, Button, SettingsGroup, SettingsRow, AddressAutocomplete } from '../components/ui';
import VoiceDictationOverlay from '../components/ui/VoiceDictationOverlay';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { generateManualQuote } from '../lib/gemini-manual';
import { useKeyboard } from '../hooks/useKeyboardVisible';
import { useElectricianContext } from '../hooks/useElectricianContext';
import { useVoiceCapture } from '../hooks/useVoiceCapture';
import { parseVoiceToQuote } from '../lib/voice-quote-parser';

export default function ManualQuoteScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { visible: keyboardUp, height: keyboardHeight } = useKeyboard();
  const { isGuestMode } = useElectricianContext();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  // SPT-120 — captured when the customer picks a suggestion. Plumbed
  // through QuoteReview into the saved Job so JobDetail's map renders
  // instantly instead of having to re-geocode.
  const [addressLat, setAddressLat] = useState<number | undefined>(undefined);
  const [addressLng, setAddressLng] = useState<number | undefined>(undefined);
  const [addressVerified, setAddressVerified] = useState(false);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<{ uri: string; base64: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  // SPT-165 — voice dictation folded into the Estimate flow. Mirrors
  // ManualAuthoringScreen's pattern (mic in the header → overlay).
  const [voiceMode, setVoiceMode] = useState(false);

  const handleVoiceProcess = useCallback(async (transcript: string) => {
    try {
      const parsed = await parseVoiceToQuote(transcript);
      if (parsed.customerName && !name) setName(parsed.customerName);
      const summary = parsed.jobSummary?.trim();
      if (summary) {
        setDescription((prev) => (prev ? `${prev}\n${summary}` : summary));
      } else if (transcript.trim()) {
        setDescription((prev) => (prev ? `${prev}\n${transcript}` : transcript));
      }
    } catch {
      // Parsing failure — fall back to raw transcript so nothing is lost.
      setDescription((prev) => (prev ? `${prev}\n${transcript}` : transcript));
    }
    setVoiceMode(false);
    return null;
  }, [name]);

  const voice = useVoiceCapture({ onProcess: handleVoiceProcess });

  const handleAddPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled) return;

    const newPhotos = result.assets
      .filter((asset) => asset.base64)
      .map((asset) => ({ uri: asset.uri, base64: asset.base64! }));

    setPhotos((prev) => [...prev, ...newPhotos]);
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      Alert.alert('Description Required', 'Describe the work you need.');
      return;
    }

    setSubmitting(true);
    try {
      const quote = await generateManualQuote({
        name: name.trim() || 'Customer',
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        description: description.trim(),
        photos: photos.map((p) => p.base64),
      });

      const transcript = [{
        id: 'manual-1',
        role: 'system' as const,
        text: `Manual quote request from ${name.trim() || 'Customer'}: ${description.trim()}`,
        timestamp: Date.now(),
      }];
      navigation.replace('QuoteReview', {
        quote,
        transcript,
        equipment: [],
        source: 'manual',
        customerPhone: phone.trim() || undefined,
        customerEmail: email.trim() || undefined,
        // SPT-120 — pass through verified coords so saveJob can persist
        // them; if the customer free-typed without picking, these stay
        // undefined and the existing runtime-geocode fallback handles
        // the JobDetail map.
        customerLat: addressLat,
        customerLng: addressLng,
        customerAddressVerified: addressVerified,
      });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isTransient =
        msg.includes('temporarily busy') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('503') ||
        msg.includes('overloaded') ||
        msg.includes('Network') ||
        msg.includes('timed out');
      const isQuota =
        msg.includes('quota') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429');

      if (isQuota) {
        Alert.alert(
          'AI quota reached',
          'Daily limit hit. Contact support if this persists.',
          [{ text: 'OK' }],
        );
      } else if (isTransient) {
        Alert.alert(
          'AI is busy',
          "Didn't respond in time. Details are saved — tap Try Again.",
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Try Again', onPress: () => handleSubmit() },
          ],
        );
      } else {
        Alert.alert(
          "Couldn't generate quote",
          msg || 'Something went wrong. Details are saved — try again or tweak the description.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Try Again', onPress: () => handleSubmit() },
          ],
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader
        title={isGuestMode ? 'Describe Your Job' : 'Estimate'}
        onBack={() => {
          if (voiceMode) {
            voice.cancel?.();
            setVoiceMode(false);
            return;
          }
          navigation.goBack();
        }}
        rightAction={
          isGuestMode ? undefined : (
            <TouchableOpacity
              onPress={() => {
                if (voiceMode) {
                  voice.cancel?.();
                  setVoiceMode(false);
                } else {
                  setVoiceMode(true);
                }
              }}
              style={{ padding: spacing.xs }}
              activeOpacity={0.7}
              accessibilityLabel={voiceMode ? 'Exit voice mode' : 'Dictate estimate'}
            >
              <Ionicons
                name={voiceMode ? 'create-outline' : 'mic-outline'}
                size={22}
                color={voiceMode ? colors.accent : colors.text.secondary}
              />
            </TouchableOpacity>
          )
        }
      />

      {voiceMode && (
        <VoiceDictationOverlay
          voice={voice}
          topOffset={52}
          hint={
            voice.isProcessing
              ? 'Pulling out customer name and job summary'
              : 'Describe the job — customer, address, what needs doing'
          }
        />
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Contact details */}
        <View style={styles.formCard}>
          <TextInput
            style={styles.formInput}
            placeholder={isGuestMode ? 'Your Name' : 'Customer Name'}
            placeholderTextColor={colors.text.tertiary}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />
          <View style={styles.formDivider} />
          <TextInput
            style={styles.formInput}
            placeholder="Phone Number"
            placeholderTextColor={colors.text.tertiary}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <View style={styles.formDivider} />
          <TextInput
            style={styles.formInput}
            placeholder="Email Address"
            placeholderTextColor={colors.text.tertiary}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <View style={styles.formDivider} />
          {/* SPT-120 — search-as-you-type address picker. Falls through
              to plain typing if no suggestions match (verified stays
              false in that branch). */}
          <AddressAutocomplete
            value={address}
            onChange={({ address: a, lat, lng, verified }) => {
              setAddress(a);
              setAddressLat(lat);
              setAddressLng(lng);
              setAddressVerified(verified);
            }}
            placeholder="Property Address"
            textInputStyle={styles.formInput}
            containerStyle={styles.addressFieldWrap}
          />
        </View>

        {/* Photos */}
        <TouchableOpacity style={styles.photoBtn} onPress={handleAddPhotos} activeOpacity={0.7}>
          <Ionicons name="camera-outline" size={20} color={colors.accent} />
          <Text style={styles.photoBtnText}>Add Photos</Text>
        </TouchableOpacity>

        {photos.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.photoRow}
            contentContainerStyle={styles.photoRowContent}
          >
            {photos.map((photo, index) => (
              <View key={index} style={styles.photoThumb}>
                <Image source={{ uri: photo.uri }} style={styles.photoImage} />
                <TouchableOpacity
                  style={styles.photoRemove}
                  onPress={() => handleRemovePhoto(index)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <View style={styles.photoRemoveCircle}>
                    <Ionicons name="close" size={14} color={colors.white} />
                  </View>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Description */}
        <View style={styles.descriptionWrapper}>
          <TextInput
            style={styles.descriptionInput}
            placeholder={
              isGuestMode
                ? "E.g. 3 new kitchen sockets, wiring looks old, maybe a new consumer unit..."
                : "E.g. Customer wants 3 new kitchen sockets, old wiring, possible new consumer unit..."
            }
            placeholderTextColor={colors.text.tertiary}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{description.length} characters</Text>
        </View>

        {/* SPT-230 - Spacer reserves room for the absolute-positioned
            submit bar. When the keyboard is up the bar lifts by
            keyboardHeight (it's still position:absolute) so the spacer
            must GROW by keyboardHeight to let the last input scroll
            above the lifted bar. Auto-adjust was removed in this commit
            because it was double-counting against this manual padding. */}
        <View style={{ height: keyboardUp ? keyboardHeight + 120 : 120 }} />
      </ScrollView>

      {/* Floating submit — SPT-56: sits above the keyboard when one is up,
          otherwise flush at the bottom with home-indicator safe area. */}
      <View
        style={[
          styles.submitBar,
          keyboardUp && { bottom: keyboardHeight, paddingBottom: spacing.sm },
        ]}
      >
        <Button
          title={
            submitting
              ? 'Generating Quote...'
              : isGuestMode
                ? 'Get Quote'
                : 'Generate Estimate'
          }
          onPress={handleSubmit}
          loading={submitting}
          variant="payment"
          fullWidth
          iconLeft={<Ionicons name="sparkles" size={18} color={colors.white} />}
        />
      </View>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  submitBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 34,
    backgroundColor: colors.bg.screen,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.light,
  },

  // Form card
  formCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  formInput: {
    ...typography.body,
    color: colors.text.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  formDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing.lg,
  },
  // SPT-120 — wraps the autocomplete so the suggestion list dropping
  // out of the formCard pushes everything below (Photos / Description)
  // down rather than overlapping. The wrap has no styling itself; the
  // input inside still uses formInput's padding/typography.
  addressFieldWrap: {
    flex: 0,
  },

  // Photo button
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  photoBtnText: {
    ...typography.label,
    color: colors.text.primary,
  },
  photoRow: {
    marginBottom: spacing.lg,
  },
  photoRowContent: {
    gap: spacing.md,
  },
  // Larger 100px thumbnails
  photoThumb: {
    width: 100,
    height: 100,
    borderRadius: radii.md,
    overflow: 'hidden',
    ...shadows.sm,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoRemove: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
  },
  photoRemoveCircle: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  descriptionWrapper: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: layout.sectionGap,
    ...shadows.sm,
  },
  descriptionInput: {
    paddingHorizontal: layout.cardPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
    minHeight: 140,
  },
  charCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'right',
    paddingHorizontal: layout.cardPadding,
    paddingBottom: spacing.sm,
  },
});
