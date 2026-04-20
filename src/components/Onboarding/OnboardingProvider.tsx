import React from 'react';

import OnboardingGroup from '@/types/OnboardingGroup';

interface OnboardingContextType {
  startTour: (group?: OnboardingGroup, startIndex?: number) => void;
  stopTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  activeStepGroup: OnboardingGroup;
  activeStepIndex: number;
  isActive: boolean;
  allSteps: Record<OnboardingGroup, any[]>;
  allGroups: OnboardingGroup[];
}

const noop = () => {};

const defaultValue: OnboardingContextType = {
  startTour: noop,
  stopTour: noop,
  nextStep: noop,
  prevStep: noop,
  activeStepGroup: null,
  activeStepIndex: 0,
  isActive: false,
  allSteps: {} as Record<OnboardingGroup, any[]>,
  allGroups: [],
};

const OnboardingContext = React.createContext<OnboardingContextType>(defaultValue);

export const useOnboarding = () => React.useContext(OnboardingContext);

export const OnboardingProvider = ({ children }: { children: React.ReactNode }) => (
  <OnboardingContext.Provider value={defaultValue}>{children}</OnboardingContext.Provider>
);
