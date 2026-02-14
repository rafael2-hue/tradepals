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
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.accent} />
            </TouchableOpacity>
            <Text style={styles.pageTitle}>Manual Quote</Text>
          </View>

          {/* Contact Details */}
          <Text style={styles.sectionTitle}>Contact Details</Text>
          <View style={styles.card}>
            <TextInput
              style={styles.input}
              placeholder="Your Name"
              placeholderTextColor={colors.text.tertiary}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
            <View style={styles.inputSeparator} />
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              placeholderTextColor={colors.text.tertiary}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
            <View style={styles.inputSeparator} />
            <TextInput
              style={styles.input}
              placeholder="Email Address"
              placeholderTextColor={colors.text.tertiary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <View style={styles.inputSeparator} />
            <TextInput
              style={styles.input}
              placeholder="Property Address"
              placeholderTextColor={colors.text.tertiary}
              value={address}
              onChangeText={setAddress}
              autoCapitalize="words"
            />
          </View>

          {/* Photos */}
          <Text style={styles.sectionTitle}>Photos</Text>
          <TouchableOpacity style={styles.photoBox} onPress={handleAddPhotos}>
            <Ionicons name="camera-outline" size={32} color={colors.text.secondary} />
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
                  >
                    <Ionicons name="close-circle" size={22} color={colors.status.error} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {/* Description */}
          <Text style={styles.sectionTitle}>Describe the Work Needed</Text>
          <View style={styles.card}>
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
          >
            {submitting ? (
              <View style={styles.submitRow}>
                <ActivityIndicator size="small" color={colors.white} style={{ marginRight: 10 }} />
                <Text style={styles.submitText}>Generating Quote...</Text>
              </View>
            ) : (
              <Text style={styles.submitText}>Get Quote</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.grouped,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  backButton: {
    justifyContent: 'center',
    marginRight: 2,
  },
  pageTitle: {
    fontSize: 17,
    fontWeight: '400',
    color: colors.accent,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.bg.primary,
    borderRadius: 12,
    marginBottom: 24,
    overflow: 'hidden',
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.text.primary,
  },
  inputSeparator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: 16,
  },
  photoBox: {
    backgroundColor: colors.bg.primary,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border.light,
    borderStyle: 'dashed',
    paddingVertical: 32,
    alignItems: 'center',
    marginBottom: 12,
  },
  photoBoxText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.secondary,
    marginTop: 8,
  },
  photoBoxSubtext: {
    fontSize: 13,
    color: colors.text.tertiary,
    marginTop: 4,
  },
  photoRow: {
    marginBottom: 24,
  },
  photoRowContent: {
    gap: 10,
  },
  photoThumb: {
    width: 80,
    height: 80,
    borderRadius: 8,
    overflow: 'hidden',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
  },
  descriptionInput: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.text.primary,
    minHeight: 120,
  },
  submitButton: {
    backgroundColor: colors.accent,
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
});
