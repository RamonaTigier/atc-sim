import { version } from "../package.json";

/** Single source for name, version and credits shown in the game. */
export const GAME = {
  name: "Final Vector",
  subtitle: "Air Traffic Control Strategy",
  /** Major.Minor.Patch, maintained in package.json. */
  version,
  developer: "CAMASS",
  original: "atc-sim",
  originalAuthor: "starlake4G",
  repository: "https://github.com/RamonaTigier/atc-sim",
} as const;
