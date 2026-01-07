import React, {useState, useEffect} from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {Picker} from '@react-native-picker/picker';
import {
  MedicationWithSchedules,
  DosageUnit,
  CreateMedicationDTO,
  UpdateMedicationDTO,
} from '../../types/medication.types';
import {TimesManager} from './TimesManager';
import {Colors} from '../../constants/Colors';
import {Typography} from '../../constants/Typography';

interface MedicationFormModalProps {
  visible: boolean;
  mode: 'add' | 'edit';
  medication?: MedicationWithSchedules;
  onClose: () => void;
  onSave: (data: CreateMedicationDTO | UpdateMedicationDTO) => Promise<void>;
}

const DOSAGE_UNITS: DosageUnit[] = ['정', '캡슐', '포', '방울', 'ml', '스푼', '패치', '앰플'];

export const MedicationFormModal: React.FC<MedicationFormModalProps> = ({
  visible,
  mode,
  medication,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [dosageAmount, setDosageAmount] = useState('');
  const [dosageUnit, setDosageUnit] = useState<DosageUnit>('정');
  const [inventoryCount, setInventoryCount] = useState('');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showUnitPicker, setShowUnitPicker] = useState(false);
  const [tempDosageUnit, setTempDosageUnit] = useState<DosageUnit>('정');

  useEffect(() => {
    if (mode === 'edit' && medication) {
      setName(medication.name);
      setDosageAmount(medication.dosageAmount.toString());
      setDosageUnit(medication.dosageUnit);
      setInventoryCount(medication.inventoryCount.toString());
      setTimes(medication.schedules.map(s => s.time));
    } else {
      resetForm();
    }
  }, [mode, medication]);

  const resetForm = () => {
    setName('');
    setDosageAmount('');
    setDosageUnit('정');
    setInventoryCount('');
    setTimes(['08:00']);
    setErrors({});
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = '약 이름을 입력해주세요';
    }

    const amount = parseFloat(dosageAmount);
    if (!dosageAmount || isNaN(amount) || amount <= 0) {
      newErrors.dosageAmount = '올바른 용량을 입력해주세요';
    }

    if (inventoryCount) {
      const inventory = parseFloat(inventoryCount);
      if (isNaN(inventory) || inventory < 0) {
        newErrors.inventoryCount = '올바른 재고를 입력해주세요';
      }
    }

    if (times.length === 0) {
      newErrors.times = '최소 1개 이상의 시간을 추가해주세요';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      return;
    }

    setSaving(true);
    try {
      if (mode === 'add') {
        const data: CreateMedicationDTO = {
          name: name.trim(),
          dosageAmount: parseFloat(dosageAmount),
          dosageUnit,
          scheduleType: 'daily',
          inventoryCount: inventoryCount ? parseFloat(inventoryCount) : 0,
          times,
        };
        await onSave(data);
      } else if (medication) {
        const data: UpdateMedicationDTO = {
          id: medication.id,
          name: name.trim(),
          dosageAmount: parseFloat(dosageAmount),
          dosageUnit,
          scheduleType: 'daily',
          inventoryCount: inventoryCount ? parseFloat(inventoryCount) : 0,
          times,
        };
        await onSave(data);
      }

      resetForm();
      onClose();
    } catch (error) {
      console.error('Save error:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : '';

      // Show detailed error in alert for debugging
      alert(`저장 실패:\n\n${errorMessage}\n\n상세:\n${errorStack?.substring(0, 200) || 'No stack trace'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    resetForm();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleCancel}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleCancel}>
            <Text style={styles.cancelButton}>취소</Text>
          </TouchableOpacity>
          <Text style={styles.title}>
            {mode === 'add' ? '약 추가' : '약 수정'}
          </Text>
          <TouchableOpacity onPress={handleSave} disabled={saving}>
            <Text
              style={[
                styles.saveButton,
                saving && styles.saveButtonDisabled,
              ]}>
              {saving ? '저장 중...' : '저장'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label}>약 이름 *</Text>
            <TextInput
              style={[styles.input, errors.name && styles.inputError]}
              value={name}
              onChangeText={setName}
              placeholder="예: 타이레놀"
              placeholderTextColor={Colors.gray[400]}
            />
            {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
          </View>

          <View style={styles.row}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>용량 *</Text>
              <TextInput
                style={[styles.input, errors.dosageAmount && styles.inputError]}
                value={dosageAmount}
                onChangeText={setDosageAmount}
                placeholder="예: 500"
                keyboardType="numeric"
                placeholderTextColor={Colors.gray[400]}
              />
              {errors.dosageAmount && (
                <Text style={styles.errorText}>{errors.dosageAmount}</Text>
              )}
            </View>

            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>단위 *</Text>
              <TouchableOpacity
                style={styles.unitButton}
                onPress={() => {
                  setTempDosageUnit(dosageUnit);
                  setShowUnitPicker(true);
                }}>
                <Text style={styles.unitButtonText}>{dosageUnit}</Text>
                <Icon name="chevron-down" size={20} color={Colors.text.secondary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>재고</Text>
            <TextInput
              style={[styles.input, errors.inventoryCount && styles.inputError]}
              value={inventoryCount}
              onChangeText={setInventoryCount}
              placeholder="예: 30"
              keyboardType="numeric"
              placeholderTextColor={Colors.gray[400]}
            />
            {errors.inventoryCount && (
              <Text style={styles.errorText}>{errors.inventoryCount}</Text>
            )}
            {inventoryCount && dosageAmount && (
              <Text style={styles.helperText}>
                {Math.floor(parseFloat(inventoryCount) / parseFloat(dosageAmount))}회 복용 가능
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <TimesManager times={times} onChange={setTimes} />
            {errors.times && <Text style={styles.errorText}>{errors.times}</Text>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={showUnitPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowUnitPicker(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowUnitPicker(false)}>
          <View
            style={styles.pickerModal}
            onStartShouldSetResponder={() => true}
            onTouchEnd={(e) => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <TouchableOpacity onPress={() => setShowUnitPicker(false)}>
                <Text style={styles.pickerCancel}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                setDosageUnit(tempDosageUnit);
                setShowUnitPicker(false);
              }}>
                <Text style={styles.pickerDone}>완료</Text>
              </TouchableOpacity>
            </View>
            <Picker
              key={`picker-${tempDosageUnit}`}
              selectedValue={tempDosageUnit}
              onValueChange={(value) => setTempDosageUnit(value)}
              style={styles.picker}>
              {DOSAGE_UNITS.map(unit => (
                <Picker.Item key={unit} label={unit} value={unit} />
              ))}
            </Picker>
          </View>
        </TouchableOpacity>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  title: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
  },
  cancelButton: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
  },
  saveButton: {
    fontSize: Typography.fontSize.md,
    color: Colors.primary.main,
    fontWeight: Typography.fontWeight.semibold,
  },
  saveButtonDisabled: {
    color: Colors.gray[400],
  },
  form: {
    flex: 1,
    padding: 16,
  },
  field: {
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
  },
  inputError: {
    borderColor: Colors.error.main,
  },
  errorText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.error.main,
    marginTop: 4,
  },
  helperText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.secondary,
    marginTop: 4,
  },
  unitButton: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unitButtonText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
    fontWeight: Typography.fontWeight.medium,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerModal: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  pickerCancel: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
  },
  pickerDone: {
    fontSize: Typography.fontSize.md,
    color: Colors.primary.main,
    fontWeight: Typography.fontWeight.semibold,
  },
  picker: {
    height: 200,
  },
});
