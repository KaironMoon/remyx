import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import TelegramService from '../services/TelegramService';
import {Colors} from '../constants/Colors';
import {Typography} from '../constants/Typography';

function SettingsScreen() {
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [queueCount, setQueueCount] = useState(0);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadConfig();
    loadQueueCount();
  }, []);

  const loadConfig = async () => {
    const config = await TelegramService.getConfig();
    if (config) {
      setBotToken(config.botToken);
      setChatId(config.chatId);
    }
  };

  const loadQueueCount = async () => {
    const count = await TelegramService.getQueueCount();
    setQueueCount(count);
  };

  const handleSave = async () => {
    if (!botToken.trim() || !chatId.trim()) {
      Alert.alert('오류', '봇 토큰과 채팅 ID를 모두 입력해주세요.');
      return;
    }

    try {
      setSaving(true);
      await TelegramService.saveConfig({
        botToken: botToken.trim(),
        chatId: chatId.trim(),
      });
      Alert.alert('성공', 'Telegram 설정이 저장되었습니다.');
    } catch (error) {
      Alert.alert('오류', '설정 저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    try {
      setTesting(true);
      const result = await TelegramService.testConnection();

      if (result.success) {
        Alert.alert('연결 성공', result.message);
      } else {
        Alert.alert('연결 실패', result.message);
      }
    } finally {
      setTesting(false);
    }
  };

  const handleProcessQueue = async () => {
    try {
      setProcessing(true);
      const result = await TelegramService.processQueue();

      await loadQueueCount();

      Alert.alert(
        '재시도 완료',
        `성공: ${result.processed}건\n실패: ${result.failed}건`
      );
    } catch (error) {
      Alert.alert('오류', '재시도 중 오류가 발생했습니다.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="send" size={24} color={Colors.primary.main} />
            <Text style={styles.sectionTitle}>Telegram Bot 설정</Text>
          </View>

          <Text style={styles.instructionText}>
            1. Telegram에서 @BotFather를 찾아 대화 시작{'\n'}
            2. /newbot 명령어로 새 봇 생성{'\n'}
            3. 봇 토큰 복사하여 아래에 입력{'\n'}
            4. 봇과 1:1 대화를 시작하고 아무 메시지나 전송{'\n'}
            5. 브라우저에서 https://api.telegram.org/bot[봇토큰]/getUpdates 접속{'\n'}
            6. "chat":{"{"}{"}"}"id": 숫자{"}"} 에서 숫자를 채팅 ID로 입력
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Bot Token</Text>
            <TextInput
              style={styles.input}
              value={botToken}
              onChangeText={setBotToken}
              placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
              placeholderTextColor={Colors.gray[400]}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Chat ID</Text>
            <TextInput
              style={styles.input}
              value={chatId}
              onChangeText={setChatId}
              placeholder="123456789"
              placeholderTextColor={Colors.gray[400]}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.button, styles.saveButton]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <>
                  <Icon name="save" size={20} color={Colors.white} />
                  <Text style={styles.buttonText}>저장</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.testButton]}
              onPress={handleTest}
              disabled={testing || !botToken || !chatId}
            >
              {testing ? (
                <ActivityIndicator size="small" color={Colors.primary.main} />
              ) : (
                <>
                  <Icon name="checkmark-circle" size={20} color={Colors.primary.main} />
                  <Text style={[styles.buttonText, styles.testButtonText]}>
                    연결 테스트
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="sync" size={24} color={Colors.warning.main} />
            <Text style={styles.sectionTitle}>전송 실패 항목</Text>
          </View>

          {queueCount > 0 ? (
            <>
              <View style={styles.queueInfo}>
                <Icon name="alert-circle" size={20} color={Colors.warning.main} />
                <Text style={styles.queueText}>
                  {queueCount}개의 메시지가 대기 중입니다.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.button, styles.retryButton]}
                onPress={handleProcessQueue}
                disabled={processing}
              >
                {processing ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <>
                    <Icon name="refresh" size={20} color={Colors.white} />
                    <Text style={styles.buttonText}>재시도</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.emptyQueue}>
              <Icon name="checkmark-done" size={32} color={Colors.success.main} />
              <Text style={styles.emptyQueueText}>
                대기 중인 항목이 없습니다.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
  },
  section: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
  },
  instructionText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text.secondary,
    lineHeight: 20,
    marginBottom: 20,
    backgroundColor: Colors.gray[100],
    padding: 12,
    borderRadius: 8,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.gray[300],
    borderRadius: 8,
    padding: 12,
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 6,
  },
  saveButton: {
    backgroundColor: Colors.primary.main,
  },
  testButton: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.primary.main,
  },
  retryButton: {
    backgroundColor: Colors.warning.main,
  },
  buttonText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.white,
  },
  testButtonText: {
    color: Colors.primary.main,
  },
  queueInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    padding: 12,
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
  },
  queueText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.primary,
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  emptyQueueText: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    marginTop: 8,
  },
});

export default SettingsScreen;
