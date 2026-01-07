import {useContext} from 'react';
import {MedicationContext} from './MedicationContext';

export const useMedication = () => {
  const context = useContext(MedicationContext);

  if (context === undefined) {
    throw new Error('useMedication must be used within a MedicationProvider');
  }

  return context;
};
