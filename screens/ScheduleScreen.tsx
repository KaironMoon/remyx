import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import IntakeLogService from '../services/IntakeLogService';
import {DailyIntakeRecord, IntakeWithMedication} from '../types/medication.types';
import {Colors} from '../constants/Colors';
import {Typography} from '../constants/Typography';

type PeriodType = 'month' | 'lastMonth' | 'custom';

interface PeriodOption {
  key: PeriodType;
  label: string;
}

const PERIOD_OPTIONS: PeriodOption[] = [
  {key: 'month', label: '이번달'},
  {key: 'lastMonth', label: '지난달'},
  {key: 'custom', label: '기간 선택'},
];

function ScheduleScreen() {
  const [records, setRecords] = useState<DailyIntakeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [adherenceRate, setAdherenceRate] = useState(0);
  const [totalScheduled, setTotalScheduled] = useState(0);
  const [totalTaken, setTotalTaken] = useState(0);
  const [period, setPeriod] = useState<PeriodType>('month');
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(new Date());
  const [customEndDate, setCustomEndDate] = useState(new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  useEffect(() => {
    loadRecords();
  }, [period, customStartDate, customEndDate]);

  const loadRecords = async () => {
    try {
      setLoading(true);
      const {startDate, endDate} = getDateRange(period);

      const dailyRecords = await IntakeLogService.getDailyIntakeRecords(
        startDate,
        endDate,
      );
      setRecords(dailyRecords);

      const stats = await IntakeLogService.getAdherenceRate(startDate, endDate);
      setAdherenceRate(stats.rate);
      setTotalScheduled(stats.totalScheduled);
      setTotalTaken(stats.totalTaken);
    } catch (error) {
      console.error('[ScheduleScreen] Failed to load records:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDateRange = (
    periodType: PeriodType,
  ): {startDate: string; endDate: string} => {
    const today = new Date();
    let endDate = today.toISOString().split('T')[0];

    const start = new Date(today);

    switch (periodType) {
      case 'month':
        // This month: from 1st to last day of month
        start.setDate(1);
        const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        endDate = lastDay.toISOString().split('T')[0];
        break;
      case 'lastMonth':
        // Last month: from 1st to last day of previous month
        const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
        return {
          startDate: lastMonthStart.toISOString().split('T')[0],
          endDate: lastMonthEnd.toISOString().split('T')[0],
        };
      case 'custom':
        // Custom date range
        return {
          startDate: formatDateLocal(customStartDate),
          endDate: formatDateLocal(customEndDate),
        };
    }

    const startDate = start.toISOString().split('T')[0];
    return {startDate, endDate};
  };

  const formatDateLocal = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getPeriodLabel = (): string => {
    if (period === 'custom') {
      const start = formatDateLocal(customStartDate);
      const end = formatDateLocal(customEndDate);
      return `${start.slice(5)} ~ ${end.slice(5)}`; // MM-DD format
    }
    const option = PERIOD_OPTIONS.find(opt => opt.key === period);
    return option?.label || '이번달';
  };

  const handleStartDateChange = (event: any, selectedDate?: Date) => {
    setShowStartPicker(false);
    if (selectedDate) {
      setCustomStartDate(selectedDate);
    }
    // Reopen period modal for Android
    if (Platform.OS === 'android') {
      setTimeout(() => setShowPeriodModal(true), 300);
    }
  };

  const handleEndDateChange = (event: any, selectedDate?: Date) => {
    setShowEndPicker(false);
    if (selectedDate) {
      setCustomEndDate(selectedDate);
    }
    // Reopen period modal for Android
    if (Platform.OS === 'android') {
      setTimeout(() => setShowPeriodModal(true), 300);
    }
  };

  const validateCustomDateRange = (): boolean => {
    if (customStartDate > customEndDate) {
      alert('시작일은 종료일보다 이전이어야 합니다.');
      return false;
    }

    const diffTime = Math.abs(customEndDate.getTime() - customStartDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays > 90) {
      alert('최대 90일까지만 선택 가능합니다.\n\n선택한 기간: ' + diffDays + '일');
      return false;
    }

    return true;
  };

  const getStatusIcon = (record: DailyIntakeRecord): string => {
    if (record.totalScheduled === 0) {
      return '○';
    }
    const rate = (record.totalTaken / record.totalScheduled) * 100;
    if (rate === 100) {
      return '●';
    } else if (rate > 0) {
      return '◐';
    }
    return '○';
  };

  const getStatusColor = (record: DailyIntakeRecord): string => {
    if (record.totalScheduled === 0) {
      return Colors.gray[400];
    }
    const rate = (record.totalTaken / record.totalScheduled) * 100;
    if (rate === 100) {
      return Colors.success.main;
    } else if (rate > 0) {
      return Colors.warning.main;
    }
    return Colors.gray[400];
  };

  const formatDate = (date: string, dayOfWeek: string): string => {
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    if (date === today) {
      return `오늘 - ${date.split('-')[1]}월 ${date.split('-')[2]}일 (${dayOfWeek})`;
    } else if (date === yesterdayStr) {
      return `어제 - ${date.split('-')[1]}월 ${date.split('-')[2]}일 (${dayOfWeek})`;
    }
    return `${date.split('-')[1]}월 ${date.split('-')[2]}일 (${dayOfWeek})`;
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <Text style={styles.headerTitle}>복용 기록</Text>
        <TouchableOpacity
          style={styles.periodButton}
          onPress={() => setShowPeriodModal(true)}>
          <Text style={styles.periodButtonText}>{getPeriodLabel()}</Text>
          <Icon name="chevron-down" size={16} color={Colors.text.secondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.statsContainer}>
        <Text style={styles.statsText}>
          복용률: {adherenceRate}% ({totalTaken}/{totalScheduled}회)
        </Text>
        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBar,
              {
                width: `${adherenceRate}%`,
                backgroundColor:
                  adherenceRate >= 80
                    ? Colors.success.main
                    : adherenceRate >= 50
                    ? Colors.warning.main
                    : Colors.error.main,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );

  const renderIntakeItem = (intake: IntakeWithMedication) => {
    const getIntakeStatusIcon = (): {icon: string; color: string} => {
      switch (intake.status) {
        case 'taken':
          return {icon: 'checkmark-circle', color: Colors.success.main};
        case 'skipped':
          return {icon: 'close-circle', color: Colors.gray[400]};
        default:
          return {icon: 'radio-button-off', color: Colors.gray[300]};
      }
    };

    const {icon, color} = getIntakeStatusIcon();
    const actualTimeStr = intake.actualTime
      ? new Date(intake.actualTime).toLocaleTimeString('ko-KR', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    // Create unique key for pending items (id is 0 for pending)
    const uniqueKey = intake.id > 0
      ? `intake-${intake.id}`
      : `pending-${intake.medicationId}-${intake.scheduleId}-${intake.scheduledDate}-${intake.scheduledTime}`;

    return (
      <View key={uniqueKey} style={styles.intakeItem}>
        <Icon name={icon} size={20} color={color} style={styles.intakeIcon} />
        <View style={styles.intakeContent}>
          <Text style={styles.intakeTime}>
            {intake.scheduledTime} {intake.medicationName} {intake.dosageAmount}
            {intake.dosageUnit}
          </Text>
          {intake.status === 'taken' && actualTimeStr && (
            <Text style={styles.intakeActualTime}>복용 완료 ({actualTimeStr})</Text>
          )}
          {intake.status === 'skipped' && (
            <Text style={styles.intakeSkipped}>건너뜀</Text>
          )}
        </View>
        {intake.status === 'pending' && (
          <TouchableOpacity
            style={styles.recordLink}
            onPress={() => {
              // TODO: Open record modal
              console.log('Record intake:', intake);
            }}>
            <Text style={styles.recordLinkText}>기록</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderDayRecord = ({item}: {item: DailyIntakeRecord}) => {
    const statusIcon = getStatusIcon(item);
    const statusColor = getStatusColor(item);

    return (
      <View style={styles.daySection}>
        <View style={styles.daySectionHeader}>
          <Text style={[styles.statusIcon, {color: statusColor}]}>
            {statusIcon}
          </Text>
          <Text style={styles.dateText}>
            {formatDate(item.date, item.dayOfWeek)}
          </Text>
          <Text style={styles.ratioText}>
            {item.totalTaken}/{item.totalScheduled}
          </Text>
        </View>

        <View style={styles.intakesList}>
          {item.intakes.length > 0 ? (
            item.intakes.map(intake => renderIntakeItem(intake))
          ) : (
            <Text style={styles.noIntakesText}>복용 예정 없음</Text>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary.main} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {renderHeader()}

      <FlatList
        data={records}
        renderItem={renderDayRecord}
        keyExtractor={item => item.date}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Icon name="calendar-outline" size={64} color={Colors.gray[300]} />
            <Text style={styles.emptyText}>복용 기록이 없습니다</Text>
          </View>
        }
      />

      {/* Period Selection Modal */}
      <Modal
        visible={showPeriodModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPeriodModal(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPeriodModal(false)}>
          <View
            style={styles.periodModal}
            onStartShouldSetResponder={() => true}
            onTouchEnd={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>기간 선택</Text>
            {PERIOD_OPTIONS.map(option => (
              <TouchableOpacity
                key={option.key}
                style={[
                  styles.periodOption,
                  period === option.key && styles.periodOptionSelected,
                ]}
                onPress={() => {
                  setPeriod(option.key);
                  if (option.key !== 'custom') {
                    setShowPeriodModal(false);
                  }
                }}>
                <Text
                  style={[
                    styles.periodOptionText,
                    period === option.key && styles.periodOptionTextSelected,
                  ]}>
                  {option.label}
                </Text>
                {period === option.key && (
                  <Icon
                    name="checkmark"
                    size={20}
                    color={Colors.primary.main}
                  />
                )}
              </TouchableOpacity>
            ))}

            {period === 'custom' && (
              <View style={styles.customDateContainer}>
                <Text style={styles.customDateLabel}>시작일</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => {
                    setShowPeriodModal(false);
                    setTimeout(() => setShowStartPicker(true), 300);
                  }}>
                  <Icon name="calendar-outline" size={20} color={Colors.text.secondary} />
                  <Text style={styles.dateButtonText}>
                    {formatDateLocal(customStartDate)}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.customDateLabel}>종료일</Text>
                <TouchableOpacity
                  style={styles.dateButton}
                  onPress={() => {
                    setShowPeriodModal(false);
                    setTimeout(() => setShowEndPicker(true), 300);
                  }}>
                  <Icon name="calendar-outline" size={20} color={Colors.text.secondary} />
                  <Text style={styles.dateButtonText}>
                    {formatDateLocal(customEndDate)}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={() => {
                    if (validateCustomDateRange()) {
                      setShowPeriodModal(false);
                    }
                  }}>
                  <Text style={styles.confirmButtonText}>확인</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Date Pickers for iOS */}
      {Platform.OS === 'ios' && showStartPicker && (
        <Modal visible={showStartPicker} transparent animationType="slide">
          <View style={styles.datePickerModal}>
            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerHeader}>
                <TouchableOpacity
                  onPress={() => {
                    setShowStartPicker(false);
                    setTimeout(() => setShowPeriodModal(true), 300);
                  }}>
                  <Text style={styles.datePickerCancel}>취소</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setShowStartPicker(false);
                    setTimeout(() => setShowPeriodModal(true), 300);
                  }}>
                  <Text style={styles.datePickerDone}>완료</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={customStartDate}
                mode="date"
                display="spinner"
                onChange={(event, date) => {
                  if (date) {
                    setCustomStartDate(date);
                  }
                }}
                style={styles.datePicker}
              />
            </View>
          </View>
        </Modal>
      )}
      {Platform.OS === 'ios' && showEndPicker && (
        <Modal visible={showEndPicker} transparent animationType="slide">
          <View style={styles.datePickerModal}>
            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerHeader}>
                <TouchableOpacity
                  onPress={() => {
                    setShowEndPicker(false);
                    setTimeout(() => setShowPeriodModal(true), 300);
                  }}>
                  <Text style={styles.datePickerCancel}>취소</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setShowEndPicker(false);
                    setTimeout(() => setShowPeriodModal(true), 300);
                  }}>
                  <Text style={styles.datePickerDone}>완료</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={customEndDate}
                mode="date"
                display="spinner"
                onChange={(event, date) => {
                  if (date) {
                    setCustomEndDate(date);
                  }
                }}
                style={styles.datePicker}
              />
            </View>
          </View>
        </Modal>
      )}
      {/* Date Pickers for Android */}
      {Platform.OS === 'android' && showStartPicker && (
        <DateTimePicker
          value={customStartDate}
          mode="date"
          display="default"
          onChange={handleStartDateChange}
        />
      )}
      {Platform.OS === 'android' && showEndPicker && (
        <DateTimePicker
          value={customEndDate}
          mode="date"
          display="default"
          onChange={handleEndDateChange}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
  },
  periodButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.gray[100],
    borderRadius: 8,
    gap: 4,
  },
  periodButtonText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    fontWeight: Typography.fontWeight.medium,
  },
  statsContainer: {
    gap: 8,
  },
  statsText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
  },
  progressBarContainer: {
    height: 6,
    backgroundColor: Colors.gray[200],
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  listContainer: {
    padding: 16,
  },
  daySection: {
    marginBottom: 16,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  daySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  statusIcon: {
    fontSize: 20,
    fontWeight: Typography.fontWeight.bold,
  },
  dateText: {
    flex: 1,
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
  },
  ratioText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
  },
  intakesList: {
    gap: 8,
  },
  intakeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  intakeIcon: {
    marginTop: 2,
  },
  intakeContent: {
    flex: 1,
  },
  intakeTime: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.primary,
  },
  intakeActualTime: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  intakeSkipped: {
    fontSize: Typography.fontSize.xs,
    color: Colors.gray[400],
    marginTop: 2,
  },
  recordLink: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: Colors.primary.light,
    borderRadius: 4,
  },
  recordLinkText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.primary.main,
    fontWeight: Typography.fontWeight.medium,
  },
  noIntakesText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    fontStyle: 'italic',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    marginTop: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodModal: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  modalTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
    marginBottom: 16,
    textAlign: 'center',
  },
  periodOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
  },
  periodOptionSelected: {
    backgroundColor: Colors.primary.light,
  },
  periodOptionText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
  },
  periodOptionTextSelected: {
    color: Colors.primary.main,
    fontWeight: Typography.fontWeight.semibold,
  },
  customDateContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  customDateLabel: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text.primary,
    marginBottom: 8,
    marginTop: 12,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: Colors.gray[100],
    borderRadius: 8,
    gap: 8,
  },
  dateButtonText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
  },
  confirmButton: {
    backgroundColor: Colors.primary.main,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.white,
  },
  datePickerModal: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  datePickerContainer: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  datePickerCancel: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
  },
  datePickerDone: {
    fontSize: Typography.fontSize.md,
    color: Colors.primary.main,
    fontWeight: Typography.fontWeight.semibold,
  },
  datePicker: {
    height: 200,
  },
});

export default ScheduleScreen;
