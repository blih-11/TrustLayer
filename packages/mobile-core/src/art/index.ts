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
  /** Figma AI hospital photos (App design › R04). Illustrative, not real hospitals. */
  hospitals: [
    require('./hospital-exterior.jpg'),
    require('./hospital-reception.jpg'),
    require('./hospital-imaging.jpg'),
    require('./hospital-maternity.jpg'),
  ] as ImageSourcePropType[],
  /** Figma AI street map behind Find a hospital › map view (HS12 / HS12d). */
  map: {
    light: require('./map-light.jpg') as ImageSourcePropType,
    dark: require('./map-dark.jpg') as ImageSourcePropType,
  },
};

/** Mint behind the illustrations, so letterboxing never shows. */
export const artBackground = '#EEF6F4';
