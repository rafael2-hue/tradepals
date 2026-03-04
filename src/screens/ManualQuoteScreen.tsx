import React, { useState } from 'react';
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
import { ScreenContainer, ScreenHeader, Button, SettingsGroup, SettingsRow } from '../components/ui';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { generateManualQuote } from '../lib/gemini-manual';

export default function ManualQuoteScreen({ navigation }: { navigation: any }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<{ uri: string; base64: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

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
      Alert.alert('Description Required', 'Please describe the electrical work you need.');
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
      });
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to generate quote. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Manual Quote" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
      >
        {/* Headline */}
        <Text style={styles.headline}>Tell us about{'\n'}your project</Text>

        {/* Contact details — iOS grouped rows */}
        <SettingsGroup title="Contact Details">
          <SettingsRow
            label="Name"
            rightContent={
              <TextInput
                style={styles.rowInput}
                placeholder="Your Name"
                placeholderTextColor={colors.text.tertiary}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            }
          />
          <SettingsRow
            label="Phone"
            rightContent={
              <TextInput
                style={styles.rowInput}
                placeholder="Phone Number"
                placeholderTextColor={colors.text.tertiary}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            }
          />
          <SettingsRow
            label="Email"
            rightContent={
              <TextInput
                style={styles.rowInput}
                placeholder="Email Address"
                placeholderTextColor={colors.text.tertiary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            }
          />
          <SettingsRow
            label="Address"
            rightContent={
              <TextInput
                style={styles.rowInput}
                placeholder="Property Address"
                placeholderTextColor={colors.text.tertiary}
                value={address}
                onChangeText={setAddress}
                autoCapitalize="words"
              />
            }
          />
        </SettingsGroup>

        {/* Photos — dashed border upload */}
        <Text style={styles.sectionLabel}>PHOTOS</Text>
        <TouchableOpacity style={styles.photoBox} onPress={handleAddPhotos} activeOpacity={0.7}>
          <View style={styles.photoIconCircle}>
            <Ionicons name="camera-outline" size={24} color={colors.text.primary} />
          </View>
          <Text style={styles.photoBoxText}>Tap to add photos</Text>
          <Text style={styles.photoBoxSubtext}>
            Show the electrical work, consumer unit, or any issues
          </Text>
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

        {/* Description with character count */}
        <Text style={styles.sectionLabel}>DESCRIBE THE WORK</Text>
        <View style={styles.descriptionWrapper}>
          <TextInput
            style={styles.descriptionInput}
            placeholder="E.g. I need 3 new sockets installed in my kitchen, the wiring looks old and I'm not sure if the consumer unit needs replacing..."
            placeholderTextColor={colors.text.tertiary}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{description.length} characters</Text>
        </View>

        {/* Submit */}
        <Button
          title={submitting ? "Generating Quote..." : "Get Quote"}
          onPress={handleSubmit}
          loading={submitting}
        />

        <View style={{ height: 120 }} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
  },
  headline: {
    ...typography.displaySm,
    color: colors.text.primary,
    marginBottom: spacing.xxl,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
    marginTop: spacing.xl,
  },
  rowInput: {
    ...typography.body,
    color: colors.text.primary,
    textAlign: 'left',
    flex: 1,
    paddingVertical: 0,
  },

  // Photo upload — dashed border
  photoBox: {
    borderWidth: 2,
    borderColor: colors.border.default,
    borderStyle: 'dashed',
    borderRadius: radii.md,
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  photoIconCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  photoBoxText: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  photoBoxSubtext: {
    ...typography.caption,
    color: colors.text.tertiary,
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
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.default,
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
