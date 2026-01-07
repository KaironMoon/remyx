import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import IntakeLogService from '../services/IntakeLogService';
import PhotoService from '../services/PhotoService';
import TelegramService from '../services/TelegramService';
import DatabaseService from '../database/DatabaseService';
import SkipReasonModal from '../components/SkipReasonModal';
import {IntakeWithMedication, IntakeStatus} from '../types/medication.types';
import {Colors} from '../constants/Colors';
import {Typography} from '../constants/Typography';

interface TodayIntake {
  time: string;
  medications: IntakeWithMedication[];
}

function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [todayIntakes, setTodayIntakes] = useState<TodayIntake[]>([]);
  const [totalScheduled, setTotalScheduled] = useState(0);
  const [totalTaken, setTotalTaken] = useState(0);
  const [skipModalVisible, setSkipModalVisible] = useState(false);
  const [selectedIntake, setSelectedIntake] = useState<IntakeWithMedication | null>(null);

  useEffect(() => {
    loadTodayIntakes();
  }, []);

  const loadTodayIntakes = async () => {
    try {
      setLoading(true);
      const today = new Date().toISOString().split('T')[0];

      const records = await IntakeLogService.getDailyIntakeRecords(today, today);

      if (records.length > 0) {
        const todayRecord = records[0];
        setTotalScheduled(todayRecord.totalScheduled);
        setTotalTaken(todayRecord.totalTaken);

        // Group by time
        const grouped = new Map<string, IntakeWithMedication[]>();
        todayRecord.intakes.forEach(intake => {
          const time = intake.scheduledTime;
          if (!grouped.has(time)) {
            grouped.set(time, []);
          }
          grouped.get(time)!.push(intake);
        });

        // Convert to array and sort by time
        const groupedArray: TodayIntake[] = Array.from(grouped.entries())
          .map(([time, medications]) => ({time, medications}))
          .sort((a, b) => a.time.localeCompare(b.time));

        setTodayIntakes(groupedArray);
      } else {
        setTodayIntakes([]);
        setTotalScheduled(0);
        setTotalTaken(0);
      }
    } catch (error) {
      console.error('[HomeScreen] Failed to load today intakes:', error);
      Alert.alert('오류', '오늘의 복용 일정을 불러올 수 없습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsTaken = async (intake: IntakeWithMedication) => {
    try {
      // Capture photo
      const photoResult = await PhotoService.capturePhoto();

      // User cancelled camera
      if (!photoResult.success && photoResult.error === 'cancelled') {
        return;
      }

      // Camera error
      if (!photoResult.success) {
        Alert.alert('오류', photoResult.error || '사진 촬영에 실패했습니다.');
        return;
      }

      // Record intake with photo
      const log = await IntakeLogService.recordIntake(
        intake.medicationId,
        intake.scheduleId,
        intake.scheduledDate,
        intake.scheduledTime,
        'taken',
        undefined,
        photoResult.photoPath,
      );

      // Prepare Telegram message
      const caption = `✅ 복용 완료\n약: ${intake.medicationName}\n용량: ${intake.dosageAmount}${intake.dosageUnit}\n시간: ${intake.scheduledTime}\n날짜: ${intake.scheduledDate}`;

      // Send to Telegram
      const telegramResult = await TelegramService.sendPhoto(
        photoResult.photoPath!,
        caption
      );

      if (telegramResult.success) {
        // Update intake log with telegram message ID
        const db = await DatabaseService.getDatabase();
        await db.executeSql(
          `UPDATE medication_intake_log
           SET telegram_message_id = ?, telegram_sent = 1
           WHERE id = ?`,
          [telegramResult.messageId, log.id]
        );
      } else {
        // Add to queue for retry
        await TelegramService.addToQueue({
          intakeLogId: log.id,
          messageType: 'photo',
          photoPath: photoResult.photoPath,
          messageText: caption,
          retryCount: 0,
        });
      }

      await loadTodayIntakes();
    } catch (error) {
      console.error('[HomeScreen] Failed to mark as taken:', error);
      Alert.alert('오류', '복용 기록에 실패했습니다.');
    }
  };

  const handleMarkAsSkipped = (intake: IntakeWithMedication) => {
    setSelectedIntake(intake);
    setSkipModalVisible(true);
  };

  const handleSkipReasonSubmit = async (reason: string) => {
    if (!selectedIntake) return;

    try {
      // Record intake with skip reason
      const log = await IntakeLogService.recordIntake(
        selectedIntake.medicationId,
        selectedIntake.scheduleId,
        selectedIntake.scheduledDate,
        selectedIntake.scheduledTime,
        'skipped',
        undefined,
        undefined,
        reason,
      );

      // Prepare Telegram message
      const message = `⏭️ 건너뛰기\n약: ${selectedIntake.medicationName}\n용량: ${selectedIntake.dosageAmount}${selectedIntake.dosageUnit}\n시간: ${selectedIntake.scheduledTime}\n날짜: ${selectedIntake.scheduledDate}\n사유: ${reason}`;

      // Send to Telegram
      const telegramResult = await TelegramService.sendMessage(message);

      if (telegramResult.success) {
        // Update intake log with telegram message ID
        const db = await DatabaseService.getDatabase();
        await db.executeSql(
          `UPDATE medication_intake_log
           SET telegram_message_id = ?, telegram_sent = 1
           WHERE id = ?`,
          [telegramResult.messageId, log.id]
        );
      } else {
        // Add to queue for retry
        await TelegramService.addToQueue({
          intakeLogId: log.id,
          messageType: 'text',
          messageText: message,
          retryCount: 0,
        });
      }

      await loadTodayIntakes();
      setSkipModalVisible(false);
      setSelectedIntake(null);
    } catch (error) {
      console.error('[HomeScreen] Failed to mark as skipped:', error);
      Alert.alert('오류', '건너뛰기 기록에 실패했습니다.');
    }
  };

  const getStatusIcon = (status: IntakeStatus): {icon: string; color: string} => {
    switch (status) {
      case 'taken':
        return {icon: 'checkmark-circle', color: Colors.success.main};
      case 'skipped':
        return {icon: 'close-circle', color: Colors.gray[400]};
      default:
        return {icon: 'radio-button-off', color: Colors.gray[300]};
    }
  };

  const formatDate = (): string => {
    const today = new Date();
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const year = today.getFullYear();
    const month = today.getMonth() + 1;
    const date = today.getDate();
    const day = days[today.getDay()];
    return `${year}년 ${month}월 ${date}일 (${day})`;
  };

  const renderMedicationItem = (intake: IntakeWithMedication) => {
    const {icon, color} = getStatusIcon(intake.status);
    const actualTimeStr = intake.actualTime
      ? new Date(intake.actualTime).toLocaleTimeString('ko-KR', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    const isPending = intake.status === 'pending';
    const isCompleted = intake.status === 'taken' || intake.status === 'skipped';

    return (
      <View
        key={`${intake.medicationId}-${intake.scheduleId}`}
        style={[
          styles.medicationItem,
          isPending && styles.medicationItemPending,
          isCompleted && styles.medicationItemCompleted,
        ]}
      >
        <View style={styles.medicationHeader}>
          <Icon name={icon} size={28} color={color} style={styles.statusIcon} />
          <View style={styles.medicationInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.medicationName}>{intake.medicationName}</Text>
              {isPending && (
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingBadgeText}>복용 필요</Text>
                </View>
              )}
            </View>
            <Text style={styles.medicationDosage}>
              {intake.dosageAmount}{intake.dosageUnit}
            </Text>
          </View>
        </View>

        {intake.status === 'taken' && actualTimeStr && (
          <Text style={styles.actualTime}>복용 시간: {actualTimeStr}</Text>
        )}

        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[
              styles.actionButton,
              styles.takenButton,
              intake.status === 'taken' && styles.takenButtonActive,
            ]}
            onPress={() => handleMarkAsTaken(intake)}>
            <Icon
              name="checkmark"
              size={20}
              color={intake.status === 'taken' ? Colors.white : Colors.primary.main}
            />
            <Text
              style={[
                styles.actionButtonText,
                intake.status === 'taken' && styles.actionButtonTextActive,
              ]}>
              복용 완료
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.actionButton,
              styles.skipButton,
              intake.status === 'skipped' && styles.skipButtonActive,
            ]}
            onPress={() => handleMarkAsSkipped(intake)}>
            <Icon
              name="close"
              size={20}
              color={intake.status === 'skipped' ? Colors.white : Colors.text.secondary}
            />
            <Text
              style={[
                styles.actionButtonText,
                styles.skipButtonText,
                intake.status === 'skipped' && styles.skipButtonTextActive,
              ]}>
              건너뛰기
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderTimeGroup = ({item}: {item: TodayIntake}) => {
    return (
      <View style={styles.timeGroup}>
        <View style={styles.timeHeader}>
          <Icon name="time-outline" size={20} color={Colors.primary.main} />
          <Text style={styles.timeText}>{item.time}</Text>
        </View>
        <View style={styles.medicationList}>
          {item.medications.map(renderMedicationItem)}
        </View>
      </View>
    );
  };

  const renderHeader = () => {
    const completionRate = totalScheduled > 0
      ? Math.round((totalTaken / totalScheduled) * 100)
      : 0;

    return (
      <View style={styles.header}>
        <Text style={styles.dateText}>{formatDate()}</Text>
        <View style={styles.statsContainer}>
          <Text style={styles.statsText}>
            오늘의 복용: {totalTaken}/{totalScheduled}회
          </Text>
          <View style={styles.progressBarContainer}>
            <View
              style={[
                styles.progressBar,
                {
                  width: `${completionRate}%`,
                  backgroundColor:
                    completionRate >= 80
                      ? Colors.success.main
                      : completionRate >= 50
                      ? Colors.warning.main
                      : Colors.error.main,
                },
              ]}
            />
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary.main} />
          <Text style={styles.loadingText}>오늘의 일정 불러오는 중...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {renderHeader()}

      {todayIntakes.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Icon name="calendar-outline" size={64} color={Colors.gray[300]} />
          <Text style={styles.emptyText}>오늘 예정된 복용이 없습니다</Text>
        </View>
      ) : (
        <FlatList
          data={todayIntakes}
          renderItem={renderTimeGroup}
          keyExtractor={item => item.time}
          contentContainerStyle={styles.listContainer}
        />
      )}

      <SkipReasonModal
        visible={skipModalVisible}
        onClose={() => {
          setSkipModalVisible(false);
          setSelectedIntake(null);
        }}
        onSubmit={handleSkipReasonSubmit}
        medicationName={selectedIntake?.medicationName || ''}
      />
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
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  dateText: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
    marginBottom: 12,
  },
  statsContainer: {
    gap: 8,
  },
  statsText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    fontWeight: Typography.fontWeight.medium,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: Colors.gray[200],
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  listContainer: {
    padding: 16,
  },
  timeGroup: {
    marginBottom: 24,
  },
  timeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  timeText: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.primary.main,
  },
  medicationList: {
    gap: 12,
  },
  medicationItem: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  medicationItemPending: {
    backgroundColor: '#F0F7FF',
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary.main,
    shadowColor: Colors.primary.main,
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  medicationItemCompleted: {
    opacity: 0.75,
  },
  medicationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusIcon: {
    marginRight: 12,
  },
  medicationInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  medicationName: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
  },
  pendingBadge: {
    backgroundColor: Colors.primary.main,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  pendingBadgeText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.white,
  },
  medicationDosage: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
  },
  actualTime: {
    fontSize: Typography.fontSize.sm,
    color: Colors.success.main,
    marginTop: 4,
  },
  skippedText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.gray[400],
    marginTop: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
  },
  takenButton: {
    borderColor: Colors.primary.main,
  },
  takenButtonActive: {
    backgroundColor: Colors.primary.main,
  },
  skipButton: {
    borderColor: Colors.gray[400],
  },
  skipButtonActive: {
    backgroundColor: Colors.gray[400],
  },
  actionButtonText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.primary.main,
  },
  actionButtonTextActive: {
    color: Colors.white,
  },
  skipButtonText: {
    color: Colors.text.secondary,
  },
  skipButtonTextActive: {
    color: Colors.white,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    marginTop: 12,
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
});

export default HomeScreen;
