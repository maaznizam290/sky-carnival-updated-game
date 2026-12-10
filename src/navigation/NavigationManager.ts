import { ActivityId, GameMode } from '../types/carnival';
import { PlaygroundZoneId, RaceCourseId } from '../types/modes';

export type ScreenName =
  | 'splash'
  | 'menu'
  | 'activities'
  | 'gameplay'
  | 'customize'
  | 'trophies'
  | 'settings';

export interface NavigationState {
  screen: ScreenName;
  activityId: ActivityId;
  mode: GameMode;
  workshopDesignId: string | null;
  workshopStartInTest: boolean;
  raceCourseId: RaceCourseId;
  playgroundZoneId: PlaygroundZoneId;
}

export const DEFAULT_NAV_STATE: NavigationState = {
  screen: 'splash',
  activityId: 'welcome_carnival',
  mode: 'adventure',
  workshopDesignId: null,
  workshopStartInTest: false,
  raceCourseId: 'pinwheel_sprint',
  playgroundZoneId: 'bounce_beach',
};
