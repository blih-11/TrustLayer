import type { ImageSourcePropType } from 'react-native';

/**
 * Flat illustrated artwork exported from Figma (App design › CA2–CA5, HA2–HA5, I1).
 * JPEGs on the mint intro background (#EEF6F4), 585×780 for the intro slides.
 */
export const art = {
  creditIntro: [
    require('./credit-intro-1.jpg'),
    require('./credit-intro-2.jpg'),
    require('./credit-intro-3.jpg'),
    require('./credit-intro-4.jpg'),
  ] as ImageSourcePropType[],
  healthIntro: [
    require('./health-intro-1.jpg'),
    require('./health-intro-2.jpg'),
    require('./health-intro-3.jpg'),
    require('./health-intro-4.jpg'),
  ] as ImageSourcePropType[],
  welcome: require('./welcome-people.jpg') as ImageSourcePropType,
};

/** Mint behind the illustrations, so letterboxing never shows. */
export const artBackground = '#EEF6F4';
