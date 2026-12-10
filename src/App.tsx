import { useEffect, useState } from 'react';
import { audioManager } from './audio/AudioManager';
import { ACTIVITIES } from './data/activities';
import { DEFAULT_NAV_STATE, NavigationState } from './navigation/NavigationManager';
import { AchievementsScreen } from './screens/AchievementsScreen';
import { ActivitySelectScreen } from './screens/ActivitySelectScreen';
import { CustomizeScreen } from './screens/CustomizeScreen';
import { FreeBuildGameplayScreen } from './screens/FreeBuildGameplayScreen';
import { FreeBuildHub } from './screens/FreeBuildHub';
import { FreePlayGameplayScreen } from './screens/FreePlayGameplayScreen';
import { FreePlayHub } from './screens/FreePlayHub';
import { GameplayScreen } from './screens/GameplayScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SplashScreen } from './screens/SplashScreen';
import { WindRushGameplayScreen } from './screens/WindRushGameplayScreen';
import { WindRushHub } from './screens/WindRushHub';
import { crazyGamesSdk } from './sdk/crazygames';
import { progressRepository } from './storage/ProgressRepository';
import {
  ActivityId,
  ActivityResult,
  CompanionId,
  GameMode,
  GameSettings,
  HatId,
  SaveData,
  SkinId,
} from './types/carnival';
import { PlaygroundZoneId, RaceCourseId } from './types/modes';

export default function App() {
  const [nav, setNav] = useState<NavigationState>(DEFAULT_NAV_STATE);
  const [saveData, setSaveData] = useState<SaveData>(() => progressRepository.load());

  useEffect(() => {
    audioManager.configure(saveData.settings);
  }, [saveData.settings]);

  useEffect(() => {
    let active = true;
    const unsubscribeMute = crazyGamesSdk.onPlatformMuteChange((muted) => {
      audioManager.setPlatformMute(muted);
    });
    void crazyGamesSdk.init().then(() => {
      if (active) {
        crazyGamesSdk.markLoadingComplete();
      }
    });
    return () => {
      active = false;
      unsubscribeMute();
      crazyGamesSdk.gameplayStop();
      audioManager.stopMusic();
    };
  }, []);

  const totalStars = progressRepository.getTotalStars(saveData);
  const maxStars = ACTIVITIES.length * 3;

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    audioManager.playClick();
    const updated = progressRepository.updateSettings(patch);
    setSaveData(updated);
    audioManager.configure(updated.settings);
    if (updated.settings.musicEnabled && nav.screen !== 'splash') {
      audioManager.startMusic();
    }
  };

  const handleResetSave = () => {
    audioManager.playClick();
    setSaveData(progressRepository.reset());
  };

  const handleRecordCompletion = (result: ActivityResult): string[] => {
    const { saveData: next, newlyUnlockedAchievements } =
      progressRepository.recordActivityCompletion(result);
    setSaveData(next);
    return newlyUnlockedAchievements;
  };

  const handleSkinAction = (skinId: SkinId) => {
    const res = progressRepository.unlockSkin(skinId);
    if (res.ok) {
      audioManager.playUnlock();
      setSaveData(res.saveData);
    }
  };

  const handleHatAction = (hatId: HatId) => {
    const res = progressRepository.unlockHat(hatId);
    if (res.ok) {
      audioManager.playUnlock();
      setSaveData(res.saveData);
    }
  };

  const handleCompanionAction = (companionId: CompanionId) => {
    const res = progressRepository.unlockCompanion(companionId);
    if (res.ok) {
      audioManager.playUnlock();
      setSaveData(res.saveData);
    }
  };

  const navigate = (
    screen: NavigationState['screen'],
    mode?: GameMode,
    activityId?: ActivityId
  ) => {
    audioManager.playClick();
    if (saveData.settings.musicEnabled) {
      audioManager.startMusic();
    }
    setNav((prev) => ({
      ...prev,
      screen,
      mode: mode ?? prev.mode,
      activityId: activityId ?? prev.activityId,
    }));
  };

  const handleChangeMode = (mode: GameMode) => {
    audioManager.playClick();
    setNav((prev) => ({ ...prev, screen: 'activities', mode }));
  };

  const handleEnterWorkshop = (designId: string, startInTest: boolean) => {
    audioManager.playClick();
    setNav((prev) => ({
      ...prev,
      screen: 'gameplay',
      mode: 'free_build',
      workshopDesignId: designId,
      workshopStartInTest: startInTest,
    }));
  };

  const handleStartRace = (raceCourseId: RaceCourseId) => {
    audioManager.playClick();
    setNav((prev) => ({
      ...prev,
      screen: 'gameplay',
      mode: 'wind_rush',
      raceCourseId,
    }));
  };

  const handleExploreZone = (playgroundZoneId: PlaygroundZoneId) => {
    audioManager.playClick();
    setNav((prev) => ({
      ...prev,
      screen: 'gameplay',
      mode: 'free_play',
      playgroundZoneId,
    }));
  };

  switch (nav.screen) {
    case 'splash':
      return (
        <SplashScreen
          saveData={saveData}
          onContinue={() => navigate('menu')}
        />
      );

    case 'menu':
      return (
        <MainMenuScreen
          saveData={saveData}
          totalStars={totalStars}
          maxStars={maxStars}
          onSelectMode={(mode) => navigate('activities', mode)}
          onOpenCustomize={() => navigate('customize')}
          onOpenTrophies={() => navigate('trophies')}
          onOpenSettings={() => navigate('settings')}
        />
      );

    case 'activities': {
      if (nav.mode === 'free_build') {
        return (
          <FreeBuildHub
            mode={nav.mode}
            onChangeMode={handleChangeMode}
            onBack={() => navigate('menu')}
            onEnterWorkshop={handleEnterWorkshop}
          />
        );
      }
      if (nav.mode === 'wind_rush') {
        return (
          <WindRushHub
            mode={nav.mode}
            onChangeMode={handleChangeMode}
            onBack={() => navigate('menu')}
            onStartRace={handleStartRace}
          />
        );
      }
      if (nav.mode === 'free_play') {
        return (
          <FreePlayHub
            mode={nav.mode}
            onChangeMode={handleChangeMode}
            onBack={() => navigate('menu')}
            onExploreZone={handleExploreZone}
          />
        );
      }
      return (
        <ActivitySelectScreen
          saveData={saveData}
          mode={nav.mode}
          onChangeMode={handleChangeMode}
          onStartActivity={(activityId) => navigate('gameplay', 'adventure', activityId)}
          onBack={() => navigate('menu')}
        />
      );
    }

    case 'gameplay': {
      if (nav.mode === 'free_build') {
        return (
          <FreeBuildGameplayScreen
            designId={nav.workshopDesignId}
            startInTestMode={nav.workshopStartInTest}
            saveData={saveData}
            onBackToWorkshop={() => navigate('activities', 'free_build')}
          />
        );
      }
      if (nav.mode === 'wind_rush') {
        return (
          <WindRushGameplayScreen
            courseId={nav.raceCourseId}
            saveData={saveData}
            onBackToRaces={() => navigate('activities', 'wind_rush')}
          />
        );
      }
      if (nav.mode === 'free_play') {
        return (
          <FreePlayGameplayScreen
            startZone={nav.playgroundZoneId}
            saveData={saveData}
            onBackToPlaygroundHub={() => navigate('activities', 'free_play')}
          />
        );
      }
      return (
        <GameplayScreen
          activityId={nav.activityId}
          mode={nav.mode}
          saveData={saveData}
          onUpdateSettings={handleUpdateSettings}
          onRecordCompletion={handleRecordCompletion}
          onSwitchActivity={(activityId) => navigate('gameplay', 'adventure', activityId)}
          onBackToSelect={() => navigate('activities', 'adventure')}
          onBackToMenu={() => navigate('menu')}
        />
      );
    }

    case 'customize':
      return (
        <CustomizeScreen
          saveData={saveData}
          onUnlockOrEquipSkin={handleSkinAction}
          onUnlockOrEquipHat={handleHatAction}
          onUnlockOrEquipCompanion={handleCompanionAction}
          onBack={() => navigate('menu')}
        />
      );

    case 'trophies':
      return (
        <AchievementsScreen
          saveData={saveData}
          onBack={() => navigate('menu')}
        />
      );

    case 'settings':
      return (
        <SettingsScreen
          settings={saveData.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
          onBack={() => navigate('menu')}
        />
      );
  }
}
