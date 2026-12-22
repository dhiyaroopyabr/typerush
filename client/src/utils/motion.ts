import type { Transition } from "framer-motion";

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.75
};

export const TRANSITION_FAST: Transition = {
  duration: 0.18,
  ease: MOTION_EASE
};

export const TRANSITION_PANEL: Transition = {
  duration: 0.28,
  ease: MOTION_EASE
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: "some" as const
};
