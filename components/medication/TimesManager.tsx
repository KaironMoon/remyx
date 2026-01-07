import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {TimePickerField} from './TimePickerField';
import {Colors} from '../../constants/Colors';
import {Typography} from '../../constants/Typography';

interface TimesManagerProps {
  times: string[];
  onChange: (times: string[]) => void;
}

export const TimesManager: React.FC<TimesManagerProps> = ({
  times,
  onChange,
}) => {
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [newTime, setNewTime] = useState('08:00');

  const handleAddTime = () => {
    if (times.includes(newTime)) {
      return; // Prevent duplicates
    }

    const updatedTimes = [...times, newTime].sort();
    onChange(updatedTimes);
    setShowAddPicker(false);
    setNewTime('08:00');
  };

  const handleRemoveTime = (timeToRemove: string) => {
    const updatedTimes = times.filter(t => t !== timeToRemove);
    onChange(updatedTimes);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>복용 시간</Text>

      <ScrollView style={styles.timesList}>
        {times.map((time, index) => (
          <View key={index} style={styles.timeChip}>
            <Text style={styles.timeChipText}>{time}</Text>
            <TouchableOpacity onPress={() => handleRemoveTime(time)}>
              <Icon name="close-circle" size={20} color={Colors.error.main} />
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      {!showAddPicker ? (
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddPicker(true)}>
          <Icon name="add-circle-outline" size={24} color={Colors.primary.main} />
          <Text style={styles.addButtonText}>시간 추가</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.addTimeContainer}>
          <TimePickerField
            label="시간 선택"
            value={newTime}
            onChange={setNewTime}
          />
          <View style={styles.addTimeButtons}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={() => setShowAddPicker(false)}>
              <Text style={styles.cancelButtonText}>취소</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.confirmButton]}
              onPress={handleAddTime}>
              <Text style={styles.confirmButtonText}>추가</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
    marginBottom: 8,
  },
  timesList: {
    maxHeight: 120,
    marginBottom: 12,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primary.light,
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  timeChipText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.white,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.primary.main,
    borderRadius: 8,
    borderStyle: 'dashed',
  },
  addButtonText: {
    fontSize: Typography.fontSize.md,
    color: Colors.primary.main,
    marginLeft: 8,
    fontWeight: Typography.fontWeight.medium,
  },
  addTimeContainer: {
    backgroundColor: Colors.gray[100],
    padding: 16,
    borderRadius: 8,
  },
  addTimeButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelButtonText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    fontWeight: Typography.fontWeight.medium,
  },
  confirmButton: {
    backgroundColor: Colors.primary.main,
  },
  confirmButtonText: {
    fontSize: Typography.fontSize.md,
    color: Colors.white,
    fontWeight: Typography.fontWeight.semibold,
  },
});
