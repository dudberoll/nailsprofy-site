import { createContext, useContext } from 'react';

export const ConfirmLeaveContext = createContext(null);

export function useConfirmLeave() {
  return useContext(ConfirmLeaveContext);
}
