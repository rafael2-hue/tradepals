import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Linking,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { Material } from '../../types/quote';
import { formatGBP } from '../../lib/utils';
import NumericTextInput from './NumericTextInput';
import { SUPPLIER_PHONE_NUMBERS, SUPPLIER_BRANCH_FINDERS } from '../../lib/suppliers';

type Props = {
  material: Material & { id?: string };
  preferredSupplier?: string;
  /** 'customer' = customer pays for this part on the invoice. 'electrician' = you absorb the cost (part hidden from invoice). */
  allocation: 'customer' | 'electrician';
  onUpdate: (field: 'name' | 'quantity' | 'estimated_cost', value: string) => void;
  onRemove: () => void;
  onToggleAllocation: () => void;
};

const supplierDescriptions: Record<string, string> = {
  Screwfix: 'Search on Screwfix',
  Toolstation: 'Search on Toolstation',
  Google: 'Search across retailers',
};

function digitsOnly(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

export default function PartCard({
  material,
  preferredSupplier,
  allocation,
  onUpdate,
  onRemove,
  onToggleAllocation,
}: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [modalVisible, setModalVisible] = useState(false);

  const sortedSuppliers = [...(material.supplier_suggestions || [])].sort((a, b) => {
    if (a.supplier === preferredSupplier) return -1;
    if (b.supplier === preferredSupplier) return 1;
    return 0;
  });

  const totalCost = material.estimated_cost * material.quantity;
  const allocationLabel = allocation === 'electrician' ? 'You absorb' : 'Customer pays';

  return (
    <>
      <View style={styles.card}>
        {/* Row 1: Name + remove */}
        <View style={styles.nameRow}>
          <TextInput
            style={styles.nameInput}
            value={material.name}
            onChangeText={(v) => onUpdate('name', v)}
            placeholder="Part name"
            placeholderTextColor={colors.text.tertiary}
          />
          <TouchableOpacity onPress={onRemove} style={styles.removeBtn} hitSlop={8} accessibilityRole="button">
            <Ionicons name="close" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        </View>

        <View style={styles.divider} />

        {/* Row 2: Qty + Cost side by side */}
        <View style={styles.qtyCostRow}>
          <View style={styles.qtyField}>
            <Text style={styles.fieldLabel}>Qty</Text>
            <NumericTextInput
              style={styles.numericInput}
              value={material.quantity}
              onChangeValue={(n) => onUpdate('quantity', String(n))}
              placeholder="1"
              placeholderTextColor={colors.text.tertiary}
            />
          </View>
          <View style={styles.vDivider} />
          <View style={styles.costField}>
            <Text style={styles.fieldLabel}>{'\u00A3'} Cost each</Text>
            <NumericTextInput
              style={styles.numericInput}
              value={material.estimated_cost}
              onChangeValue={(n) => onUpdate('estimated_cost', String(n))}
              placeholder="0"
              placeholderTextColor={colors.text.tertiary}
            />
          </View>
        </View>

        {totalCost > 0 && material.quantity > 1 && (
          <>
            <View style={styles.divider} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatGBP(totalCost)}</Text>
            </View>
          </>
        )}

        <View style={styles.divider} />

        {/* Row 3: Allocation toggle */}
        <TouchableOpacity
          style={styles.allocationRow}
          onPress={onToggleAllocation}
          activeOpacity={0.6}
         accessibilityRole="button">
          <Ionicons
            name={allocation === 'customer' ? 'person-outline' : 'build-outline'}
            size={16}
            color={allocation === 'customer' ? colors.accent : colors.text.secondary}
          />
          <Text style={[styles.allocationText, allocation === 'electrician' && { color: colors.text.secondary }]}>
            {allocationLabel}
          </Text>
          <Ionicons name="swap-horizontal-outline" size={14} color={colors.text.tertiary} />
        </TouchableOpacity>

        {sortedSuppliers.length > 0 && (
          <>
            <View style={styles.divider} />

            {/* SPT-174 — Row 4: 'Pickup' opens a supplier-call sheet
                so the electrician can ring a supplier to confirm
                stock and arrange collection, instead of just opening
                a search results page. */}
            <TouchableOpacity
              style={styles.findRow}
              onPress={() => setModalVisible(true)}
              activeOpacity={0.6}
             accessibilityRole="button">
              <Ionicons name="call-outline" size={14} color={colors.accent} />
              <Text style={styles.findText}>Call a supplier to pick up</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.text.tertiary} />
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Supplier bottom-sheet modal — matches the app's grouped-card pattern */}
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
         accessibilityRole="button">
          <TouchableOpacity activeOpacity={1} style={styles.modalContent} accessibilityRole="button">
            <View style={styles.modalHandle} />

            <Text style={styles.modalOverline}>Call a supplier</Text>
            <Text style={styles.modalTitle} numberOfLines={2}>
              {material.name || 'Part'}
            </Text>
            <Text style={styles.modalSubtitle}>
              Ring to confirm stock, then arrange collection or
              delivery. Tap a number to dial — or use Search /
              Find branch if you'd rather.
            </Text>

            {/* SPT-174 — Grouped supplier list. For each known
                supplier we now show a call action (primary), a
                'Find branch' link (for local stock/numbers), and the
                old 'Search on X' link (fallback). */}
            <View style={styles.supplierGroup}>
              {sortedSuppliers.map((s, i) => {
                const phone = SUPPLIER_PHONE_NUMBERS[s.supplier];
                const branchFinder = SUPPLIER_BRANCH_FINDERS[s.supplier];
                const description = supplierDescriptions[s.supplier] || `Search on ${s.supplier}`;
                const isPreferred = s.supplier === preferredSupplier;
                const isLast = i === sortedSuppliers.length - 1;

                return (
                  <React.Fragment key={i}>
                    <View style={styles.supplierRow}>
                      <View style={styles.supplierInfo}>
                        <View style={styles.supplierNameRow}>
                          <Text style={styles.supplierName}>{s.supplier}</Text>
                          {isPreferred && (
                            <View style={styles.preferredBadge}>
                              <Text style={styles.preferredBadgeText}>Preferred</Text>
                            </View>
                          )}
                        </View>
                        {phone ? (
                          <TouchableOpacity
                            onPress={() => {
                              Linking.openURL(`tel:${digitsOnly(phone)}`);
                              setModalVisible(false);
                            }}
                            activeOpacity={0.6}
                           accessibilityRole="button">
                            <Text style={styles.supplierPhone}>{phone}</Text>
                          </TouchableOpacity>
                        ) : null}
                        <View style={styles.supplierLinkRow}>
                          {branchFinder ? (
                            <TouchableOpacity
                              onPress={() => {
                                Linking.openURL(branchFinder);
                                setModalVisible(false);
                              }}
                              activeOpacity={0.6}
                             accessibilityRole="button">
                              <Text style={styles.supplierLink}>Find branch</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            onPress={() => {
                              Linking.openURL(s.search_url);
                              setModalVisible(false);
                            }}
                            activeOpacity={0.6}
                           accessibilityRole="button">
                            <Text style={styles.supplierLink}>{description}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      {phone ? (
                        <TouchableOpacity
                          style={styles.callBtn}
                          onPress={() => {
                            Linking.openURL(`tel:${digitsOnly(phone)}`);
                            setModalVisible(false);
                          }}
                          activeOpacity={0.6}
                         accessibilityRole="button">
                          <Ionicons name="call" size={16} color={colors.text.inverse} />
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={() => {
                            Linking.openURL(s.search_url);
                            setModalVisible(false);
                          }}
                          activeOpacity={0.6}
                         accessibilityRole="button">
                          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
                        </TouchableOpacity>
                      )}
                    </View>
                    {!isLast && <View style={styles.supplierDivider} />}
                  </React.Fragment>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
              activeOpacity={0.6}
             accessibilityRole="button">
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  // Full-width card matching the formCard pattern used by line items.
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing.lg,
  },

  // Name row
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nameInput: {
    ...typography.body,
    color: colors.text.primary,
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  removeBtn: {
    padding: spacing.md,
  },

  // Qty + Cost row
  qtyCostRow: {
    flexDirection: 'row',
  },
  qtyField: {
    flex: 1,
  },
  costField: {
    flex: 1,
  },
  vDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  numericInput: {
    ...typography.body,
    color: colors.text.primary,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md + 2,
    paddingTop: spacing.xs,
  },

  // Total row (only shown when qty > 1)
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
  },
  totalLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totalValue: {
    ...typography.label,
    color: colors.text.primary,
  },

  // Allocation toggle
  allocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  allocationText: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
  },

  // Find this part
  findRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  findText: {
    ...typography.bodySm,
    color: colors.accent,
    flex: 1,
    fontWeight: '600',
  },

  // Modal — bottom sheet matching the rest of the app's visual language
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.bg.overlay,
  },
  modalContent: {
    backgroundColor: colors.bg.card,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl + spacing.xl,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border.default,
    alignSelf: 'center',
    marginBottom: spacing.xl,
  },
  modalOverline: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.xs,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  modalSubtitle: {
    ...typography.bodySm,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },

  // Grouped supplier list — one white card shell with inner row dividers,
  // matching the SettingsGroup pattern used across the app.
  supplierGroup: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    overflow: 'hidden',
    ...shadows.sm,
  },
  supplierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  supplierInfo: {
    flex: 1,
  },
  supplierNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  supplierName: {
    ...typography.body,
    color: colors.text.primary,
    fontWeight: '600',
  },
  supplierDescription: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  supplierPhone: {
    ...typography.body,
    color: colors.payment,
    marginTop: 2,
  },
  supplierLinkRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 4,
  },
  supplierLink: {
    ...typography.caption,
    color: colors.payment,
  },
  callBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  supplierDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: spacing.lg,
  },
  preferredBadge: {
    backgroundColor: colors.primary,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  preferredBadgeText: {
    ...typography.caption,
    color: colors.white,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
  },

  // Close button — subtle, consistent with other cancel/dismiss buttons
  closeButton: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    marginTop: spacing.lg,
  },
  closeButtonText: {
    ...typography.label,
    color: colors.text.tertiary,
  },
});
