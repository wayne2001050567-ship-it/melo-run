import * as T from "three";
export const ALLEY = {
  segments: 8,
  length: 18,
  behind: 32,
  roadHalf: 3.5,
  sidewalk: 1.25,
  studioWidth: 7.2 * 1.25,
  studioSetback: 0.4,
  studioAngle: Math.PI / 6,
};
export function segmentZ(distance, index) {
  const span = ALLEY.segments * ALLEY.length;
  return (
    ((((distance - index * ALLEY.length - ALLEY.behind) % span) + span) %
      span) +
    ALLEY.behind -
    span
  );
}
export function studioPlacement(bounds, side, z) {
  const size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  const scale = ALLEY.studioWidth / size.x;
  const normalizer = new T.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(
      new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z),
    );
  const depth = size.z * scale;
  const halfX =
    (Math.cos(ALLEY.studioAngle) * ALLEY.studioWidth) / 2 +
    (Math.sin(ALLEY.studioAngle) * depth) / 2;
  const x = side * (ALLEY.roadHalf + ALLEY.studioSetback + halfX);
  return {
    x,
    z,
    scale,
    height: size.y * scale,
    depth,
    normalizer,
    yaw: -side * ALLEY.studioAngle,
    innerEdge: Math.abs(x) - halfX,
  };
}
