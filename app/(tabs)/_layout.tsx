import { usePathname, useRouter } from "expo-router";
import {
  BarChart3,
  Bell,
  Globe,
  Home,
  Settings,
  User,
} from "lucide-react-native";
import React, { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import PagerView, { PagerViewOnPageScrollEvent } from "react-native-pager-view";
import Animated, {
  useEvent,
  useSharedValue,
} from "react-native-reanimated";
import { SectionAppBar } from "../../src/components/common/SectionAppBar";
import { MensFloatingTabBar } from "../../src/components/navigation/MensFloatingTabBar";
import { QuickLogModal } from "../../src/components/navigation/QuickLogModal";
import { ActiveWorkoutOverlay } from "../../src/components/workout/ActiveWorkoutOverlay";
import { COLORS } from "../../src/theme/theme";
import { MensHaptics } from "../../src/utils/haptics";
import { showToast } from "../../src/utils/toast";

// Screen imports
import CommunitiesScreen from "./communities";
import HomeScreen from "./home";
import ProfileScreen from "./profile";
import StatsScreen from "./stats";

const AnimatedPagerView = Animated.createAnimatedComponent(PagerView);

// ----------------------------------------------------------------------
// CONFIGURATION
// ----------------------------------------------------------------------

// The PAGER pages (Screens)
// NOTE: "Quick Log" is NOT a screen, it's an action, so it's not here.
const PAGE_CONFIG = [
  { name: 'home', component: HomeScreen, icon: Home },
  { name: 'stats', component: StatsScreen, icon: BarChart3 },
  { name: 'explore', component: CommunitiesScreen, icon: Globe }, // Rebranded Communities
  { name: 'profile', component: ProfileScreen, icon: User },
];

const INITIAL_PAGE_INDEX = 0; // Starts at Home

export default function TabsLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const pagerRef = useRef<PagerView>(null);

  // States
  const scrollPosition = useSharedValue(INITIAL_PAGE_INDEX);
  const [currentPageIndex, setCurrentPageIndex] = useState(INITIAL_PAGE_INDEX);
  const [quickLogVisible, setQuickLogVisible] = useState(false);

  // ----------------------------------------------------------------------
  // HEADER LOGIC
  // ----------------------------------------------------------------------
  const getHeaderProps = (index: number) => {
    switch (index) {
      case 0: // Home
        return {
          title: "MENS",
          rightIcon: (
            <View>
              <Bell size={22} color={COLORS.textPrimary} strokeWidth={2} />
              <View style={styles.notificationDot} />
            </View>
          ),
          onRightPress: () => showToast.success("Notificaciones próximamente"),
        };
      case 1: // Stats
        return {
          title: t('stats.analytics_title'),
          rightIcon: null,
          onRightPress: undefined,
        };
      case 2: // Explore (formerly Communities)
        return {
          title: "Explore", // Or t('explore.title')
          rightIcon: null,
          onRightPress: undefined,
        };
      case 3: // Profile
        return {
          title: t('profile.title'),
          rightIcon: <Settings size={24} color={COLORS.textPrimary} strokeWidth={2} />,
          onRightPress: () => router.push('/settings'),
        };
      default:
        return { title: "", rightIcon: null, onRightPress: undefined };
    }
  };

  const headerProps = getHeaderProps(currentPageIndex);

  // ----------------------------------------------------------------------
  // MAPPING LOGIC
  // ----------------------------------------------------------------------

  // This maps the Visual Tab Index (0-4) to Page Index (0-3)
  // Visual: Home[0] | Stats[1] | ACTION[2] | Explore[3] | Profile[4]
  // Page:   Home[0] | Stats[1] |    --     | Explore[2] | Profile[3]

  const handleTabPress = useCallback((visualIndex: number) => {
    MensHaptics.selection();

    // Convert Visual Index to Page Index
    let targetPageIndex = visualIndex;
    if (visualIndex > 2) {
      targetPageIndex = visualIndex - 1; // Skip the action button
    }

    if (targetPageIndex !== currentPageIndex) {
      setCurrentPageIndex(targetPageIndex);
      pagerRef.current?.setPageWithoutAnimation(targetPageIndex);
      scrollPosition.value = targetPageIndex;
    }
  }, [currentPageIndex]);

  const handleActionPress = useCallback(() => {
    MensHaptics.medium();
    setQuickLogVisible(true);
  }, []);

  const handleQuickLogAction = (action: string) => {
    console.log("Quick Log Action:", action);
    // Here we can navigate to specific flows
    if (action === 'workout') {
      // router.push('/workout/start'); or similar
      showToast.success("Starting Workout...");
    } else if (action === 'meal') {
      showToast.info("Meal Logger coming soon");
    } else if (action === 'stats') {
      showToast.info("Body Stats coming soon");
    }
  };

  // ----------------------------------------------------------------------
  // SCROLL SYNC
  // ----------------------------------------------------------------------

  const onPageScroll = useEvent<PagerViewOnPageScrollEvent>(
    (event) => {
      'worklet';
      scrollPosition.value = event.position + event.offset;
    },
    ['onPageScroll']
  );

  const onPageSelected = useCallback((e: any) => {
    const newIndex = e.nativeEvent.position;
    setCurrentPageIndex(newIndex);
  }, []);

  // ----------------------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------------------

  return (
    <View style={styles.container}>
      {/* PAGER CONTENT */}
      <AnimatedPagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={INITIAL_PAGE_INDEX}
        onPageScroll={onPageScroll}
        onPageSelected={onPageSelected}
        overdrag={true}
        offscreenPageLimit={1}
      >
        {PAGE_CONFIG.map((page) => (
          <View key={page.name} style={styles.page}>
            <page.component />
          </View>
        ))}
      </AnimatedPagerView>

      {/* HEADER */}
      <View style={styles.appBarContainer} pointerEvents="box-none">
        <SectionAppBar
          title={headerProps.title}
          rightIcon={headerProps.rightIcon}
          onRightPress={headerProps.onRightPress}
          style={{ elevation: 50, zIndex: 9999 }}
        />
      </View>

      {/* FLOATING TAB BAR */}
      <MensFloatingTabBar
        tabs={PAGE_CONFIG} // Pass the 4 screens
        scrollPosition={scrollPosition} // 0 -> 3 (mapped visually inside component)
        onTabPress={handleTabPress}
        onActionPress={handleActionPress}
        currentIndex={currentPageIndex}
      />

      {/* QUICK LOG MODAL */}
      <QuickLogModal
        visible={quickLogVisible}
        onClose={() => setQuickLogVisible(false)}
        onSelectAction={handleQuickLogAction}
      />

      <ActiveWorkoutOverlay />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  pager: {
    flex: 1,
    zIndex: 0,
  },
  page: {
    flex: 1,
  },
  appBarContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
    zIndex: 9999,
    elevation: 50,
    backgroundColor: 'transparent',
  },
  notificationDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
});
