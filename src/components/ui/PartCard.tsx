import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { Material } from '../../types/quote';

type Props = {
  material: Material;
  preferredSupplier?: string;
  allocationLabel?: string;
  onToggleAllocation?: () => void;
};

const supplierBranding: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  Screwfix: { icon: 'construct-outline', color: '#E55302' },
  Toolstation: { icon: 'hammer-outline', color: '#FFD700' },
  Google: { icon: 'search-outline', color: '#4285F4' },
};

export default function PartCard({
  material,
  preferredSupplier,
  allocationLabel,
  onToggleAllocation,
}: Props) {
  const [modalVisible, setModalVisible] = useState(false);

  const sortedSuppliers = [...material.supplier_suggestions].sort((a, b) => {
    if (a.supplier === preferredSupplier) return -1;
    if (b.supplier === preferredSupplier) return 1;
    return 0;
  });

  const totalCost = material.estimated_cost * material.quantity;

  return (
    <>
      <TouchableOpacity
        style={styles.card}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.7}
      >
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={2}>{material.name}</Text>
          <View style={styles.qtyBadge}>
            <Text style={styles.qtyText}>x{material.quantity}</Text>
          </View>
        </View>

        {material.estimated_cost > 0 && (
          <Text style={styles.cost}>
            {'\u00A3'}{totalCost.toLocaleString()}
            {material.quantity > 1
              ? ` (\u00A3${material.estimated_cost.toLocaleString()} each)`
              : ''}
          </Text>
        )}

        {allocationLabel && (
          <View style={styles.allocationRow}>
            <Ionicons
              name={allocationLabel === 'Customer pays' ? 'person-outline' : 'build-outline'}
              size={12}
              color={colors.text.secondary}
            />
            <Text style={styles.allocationText}>{allocationLabel}</Text>
          </View>
        )}

        <View style={styles.tapHint}>
          <Ionicons name="open-outline" size={12} color={colors.text.tertiary} />
          <Text style={styles.tapHintText}>Tap to find parts</Text>
        </View>
      </TouchableOpacity>

      {/* Supplier Popup Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />

            <Text style={styles.modalTitle}>{material.name}</Text>
            <Text style={styles.modalSubtitle}>
              Qty: {material.quantity}
              {material.estimated_cost > 0
                ? ` \u2022 Est. \u00A3${totalCost.toLocaleString()}`
                : ''}
            </Text>

            {onToggleAllocation && (
              <TouchableOpacity
                style={styles.allocationToggle}
                onPress={onToggleAllocation}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={allocationLabel === 'Customer pays' ? 'person-outline' : 'build-outline'}
                  size={18}
                  color={colors.accent}
                />
                <Text style={styles.allocationToggleText}>
                  {allocationLabel === 'Customer pays'
                    ? 'Charged to customer'
                    : 'You absorb this cost'}
                </Text>
                <Ionicons name="swap-horizontal-outline" size={16} color={colors.text.tertiary} />
              </TouchableOpacity>
            )}

            <Text style={styles.supplierHeading}>Find this part</Text>

            {sortedSuppliers.map((s, i) => {
              const branding = supplierBranding[s.supplier] || { icon: 'open-outline' as const, color: colors.primary };
              const isPreferred = s.supplier === preferredSupplier;

              return (
                <TouchableOpacity
                  key={i}
                  style={[styles.supplierRow, isPreferred && styles.supplierRowPreferred]}
                  onPress={() => {
                    Linking.openURL(s.search_url);
                    setModalVisible(false);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.supplierIcon, { backgroundColor: branding.color + '15' }]}>
                    <Ionicons name={branding.icon} size={20} color={branding.color} />
                  </View>
                  <View style={styles.supplierInfo}>
                    <Text style={styles.supplierName}>{s.supplier}</Text>
                    {isPreferred && (
                      <Text style={styles.preferredLabel}>Preferred</Text>
                    )}
                  </View>
                  <Ionicons name="open-outline" size={18} color={colors.text.tertiary} />
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 200,
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  name: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.sm,
    lineHeight: 20,
  },
  qtyBadge: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  qtyText: {
    ...typography.captionBold,
    color: colors.text.secondary,
  },
  cost: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  allocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: spacing.sm,
  },
  allocationText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  tapHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  tapHintText: {
    ...typography.caption,
    color: colors.text.tertiary,
    fontSize: 11,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: colors.bg.card,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl + spacing.xl,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border.default,
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  modalSubtitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.xl,
  },
  allocationToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  allocationToggleText: {
    ...typography.label,
    color: colors.text.primary,
    flex: 1,
  },
  supplierHeading: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  supplierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radii.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.bg.input,
  },
  supplierRowPreferred: {
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.statusBg.warning,
  },
  supplierIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  supplierInfo: {
    flex: 1,
  },
  supplierName: {
    ...typography.label,
    color: colors.text.primary,
  },
  preferredLabel: {
    ...typography.caption,
    color: colors.accent,
    marginTop: 1,
  },
  closeButton: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    marginTop: spacing.md,
  },
  closeButtonText: {
    ...typography.label,
    color: colors.text.secondary,
  },
});
