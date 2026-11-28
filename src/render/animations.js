export function animateGeometricRunner(root, limbs, time, running) {
  for (const { leg, arm, side } of limbs) {
    leg.rotation.x = running ? Math.sin(time * 12) * 0.6 * side : 0;
    arm.rotation.x = -leg.rotation.x;
  }
  root.position.y = running ? Math.abs(Math.sin(time * 12)) * 0.05 : 0;
}
