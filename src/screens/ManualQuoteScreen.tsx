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
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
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
      navigation.replace('QuoteReview', { quote, transcript, equipment: [], source: 'manual' });
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to generate quote. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            activeOpacity={0.6}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Manual Quote</Text>
          <View style={{ width: 22 }} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Headline */}
          <Text style={styles.headline}>Tell us about{'\n'}your project</Text>
          <Text style={styles.subtitle}>
            Fill in the details below and we will generate an instant quote for you.
          </Text>

          {/* Contact Details */}
          <Text style={styles.sectionLabel}>CONTACT DETAILS</Text>
          <View style={styles.inputGroup}>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Your Name"
                placeholderTextColor={colors.text.tertiary}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Phone Number"
                placeholderTextColor={colors.text.tertiary}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
            </View>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Email Address"
                placeholderTextColor={colors.text.tertiary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Property Address"
                placeholderTextColor={colors.text.tertiary}
                value={address}
                onChangeText={setAddress}
                autoCapitalize="words"
              />
            </View>
          </View>

          {/* Photos */}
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

          {/* Description */}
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
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
          >
            {submitting ? (
              <View style={styles.submitRow}>
                <ActivityIndicator size="small" color={colors.white} style={{ marginRight: spacing.md }} />
                <Text style={styles.submitText}>Generating Quote...</Text>
              </View>
            ) : (
              <Text style={styles.submitText}>Get Quote</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: spacing.xxxl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.sectionGap,
  },
  headline: {
    ...typography.displaySm,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xxxl,
  },
  sectionLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  inputGroup: {
    gap: spacing.md,
    marginBottom: layout.sectionGap,
  },
  inputWrapper: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
  },
  input: {
    height: layout.inputHeight,
    paddingHorizontal: layout.cardPadding,
    ...typography.body,
    color: colors.text.primary,
  },
  photoBox: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  photoIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.default,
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
    marginBottom: layout.sectionGap,
  },
  photoRowContent: {
    gap: spacing.md,
  },
  photoThumb: {
    width: 80,
    height: 80,
    borderRadius: radii.md,
    overflow: 'hidden',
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
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  descriptionWrapper: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    marginBottom: layout.sectionGap,
  },
  descriptionInput: {
    paddingHorizontal: layout.cardPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
    minHeight: 140,
  },
  submitButton: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitText: {
    ...typography.button,
    color: colors.text.inverse,
  },
});
