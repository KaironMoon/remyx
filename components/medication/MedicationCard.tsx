import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet, Alert} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {MedicationWithSchedules} from '../../types/medication.types';
import {Colors} from '../../constants/Colors';
import {Typography} from '../../constants/Typography';

interface MedicationCardProps {
  medication: MedicationWithSchedules;
  onEdit: () => void;
  onDelete: () => void;
}

export const MedicationCard: React.FC<MedicationCardProps> = ({
  medication,
  onEdit,
  onDelete,
}) => {
  const handleDelete = () => {
    Alert.alert(
      '약 삭제',
      `${medication.name}을(를) 삭제하시겠습니까?`,
      [
        {text: '취소', style: 'cancel'},
        {text: '삭제', style: 'destructive', onPress: onDelete},
      ],
    );
  };

  const timesText = medication.schedules
    .map(s => s.time)
    .sort()
    .join(', ');

  const remainingDoses = medication.inventoryCount > 0
    ? Math.floor(medication.inventoryCount / medication.dosageAmount)
    : null;

  const isLowInventory = remainingDoses !== null && remainingDoses <= 3;

  return (
    <TouchableOpacity style={styles.card} onPress={onEdit} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Icon name="medkit" size={24} color={Colors.primary.main} />
          <View style={styles.textContainer}>
            <Text style={styles.name}>{medication.name}</Text>
            <Text style={styles.dosage}>
              {medication.dosageAmount}
              {medication.dosageUnit}
            </Text>
            {remainingDoses !== null && (
              <View style={styles.inventoryContainer}>
                {isLowInventory && (
                  <Icon name="warning" size={14} color={Colors.warning.main} />
                )}
                <Text
                  style={[
                    styles.inventoryText,
                    isLowInventory && styles.inventoryTextLow,
                  ]}>
                  재고: {medication.inventoryCount}{medication.dosageUnit} ({remainingDoses}회)
                </Text>
              </View>
            )}
          </View>
        </View>
        <TouchableOpacity onPress={handleDelete} style={styles.deleteButton}>
          <Icon name="trash-outline" size={20} color={Colors.error.main} />
        </TouchableOpacity>
      </View>

      <View style={styles.scheduleContainer}>
        <Icon name="time-outline" size={16} color={Colors.text.secondary} />
        <Text style={styles.scheduleText}>
          하루 {medication.schedules.length}회
        </Text>
        <Text style={styles.separator}>•</Text>
        <Text style={styles.timesText}>{timesText}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    shadowColor: Colors.shadow,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
  name: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
    marginBottom: 4,
  },
  dosage: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
  },
  inventoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  inventoryText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.tertiary,
  },
  inventoryTextLow: {
    color: Colors.warning.main,
    fontWeight: Typography.fontWeight.medium,
  },
  deleteButton: {
    padding: 4,
  },
  scheduleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.gray[100],
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  scheduleText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    marginLeft: 6,
    fontWeight: Typography.fontWeight.medium,
  },
  separator: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.tertiary,
    marginHorizontal: 8,
  },
  timesText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.tertiary,
    flex: 1,
  },
});
