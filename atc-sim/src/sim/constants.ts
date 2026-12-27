/** Simulation time constants. Kept in their own module so safety and world do not import each other. */
export const TICK = 0.1;
/** 1× is real time. Acceleration changes the accumulated time, never the step size. */
export const TIME_SCALE = 1;
