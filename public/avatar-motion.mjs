/**
 * Pequenas funções puras para controlar a animação dos avatares voxel.
 * Mantidas fora de world.js para permitir testes sem depender do WebGL.
 */
export const SPACE_DOUBLE_TAP_WINDOW_MS = 320;

export function isDoubleTap(previousTapAt, currentTapAt, windowMs = SPACE_DOUBLE_TAP_WINDOW_MS) {
  return Number.isFinite(previousTapAt)
    && Number.isFinite(currentTapAt)
    && previousTapAt > 0
    && currentTapAt >= previousTapAt
    && currentTapAt - previousTapAt <= windowMs;
}

export function getAvatarAnimationPose({
  horizontalSpeed = 0,
  verticalSpeed = 0,
  flightMode = false,
  phase = 0,
} = {}) {
  const speed = Number.isFinite(horizontalSpeed) ? Math.max(0, horizontalSpeed) : 0;
  const vertical = Number.isFinite(verticalSpeed) ? verticalSpeed : 0;
  const cycle = Number.isFinite(phase) ? phase : 0;

  if (flightMode) {
    return {
      mode: 'flying',
      leftArmX: -0.92,
      rightArmX: -0.92,
      leftLegX: 0.14,
      rightLegX: -0.14,
    };
  }

  if (vertical > 1.15) {
    return {
      mode: 'jumping',
      leftArmX: -0.62,
      rightArmX: -0.62,
      leftLegX: 0.34,
      rightLegX: -0.34,
    };
  }

  if (vertical < -1.15) {
    return {
      mode: 'falling',
      leftArmX: -0.36,
      rightArmX: -0.36,
      leftLegX: 0.18,
      rightLegX: -0.18,
    };
  }

  if (speed > 0.38) {
    const running = speed > 6.15;
    const normalizedSpeed = Math.min(1, speed / (running ? 8 : 5.2));
    const amplitude = (running ? 0.9 : 0.62) * Math.max(0.45, normalizedSpeed);
    const swing = Math.sin(cycle) * amplitude;
    return {
      mode: running ? 'running' : 'walking',
      leftArmX: -swing * 0.78,
      rightArmX: swing * 0.78,
      leftLegX: swing,
      rightLegX: -swing,
    };
  }

  const idleSway = Math.sin(cycle * 0.7) * 0.025;
  return {
    mode: 'idle',
    leftArmX: idleSway,
    rightArmX: -idleSway,
    leftLegX: 0,
    rightLegX: 0,
  };
}
