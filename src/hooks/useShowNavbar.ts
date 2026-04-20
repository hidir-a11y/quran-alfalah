import { useSelector, shallowEqual } from 'react-redux';

import useDebounceNavbarVisibility from './useDebounceNavbarVisibility';

import { selectNavbar } from '@/redux/slices/navbar';

const useShowNavbar = (): boolean => {
  const { isVisible: isNavbarVisible } = useSelector(selectNavbar, shallowEqual);
  const showNavbar = useDebounceNavbarVisibility(isNavbarVisible, false);

  return showNavbar;
};

export default useShowNavbar;
