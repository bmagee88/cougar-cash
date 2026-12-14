// Only the fingerprint ships with the player. Never bundle the teacher's file.
const fingerprint = "bc829314b34dc25a4f165f7359011da318f88ad404269d27407e8cdafb4f0426";

export async function verifyTeacherKey(file: File) {
  if (file.size !== 32) return false;
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("") === fingerprint;
}
