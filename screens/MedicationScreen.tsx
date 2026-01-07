import React, {useState} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import {useMedication} from '../context/useMedication';
import {MedicationCard} from '../components/medication/MedicationCard';
import {MedicationFormModal} from '../components/medication/MedicationFormModal';
import {EmptyState} from '../components/medication/EmptyState';
import {
  MedicationWithSchedules,
  CreateMedicationDTO,
  UpdateMedicationDTO,
} from '../types/medication.types';
import {Colors} from '../constants/Colors';
import {Typography} from '../constants/Typography';
import MedicationService from '../services/MedicationService';
import {Alert} from 'react-native';

function MedicationScreen() {
  const {
    medications,
    loading,
    error,
    addMedication,
    updateMedication,
    deleteMedication,
  } = useMedication();

  const [modalVisible, setModalVisible] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [selectedMedication, setSelectedMedication] =
    useState<MedicationWithSchedules | undefined>(undefined);

  const handleAdd = () => {
    setModalMode('add');
    setSelectedMedication(undefined);
    setModalVisible(true);
  };

  const handleEdit = (medication: MedicationWithSchedules) => {
    setModalMode('edit');
    setSelectedMedication(medication);
    setModalVisible(true);
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteMedication(id);
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleSave = async (
    data: CreateMedicationDTO | UpdateMedicationDTO,
  ) => {
    if ('id' in data) {
      await updateMedication(data);
    } else {
      await addMedication(data);
    }
  };

  const handleTest = async () => {
    Alert.alert(
      '데이터베이스 관리',
      '데이터베이스를 리셋하시겠습니까? 모든 약 정보가 삭제됩니다.',
      [
        {text: '취소', style: 'cancel'},
        {
          text: '리셋',
          style: 'destructive',
          onPress: async () => {
            try {
              const DatabaseService = (await import('../database/DatabaseService')).default;
              await DatabaseService.resetDatabase();
              Alert.alert('완료', '데이터베이스가 리셋되었습니다. 앱을 다시 시작해주세요.');
            } catch (error) {
              Alert.alert('오류', String(error));
            }
          },
        },
      ],
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>내 약</Text>
      <View style={{flexDirection: 'row', gap: 10}}>
        <TouchableOpacity onPress={handleTest}>
          <Icon name="flask" size={28} color={Colors.text.secondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.addButton} onPress={handleAdd}>
          <Icon name="add-circle" size={32} color={Colors.primary.main} />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary.main} />
          <Text style={styles.loadingText}>약 정보 불러오는 중...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        {renderHeader()}
        <View style={styles.errorContainer}>
          <Icon name="alert-circle-outline" size={64} color={Colors.error.main} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {renderHeader()}

      {medications.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          data={medications}
          renderItem={({item}) => (
            <MedicationCard
              medication={item}
              onEdit={() => handleEdit(item)}
              onDelete={() => handleDelete(item.id)}
            />
          )}
          keyExtractor={item => item.id.toString()}
          contentContainerStyle={styles.listContainer}
        />
      )}

      <MedicationFormModal
        visible={modalVisible}
        mode={modalMode}
        medication={selectedMedication}
        onClose={() => setModalVisible(false)}
        onSave={handleSave}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerTitle: {
    fontSize: Typography.fontSize.xxl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text.primary,
  },
  addButton: {
    padding: 4,
  },
  listContainer: {
    paddingVertical: 16,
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: Typography.fontSize.md,
    color: Colors.error.main,
    textAlign: 'center',
    marginTop: 16,
  },
});

export default MedicationScreen;
