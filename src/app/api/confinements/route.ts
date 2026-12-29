import { getDb } from "@/db";
import { openConfinement } from "@/server/services/confinement";
import { authed, readJson } from "@/server/http";

export const POST = authed(async (req, user) => openConfinement(getDb(), user, await readJson(req)));
