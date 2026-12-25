import { getUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { getProfile, profileInput, saveProfile } from "@/server/profile";

const unauthorized = () => Response.json({ error: "Sign in required." }, { status: 401 });

export async function GET() {
  const user = await getUser();
  if (!user) return unauthorized();
  return Response.json(await getProfile(await getDb(), user.id));
}

export async function PATCH(request: Request) {
  const user = await getUser();
  if (!user) return unauthorized();
  const input = profileInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Check the profile fields and try again." }, { status: 400 });
  return Response.json(await saveProfile(await getDb(), user.id, input.data));
}
