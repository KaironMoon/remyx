import React, {createContext, useState, useEffect, ReactNode} from 'react';
import {
  MedicationWithSchedules,
  CreateMedicationDTO,
  UpdateMedicationDTO,
} from '../types/medication.types';
import MedicationService from '../services/MedicationService';
import DatabaseService from '../database/DatabaseService';

interface MedicationContextValue {
  medications: MedicationWithSchedules[];
  loading: boolean;
  error: string | null;

  addMedication: (data: CreateMedicationDTO) => Promise<void>;
  updateMedication: (data: UpdateMedicationDTO) => Promise<void>;
  deleteMedication: (id: number) => Promise<void>;
  toggleMedicationActive: (id: number) => Promise<void>;
  refreshMedications: () => Promise<void>;
  getMedicationById: (id: number) => MedicationWithSchedules | undefined;
}

export const MedicationContext = createContext<MedicationContextValue | undefined>(
  undefined,
);

interface MedicationProviderProps {
  children: ReactNode;
}

export const MedicationProvider: React.FC<MedicationProviderProps> = ({
  children,
}) => {
  const [medications, setMedications] = useState<MedicationWithSchedules[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initializeDatabase();
  }, []);

  const initializeDatabase = async () => {
    try {
      setLoading(true);
      setError(null);
      await DatabaseService.init();
      await loadMedications();
    } catch (err) {
      console.error('Failed to initialize database:', err);
      setError('Failed to initialize database');
    } finally {
      setLoading(false);
    }
  };

  const loadMedications = async () => {
    try {
      const data = await MedicationService.getAllMedications();
      setMedications(data);
    } catch (err) {
      console.error('Failed to load medications:', err);
      setError('Failed to load medications');
    }
  };

  const addMedication = async (data: CreateMedicationDTO): Promise<void> => {
    try {
      setError(null);
      await MedicationService.createMedication(data);
      await loadMedications();
    } catch (err) {
      console.error('Failed to add medication:', err);
      setError('Failed to add medication');
      throw err;
    }
  };

  const updateMedication = async (data: UpdateMedicationDTO): Promise<void> => {
    try {
      setError(null);
      await MedicationService.updateMedication(data);
      await loadMedications();
    } catch (err) {
      console.error('Failed to update medication:', err);
      setError('Failed to update medication');
      throw err;
    }
  };

  const deleteMedication = async (id: number): Promise<void> => {
    try {
      setError(null);
      await MedicationService.deleteMedication(id);
      await loadMedications();
    } catch (err) {
      console.error('Failed to delete medication:', err);
      setError('Failed to delete medication');
      throw err;
    }
  };

  const toggleMedicationActive = async (id: number): Promise<void> => {
    try {
      setError(null);
      await MedicationService.toggleMedicationActive(id);
      await loadMedications();
    } catch (err) {
      console.error('Failed to toggle medication:', err);
      setError('Failed to toggle medication');
      throw err;
    }
  };

  const refreshMedications = async (): Promise<void> => {
    await loadMedications();
  };

  const getMedicationById = (id: number): MedicationWithSchedules | undefined => {
    return medications.find(med => med.id === id);
  };

  const value: MedicationContextValue = {
    medications,
    loading,
    error,
    addMedication,
    updateMedication,
    deleteMedication,
    toggleMedicationActive,
    refreshMedications,
    getMedicationById,
  };

  return (
    <MedicationContext.Provider value={value}>
      {children}
    </MedicationContext.Provider>
  );
};
