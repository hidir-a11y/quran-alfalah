import classNames from 'classnames';
import { useRouter } from 'next/router';
import { DefaultSeo } from 'next-seo';
import useTranslation from 'next-translate/useTranslation';
import { useSelector } from 'react-redux';

import styles from './AppContent.module.scss';

import DeveloperUtility from '@/components/DeveloperUtility/DeveloperUtility';
import GlobalListeners from '@/components/GlobalListeners';
import Navbar from '@/components/Navbar/Navbar';
import Footer from '@/dls/Footer/Footer';
import useShowNavbar from '@/hooks/useShowNavbar';
import { selectIsBannerVisible } from '@/redux/slices/banner';
import {
  selectIsLanguageDrawerOpen,
  selectIsNavigationDrawerOpen,
  selectIsSettingsDrawerOpen,
} from '@/redux/slices/navbar';
import { createSEOConfig } from '@/utils/seo';

interface AppContentProps {
  Component: any;
  pageProps: any;
}

function AppContent({ Component, pageProps }: AppContentProps) {
  const router = useRouter();
  const { locale } = router;
  const { t } = useTranslation('common');
  const showNavbar = useShowNavbar();
  const isNavigationDrawerOpen = useSelector(selectIsNavigationDrawerOpen);
  const isSettingsDrawerOpen = useSelector(selectIsSettingsDrawerOpen);
  const isLanguageDrawerOpen = useSelector(selectIsLanguageDrawerOpen);
  const isBannerVisible = useSelector(selectIsBannerVisible);

  return (
    <div
      className={classNames({
        bannerActive: isBannerVisible,
        desktopStandaloneBannerActive: isBannerVisible,
        navbarVisible: showNavbar,
        navbarHidden: !showNavbar,
      })}
    >
      <DefaultSeo {...createSEOConfig({ locale, description: t('default-description') })} />
      <GlobalListeners />
      <Navbar />
      <DeveloperUtility />
      <div
        className={classNames(styles.contentContainer, {
          [styles.dimmed]: isNavigationDrawerOpen || isSettingsDrawerOpen || isLanguageDrawerOpen,
        })}
        {...((isNavigationDrawerOpen || isSettingsDrawerOpen || isLanguageDrawerOpen) && {
          inert: true,
          'aria-hidden': true, // eslint-disable-line @typescript-eslint/naming-convention
        })}
      >
        <Component {...pageProps} />
      </div>
      <Footer />
    </div>
  );
}

export default AppContent;
