import * as T from "three";

// New, non-destructive skeletal idle. Authored against each character's bind pose.
// Only upper-body joints move; feet and root translation stay planted.
export function createLobbyIdle(model, definition = {}) {
  const samples = [0, 1, 2, 3, 4],
    tracks = [];
  const find = (name) => {
    let found;
    model.traverse((node) => {
      if (
        node.isBone &&
        node.name.replace(/[^a-z0-9]/gi, "").toLowerCase() ===
          name.replace(/[^a-z0-9]/gi, "").toLowerCase()
      )
        found = node;
    });
    return found;
  };
  for (const [role, axis, amplitude] of [
    ["spine", "x", 0.012],
    ["head", "y", 0.035],
    ["leftArm", "z", 0.016],
    ["rightArm", "z", -0.016],
  ]) {
    const name = definition.bones?.[role];
    if (!name) continue;
    const bone = find(name);
    if (!bone) continue;
    const rest = bone.quaternion.clone(),
      direction = new T.Vector3(
        axis === "x" ? 1 : 0,
        axis === "y" ? 1 : 0,
        axis === "z" ? 1 : 0,
      );
    const values = samples.flatMap((t) =>
      rest
        .clone()
        .multiply(
          new T.Quaternion().setFromAxisAngle(
            direction,
            [0, 1, 0, -1, 0][t] * amplitude,
          ),
        )
        .toArray(),
    );
    tracks.push(
      new T.QuaternionKeyframeTrack(`${bone.uuid}.quaternion`, samples, values),
    );
  }
  return new T.AnimationClip("LobbyIdle", 4, tracks);
}
